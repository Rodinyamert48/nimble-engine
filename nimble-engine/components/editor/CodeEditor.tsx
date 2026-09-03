'use client';

import dynamic from 'next/dynamic';
import { useEditorStore } from '@/lib/store/editor-store';

const MonacoEditor = dynamic(() => import('@monaco-editor/react'), { ssr: false });

export default function CodeEditor() {
  const { scriptContent, setScriptContent } = useEditorStore();

  return (
    <div className="h-full w-full flex flex-col">
      <div className="h-7 flex items-center justify-between px-3 border-b border-border flex-shrink-0 bg-panel-header">
        <span className="text-[10px] text-text-muted">main.js</span>
        <span className="text-[10px] text-text-muted">JavaScript</span>
      </div>
      <div className="flex-1 min-h-0">
        <MonacoEditor
          language="javascript"
          value={scriptContent}
          onChange={(value) => setScriptContent(value || '')}
          theme="vs-dark"
          options={{
            fontSize: 12,
            fontFamily: 'var(--font-geist-mono), "Cascadia Code", Consolas, monospace',
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
            padding: { top: 8, bottom: 8 },
            lineNumbers: 'on',
            renderLineHighlight: 'line',
            automaticLayout: true,
            tabSize: 2,
            wordWrap: 'on',
            smoothScrolling: true,
            cursorBlinking: 'smooth',
            cursorSmoothCaretAnimation: 'on',
            bracketPairColorization: { enabled: true },
            suggest: { showKeywords: true, showSnippets: true },
            quickSuggestions: true,
            folding: true,
            formatOnPaste: true,
            formatOnType: true,
          }}
        />
      </div>
    </div>
  );
}
