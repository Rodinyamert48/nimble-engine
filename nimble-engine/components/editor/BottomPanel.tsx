'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useEditorStore, type EditorTab } from '@/lib/store/editor-store';

export default function BottomPanel() {
  const { editorTab, setEditorTab, consoleMessages, activeScriptName, activeScriptId, scriptContent, updateAssetContent, project } = useEditorStore();

  const tabs = useMemo<{ id: EditorTab; label: string; icon: string }[]>(() => {
    const result: { id: EditorTab; label: string; icon: string }[] = [];
    if (!project || project.mode === 'code' || project.mode === 'hybrid') {
      result.push({ id: 'code', label: 'Kod Editörü', icon: '{ }' });
    }
    if (!project || project.mode === 'block' || project.mode === 'hybrid') {
      result.push({ id: 'block', label: 'Blok Editörü', icon: '⊡' });
    }
    result.push({ id: 'console', label: 'Konsol', icon: '▸' });
    return result;
  }, [project]);

  useEffect(() => {
    if (activeScriptId && scriptContent !== undefined) {
      const timeout = setTimeout(() => {
        updateAssetContent(activeScriptId, scriptContent);
      }, 500);
      return () => clearTimeout(timeout);
    }
  }, [scriptContent, activeScriptId, updateAssetContent]);

  useEffect(() => {
    if (project && tabs.length > 0 && !tabs.find(t => t.id === editorTab)) {
      setEditorTab(tabs[0].id);
    }
  }, [project?.mode, editorTab, project, setEditorTab, tabs]);

  return (
    <div className="flex flex-col h-full bg-panel">
      <div className="h-8 flex items-center border-b border-border flex-shrink-0 px-1">
        {tabs.map(tab => (
          <button key={tab.id} onClick={() => setEditorTab(tab.id)}
            className={`h-full px-3 text-[11px] font-medium transition-colors cursor-pointer border-b-2 flex items-center gap-1.5 ${
              editorTab === tab.id ? 'text-text-primary border-accent bg-surface' : 'text-text-muted border-transparent hover:text-text-secondary hover:bg-surface-hover'
            }`}>
            <span className="text-[10px] opacity-60">{tab.icon}</span>
            {tab.label}
            {tab.id === 'console' && consoleMessages.length > 0 && (
              <span className="ml-1 px-1.5 py-0 rounded-full bg-surface-hover text-[9px] text-text-muted">{consoleMessages.length}</span>
            )}
          </button>
        ))}
        {(editorTab === 'code' || editorTab === 'block') && activeScriptName && (
          <div className="ml-auto flex items-center gap-2 pr-2">
            <span className="text-[9px] text-text-muted uppercase tracking-wider">{editorTab === 'code' ? 'JS' : 'NB'}</span>
            <span className="text-[10px] text-accent font-mono">{activeScriptName}</span>
          </div>
        )}
      </div>
      <div className="flex-1 min-h-0">
        {editorTab === 'code' && <CodeEditorPanel />}
        {editorTab === 'block' && <BlockEditorLazy />}
        {editorTab === 'console' && <ConsolePanel />}
      </div>
    </div>
  );
}

function CodeEditorPanel() {
  return (
    <div className="h-full w-full flex flex-col">
      <div className="flex-1 min-h-0">
        <LazyMonaco />
      </div>
    </div>
  );
}

import dynamic from 'next/dynamic';
const LazyMonaco = dynamic(() => import('./CodeEditor'), { ssr: false });
const BlockEditorLazy = dynamic(() => import('./BlockEditor'), { ssr: false });

function ConsolePanel() {
  const { consoleMessages, clearConsole } = useEditorStore();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [consoleMessages]);

  return (
    <div className="flex flex-col h-full">
      <div className="h-7 flex items-center justify-between px-3 border-b border-border flex-shrink-0">
        <span className="text-[11px] font-medium text-text-secondary">Konsol — {consoleMessages.length}</span>
        <button onClick={clearConsole} className="text-[10px] text-text-muted hover:text-text-secondary cursor-pointer px-2 py-0.5 rounded hover:bg-surface-hover">Temizle</button>
      </div>
      <div ref={scrollRef} className="flex-1 overflow-y-auto font-mono text-[11px]">
        {consoleMessages.length === 0 ? (
          <div className="flex items-center justify-center h-full text-text-muted text-[11px]">Konsol çıktısı burada görünecek</div>
        ) : consoleMessages.map((msg, i) => (
          <div key={i} className={`flex items-start gap-2 px-3 py-1 border-b border-border/20 ${
            msg.type === 'log' ? 'text-text-secondary' : msg.type === 'warn' ? 'text-warning' : 'text-error'
          }`}>
            <span className="text-text-muted text-[10px] w-16 flex-shrink-0 font-mono">{msg.time}</span>
            <span className="w-3 flex-shrink-0 text-center text-[10px]">{msg.type === 'log' ? '›' : msg.type === 'warn' ? '⚠' : '✕'}</span>
            <span className="flex-1 break-all whitespace-pre-wrap">{msg.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
