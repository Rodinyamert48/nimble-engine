import { create } from 'zustand';
import type { Project, Scene, GameObject, ProjectMode, AssetFolder, AssetType, ScriptBinding } from '@/lib/engine/types';
import { createDefaultProject, createGameObject } from '@/lib/engine/types';
import type { Node, Edge } from '@xyflow/react';

export type EditorTab = 'code' | 'block' | 'console';

interface ConsoleMessage { type: 'log' | 'warn' | 'error'; text: string; time: string; }
interface PanelVisibility { hierarchy: boolean; inspector: boolean; bottom: boolean; project: boolean; }
interface HistoryEntry { scene: Scene; objects: Record<string, GameObject>; rootObjects: string[]; }

interface EditorState {
  project: Project | null;
  activeObjectId: string | null;
  activeScene: Scene | null;
  editorTab: EditorTab;
  consoleMessages: ConsoleMessage[];
  isPlaying: boolean;
  showNewProjectModal: boolean;
  scriptContent: string;
  activeScriptId: string | null;
  activeScriptName: string;
  blockScriptContent: string;
  panelVisibility: PanelVisibility;
  undoStack: HistoryEntry[];
  redoStack: HistoryEntry[];
  dragMode: 'select' | 'pan' | 'zoom';
  cameraZoomDisplay: number;

  activeBlockNodes: Node[];
  activeBlockEdges: Edge[];

  createProject: (name: string, mode: ProjectMode) => void;
  saveProject: () => void;
  loadProject: () => boolean;
  exportProject: () => void;
  setScene: (sceneId: string) => void;
  setActiveObject: (id: string | null) => void;
  addObject: (name: string, parentId?: string | null) => void;
  deleteObject: (id: string) => void;
  duplicateObject: (id: string) => void;
  renameObject: (id: string, name: string) => void;
  toggleObjectActive: (id: string) => void;
  updateObjectTransform: (id: string, field: 'position' | 'rotation' | 'scale', value: unknown) => void;
  updateComponentProperty: (objectId: string, componentType: string, prop: string, value: unknown) => void;
  attachScript: (objectId: string, scriptId: string, scriptType: 'js' | 'nimble') => void;
  detachScript: (objectId: string, scriptId: string) => void;
  setEditorTab: (tab: EditorTab) => void;
  setScriptContent: (content: string) => void;
  setBlockScriptContent: (content: string) => void;
  openScript: (assetId: string) => void;
  addConsoleMessage: (type: 'log' | 'warn' | 'error', text: string) => void;
  clearConsole: () => void;
  setIsPlaying: (playing: boolean) => void;
  setShowNewProjectModal: (show: boolean) => void;
  updateSceneBackground: (color: string) => void;
  togglePanel: (panel: keyof PanelVisibility) => void;
  undo: () => void;
  redo: () => void;
  pushHistory: () => void;
  setDragMode: (mode: 'select' | 'pan' | 'zoom') => void;
  setCameraZoomDisplay: (z: number) => void;
  setBlockNodes: (nodes: Node[]) => void;
  setBlockEdges: (edges: Edge[]) => void;
  saveBlockGraphToAsset: () => void;

  createAsset: (name: string, type: AssetType, parentId: string | null, content?: string) => string;
  deleteAsset: (id: string) => void;
  renameAsset: (id: string, newName: string) => void;
  updateAssetContent: (id: string, content: string) => void;
}

