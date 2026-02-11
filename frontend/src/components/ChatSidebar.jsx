import React, { useState } from "react";
import { Send, User, Bot } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import "github-markdown-css/github-markdown-dark-dimmed.css";
import "highlight.js/styles/github-dark.css";
import rehypeRaw from "rehype-raw";

export const ChatSidebar = ({ messages, onSendMessage }) => {
  const [input, setInput] = useState("");

  const handleSend = (e) => {
    e.preventDefault();
    if (input.trim()) {
      onSendMessage(input);
      setInput("");
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#252526] border-r border-[#3e3e42]">
      {/* Header */}
      <div className="p-3 border-b border-[#3e3e42] bg-[#252526]">
        <h2 className="text-sm font-semibold text-[#cccccc]">SourceIQ</h2>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            {msg.role === "assistant" && (
              <div className="w-8 h-8 rounded-full bg-[#007acc] flex items-center justify-center flex-shrink-0">
                <Bot size={16} className="text-white" />
              </div>
            )}

            <div
              className={`max-w-[80%] p-3 rounded-lg text-sm overflow-auto ${
                msg.role === "user"
                  ? "bg-[#0e639c] text-white"
                  : "bg-[#2d2d30] text-[#cccccc] border border-[#3e3e42]"
              }`}
            >
              <div className="markdown-body">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  rehypePlugins={[rehypeHighlight, rehypeRaw]}
                >
                  {msg.content}
                </ReactMarkdown>
              </div>
            </div>

            {msg.role === "user" && (
              <div className="w-8 h-8 rounded-full bg-[#555] flex items-center justify-center flex-shrink-0">
                <User size={16} className="text-white" />
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Input Area */}
      <form
        onSubmit={handleSend}
        className="p-3 border-t border-[#3e3e42] bg-[#2d2d2d]"
      >
        <div className="relative">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about your code..."
            className="w-full bg-[#3c3c3c] text-[#cccccc] text-sm rounded-md px-4 py-3 pr-10 focus:outline-none focus:ring-1 focus:ring-[#007acc] placeholder-[#858585]"
          />
          <button
            type="submit"
            className="absolute right-2 top-1/2 transform -translate-y-1/2 text-[#858585] hover:text-[#007acc] transition-colors p-1"
          >
            <Send size={18} />
          </button>
        </div>
      </form>
    </div>
  );
};
