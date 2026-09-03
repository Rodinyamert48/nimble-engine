'use client';

import { useRef, useEffect, useCallback, useState } from 'react';
import { useEditorStore } from '@/lib/store/editor-store';
import { NimbleEngine, type ScriptProperty } from '@/lib/engine/core';
import EditorToolbar from './EditorToolbar';
import HierarchyPanel from './HierarchyPanel';
import InspectorPanel from './InspectorPanel';
import BottomPanel from './BottomPanel';
import FileExplorer from './FileExplorer';
import { useResizable } from '@/lib/hooks/use-resizable';

export const engine = new NimbleEngine();

export default function EditorLayout() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const centerRef = useRef<HTMLDivElement>(null);
  const {
    activeScene, setActiveObject, isPlaying,
    scriptContent, blockScriptContent, panelVisibility,
    addConsoleMessage, setCameraZoomDisplay,
    project,
  } = useEditorStore();

  const hierarchy = useResizable({ initial: 200, min: 140, max: 400, direction: 'horizontal' });
  const inspector = useResizable({ initial: 240, min: 180, max: 500, direction: 'horizontal' });
  const bottomPanel = useResizable({ initial: 220, min: 60, max: 600, direction: 'vertical' });
  const projectBottom = useResizable({ initial: 280, min: 180, max: 600, direction: 'horizontal' });

  const [dragMode, setDragModeLocal] = useState<'select' | 'pan' | 'zoom'>('select');

  const handleCanvasClick = useCallback((e: React.MouseEvent) => {
    if (dragMode === 'select') engine.handleClick(e.clientX, e.clientY);
  }, [dragMode]);

  const handleCanvasWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      engine.zoom(-e.deltaY * 0.002);
      setCameraZoomDisplay(engine.scene?.cameraZoom ?? 1);
    } else {
      engine.panCamera(e.deltaX * 0.8, e.deltaY * 0.8);
    }
  }, [setCameraZoomDisplay]);

  const handleCanvasMouseDown = useCallback((e: React.MouseEvent) => {
    if (dragMode === 'pan' || e.button === 1) {
      e.preventDefault();
      const startX = e.clientX, startY = e.clientY;
      const camStart = { ...engine.scene!.cameraPosition };
      const onMove = (ev: MouseEvent) => { engine.scene!.cameraPosition = { x: camStart.x - (ev.clientX - startX), y: camStart.y - (ev.clientY - startY) }; };
      const onUp = () => { document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp); };
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
    } else if (dragMode === 'zoom') {
      e.preventDefault();
      const startY = e.clientY;
      const onMove = (ev: MouseEvent) => { engine.zoom((startY - ev.clientY) * 0.008); setCameraZoomDisplay(engine.scene?.cameraZoom ?? 1); };
      const onUp = () => { document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp); };
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
    }
  }, [dragMode, setCameraZoomDisplay]);

  useEffect(() => {
    if (!canvasRef.current) return;
    engine.attach(canvasRef.current);
    engine.setSelectionCallback((id) => { setActiveObject(id); engine.setSelectedObject(id); });
    engine.setLogCallback((type, msg) => addConsoleMessage(type, msg));
    const handleResize = () => engine.resize();
    window.addEventListener('resize', handleResize);
    const ro = new ResizeObserver(() => engine.resize());
    if (centerRef.current) ro.observe(centerRef.current);
    return () => { window.removeEventListener('resize', handleResize); ro.disconnect(); engine.detach(); };
  }, [setActiveObject, addConsoleMessage]);

  useEffect(() => {
    if (activeScene) { engine.loadScene(activeScene); engine.resize(); if (!engine.isRunning) engine.start(); }
  }, [activeScene]);

  useEffect(() => {
    if (isPlaying) {
      const boundScripts = collectBoundScripts(project);
      const scriptContents = new Map<string, string>();
      const assetProperties = new Map<string, ScriptProperty[]>();
      for (const [id, data] of boundScripts) {
        scriptContents.set(id, data.content);
        if (data.properties.length > 0) {
          assetProperties.set(id, data.properties);
        }
      }
      engine.enterPlayMode(scriptContent, blockScriptContent, scriptContents, assetProperties);
      addConsoleMessage('log', '▶ Oyun başlatıldı');
    } else {
      engine.exitPlayMode();
      if (activeScene) addConsoleMessage('log', '⏹ Oyun durduruldu');
    }
  }, [isPlaying, activeScene, addConsoleMessage, blockScriptContent, project, scriptContent]);

  useEffect(() => { engine.resize(); }, [bottomPanel.size, hierarchy.size, inspector.size, projectBottom.size]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.target instanceof HTMLElement && e.target.contentEditable === 'true') return;
      const state = useEditorStore.getState();
      if (e.key === 'Delete' && state.activeObjectId) state.deleteObject(state.activeObjectId);
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) { e.preventDefault(); state.undo(); }
      if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) { e.preventDefault(); state.redo(); }
      if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); state.saveProject(); }
      if (e.key === 'q' || e.key === 'Q') setDragModeLocal('select');
      if (e.key === 'h' || e.key === 'H') setDragModeLocal('pan');
      if (e.key === 'z' && !e.ctrlKey && !e.metaKey) setDragModeLocal('zoom');
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const cursorClass = dragMode === 'pan' ? 'cursor-grab' : dragMode === 'zoom' ? 'cursor-zoom-in' : 'cursor-crosshair';

  return (
    <div className="h-screen w-screen flex flex-col bg-background overflow-hidden select-none">
      <EditorToolbar />
      <div className="flex-1 flex min-h-0">
        {panelVisibility.hierarchy && (
          <>
            <div className="flex-shrink-0 bg-panel flex flex-col overflow-hidden" style={{ width: hierarchy.size }}>
              <HierarchyPanel />
            </div>
            <div className="w-[3px] flex-shrink-0 bg-border hover:bg-accent cursor-col-resize active:bg-accent transition-colors" onMouseDown={hierarchy.onMouseDown} />
          </>
        )}

        <div ref={centerRef} className="flex-1 flex flex-col min-w-0">
          <div className="flex-1 flex min-h-0">
            <div className="flex-1 relative bg-[#0d0d0d] overflow-hidden">
              <canvas ref={canvasRef} className={`w-full h-full ${cursorClass}`}
                onClick={handleCanvasClick} onWheel={handleCanvasWheel} onMouseDown={handleCanvasMouseDown} />
              <div className="absolute top-2 left-2 text-[10px] text-text-muted bg-black/60 backdrop-blur-sm px-2.5 py-1 rounded flex items-center gap-3">
                <span className="text-text-secondary font-medium">{activeScene?.name || 'Sahne'}</span>
                <span className="text-border">|</span>
                <span>{activeScene?.objects ? Object.keys(activeScene.objects).length : 0} nesne</span>
                {isPlaying && <><span className="text-border">|</span><span className="text-success flex items-center gap-1"><span className="inline-block w-1.5 h-1.5 rounded-full bg-success animate-pulse" />Çalışıyor</span></>}
              </div>
              <div className="absolute top-2 right-2 flex gap-1.5">
                {[{ mode: 'select' as const, icon: '↖', tip: 'Seç (Q)' }, { mode: 'pan' as const, icon: '✥', tip: 'Kaydır (H)' }, { mode: 'zoom' as const, icon: '⊕', tip: 'Yakınlaştır (Z)' }].map(m => (
                  <button key={m.mode} onClick={() => setDragModeLocal(m.mode)} title={m.tip}
                    className={`w-7 h-7 rounded flex items-center justify-center text-[11px] transition-colors ${dragMode === m.mode ? 'bg-accent text-white' : 'bg-black/50 text-text-muted hover:text-text-primary'}`}>{m.icon}</button>
                ))}
              </div>
              {activeScene && <div className="absolute bottom-2 left-2 text-[9px] text-text-muted/50 bg-black/40 px-2 py-0.5 rounded font-mono">Sol: Seç | Orta: Kaydır | Ctrl+Scroll: Yakınlaştır</div>}
            </div>
          </div>

          {panelVisibility.bottom && (
            <>
              <div className="h-[3px] flex-shrink-0 bg-border hover:bg-accent active:bg-accent cursor-row-resize transition-colors" onMouseDown={bottomPanel.onMouseDown} />
              <div className="flex-shrink-0 bg-panel overflow-hidden flex" style={{ height: bottomPanel.size }}>
                {panelVisibility.project && (
                  <>
                    <div className="h-full overflow-hidden" style={{ width: projectBottom.size }}>
                      <FileExplorer />
                    </div>
                    <div className="w-[3px] flex-shrink-0 bg-border hover:bg-accent active:bg-accent cursor-col-resize transition-colors" onMouseDown={projectBottom.onMouseDown} />
                  </>
                )}
                <div className="flex-1 min-w-0">
                  <BottomPanel />
                </div>
              </div>
            </>
          )}
        </div>

        {panelVisibility.inspector && (
          <>
            <div className="w-[3px] flex-shrink-0 bg-border hover:bg-accent active:bg-accent cursor-col-resize transition-colors" onMouseDown={inspector.onMouseDown} />
            <div className="flex-shrink-0 bg-panel flex flex-col overflow-hidden" style={{ width: inspector.size }}>
              <InspectorPanel />
            </div>
          </>
        )}
      </div>
    </div>
  );
}

interface BoundScriptData {
  content: string;
  properties: ScriptProperty[];
}

function collectBoundScripts(project: ReturnType<typeof useEditorStore.getState>['project']): Map<string, BoundScriptData> {
  const scripts = new Map<string, BoundScriptData>();
  if (!project) return scripts;
  for (const asset of Object.values(project.assets)) {
    if (asset.type === 'js' && asset.content) {
      scripts.set(asset.id, { 
        content: asset.content, 
        properties: asset.scriptProperties || [] 
      });
    }
  }
  return scripts;
}
