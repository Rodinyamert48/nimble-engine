'use client';

import { useState } from 'react';
import { useEditorStore } from '@/lib/store/editor-store';

interface TreeNode {
  id: string;
  name: string;
  active: boolean;
  children: TreeNode[];
  depth: number;
}

export default function HierarchyPanel() {
  const {
    activeScene, activeObjectId, setActiveObject, addObject,
    deleteObject, renameObject, toggleObjectActive,
  } = useEditorStore();
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');

  if (!activeScene) return (
    <div className="flex-1 flex items-center justify-center text-text-muted text-xs">
      Proje yok
    </div>
  );

  const buildTree = (): TreeNode[] => {
    return activeScene.rootObjects.map(id => buildNode(id, 0)).filter(Boolean) as TreeNode[];
  };

  const buildNode = (id: string, depth: number): TreeNode | null => {
    const obj = activeScene.objects[id];
    if (!obj) return null;
    return {
      id: obj.id,
      name: obj.name,
      active: obj.active,
      children: obj.children.map(cid => buildNode(cid, depth + 1)).filter(Boolean) as TreeNode[],
      depth,
    };
  };

  const toggleExpand = (id: string) => {
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const startRename = (id: string, currentName: string) => {
    setEditingId(id);
    setEditValue(currentName);
  };

  const commitRename = () => {
    if (editingId && editValue.trim()) {
      renameObject(editingId, editValue.trim());
    }
    setEditingId(null);
  };

  const renderNode = (node: TreeNode) => {
    const hasChildren = node.children.length > 0;
    const isExpanded = expandedIds.has(node.id);
    const isSelected = activeObjectId === node.id;

    return (
      <div key={node.id}>
        <div
          className={`flex items-center h-7 px-1 cursor-pointer group transition-colors ${
            isSelected ? 'bg-selection' : 'hover:bg-surface-hover'
          }`}
          style={{ paddingLeft: `${node.depth * 16 + 4}px` }}
          onClick={() => setActiveObject(node.id)}
          onDoubleClick={() => startRename(node.id, node.name)}
        >
          <button
            className={`w-4 h-4 flex items-center justify-center text-[10px] text-text-muted flex-shrink-0 cursor-pointer ${
              hasChildren ? 'hover:text-text-primary' : 'invisible'
            }`}
            onClick={(e) => { e.stopPropagation(); toggleExpand(node.id); }}
          >
            {hasChildren ? (isExpanded ? '▾' : '▸') : ''}
          </button>

          <span
            className={`ml-0.5 w-4 text-center text-[10px] flex-shrink-0 ${
              node.active ? 'text-success' : 'text-text-muted'
            }`}
            onClick={(e) => { e.stopPropagation(); toggleObjectActive(node.id); }}
            title={node.active ? 'Pasif yap' : 'Aktif yap'}
          >
            {node.active ? '◉' : '○'}
          </span>

          {editingId === node.id ? (
            <input
              autoFocus
              value={editValue}
              onChange={e => setEditValue(e.target.value)}
              onBlur={commitRename}
              onKeyDown={e => { if (e.key === 'Enter') commitRename(); if (e.key === 'Escape') setEditingId(null); }}
              className="flex-1 h-5 px-1 bg-input border border-accent rounded text-[11px] text-text-primary outline-none ml-1"
              onClick={e => e.stopPropagation()}
            />
          ) : (
            <span className="flex-1 text-[11px] text-text-primary truncate ml-1">
              {node.name}
            </span>
          )}

          <button
            className="w-5 h-5 flex items-center justify-center text-[10px] text-text-muted opacity-0 group-hover:opacity-100 hover:text-error cursor-pointer"
            onClick={(e) => { e.stopPropagation(); deleteObject(node.id); }}
            title="Sil"
          >
            ✕
          </button>
        </div>
        {isExpanded && hasChildren && (
          <div>
            {node.children.map(child => renderNode(child))}
          </div>
        )}
      </div>
    );
  };

  const tree = buildTree();

  return (
    <div className="flex flex-col h-full">
      <div className="h-8 flex items-center justify-between px-3 border-b border-border flex-shrink-0">
        <span className="text-[11px] font-medium text-text-secondary">Hiyerarşi</span>
        <button
          onClick={() => addObject('Yeni Nesne')}
          className="w-5 h-5 flex items-center justify-center rounded text-text-muted hover:text-text-primary hover:bg-surface-hover cursor-pointer text-sm"
          title="Nesne ekle"
        >
          +
        </button>
      </div>
      <div className="flex-1 overflow-y-auto py-1">
        {tree.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-2 text-text-muted text-[11px]">
            <div className="text-lg">◇</div>
            <div>Sahne boş</div>
            <button
              onClick={() => addObject('Kare')}
              className="text-accent text-[11px] hover:underline cursor-pointer"
            >
              + Nesne ekle
            </button>
          </div>
        ) : (
          tree.map(node => renderNode(node))
        )}
      </div>
    </div>
  );
}
