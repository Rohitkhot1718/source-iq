import React from 'react';
import { ChevronRight, ChevronDown, File, Folder, FolderOpen } from 'lucide-react';
import { clsx } from 'clsx';

const FileTreeItem = ({ item, level, activeFileId, onSelect, onToggle }) => {
  const paddingLeft = `${level * 12 + 12}px`;
  const isFolder = item.type === 'folder';
  const isActive = item.id === activeFileId;

  return (
    <div>
      <div
        className={clsx(
          'flex items-center py-1 cursor-pointer text-sm hover:bg-[#2a2d2e]',
          isActive && 'bg-[#37373d] text-white',
          !isActive && 'text-[#cccccc]'
        )}
        style={{ paddingLeft }}
        onClick={() => isFolder ? onToggle(item.id) : onSelect(item)}
      >
        {isFolder ? (
          <>
            {item.isOpen ? <ChevronDown size={14} className="mr-1" /> : <ChevronRight size={14} className="mr-1" />}
            {item.isOpen ? <FolderOpen size={16} className="mr-2 text-[#dcb67a]" /> : <Folder size={16} className="mr-2 text-[#dcb67a]" />}
          </>
        ) : (
          <>
            <span className="w-4.5 mr-2" />
            <File size={16} className="mr-2 text-[#9cdcfe]" />
          </>
        )}
        <span>{item.name}</span>
      </div>

      {isFolder && item.isOpen && item.children && (
        <div>
          {item.children.map(child => (
            <FileTreeItem
              key={child.id}
              item={child}
              level={level + 1}
              activeFileId={activeFileId}
              onSelect={onSelect}
              onToggle={onToggle}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export const FileTree = ({ data, activeFileId, onSelectFile, onToggleFolder }) => {
  return (
    <div className="text-[#cccccc] select-none">
      {data.map(item => (
        <FileTreeItem
          key={item.id}
          item={item}
          level={0}
          activeFileId={activeFileId}
          onSelect={onSelectFile}
          onToggle={onToggleFolder}
        />
      ))}
    </div>
  );
};