export const useEditorStore = create<EditorState>((set, get) => ({
  project: null, activeObjectId: null, activeScene: null, editorTab: 'code',
  consoleMessages: [], isPlaying: false, showNewProjectModal: false,
  scriptContent: '', activeScriptId: null, activeScriptName: 'main.js',
  blockScriptContent: '',
  panelVisibility: { hierarchy: true, inspector: true, bottom: true, project: true },
  undoStack: [], redoStack: [], dragMode: 'select', cameraZoomDisplay: 100,
  activeBlockNodes: [], activeBlockEdges: [],

  createProject: (name, mode) => {
    const project = createDefaultProject(name, mode);
    const mainJs = Object.values(project.assets).find(a => a.type === 'js');
    set({
      project, activeScene: project.scenes[0], showNewProjectModal: false,
      scriptContent: mainJs?.content ?? '', activeScriptId: mainJs?.id ?? null,
      activeScriptName: mainJs?.name ?? 'main.js',
      undoStack: [], redoStack: [], consoleMessages: [],
      activeBlockNodes: [], activeBlockEdges: [], blockScriptContent: '',
    });
  },

  saveProject: () => {
    const { project, scriptContent, activeScriptId, activeBlockNodes, activeBlockEdges } = get();
    if (!project) return;
    try {
      const toSave = structuredClone(project);
      if (activeScriptId && toSave.assets[activeScriptId]) {
        const asset = toSave.assets[activeScriptId];
        if (asset.type === 'js') {
          asset.content = scriptContent;
        } else if (asset.type === 'nimble') {
          asset.content = JSON.stringify({ nodes: activeBlockNodes, edges: activeBlockEdges });
        }
      }
      localStorage.setItem('nimble-project', JSON.stringify(toSave));
      get().addConsoleMessage('log', 'Proje kaydedildi');
    } catch { get().addConsoleMessage('error', 'Kaydetme hatası'); }
  },

  loadProject: () => {
    try {
      const data = localStorage.getItem('nimble-project');
      if (!data) { get().addConsoleMessage('warn', 'Kayıtlı proje bulunamadı'); return false; }
      const project = JSON.parse(data) as Project;
      if (!project.assets) { project.assets = {}; project.rootAssetIds = []; }
      if (!project.rootAssetIds) project.rootAssetIds = Object.keys(project.assets).filter(id => !project.assets[id].parentId);
      for (const asset of Object.values(project.assets)) {
        if (!asset.content) asset.content = '';
      }
      const scene = project.scenes.find(s => s.id === project.activeSceneId) ?? project.scenes[0];
      for (const obj of Object.values(scene?.objects || {})) {
        if (!obj.scriptBindings) obj.scriptBindings = [];
      }
      const mainJs = Object.values(project.assets).find(a => a.type === 'js');
      set({
        project, activeScene: scene, activeObjectId: null,
        scriptContent: mainJs?.content ?? '', activeScriptId: mainJs?.id ?? null,
        activeScriptName: mainJs?.name ?? 'main.js',
        undoStack: [], redoStack: [], consoleMessages: [],
        activeBlockNodes: [], activeBlockEdges: [], blockScriptContent: '',
      });
      get().addConsoleMessage('log', `"${project.name}" yüklendi`);
      return true;
    } catch { get().addConsoleMessage('error', 'Yükleme hatası'); return false; }
  },

  exportProject: () => {
    const { project } = get();
    if (!project) return;
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `${project.name}.nimble`; a.click();
    URL.revokeObjectURL(url);
    get().addConsoleMessage('log', 'Dışa aktarıldı');
  },

  setScene: (sceneId) => {
    const { project } = get();
    if (!project) return;
    const scene = project.scenes.find(s => s.id === sceneId);
    if (scene) set({ activeScene: scene, activeObjectId: null });
  },

  setActiveObject: (id) => set({ activeObjectId: id }),

  addObject: (name, parentId) => {
    const { activeScene, project } = get();
    if (!activeScene || !project) return;
    get().pushHistory();
    const count = Object.values(activeScene.objects).filter(o => o.name === name).length;
    const obj = createGameObject(name, parentId ?? null, count * 40, count * 40);
    const us = { ...activeScene, objects: { ...activeScene.objects, [obj.id]: obj } };
    if (parentId && us.objects[parentId]) {
      us.objects[parentId] = { ...us.objects[parentId], children: [...us.objects[parentId].children, obj.id] };
    } else {
      us.rootObjects = [...us.rootObjects, obj.id];
    }
    set({ activeScene: us, project: { ...project, scenes: project.scenes.map(s => s.id === us.id ? us : s) }, activeObjectId: obj.id });
    get().addConsoleMessage('log', `"${name}" eklendi`);
  },

  deleteObject: (id) => {
    const { activeScene, project, activeObjectId } = get();
    if (!activeScene || !project) return;
    get().pushHistory();
    const obj = activeScene.objects[id]; if (!obj) return;
    const us = { ...activeScene }; delete us.objects[id];
    us.rootObjects = us.rootObjects.filter(r => r !== id);
    if (obj.parent && us.objects[obj.parent]) {
      us.objects[obj.parent] = { ...us.objects[obj.parent], children: us.objects[obj.parent].children.filter(c => c !== id) };
    }
    set({ activeScene: us, project: { ...project, scenes: project.scenes.map(s => s.id === us.id ? us : s) }, activeObjectId: activeObjectId === id ? null : activeObjectId });
  },

  duplicateObject: (id) => {
    const { activeScene } = get();
    if (!activeScene) return;
    const obj = activeScene.objects[id]; if (obj) get().addObject(obj.name + ' (Kopya)');
  },

  renameObject: (id, name) => {
    const { activeScene, project } = get();
    if (!activeScene || !project) return;
    const us = { ...activeScene, objects: { ...activeScene.objects, [id]: { ...activeScene.objects[id], name } } };
    set({ activeScene: us, project: { ...project, scenes: project.scenes.map(s => s.id === us.id ? us : s) } });
  },

  toggleObjectActive: (id) => {
    const { activeScene, project } = get();
    if (!activeScene || !project) return;
    const obj = activeScene.objects[id]; if (!obj) return;
    const us = { ...activeScene, objects: { ...activeScene.objects, [id]: { ...obj, active: !obj.active } } };
    set({ activeScene: us, project: { ...project, scenes: project.scenes.map(s => s.id === us.id ? us : s) } });
  },

  updateObjectTransform: (id, field, value) => {
    const { activeScene, project } = get();
    if (!activeScene || !project) return;
    const obj = activeScene.objects[id]; if (!obj) return;
    const us = { ...activeScene, objects: { ...activeScene.objects, [id]: { ...obj, transform: { ...obj.transform, [field]: value } } } };
    set({ activeScene: us, project: { ...project, scenes: project.scenes.map(s => s.id === us.id ? us : s) } });
  },

  updateComponentProperty: (objectId, componentType, prop, value) => {
    const { activeScene, project } = get();
    if (!activeScene || !project) return;
    const obj = activeScene.objects[objectId]; if (!obj) return;
    
    // Handle script properties (componentType = "Script:scriptId")
    if (componentType.startsWith('Script:')) {
      const scriptId = componentType.slice(7);
      const bindings = obj.scriptBindings.map(b => 
        b.scriptId !== scriptId ? b : { ...b, properties: { ...b.properties, [prop]: value } }
      );
      const us = { ...activeScene, objects: { ...activeScene.objects, [objectId]: { ...obj, scriptBindings: bindings } } };
      set({ activeScene: us, project: { ...project, scenes: project.scenes.map(s => s.id === us.id ? us : s) } });
      return;
    }
    
    const comps = obj.components.map(c => c.type !== componentType ? c : { ...c, properties: { ...c.properties, [prop]: value } });
    const us = { ...activeScene, objects: { ...activeScene.objects, [objectId]: { ...obj, components: comps } } };
    set({ activeScene: us, project: { ...project, scenes: project.scenes.map(s => s.id === us.id ? us : s) } });
  },

  attachScript: (objectId, scriptId, scriptType) => {
    const { activeScene, project } = get();
    if (!activeScene || !project) return;
    const obj = activeScene.objects[objectId]; if (!obj) return;
    if (obj.scriptBindings.some(b => b.scriptId === scriptId)) return;
    
    // Initialize properties with defaults from asset
    const asset = project.assets[scriptId];
    const defaultProps: Record<string, unknown> = {};
    if (asset?.scriptProperties) {
      for (const prop of asset.scriptProperties) {
        defaultProps[prop.name] = prop.defaultValue;
      }
    }
    
    const binding: ScriptBinding = { scriptId, scriptType, properties: defaultProps };
    const us = { ...activeScene, objects: { ...activeScene.objects, [objectId]: { ...obj, scriptBindings: [...obj.scriptBindings, binding] } } };
    set({ activeScene: us, project: { ...project, scenes: project.scenes.map(s => s.id === us.id ? us : s) } });
    get().addConsoleMessage('log', `"${asset?.name || scriptId}" → "${obj.name}" eklendi`);
  },

  detachScript: (objectId, scriptId) => {
    const { activeScene, project } = get();
    if (!activeScene || !project) return;
    const obj = activeScene.objects[objectId]; if (!obj) return;
    const us = { ...activeScene, objects: { ...activeScene.objects, [objectId]: { ...obj, scriptBindings: obj.scriptBindings.filter(b => b.scriptId !== scriptId) } } };
    set({ activeScene: us, project: { ...project, scenes: project.scenes.map(s => s.id === us.id ? us : s) } });
  },

  setEditorTab: (tab) => set({ editorTab: tab }),
  setScriptContent: (content) => set({ scriptContent: content }),
  setBlockScriptContent: (content) => set({ blockScriptContent: content }),

  openScript: (assetId) => {
    const { project, activeScriptId, activeBlockNodes, activeBlockEdges } = get();
    if (!project) return;
    if (activeScriptId) {
      const prevAsset = project.assets[activeScriptId];
      if (prevAsset?.type === 'nimble') {
        const serialized = JSON.stringify({ nodes: activeBlockNodes, edges: activeBlockEdges });
        const assets = { ...project.assets, [activeScriptId]: { ...prevAsset, content: serialized } };
        set({ project: { ...project, assets } });
      }
    }
    const asset = project.assets[assetId]; if (!asset) return;
    if (asset.type === 'js') {
      set({ activeScriptId: assetId, activeScriptName: asset.name, scriptContent: asset.content || '', editorTab: 'code' });
    } else if (asset.type === 'nimble') {
      let nodes: Node[] = [];
      let edges: Edge[] = [];
      try {
        const parsed = JSON.parse(asset.content || '{}');
        nodes = parsed.nodes || [];
        edges = parsed.edges || [];
      } catch { /* empty graph */ }
      set({ activeScriptId: assetId, activeScriptName: asset.name, activeBlockNodes: nodes, activeBlockEdges: edges, editorTab: 'block' });
    }
  },

  addConsoleMessage: (type, text) => {
    const time = new Date().toLocaleTimeString('tr-TR');
    set(s => ({ consoleMessages: [...s.consoleMessages.slice(-299), { type, text, time }] }));
  },

  clearConsole: () => set({ consoleMessages: [] }),
  setIsPlaying: (playing) => set({ isPlaying: playing }),
  setShowNewProjectModal: (show) => set({ showNewProjectModal: show }),

  updateSceneBackground: (color) => {
    const { activeScene, project } = get();
    if (!activeScene || !project) return;
    const us = { ...activeScene, backgroundColor: color };
    set({ activeScene: us, project: { ...project, scenes: project.scenes.map(s => s.id === us.id ? us : s) } });
  },

  togglePanel: (panel) => set(s => ({ panelVisibility: { ...s.panelVisibility, [panel]: !s.panelVisibility[panel] } })),

  pushHistory: () => {
    const { activeScene } = get(); if (!activeScene) return;
    set(s => ({ undoStack: [...s.undoStack.slice(-49), { scene: activeScene, objects: structuredClone(activeScene.objects), rootObjects: [...activeScene.rootObjects] }], redoStack: [] }));
  },

  undo: () => {
    const { undoStack, activeScene, project } = get();
    if (!undoStack.length || !activeScene || !project) return;
    const entry = undoStack[undoStack.length - 1];
    const cur = { scene: activeScene, objects: structuredClone(activeScene.objects), rootObjects: [...activeScene.rootObjects] };
    const us = { ...activeScene, objects: entry.objects, rootObjects: entry.rootObjects };
    set({ undoStack: undoStack.slice(0, -1), redoStack: [...get().redoStack, cur], activeScene: us, project: { ...project, scenes: project.scenes.map(s => s.id === us.id ? us : s) } });
  },

  redo: () => {
    const { redoStack, activeScene, project } = get();
    if (!redoStack.length || !activeScene || !project) return;
    const entry = redoStack[redoStack.length - 1];
    const cur = { scene: activeScene, objects: structuredClone(activeScene.objects), rootObjects: [...activeScene.rootObjects] };
    const us = { ...activeScene, objects: entry.objects, rootObjects: entry.rootObjects };
    set({ redoStack: redoStack.slice(0, -1), undoStack: [...get().undoStack, cur], activeScene: us, project: { ...project, scenes: project.scenes.map(s => s.id === us.id ? us : s) } });
  },

  setDragMode: (mode) => set({ dragMode: mode }),
  setCameraZoomDisplay: (z) => set({ cameraZoomDisplay: Math.round(z * 100) }),

  setBlockNodes: (nodes) => set({ activeBlockNodes: nodes }),
  setBlockEdges: (edges) => set({ activeBlockEdges: edges }),

  saveBlockGraphToAsset: () => {
    const { project, activeScriptId, activeBlockNodes, activeBlockEdges } = get();
    if (!project || !activeScriptId) return;
    const asset = project.assets[activeScriptId];
    if (!asset || asset.type !== 'nimble') return;
    const content = JSON.stringify({ nodes: activeBlockNodes, edges: activeBlockEdges });
    const assets = { ...project.assets, [activeScriptId]: { ...asset, content } };
    set({ project: { ...project, assets } });
  },

  createAsset: (name, type, parentId, content) => {
    const { project } = get(); if (!project) return '';
    const id = crypto.randomUUID();
    const asset: AssetFolder = { id, name, type, parentId, children: [], content: content || '', createdAt: new Date().toISOString() };
    const assets = { ...project.assets, [id]: asset };
    const rootIds = [...project.rootAssetIds];
    if (parentId && assets[parentId]) {
      assets[parentId] = { ...assets[parentId], children: [...assets[parentId].children, id] };
    } else {
      rootIds.push(id);
    }
    set({ project: { ...project, assets, rootAssetIds: rootIds } });
    get().addConsoleMessage('log', `"${name}" oluşturuldu`);
    return id;
  },

  deleteAsset: (id) => {
    const { project } = get(); if (!project) return;
    const asset = project.assets[id]; if (!asset) return;
    const assets = { ...project.assets };
    const deletedIds = new Set<string>();
    const deleteRecursive = (aid: string) => {
      const a = assets[aid]; if (!a) return;
      a.children.forEach(deleteRecursive);
      deletedIds.add(aid);
      delete assets[aid];
    };
    deleteRecursive(id);
    if (asset.parentId && assets[asset.parentId]) {
      assets[asset.parentId] = { ...assets[asset.parentId], children: assets[asset.parentId].children.filter(c => c !== id) };
    }
    const rootIds = project.rootAssetIds.filter(rid => !deletedIds.has(rid));
    const scenes = project.scenes.map(scene => {
      const updated = { ...scene.objects };
      for (const obj of Object.values(updated)) {
        if (obj.scriptBindings.some(b => deletedIds.has(b.scriptId))) {
          updated[obj.id] = { ...obj, scriptBindings: obj.scriptBindings.filter(b => !deletedIds.has(b.scriptId)) };
        }
      }
      return { ...scene, objects: updated };
    });
    set({ project: { ...project, assets, rootAssetIds: rootIds, scenes } });
    get().addConsoleMessage('log', `"${asset.name}" silindi`);
  },

  renameAsset: (id, newName) => {
    const { project } = get(); if (!project) return;
    const assets = { ...project.assets, [id]: { ...project.assets[id], name: newName } };
    set({ project: { ...project, assets } });
  },

  updateAssetContent: (id, content) => {
    const { project } = get(); if (!project) return;
    const assets = { ...project.assets, [id]: { ...project.assets[id], content } };
    set({ project: { ...project, assets } });
  },
}));
