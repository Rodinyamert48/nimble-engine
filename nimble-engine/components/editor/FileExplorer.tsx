'use client';

import { useState, useRef, useEffect } from 'react';
import { useEditorStore } from '@/lib/store/editor-store';
import type { AssetFolder, AssetType } from '@/lib/engine/types';

const FILE_ICONS: Record<string, { icon: string; color: string; ext?: string }> = {
  folder: { icon: '📁', color: '#f59e0b' },
  js: { icon: 'JS', color: '#f59e0b', ext: '.js' },
  nimble: { icon: 'NB', color: '#7c3aed', ext: '.nimble' },
  sprite: { icon: '🖼', color: '#22c55e' },
  scene: { icon: '🎬', color: '#3b82f6' },
};

interface ContextMenu { x: number; y: number; type: 'file' | 'folder' | 'empty'; targetId?: string; }

export default function FileExplorer() {
  const { project, openScript, createAsset, deleteAsset, renameAsset } = useEditorStore();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set());
  const [contextMenu, setContextMenu] = useState<ContextMenu | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const renameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (renamingId && renameRef.current) {
      requestAnimationFrame(() => {
        renameRef.current?.focus();
        renameRef.current?.select();
      });
    }
  }, [renamingId]);

  useEffect(() => {
    const handler = () => setContextMenu(null);
    document.addEventListener('click', handler);
    return () => document.removeEventListener('click', handler);
  }, []);

  if (!project) return <div className="flex items-center justify-center h-full text-text-muted text-[11px]">Proje yok</div>;

  const toggleFolder = (id: string) => {
    setExpandedFolders(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const handleContextMenu = (e: React.MouseEvent, type: 'file' | 'folder' | 'empty', targetId?: string) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({ x: e.clientX, y: e.clientY, type, targetId });
  };

  const handleDoubleClick = (asset: AssetFolder) => {
    if (asset.type === 'folder') {
      setCurrentFolderId(asset.id);
    } else if (asset.type === 'js' || asset.type === 'nimble') {
      openScript(asset.id);
    }
  };

  const startRename = (id: string, currentName: string) => {
    setRenamingId(id);
    setRenameValue(currentName);
    setContextMenu(null);
  };

  const commitRename = () => {
    if (renamingId && renameValue.trim()) {
      renameAsset(renamingId, renameValue.trim());
    }
    setRenamingId(null);
  };

  const handleNewFile = (type: AssetType, parentId: string | null) => {
    const defaultName = type === 'folder' ? 'Yeni Klasör' : type === 'js' ? 'YeniScript.js' : type === 'nimble' ? 'YeniBlok.nimble' : type === 'sprite' ? 'YeniSprite' : 'YeniSahne.scene';
    const id = createAsset(defaultName, type, parentId);
    if (id) {
      startRename(id, defaultName);
      if (type === 'folder' && parentId) setExpandedFolders(prev => new Set([...prev, parentId]));
    }
    setContextMenu(null);
  };

  const getBreadcrumbs = (): { id: string | null; name: string }[] => {
    const crumbs: { id: string | null; name: string }[] = [{ id: null, name: 'Proje' }];
    let current = currentFolderId;
    while (current) {
      const asset = project.assets[current];
      if (!asset) break;
      crumbs.splice(1, 0, { id: asset.id, name: asset.name });
      current = asset.parentId;
    }
    return crumbs;
  };

  const getCurrentChildren = (): AssetFolder[] => {
    if (!currentFolderId) {
      return project.rootAssetIds.map(id => project.assets[id]).filter(Boolean) as AssetFolder[];
    }
    const folder = project.assets[currentFolderId];
    if (!folder) return [];
    return folder.children.map(id => project.assets[id]).filter(Boolean) as AssetFolder[];
  };

  const renderTreeItem = (asset: AssetFolder, depth: number) => {
    const isFolder = asset.type === 'folder';
    const isExpanded = expandedFolders.has(asset.id);
    const isSelected = selectedId === asset.id;
    const iconInfo = FILE_ICONS[asset.type] || FILE_ICONS.folder;

    return (
      <div key={asset.id}>
        <div
          className={`flex items-center h-7 px-1 cursor-pointer group transition-colors ${
            isSelected ? 'bg-selection' : 'hover:bg-surface-hover'
          }`}
          style={{ paddingLeft: `${depth * 16 + 4}px` }}
          onClick={() => setSelectedId(asset.id)}
          onDoubleClick={() => handleDoubleClick(asset)}
          onContextMenu={(e) => handleContextMenu(e, isFolder ? 'folder' : 'file', asset.id)}
        >
          {isFolder ? (
            <button
              className="w-4 h-4 flex items-center justify-center text-[9px] text-text-muted flex-shrink-0 cursor-pointer"
              onClick={(e) => { e.stopPropagation(); toggleFolder(asset.id); }}
            >
              {isExpanded ? '▾' : '▸'}
            </button>
          ) : <span className="w-4" />}

          <span className="text-[10px] mr-1.5 flex-shrink-0" style={{ color: iconInfo.color, fontFamily: 'monospace', fontWeight: 600, fontSize: '9px' }}>
            {iconInfo.icon}
          </span>

          {renamingId === asset.id ? (
            <input
              ref={renameRef}
              value={renameValue}
              onChange={e => setRenameValue(e.target.value)}
              onBlur={commitRename}
              onKeyDown={e => { if (e.key === 'Enter') commitRename(); if (e.key === 'Escape') setRenamingId(null); }}
              className="flex-1 h-5 px-1 bg-input border border-accent rounded text-[11px] text-text-primary outline-none"
              onClick={e => e.stopPropagation()}
            />
          ) : (
            <span className="flex-1 text-[11px] text-text-primary truncate">{asset.name}</span>
          )}
        </div>
        {isFolder && isExpanded && asset.children.map(childId => {
          const child = project.assets[childId];
          return child ? renderTreeItem(child, depth + 1) : null;
        })}
      </div>
    );
  };

  const currentParent = currentFolderId;

  return (
    <div className="flex flex-col h-full bg-panel relative">
      <div className="h-8 flex items-center justify-between px-3 border-b border-border flex-shrink-0">
        <span className="text-[11px] font-medium text-text-secondary">Proje</span>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setViewMode('grid')}
            className={`w-5 h-5 flex items-center justify-center rounded text-[10px] cursor-pointer ${viewMode === 'grid' ? 'bg-surface-hover text-text-primary' : 'text-text-muted'}`}
          >
            ▦
          </button>
          <button
            onClick={() => setViewMode('list')}
            className={`w-5 h-5 flex items-center justify-center rounded text-[10px] cursor-pointer ${viewMode === 'list' ? 'bg-surface-hover text-text-primary' : 'text-text-muted'}`}
          >
            ☰
          </button>
        </div>
      </div>

      {viewMode === 'grid' && (
        <div className="h-7 flex items-center gap-0.5 px-2 border-b border-border flex-shrink-0 overflow-x-auto">
          {getBreadcrumbs().map((crumb, i) => (
            <div key={i} className="flex items-center gap-0.5 flex-shrink-0">
              {i > 0 && <span className="text-[9px] text-text-muted">/</span>}
              <button
                onClick={() => setCurrentFolderId(crumb.id)}
                className={`text-[10px] px-1.5 py-0.5 rounded cursor-pointer ${
                  crumb.id === currentFolderId ? 'text-text-primary bg-surface-hover' : 'text-text-muted hover:text-text-secondary hover:bg-surface-hover'
                }`}
              >
                {crumb.name}
              </button>
            </div>
          ))}
        </div>
      )}

      {viewMode === 'list' ? (
        <div className="flex-1 overflow-y-auto py-1" onContextMenu={(e) => handleContextMenu(e, 'empty')}>
          {project.rootAssetIds.map(id => project.assets[id]).filter(Boolean).map(asset => renderTreeItem(asset as AssetFolder, 0))}
        </div>
      ) : (
        <div
          className="flex-1 overflow-y-auto p-2 grid grid-cols-4 gap-2 content-start"
          onContextMenu={(e) => handleContextMenu(e, 'empty')}
        >
          {getCurrentChildren().map(asset => {
            const iconInfo = FILE_ICONS[asset.type] || FILE_ICONS.folder;
            const isSelected = selectedId === asset.id;
            return (
              <div
                key={asset.id}
                className={`flex flex-col items-center gap-1 p-2 rounded cursor-pointer transition-colors ${
                  isSelected ? 'bg-selection' : 'hover:bg-surface-hover'
                }`}
                onClick={() => setSelectedId(asset.id)}
                onDoubleClick={() => handleDoubleClick(asset)}
                onContextMenu={(e) => handleContextMenu(e, asset.type === 'folder' ? 'folder' : 'file', asset.id)}
              >
                <div
                  className="w-12 h-12 rounded flex items-center justify-center text-lg font-bold border border-border/50"
                  style={{ background: iconInfo.color + '15', color: iconInfo.color }}
                >
                  {asset.type === 'folder' ? '📁' : asset.type === 'js' ? '{ }' : asset.type === 'nimble' ? '⊡' : asset.type === 'scene' ? '🎬' : '🖼'}
                </div>
                {renamingId === asset.id ? (
                  <input
                    ref={renameRef}
                    value={renameValue}
                    onChange={e => setRenameValue(e.target.value)}
                    onBlur={commitRename}
                    onKeyDown={e => { if (e.key === 'Enter') commitRename(); if (e.key === 'Escape') setRenamingId(null); }}
                    className="w-full h-5 px-1 bg-input border border-accent rounded text-[10px] text-text-primary outline-none text-center"
                    onClick={e => e.stopPropagation()}
                  />
                ) : (
                  <span className="text-[9px] text-text-secondary text-center w-full truncate">{asset.name}</span>
                )}
              </div>
            );
          })}
          {getCurrentChildren().length === 0 && (
            <div className="col-span-4 flex items-center justify-center h-20 text-text-muted text-[11px]">
              Bu klasör boş
            </div>
          )}
        </div>
      )}

      <div className="h-7 flex items-center justify-between px-2 border-t border-border flex-shrink-0">
        <div className="flex gap-1">
          <button
            onClick={() => handleNewFile('js', currentParent)}
            className="h-5 px-1.5 rounded text-[9px] bg-surface hover:bg-surface-hover text-text-muted cursor-pointer"
            title="JavaScript dosyası"
          >
            + JS
          </button>
          <button
            onClick={() => handleNewFile('nimble', currentParent)}
            className="h-5 px-1.5 rounded text-[9px] bg-surface hover:bg-surface-hover text-text-muted cursor-pointer"
            title="Blok dosyası"
          >
            + NB
          </button>
          <button
            onClick={() => handleNewFile('folder', currentParent)}
            className="h-5 px-1.5 rounded text-[9px] bg-surface hover:bg-surface-hover text-text-muted cursor-pointer"
            title="Klasör"
          >
            + 📁
          </button>
          <button
            onClick={() => handleNewFile('sprite', currentParent)}
            className="h-5 px-1.5 rounded text-[9px] bg-surface hover:bg-surface-hover text-text-muted cursor-pointer"
            title="Sprite"
          >
            + 🖼
          </button>
        </div>
        {selectedId && (
          <button
            onClick={() => { deleteAsset(selectedId); setSelectedId(null); }}
            className="h-5 px-1.5 rounded text-[9px] text-error/70 hover:bg-error/10 cursor-pointer"
          >
            Sil
          </button>
        )}
      </div>

      {contextMenu && (
        <div
          className="fixed z-50 bg-panel border border-border rounded shadow-xl py-1 min-w-[160px]"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(e) => e.stopPropagation()}
        >
          {contextMenu.type === 'empty' ? (
            <>
              <MenuItem label="JavaScript Dosyası" onClick={() => handleNewFile('js', currentParent)} />
              <MenuItem label="Blok Dosyası (.nimble)" onClick={() => handleNewFile('nimble', currentParent)} />
              <MenuItem label="Klasör" onClick={() => handleNewFile('folder', currentParent)} />
              <MenuItem label="Sprite" onClick={() => handleNewFile('sprite', currentParent)} />
              <MenuItem label="Sahne" onClick={() => handleNewFile('scene', currentParent)} />
            </>
          ) : (
            <>
              <MenuItem label="Yeniden Adlandır" onClick={() => { if (contextMenu.targetId) startRename(contextMenu.targetId, project.assets[contextMenu.targetId]?.name || ''); }} />
              <MenuItem label="Sil" danger onClick={() => { if (contextMenu.targetId) { deleteAsset(contextMenu.targetId); setSelectedId(null); } }} />
              {contextMenu.targetId && project.assets[contextMenu.targetId]?.type === 'folder' && (
                <>
                  <div className="h-px bg-border my-1 mx-2" />
                  <MenuItem label="Yeni JS Dosyası" onClick={() => handleNewFile('js', contextMenu.targetId || null)} />
                  <MenuItem label="Yeni Blok Dosyası" onClick={() => handleNewFile('nimble', contextMenu.targetId || null)} />
                  <MenuItem label="Yeni Klasör" onClick={() => handleNewFile('folder', contextMenu.targetId || null)} />
                </>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function MenuItem({ label, onClick, danger }: { label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      className={`w-full text-left px-3 py-1.5 text-[11px] cursor-pointer ${
        danger ? 'text-error hover:bg-error/10' : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary'
      }`}
      onClick={(e) => { e.stopPropagation(); onClick(); }}
    >
      {label}
    </button>
  );
}
