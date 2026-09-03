'use client';

import { useRouter } from 'next/navigation';
import { useEditorStore } from '@/lib/store/editor-store';
import MenuBar, { type MenuItem } from './MenuBar';

export default function EditorToolbar() {
  const router = useRouter();
  const {
    project, isPlaying, setIsPlaying, clearConsole,
    saveProject, loadProject, exportProject, togglePanel, panelVisibility,
    undo, redo, undoStack, redoStack, addObject, setDragMode, dragMode,
    setEditorTab, deleteObject, activeObjectId, duplicateObject,
    updateSceneBackground,
  } = useEditorStore();

  const menus: Record<string, MenuItem[]> = {
    Dosya: [
      { label: 'Yeni Proje', shortcut: 'Ctrl+N', action: () => { router.push('/'); } },
      { label: 'Proje Aç', shortcut: 'Ctrl+O', action: () => loadProject() },
      { divider: true },
      { label: 'Kaydet', shortcut: 'Ctrl+S', action: saveProject },
      { label: 'Dışa Aktar (.nimble)', action: exportProject },
      { divider: true },
      { label: 'Arka Plan Rengi...', action: () => {
        const input = document.createElement('input');
        input.type = 'color';
        input.value = useEditorStore.getState().activeScene?.backgroundColor || '#1a1a2e';
        input.addEventListener('input', (e) => {
          updateSceneBackground((e.target as HTMLInputElement).value);
        });
        input.click();
      }},
    ],
    Düzenle: [
      { label: 'Geri Al', shortcut: 'Ctrl+Z', action: undo, disabled: undoStack.length === 0 },
      { label: 'İleri Al', shortcut: 'Ctrl+Y', action: redo, disabled: redoStack.length === 0 },
      { divider: true },
      { label: 'Kopyala', shortcut: 'Ctrl+C', action: () => { if (activeObjectId) duplicateObject(activeObjectId); }, disabled: !activeObjectId },
      { divider: true },
      { label: 'Nesneyi Sil', shortcut: 'Delete', action: () => { if (activeObjectId) deleteObject(activeObjectId); }, disabled: !activeObjectId },
    ],
    Görünüm: [
      { label: 'Hiyerarşi', checked: panelVisibility.hierarchy, action: () => togglePanel('hierarchy') },
      { label: 'Denetçi', checked: panelVisibility.inspector, action: () => togglePanel('inspector') },
      { label: 'Alt Panel', checked: panelVisibility.bottom, action: () => togglePanel('bottom') },
      { label: 'Proje Penceresi', checked: panelVisibility.project, action: () => togglePanel('project') },
      { divider: true },
      { label: 'Seçim Aracı', shortcut: 'Q', action: () => setDragMode('select'), checked: dragMode === 'select' },
      { label: 'Kaydırma', shortcut: 'H', action: () => setDragMode('pan'), checked: dragMode === 'pan' },
      { label: 'Yakınlaştırma', shortcut: 'Z', action: () => setDragMode('zoom'), checked: dragMode === 'zoom' },
      { divider: true },
      ...((!project || project.mode === 'code') ? [{ label: 'Kod Editörü', action: () => setEditorTab('code') }] : []),
      ...((!project || project.mode === 'block') ? [{ label: 'Blok Editörü', action: () => setEditorTab('block') }] : []),
      { label: 'Konsol', action: () => setEditorTab('console') },
      { divider: true },
      { label: 'Konsolu Temizle', action: clearConsole },
    ],
    Oluştur: [
      { label: 'Kare', action: () => addObject('Kare') },
      { label: 'Daire', action: () => addObject('Daire') },
      { label: 'Metin', action: () => addObject('Metin') },
      { divider: true },
      { label: 'Oyuncu', action: () => addObject('Oyuncu') },
      { label: 'Düşman', action: () => addObject('Düşman') },
      { label: 'Engel', action: () => addObject('Engel') },
      { divider: true },
      { label: 'Kamera', action: () => addObject('Kamera') },
      { label: 'Işık', action: () => addObject('Işık') },
      { label: 'Boş Nesne', action: () => addObject('Boş Nesne') },
    ],
  };

  return (
    <div className="h-9 flex-shrink-0 bg-panel-header border-b border-border flex items-center px-2 gap-1 text-xs">
      <div className="flex items-center gap-1 px-2 text-text-primary font-semibold mr-2">
        <span className="text-accent">◆</span>
        Nimble
      </div>

      <MenuBar menus={menus} />

      <div className="w-px h-4 bg-border mx-1.5" />

      <button
        onClick={() => {
          setIsPlaying(!isPlaying);
        }}
        className={`h-7 px-3 rounded text-[11px] font-medium cursor-pointer transition-colors flex items-center gap-1.5 ${
          isPlaying
            ? 'bg-error/20 text-error hover:bg-error/30'
            : 'bg-success/20 text-success hover:bg-success/30'
        }`}
      >
        {isPlaying ? '⏹ Durdur' : '▶ Çalıştır'}
      </button>

      <div className="flex-1" />

      <div className="text-text-muted text-[10px] flex items-center gap-2">
        {project?.mode === 'code' && <span className="px-1.5 py-0.5 rounded bg-surface text-text-secondary text-[9px]">Kod</span>}
        {project?.mode === 'block' && <span className="px-1.5 py-0.5 rounded bg-surface text-text-secondary text-[9px]">Blok</span>}
        {project?.mode === 'hybrid' && <span className="px-1.5 py-0.5 rounded bg-accent/20 text-accent text-[9px] font-medium">Hibrit</span>}
        <span>{project?.name || 'Proje yok'}</span>
      </div>
    </div>
  );
}
