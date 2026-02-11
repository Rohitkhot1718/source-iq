import React, { useState, useRef } from "react";
import {
  Github,
  UploadCloud,
  Lock,
  FileCode,
  FileArchive,
  X,
} from "lucide-react";
import axios from "axios";
import { useNavigate } from "react-router";

export const UploadView = () => {
  const [mode, setMode] = useState("github");
  const fileInputRef = useRef(null);
  const [file, setFile] = useState(null);
  const navigate = useNavigate();
  // Mock inputs
  const [url, setUrl] = useState("");
  const [token, setToken] = useState("");
  const [isUploading, setIsUploading] = useState(false);

  const handleFileClick = () => {
    fileInputRef.current.click();
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const clearFile = (e) => {
    e.stopPropagation(); // Prevent triggering the file dialog
    setFile(null);
    fileInputRef.current.value = ""; // Reset input value
  };

  // Helper to format file size (e.g., 1024 -> "1 KB")
  const formatBytes = (bytes, decimals = 2) => {
    if (!+bytes) return "0 Bytes";
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ["Bytes", "KB", "MB", "GB", "TB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
  };

  async function uploadFile() {
    if (!file) return; // Safety check

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await axios.post("http://127.0.0.1:8000/upload", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });
      if (res.data.chat_id) navigate(`/chat/${res.data.chat_id}`);
    } catch (error) {
      console.error("Upload failed", error);
      // Handle error logic here (show toast, etc.)
    }
  }

  async function gitIngest() {
    try {
      const res = await axios.post("http://127.0.0.1:8000/git-ingest", {
        repo_url: url,
        token: token,
      });
      if (res.data.chat_id) navigate(`/chat/${res.data.chat_id}`);
    } catch (error) {
      console.log(error);
    }
  }

  const handleSubmit = async () => {
    if (mode === "file" && file) {
      setIsUploading(true);
      await uploadFile();
      setIsUploading(false);
    }
    if (mode === "github") {
      setIsUploading(true);
      await gitIngest();
      setIsUploading(false);
    }
  };

  return (
    <div className="h-screen flex justify-center items-center bg-[#252526]">
      <div className="w-full max-w-lg bg-[#1e1f20] border border-[#30363d] rounded-xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-6 border-b border-[#30363d]">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <FileCode className="text-[#58a6ff]" />
            Initialize Workspace
          </h2>
        </div>

        <div className="p-6 space-y-6">
          {/* Tabs */}
          <div className="flex bg-[#222325] p-1 rounded-lg border border-[#35393d]">
            <button
              onClick={() => setMode("github")}
              className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${
                mode === "github"
                  ? "bg-[#2d2e2f] text-white shadow-sm"
                  : "text-[#8b949e] hover:text-[#c9d1d9]"
              }`}
            >
              GitHub URL
            </button>
            <button
              onClick={() => setMode("file")}
              className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${
                mode === "file"
                  ? "bg-[#2d2e2f] text-white shadow-sm"
                  : "text-[#8b949e] hover:text-[#c9d1d9]"
              }`}
            >
              Upload File
            </button>
          </div>

          {/* Inputs */}
          {mode === "github" ? (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#8b949e] mb-1.5 uppercase tracking-wider">
                  Repository URL
                </label>
                <div className="relative group">
                  <Github
                    className="absolute left-3 top-3 text-[#6e7681] group-focus-within:text-[#58a6ff]"
                    size={18}
                  />
                  <input
                    type="text"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="https://github.com/username/repo"
                    className="w-full bg-[#272829] border border-[#30363d] text-[#c9d1d9] text-sm rounded-lg py-2.5 pl-10 pr-3 focus:outline-none focus:border-[#58a6ff] transition-colors"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#8b949e] mb-1.5 uppercase tracking-wider">
                  Access Token (Private)
                </label>
                <div className="relative group">
                  <Lock
                    className="absolute left-3 top-3 text-[#6e7681] group-focus-within:text-[#58a6ff]"
                    size={18}
                  />
                  <input
                    type="password"
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    placeholder="ghp_xxxxxxxxxxxx"
                    className="w-full bg-[#272829] border border-[#30363d] text-[#c9d1d9] text-sm rounded-lg py-2.5 pl-10 pr-3 focus:outline-none focus:border-[#58a6ff] transition-colors"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-[#8b949e] mb-1.5 uppercase tracking-wider">
                Select Archive
              </label>

              <input
                type="file"
                ref={fileInputRef}
                className="hidden"
                onChange={handleFileChange}
              />

              {/* Conditional Rendering: Selected File vs Drop Zone */}
              {file ? (
                // 1. View when file is SELECTED
                <div
                  onClick={handleFileClick}
                  className="relative group cursor-pointer border border-[#30363d] bg-[#232324] hover:bg-[#202021] hover:border-[#58a6ff] transition-all rounded-lg p-4 flex items-center justify-between"
                >
                  <div className="flex items-center gap-3 overflow-hidden">
                    <div className="p-2 bg-[#58a6ff]/10 rounded-lg flex-shrink-0">
                      <FileArchive className="text-[#58a6ff]" size={24} />
                    </div>
                    <div className="flex flex-col overflow-hidden">
                      <span className="text-sm font-semibold text-[#c9d1d9] truncate">
                        {file.name}
                      </span>
                      <span className="text-xs text-[#8b949e]">
                        {formatBytes(file.size)}
                      </span>
                    </div>
                  </div>

                  {/* Remove Button */}
                  <button
                    onClick={clearFile}
                    className="p-1.5 rounded-md hover:bg-[#21262d] text-[#8b949e] hover:text-red-400 transition-colors"
                  >
                    <X size={16} />
                  </button>
                </div>
              ) : (
                // 2. View when NO file is selected (Drop Zone)
                <div
                  onClick={handleFileClick}
                  className="border-2 border-dashed border-[#30363d] hover:border-[#58a6ff] hover:bg-[#202021] transition-all rounded-lg p-10 text-center cursor-pointer group"
                >
                  <div className="flex justify-center mb-3">
                    <div className="p-3 bg-[#21262d] rounded-full group-hover:bg-[#30363d] transition-colors">
                      <UploadCloud
                        className="text-[#8b949e] group-hover:text-[#58a6ff]"
                        size={28}
                      />
                    </div>
                  </div>
                  <p className="text-sm text-[#c9d1d9] font-medium">
                    Click to select file
                  </p>
                  <p className="text-xs text-[#8b949e] mt-1">
                    Supports .zip, .tar, .rar
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Button */}
          <button
            onClick={handleSubmit}
            disabled={(mode === "file" && !file) || isUploading}
            className="w-full bg-[#238636] hover:bg-[#2ea043] disabled:bg-[#21262d] disabled:text-[#484f58] disabled:border disabled:border-[#30363d] text-white font-bold py-3 rounded-lg transition-all transform active:scale-[0.98] flex items-center justify-center gap-2"
          >
            {isUploading ? "Uploading..." : <span>Start Indexing</span>}
            {!isUploading && (
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M13 10V3L4 14h7v7l9-11h-7z"
                ></path>
              </svg>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
