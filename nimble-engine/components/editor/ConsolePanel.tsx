'use client';

import { useEffect, useRef } from 'react';
import { useEditorStore } from '@/lib/store/editor-store';

export default function ConsolePanel() {
  const { consoleMessages, clearConsole } = useEditorStore();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [consoleMessages]);

  const typeStyles = {
    log: { color: 'text-text-secondary', icon: '›', bg: '' },
    warn: { color: 'text-warning', icon: '⚠', bg: 'bg-warning/5' },
    error: { color: 'text-error', icon: '✕', bg: 'bg-error/5' },
  };

  return (
    <div className="flex flex-col h-full">
      <div className="h-8 flex items-center justify-between px-3 border-b border-border flex-shrink-0">
        <span className="text-[11px] font-medium text-text-secondary">
          Konsol — {consoleMessages.length} mesaj
        </span>
        <button
          onClick={clearConsole}
          className="text-[10px] text-text-muted hover:text-text-secondary cursor-pointer px-2 py-0.5 rounded hover:bg-surface-hover"
        >
          Temizle
        </button>
      </div>
      <div ref={scrollRef} className="flex-1 overflow-y-auto font-mono text-[11px]">
        {consoleMessages.length === 0 ? (
          <div className="flex items-center justify-center h-full text-text-muted text-[11px]">
            Konsol çıktısı burada görünecek
          </div>
        ) : (
          consoleMessages.map((msg, i) => {
            const style = typeStyles[msg.type];
            return (
              <div
                key={i}
                className={`flex items-start gap-2 px-3 py-1 border-b border-border/20 ${style.color} ${style.bg}`}
              >
                <span className="text-text-muted text-[10px] w-16 flex-shrink-0 font-mono">{msg.time}</span>
                <span className="w-3 flex-shrink-0 text-center text-[10px]">{style.icon}</span>
                <span className="flex-1 break-all whitespace-pre-wrap">{msg.text}</span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
