import os
import json
import shutil
import zipfile
import mimetypes
import requests

from dotenv import load_dotenv
from urllib.parse import urlparse
from redis import Redis

from langchain_qdrant import QdrantVectorStore
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_google_genai import GoogleGenerativeAIEmbeddings
from langchain_core.documents import Document

from database import db
from service import BUCKET, s3

load_dotenv()

r = Redis(host="valkey", port=6379, decode_responses=True)


def process_zip(base_folder, zip_path, chat_id):
    channel = f"ws:{chat_id}"

    r.publish(channel, json.dumps({"type": "progress", "message": "Unzipping..."}))

    extract_path = os.path.join(base_folder, "extracted")
    os.makedirs(extract_path, exist_ok=True)

    with zipfile.ZipFile(zip_path, "r") as z:
        for name in z.namelist():
            path = os.path.abspath(os.path.join(extract_path, name))
            if path.startswith(os.path.abspath(extract_path)):
                z.extract(name, extract_path)

    r.publish(channel, json.dumps({"type": "progress", "message": "Reading files..."}))

    docs = []
    paths = []

    skip_dirs = {"node_modules", "__pycache__", ".git"}
    skip_ext = {
        ".env", ".gitignore", ".png", ".jpg", ".jpeg", ".gif", ".svg", ".pdf",
        ".zip", ".rar", ".exe", ".dll", ".mp3", ".mp4", ".woff", ".ttf"
    }

    for root, dirs, files in os.walk(extract_path):
        dirs[:] = [d for d in dirs if d not in skip_dirs]
        files[:] = [f for f in files if not any(f.endswith(e) for e in skip_ext)]

        for name in files:
            file_path = os.path.join(root, name)
            rel = os.path.relpath(file_path, extract_path).replace("\\", "/")
            paths.append(rel)

            content_type = mimetypes.guess_type(file_path)[0] or "application/octet-stream"

            s3.upload_file(
                file_path,
                BUCKET,
                f"{chat_id}/{rel}",
                ExtraArgs={"ContentType": content_type}
            )

            with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
                docs.append(Document(page_content=f.read(), metadata={"source": rel}))

    splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=150)
    chunks = splitter.split_documents(docs)

    embeddings = GoogleGenerativeAIEmbeddings(model="gemini-embedding-001")

    QdrantVectorStore.from_documents(
        documents=chunks,
        embedding=embeddings,
        url="http://qdrant:6333",
        collection_name=chat_id
    )

    db.file_tree.insert_one({"chat_id": chat_id, "paths": paths})

    shutil.rmtree(base_folder)

    r.set(f"status:{chat_id}", "done")
    r.publish(channel, json.dumps({"type": "progress", "message": "Done"}))


def process_git_repo(repo_url, token, chat_id):
    channel = f"ws:{chat_id}"
    base_folder = os.path.join("temp_zip_store", chat_id)
    os.makedirs(base_folder, exist_ok=True)

    path = urlparse(repo_url).path.strip("/")
    owner, repo = path.split("/")[:2]
    repo = repo.replace(".git", "")

    headers = {"Accept": "application/vnd.github+json"}
    if token:
        headers["Authorization"] = f"token {token}"

    info = requests.get(f"https://api.github.com/repos/{owner}/{repo}", headers=headers)
    info.raise_for_status()

    branch = info.json()["default_branch"]

    zip_url = f"https://github.com/{owner}/{repo}/archive/refs/heads/{branch}.zip"
    zip_path = os.path.join(base_folder, f"{repo}.zip")

    res = requests.get(zip_url, headers=headers, stream=True)
    res.raise_for_status()

    with open(zip_path, "wb") as f:
        for chunk in res.iter_content(1024 * 1024):
            if chunk:
                f.write(chunk)

    process_zip(base_folder, zip_path, chat_id)
