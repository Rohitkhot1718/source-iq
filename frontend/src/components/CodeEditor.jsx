import React from 'react';
import Editor from '@monaco-editor/react';

/* ---------- LANGUAGE DETECTOR ---------- */
function getLanguage(file) {
  if (!file) return "plaintext";

  // 1. Detect by extension
  if (file.file_name) {
    const ext = file.file_name.split(".").pop().toLowerCase();

    const map = {
      js: "javascript",
      ts: "typescript",
      py: "python",
      java: "java",
      cpp: "cpp",
      c: "c",
      html: "html",
      css: "css",
      json: "json",
      md: "markdown",
      yml: "yaml",
      yaml: "yaml",
      sh: "shell",
      go: "go",
      rs: "rust",
      php: "php",
      rb: "ruby",
      sql: "sql",
      txt: "plaintext"
    };

    if (map[ext]) return map[ext];
  }

  // 2. Detect by content-type
  if (file.content_type) {
    if (file.content_type.includes("javascript")) return "javascript";
    if (file.content_type.includes("json")) return "json";
    if (file.content_type.includes("python")) return "python";
    if (file.content_type.includes("html")) return "html";
    if (file.content_type.includes("css")) return "css";
  }

  // 3. Fallback
  return "plaintext";
}

/* ---------- EDITOR COMPONENT ---------- */
export const CodeEditor = ({ file }) => {
  if (!file) {
    return (
      <div className="h-full flex items-center justify-center text-[#858585] bg-[#1e1e1e]">
        <div className="text-center">
          <p>Select a file to view its content</p>
        </div>
      </div>
    );
  }

  const language = getLanguage(file);

  return (
    <Editor
      height="100%"
      language={language}
      theme="vs-dark"
      value={file.content}
      options={{
        readOnly: true,
        minimap: { enabled: false },
        fontSize: 14,
        lineNumbers: "on",
        scrollBeyondLastLine: false,
        automaticLayout: true,
      }}
    />
  );
};
