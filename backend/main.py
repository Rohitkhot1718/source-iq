import os
import json
import uuid
import shutil
import asyncio

from dotenv import load_dotenv
from redis import Redis as SyncRedis
import redis.asyncio as redis
from rq import Queue

from fastapi import FastAPI, UploadFile, File, WebSocket, WebSocketDisconnect, Depends
from fastapi.responses import JSONResponse, StreamingResponse
from fastapi.middleware.cors import CORSMiddleware

from pydantic import BaseModel

from langchain.chat_models import init_chat_model
from langchain_google_genai import GoogleGenerativeAIEmbeddings
from langchain_qdrant import QdrantVectorStore

from database import get_db
from service import BUCKET, s3
from worker import process_git_repo, process_zip

load_dotenv()

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

queue = Queue(connection=SyncRedis(host="valkey", port=6379))

embedding_model = GoogleGenerativeAIEmbeddings(model="gemini-embedding-001")

llm = init_chat_model(
    model="openai/gpt-oss-20b",
    model_provider="groq"
)


class GitIngestRequest(BaseModel):
    repo_url: str
    token: str | None = None


@app.post("/upload")
async def upload_file(file: UploadFile = File(...)):
    chat_id = str(uuid.uuid4())
    base_folder = os.path.join("temp_zip_store", chat_id)
    os.makedirs(base_folder, exist_ok=True)

    zip_path = os.path.join(base_folder, file.filename)

    with open(zip_path, "wb") as f:
        shutil.copyfileobj(file.file, f)

    job = queue.enqueue(process_zip, base_folder, zip_path, chat_id)

    return {"job_id": job.id, "chat_id": chat_id, "status": "queued"}


@app.post("/git-ingest")
async def git_ingest(data: GitIngestRequest):
    chat_id = str(uuid.uuid4())

    job = queue.enqueue(process_git_repo, data.repo_url, data.token, chat_id)

    return {
        "job_id": job.id,
        "chat_id": chat_id,
        "status": "queued",
        "source": "git"
    }


@app.websocket("/ws/{chat_id}")
async def chat(websocket: WebSocket, chat_id: str, db=Depends(get_db)):
    await websocket.accept()

    r = redis.Redis(host="valkey", port=6379, decode_responses=True)
    vector_db = None

    if await r.get(f"status:{chat_id}") == "done":
        vector_db = QdrantVectorStore.from_existing_collection(
            embedding=embedding_model,
            url="http://qdrant:6333",
            collection_name=chat_id
        )

    pubsub = r.pubsub()
    channel = f"ws:{chat_id}"
    await pubsub.subscribe(channel)

    async def listen_redis():
        nonlocal vector_db

        async for message in pubsub.listen():
            if message["type"] != "message":
                continue

            payload = message["data"]
            if isinstance(payload, bytes):
                payload = payload.decode()

            data = json.loads(payload)
            await websocket.send_text(json.dumps(data))

            if data.get("type") == "progress" and data.get("message") == "Done":
                vector_db = QdrantVectorStore.from_existing_collection(
                    embedding=embedding_model,
                    url="http://qdrant:6333",
                    collection_name=chat_id
                )

                question = "What does this project do?"

                docs = vector_db.similarity_search(question, k=6)
                context = "\n\n".join(
                    f"Source: {d.metadata.get('source')}\n{d.page_content}"
                    for d in docs
                )

                response = llm.invoke([
                    {
                        "role": "system",
                        "content": "Explain what this software project does using the provided context. Do not guess. Be concise."
                    },
                    {
                        "role": "user",
                        "content": f"Context:\n{context}\n\nQuestion: {question}"
                    }
                ])

                db.conversations.insert_one({
                    "chat_id": chat_id,
                    "type": "assistant",
                    "text": response.content
                })

                await websocket.send_json({
                    "type": "assistant",
                    "text": response.content
                })
                break

    async def listen_client():
        while True:
            raw = await websocket.receive_text()
            message = json.loads(raw)
            text = message["text"]

            db.conversations.insert_one({
                "chat_id": chat_id,
                "type": "user",
                "text": text
            })

            if vector_db is None:
                await websocket.send_text("Please wait, indexing not finished.")
                continue

            docs = vector_db.similarity_search(text, k=4)
            context = "\n\n".join(
                f"Source: {d.metadata.get('source')}\n{d.page_content}"
                for d in docs
            )

            response = llm.invoke([
                {"role": "system", "content": "Answer only from the given context."},
                {"role": "user", "content": f"Context:\n{context}\n\nQuestion: {text}"}
            ])

            db.conversations.insert_one({
                "chat_id": chat_id,
                "type": "assistant",
                "text": response.content
            })

            await websocket.send_json({
                "type": "assistant",
                "text": response.content
            })

    try:
        await asyncio.gather(listen_redis(), listen_client())
    except WebSocketDisconnect:
        pass
    finally:
        await pubsub.unsubscribe(channel)


TEXT_TYPES = (
    "text/",
    "application/json",
    "application/javascript",
    "application/xml"
)


@app.get("/file/{chat_id}")
def get_file(chat_id: str, file_path: str):
    obj = s3.get_object(Bucket=BUCKET, Key=f"{chat_id}/{file_path}")
    content_type = obj["ContentType"]

    if content_type.startswith(TEXT_TYPES):
        content = obj["Body"].read().decode("utf-8")
        return JSONResponse({
            "file_name": os.path.basename(file_path),
            "content_type": content_type,
            "size": obj["ContentLength"],
            "content": content
        })

    return StreamingResponse(
        obj["Body"],
        media_type=content_type,
        headers={
            "X-File-Name": os.path.basename(file_path),
            "X-File-Size": str(obj["ContentLength"])
        }
    )


@app.get("/files-tree/{chat_id}")
def files_tree(chat_id: str, db=Depends(get_db)):
    res = db.file_tree.find_one({"chat_id": chat_id})
    if res:
        res["_id"] = str(res["_id"])
    return res


@app.get("/conversations/{chat_id}")
def conversations(chat_id: str, db=Depends(get_db)):
    docs = list(db.conversations.find({"chat_id": chat_id}))
    for d in docs:
        d["_id"] = str(d["_id"])
    return docs
