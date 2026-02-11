import React, { useEffect, useState } from "react";
import { FileTree } from "./FileTree";
import { CodeEditor } from "./CodeEditor";
import { X, Loader2, CheckCircle } from "lucide-react";
import axios from "axios";

export const CodeWorkspace = ({ progress, chatId }) => {
  const [treeData, setTreeData] = useState([]);
  const [openFiles, setOpenFiles] = useState([]); 
  const [activeFileId, setActiveFileId] = useState(null);

  function buildFileTree(paths) {
    const root = [];

    paths.forEach((fullPath) => {
      const parts = fullPath.split("/");
      let currentLevel = root;

      parts.forEach((part, index) => {
        let existing = currentLevel.find((item) => item.name === part);

        if (!existing) {
          const newItem = {
            id: crypto.randomUUID(),
            name: part, 
            type: index === parts.length - 1 ? "file" : "folder",
            isOpen: false,
            fullPath: parts.slice(0, index + 1).join("/"),
            children: [],
          };

          currentLevel.push(newItem);
          existing = newItem;
        }

        currentLevel = existing.children;
      });
    });

    return root;
  }

  useEffect(() => {
    function getFilePaths() {
      axios
        .get(`http://127.0.0.1:8000/files-tree/${chatId}`)
        .then((res) => {
          const tree = buildFileTree(res.data.paths);
          setTreeData(tree);
        })
        .catch((err) => console.error(err));
    }
    getFilePaths();
  }, [progress]);

  const toggleFolder = (id) => {
    const toggle = (items) =>
      items.map((item) => {
        if (item.id === id) {
          return { ...item, isOpen: !item.isOpen };
        }
        if (item.children) {
          return { ...item, children: toggle(item.children) };
        }
        return item;
      });

    setTreeData((prev) => toggle(prev));
  };

  const selectFile = (file) => {
    setActiveFileId(file.id);

    // If already opened, just activate
    if (openFiles.find((f) => f.id === file.id)) return;

    axios
      .get(`http://127.0.0.1:8000/file/${chatId}?file_path=${file.fullPath}`)
      .then((res) => {
        setOpenFiles((prev) => [
          ...prev,
          {
            id: file.id,
            file_name: res.data.file_name,
            content: res.data.content,
            language: res.data.language,
          },
        ]);
      });
  };

  const closeFile = (fileId) => {
    setOpenFiles((prev) => prev.filter((f) => f.id !== fileId));

    if (fileId === activeFileId) {
      const remaining = openFiles.filter((f) => f.id !== fileId);
      setActiveFileId(
        remaining.length ? remaining[remaining.length - 1].id : null,
      );
    }
  };

  if (progress.type === "progress" && progress.message !== "Done") {
    const isLastStep = progress.message === "Done";

    return (
      <div className="flex flex-col h-full bg-[#1e1e1e] items-center justify-center relative">
        {/* Background Grid Effect */}
        <div
          className="absolute inset-0 opacity-10 pointer-events-none"
          style={{
            backgroundImage: "radial-gradient(#333 1px, transparent 1px)",
            backgroundSize: "20px 20px",
          }}
        />

        <div className="bg-[#252526] border border-[#3e3e42] p-10 rounded-2xl shadow-2xl max-w-md w-full text-center transform transition-all animate-fade-in-up">
          {/* Icon Animation */}
          <div className="flex justify-center mb-6">
            <div
              className={`p-4 rounded-full ${isLastStep ? "bg-green-500/20" : "bg-[#007acc]/20"}`}
            >
              {isLastStep ? (
                <CheckCircle className="text-green-400 w-10 h-10" />
              ) : (
                <Loader2 className="text-[#007acc] w-10 h-10 animate-spin" />
              )}
            </div>
          </div>

          {/* Current Step Text (One at a time) */}
          <h2
            className={`text-xl font-bold mb-2 transition-colors duration-500 ${isLastStep ? "text-green-400" : "text-white"}`}
          >
            {progress.message}
          </h2>

          <p className="text-sm text-[#858585] mb-8">
            {isLastStep
              ? "Ready to view code"
              : "Please wait while we process your files..."}
          </p>

          {/* Single Progress Bar */}
          {/* <div className="w-full h-2 bg-[#1e1e1e] rounded-full overflow-hidden mb-4">
            <div
              className="h-full bg-linear-to-r from-[#007acc] to-[#00c6ff] transition-all duration-700 ease-out"
              style={{ width: `${progressPercent}%` }}
            />
          </div> */}

          {/* Step Counter */}
          {/* <div className="text-xs font-mono text-[#858585]">
            {currentStepIndex + 1} / {PROCESSING_STEPS.length}
          </div> */}
        </div>
      </div>
    );
  }

  // --- RENDER: EDITOR PHASE ---
  return (
    <div className="flex flex-col h-full bg-[#1e1e1e]">
      {/* Top Tab Bar */}
      <div className="bg-[#252526] border-b border-[#3e3e42] overflow-x-auto h-11.25">
        <div className="flex items-center min-w-max px-2">
          {openFiles.map((file) => (
            <div
              key={file.id}
              onClick={() => setActiveFileId(file.id)}
              className={`flex items-center px-3 py-1 mr-1 text-sm cursor-pointer
          ${
            activeFileId === file.id
              ? "bg-[#1e1e1e] text-white border-t border-l border-r border-[#3e3e42]"
              : "text-[#cccccc] hover:bg-[#2a2d2e]"
          }`}
            >
              <span className="mr-2 whitespace-nowrap">{file.file_name}</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  closeFile(file.id);
                }}
                className="hover:text-white"
              >
                <X size={12} />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Main Workspace Area */}
      <div className="flex flex-1 overflow-hidden">
        {/* Explorer Sidebar */}
        <div className="w-64 bg-[#252526] flex flex-col border-r border-[#3e3e42]">
          <div className="px-4 py-2 text-xs font-semibold text-[#bbbbbb] uppercase tracking-wide">
            Explorer
          </div>
          <div className="flex-1 overflow-y-auto">
            <FileTree
              data={treeData}
              activeFileId={activeFileId}
              onSelectFile={selectFile}
              onToggleFolder={toggleFolder}
            />
          </div>
        </div>

        {/* Editor Area */}
        <div className="flex-1 relative">
          <CodeEditor file={openFiles.find((f) => f.id === activeFileId)} />
        </div>
      </div>
    </div>
  );
};
