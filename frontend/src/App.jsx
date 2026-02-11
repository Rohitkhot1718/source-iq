import React, { useState, useMemo, useRef, useEffect } from "react";
import { Routes, Route, useParams } from "react-router";
import { ChatSidebar } from "./components/ChatSidebar";
import { CodeWorkspace } from "./components/CodeWorkspace";
import { UploadView } from "./components/UploadView";
import axios from "axios";

function ChatPage() {
  const { chatId } = useParams();
  const [messages, setMessages] = useState([]);
  const [progress, setProgress] = useState({});

  const wsRef = useRef(null);

  useEffect(() => {
    const ws = new WebSocket(`ws://localhost:8000/ws/${chatId}`);
    wsRef.current = ws;

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === "progress") {
        setProgress(data);
      } else {
        setMessages((prev) => [
          ...prev,
          { id: Date.now(), role: data.type, content: data.text },
        ]);
      }
    };

    return () => ws.close();
  }, [chatId]);

  useEffect(() => {
    try {
      axios.get(`http://127.0.0.1:8000/conversations/${chatId}`).then((r) =>
        r.data.map((item) => {
          setMessages((prev) => [
            ...prev,
            {
              id: item._id,
              role: item.type,
              content: item.text,
            },
          ]);
        }),
      );
    } catch (error) {
      console.log(error);
    }
  }, []);

  const handleSendMessage = (text) => {
    setMessages((prev) => [
      ...prev,
      { id: Date.now(), role: "user", content: text },
    ]);
    wsRef.current.send(JSON.stringify({ type: "user", text }));
  };


  return (
    <div className="flex h-screen w-screen bg-[#1e1e1e] text-[#cccccc] overflow-hidden">
      <div className="w-[40%] flex flex-col min-w-[320px]">
        <ChatSidebar messages={messages} onSendMessage={handleSendMessage} />
      </div>

      <div className="flex-1 flex flex-col">
        <CodeWorkspace
          progress={progress}
          chatId={chatId}
        />
      </div>
    </div>
  );
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<UploadView />} />
      <Route path="/chat/:chatId" element={<ChatPage />} />
    </Routes>
  );
}

export default App;
