import type { Scene, GameObject, Vector2, ScriptProperty } from './types';

export type { ScriptProperty };

interface ScriptInstance {
  objId: string;
  scriptId: string;
  updateFn: (dt: number, thisObj: GameObject, props: Record<string, unknown>) => void;
  startFn?: (thisObj: GameObject, props: Record<string, unknown>) => void;
  properties: Record<string, unknown>;
}

export interface GameAPI {
  find: (name: string) => GameObject | undefined;
  findAll: (tag?: string) => GameObject[];
  create: (name: string, x?: number, y?: number) => GameObject;
  destroy: (target: string | GameObject) => void;
  setTag: (obj: string | GameObject, tag: string) => void;
  setPosition: (obj: string | GameObject, x: number, y: number) => void;
  getPosition: (obj: string | GameObject) => Vector2;
  setScale: (obj: string | GameObject, x: number, y: number) => void;
  setRotation: (obj: string | GameObject, degrees: number) => void;
  setColor: (obj: string | GameObject, color: string) => void;
  setOpacity: (obj: string | GameObject, opacity: number) => void;
  move: (obj: string | GameObject, dx: number, dy: number) => void;
  getDelta: () => number;
  getTime: () => number;
  getWidth: () => number;
  getHeight: () => number;
  isKeyDown: (key: string) => boolean;
  isKeyPressed: (key: string) => boolean;
  isMouseDown: () => boolean;
  getMousePosition: () => Vector2;
  log: (...args: unknown[]) => void;
  warn: (...args: unknown[]) => void;
  error: (...args: unknown[]) => void;
  random: (min: number, max: number) => number;
  wait: (seconds: number) => Promise<void>;
}

type ScriptStartFn = () => void;
type ScriptUpdateFn = (dt: number) => void;
type ScriptKeyDownFn = (key: string) => void;

interface RunningScript {
  start?: ScriptStartFn;
  update?: ScriptUpdateFn;
  onKeyDown?: ScriptKeyDownFn;
}

const OBJECT_COLORS: Record<string, string> = {
  'Kare': '#4a9eff',
  'Daire': '#22c55e',
  'Metin': '#f59e0b',
  'Oyuncu': '#3b82f6',
  'Düşman': '#ef4444',
  'Engel': '#6b7280',
  'Kamera': '#a855f7',
  'Işık': '#fbbf24',
  'Boş Nesne': '#9ca3af',
};

const OBJECT_SHAPES: Record<string, 'rect' | 'circle' | 'diamond' | 'triangle' | 'cross'> = {
  'Kare': 'rect',
  'Daire': 'circle',
  'Metin': 'rect',
  'Oyuncu': 'diamond',
  'Düşman': 'triangle',
  'Engel': 'rect',
  'Kamera': 'cross',
  'Işık': 'diamond',
  'Boş Nesne': 'rect',
};

export class NimbleEngine {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private animFrameId: number | null = null;
  private lastTime = 0;
  private totalTime = 0;
  private running = false;
  private _scene: Scene | null = null;
  private selectionCallback: ((id: string | null) => void) | null = null;
  private logCallback: ((type: 'log' | 'warn' | 'error', msg: string) => void) | null = null;
  private gridVisible = true;
  private scripts: RunningScript[] = [];
  private scriptInstances: ScriptInstance[] = [];
  private keysDown = new Set<string>();
  private keysJustPressed = new Set<string>();
  private mouseDown = false;
  private mousePosition: Vector2 = { x: 0, y: 0 };
  private originalScene: Scene | null = null;
  private playMode = false;
  private lastFrameDelta = 0;
  private selectedObjectId: string | null = null;

  get scene() { return this._scene; }
  get isRunning() { return this.running; }
  get isPlayMode() { return this.playMode; }

  attach(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.resize();
    this.setupInputHandlers();
  }

  detach() {
    this.stop();
    this.removeInputHandlers();
    this.canvas = null;
    this.ctx = null;
  }

  loadScene(scene: Scene) {
    this._scene = scene;
  }

  setSelectedObject(id: string | null) {
    this.selectedObjectId = id;
  }

  resize() {
    if (!this.canvas) return;
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const dpr = window.devicePixelRatio || 1;
    const w = parent.clientWidth;
    const h = parent.clientHeight;
    this.canvas.width = w * dpr;
    this.canvas.height = h * dpr;
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx?.scale(dpr, dpr);
  }

  start() {
    if (this.running || !this.canvas || !this.ctx) return;
    this.running = true;
    this.lastTime = performance.now();
    this.loop();
  }

  stop() {
    this.running = false;
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
  }

  toggleGrid(visible: boolean) {
    this.gridVisible = visible;
  }

  setSelectionCallback(cb: (id: string | null) => void) {
    this.selectionCallback = cb;
  }

  setLogCallback(cb: (type: 'log' | 'warn' | 'error', msg: string) => void) {
    this.logCallback = cb;
  }

  enterPlayMode(userScript: string, blockScript?: string, boundScripts?: Map<string, string>, assetProperties?: Map<string, ScriptProperty[]>) {
    if (!this._scene) return;
    this.originalScene = structuredClone(this._scene);
    this.playMode = true;
    this.totalTime = 0;
    this.keysDown.clear();
    this.keysJustPressed.clear();
    this.scripts = [];
    this.scriptInstances = [];

    const api = this.createAPI();

    // Run global script
    const combinedScript = [userScript, blockScript].filter(Boolean).join('\n');
    if (combinedScript.trim()) {
      try {
        const fn = new Function('Nimble', combinedScript);
        fn(api);
      } catch (err) {
        this.logCallback?.('error', `Script hatası: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    // Run per-object bound scripts with property support
    if (boundScripts && this._scene) {
      for (const obj of Object.values(this._scene.objects)) {
        if (!obj.active || obj.scriptBindings.length === 0) continue;
        for (const binding of obj.scriptBindings) {
          const scriptContent = boundScripts.get(binding.scriptId);
          if (!scriptContent) continue;
          try {
            // Parse @property tags for default values
            const props = this.parseScriptProperties(scriptContent, assetProperties?.get(binding.scriptId));
            
            // Create function with Nimble and This
            const fn = new Function('Nimble', 'This', 'props', scriptContent);
            
            // Call once to register update/start functions
            let updateFn: ((dt: number, thisObj: GameObject, props: Record<string, unknown>) => void) | null = null;
            let startFn: ((thisObj: GameObject, props: Record<string, unknown>) => void) | null = null;
            
            const registerApi = {
              ...api,
              registerUpdate: (fn: (dt: number) => void) => { updateFn = fn; },
              registerStart: (fn: () => void) => { startFn = fn; },
            };
            
            fn(registerApi, obj, props);
            
            if (updateFn || startFn) {
              this.scriptInstances.push({
                objId: obj.id,
                scriptId: binding.scriptId,
                updateFn: updateFn!,
                startFn: startFn || undefined,
                properties: props,
              });
            }
          } catch (err) {
            this.logCallback?.('error', `"${obj.name}" script hatası: ${err instanceof Error ? err.message : String(err)}`);
          }
        }
      }
    }

    // Call start functions
    for (const instance of this.scriptInstances) {
      if (instance.startFn && this._scene) {
        const obj = this._scene.objects[instance.objId];
        if (obj) {
          try { instance.startFn(obj, instance.properties); } catch (err) {
            this.logCallback?.('error', `Start hatası: ${err instanceof Error ? err.message : String(err)}`);
          }
        }
      }
    }

    for (const script of this.scripts) {
      try { script.start?.(); } catch (err) {
        this.logCallback?.('error', `Start hatası: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }

  private parseScriptProperties(scriptContent: string, assetProps?: ScriptProperty[]): Record<string, unknown> {
    const props: Record<string, unknown> = {};
    
    // First, use asset-defined properties if available
    if (assetProps) {
      for (const p of assetProps) {
        props[p.name] = p.defaultValue;
      }
    }
    
    // Then parse @property comments from script (overrides asset defaults)
    const propertyRegex = /@property\s+(\w+)\s*:\s*([^\n]+)/g;
    let match;
    while ((match = propertyRegex.exec(scriptContent)) !== null) {
      const name = match[1];
      const valueStr = match[2].trim();
      // Parse value: number, string, boolean
      let value: unknown;
      if (valueStr === 'true') value = true;
      else if (valueStr === 'false') value = false;
      else if (!isNaN(Number(valueStr))) value = Number(valueStr);
      else value = valueStr.replace(/^['"]|['"]$/g, '');
      props[name] = value;
    }
    
    return props;
  }

  private createObjectAPI(obj: GameObject) {
    const api = this.createAPI();
    return {
      ...api,
      getThis: () => obj,
      getPosition: () => ({ ...obj.transform.position }),
      setPosition: (x: number, y: number) => { obj.transform.position = { x, y }; },
      move: (dx: number, dy: number) => { obj.transform.position.x += dx; obj.transform.position.y += dy; },
    };
  }

  exitPlayMode() {
    this.playMode = false;
    this.scripts = [];
    this.keysDown.clear();
    this.keysJustPressed.clear();
    if (this.originalScene && this._scene) {
      this._scene.objects = this.originalScene.objects;
      this._scene.rootObjects = this.originalScene.rootObjects;
      this._scene.backgroundColor = this.originalScene.backgroundColor;
    }
    this.originalScene = null;
  }

  registerScript(start?: ScriptStartFn, update?: ScriptUpdateFn, onKeyDown?: ScriptKeyDownFn) {
    this.scripts.push({ start, update, onKeyDown });
  }

  createAPI(): GameAPI {
    const getObj = (target: string | GameObject): GameObject | undefined => {
      if (!this._scene) return undefined;
      if (typeof target === 'string') {
        return Object.values(this._scene.objects).find(o => o.name === target);
      }
      return target;
    };

    return {
      find: (name) => {
        if (!this._scene) return undefined;
        return Object.values(this._scene.objects).find(o => o.name === name);
      },
      findAll: (tag) => {
        if (!this._scene) return [];
        const objs = Object.values(this._scene.objects);
        return tag ? objs.filter(o => o.tag === tag) : objs;
      },
      create: (name, x = 0, y = 0) => {
        if (!this._scene) throw new Error('Sahne yüklenmemiş');
        const id = crypto.randomUUID();
        const obj: GameObject = {
          id, name, tag: 'Untagged', active: true,
          transform: { position: { x, y }, rotation: 0, scale: { x: 1, y: 1 } },
          components: [
            { type: 'SpriteRenderer', enabled: true, properties: { color: OBJECT_COLORS[name] || '#4a9eff', spriteId: null, flipX: false, flipY: false, opacity: 1, sortingOrder: 0 } },
            { type: 'AnimationPlayer', enabled: true, properties: { clips: [], currentClip: null, playing: false, speed: 1 } },
          ],
          children: [], parent: null, scriptBindings: [],
        };
        this._scene.objects[id] = obj;
        this._scene.rootObjects.push(id);
        this.logCallback?.('log', `Nesne oluşturuldu: ${name} @ (${x}, ${y})`);
        return obj;
      },
      destroy: (target) => {
        if (!this._scene) return;
        const obj = getObj(target);
        if (!obj) return;
        delete this._scene.objects[obj.id];
        this._scene.rootObjects = this._scene.rootObjects.filter(id => id !== obj.id);
        if (obj.parent) {
          const parent = this._scene.objects[obj.parent];
          if (parent) parent.children = parent.children.filter(id => id !== obj.id);
        }
        this.logCallback?.('log', `Nesne silindi: ${obj.name}`);
      },
      setTag: (obj, tag) => { const o = getObj(obj); if (o) o.tag = tag; },
      setPosition: (obj, x, y) => { const o = getObj(obj); if (o) o.transform.position = { x, y }; },
      getPosition: (obj) => getObj(obj)?.transform.position ?? { x: 0, y: 0 },
      setScale: (obj, x, y) => { const o = getObj(obj); if (o) o.transform.scale = { x, y }; },
      setRotation: (obj, deg) => { const o = getObj(obj); if (o) o.transform.rotation = deg; },
      setColor: (obj, color) => {
        const o = getObj(obj);
        if (!o) return;
        const sr = o.components.find(c => c.type === 'SpriteRenderer');
        if (sr) sr.properties.color = color;
      },
      setOpacity: (obj, opacity) => {
        const o = getObj(obj);
        if (!o) return;
        const sr = o.components.find(c => c.type === 'SpriteRenderer');
        if (sr) sr.properties.opacity = opacity;
      },
      move: (obj, dx, dy) => {
        const o = getObj(obj);
        if (!o) return;
        o.transform.position.x += dx;
        o.transform.position.y += dy;
      },
      getDelta: () => this.lastFrameDelta,
      getTime: () => this.totalTime,
      getWidth: () => {
        const dpr = window.devicePixelRatio || 1;
        return (this.canvas?.width ?? 0) / dpr;
      },
      getHeight: () => {
        const dpr = window.devicePixelRatio || 1;
        return (this.canvas?.height ?? 0) / dpr;
      },
      isKeyDown: (key) => this.keysDown.has(key.toLowerCase()),
      isKeyPressed: (key) => this.keysJustPressed.has(key.toLowerCase()),
      isMouseDown: () => this.mouseDown,
      getMousePosition: () => ({ ...this.mousePosition }),
      log: (...args) => this.logCallback?.('log', args.map(String).join(' ')),
      warn: (...args) => this.logCallback?.('warn', args.map(String).join(' ')),
      error: (...args) => this.logCallback?.('error', args.map(String).join(' ')),
      random: (min, max) => Math.random() * (max - min) + min,
      wait: (seconds) => new Promise(resolve => setTimeout(resolve, seconds * 1000)),
    };
  }

  private inputHandler = (e: KeyboardEvent) => {
    const key = e.key.toLowerCase();
    if (e.type === 'keydown' && !this.keysDown.has(key)) {
      this.keysJustPressed.add(key);
      if (this.playMode) {
        for (const script of this.scripts) {
          try { script.onKeyDown?.(key); } catch (err) {
            this.logCallback?.('error', `onKeyDown: ${err instanceof Error ? err.message : String(err)}`);
          }
        }
      }
    }
    if (e.type === 'keydown') this.keysDown.add(key);
    if (e.type === 'keyup') this.keysDown.delete(key);
  };

  private mouseDownHandler = () => { this.mouseDown = true; };
  private mouseUpHandler = () => { this.mouseDown = false; };
  private mouseMoveHandler = (e: MouseEvent) => {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    this.mousePosition = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  private setupInputHandlers() {
    window.addEventListener('keydown', this.inputHandler);
    window.addEventListener('keyup', this.inputHandler);
    window.addEventListener('mousedown', this.mouseDownHandler);
    window.addEventListener('mouseup', this.mouseUpHandler);
    window.addEventListener('mousemove', this.mouseMoveHandler);
  }

  private removeInputHandlers() {
    window.removeEventListener('keydown', this.inputHandler);
    window.removeEventListener('keyup', this.inputHandler);
    window.removeEventListener('mousedown', this.mouseDownHandler);
    window.removeEventListener('mouseup', this.mouseUpHandler);
    window.removeEventListener('mousemove', this.mouseMoveHandler);
  }

  handleClick(clientX: number, clientY: number) {
    if (!this.canvas || !this._scene) return;
    const rect = this.canvas.getBoundingClientRect();
    const clickX = clientX - rect.left;
    const clickY = clientY - rect.top;

    for (const id of [...this._scene.rootObjects].reverse()) {
      const obj = this._scene.objects[id];
      if (obj && this.hitTest(obj, clickX, clickY)) {
        this.selectionCallback?.(id);
        return;
      }
    }
    this.selectionCallback?.(null);
  }

  private hitTest(obj: GameObject, px: number, py: number): boolean {
    if (!this._scene || !this.canvas) return false;
    const cam = this._scene.cameraPosition;
    const zoom = this._scene.cameraZoom;
    const dpr = window.devicePixelRatio || 1;
    const cw = this.canvas.width / dpr;
    const ch = this.canvas.height / dpr;
    const ox = (obj.transform.position.x - cam.x) * zoom + cw / 2;
    const oy = (obj.transform.position.y - cam.y) * zoom + ch / 2;
    const w = 32 * obj.transform.scale.x * zoom;
    const h = 32 * obj.transform.scale.y * zoom;
    return px >= ox - w / 2 && px <= ox + w / 2 && py >= oy - h / 2 && py <= oy + h / 2;
  }

  worldToScreen(world: Vector2): Vector2 {
    if (!this.canvas || !this._scene) return { x: 0, y: 0 };
    const dpr = window.devicePixelRatio || 1;
    const cam = this._scene.cameraPosition;
    const zoom = this._scene.cameraZoom;
    return {
      x: (world.x - cam.x) * zoom + (this.canvas.width / dpr) / 2,
      y: (world.y - cam.y) * zoom + (this.canvas.height / dpr) / 2,
    };
  }

  screenToWorld(screen: Vector2): Vector2 {
    if (!this.canvas || !this._scene) return { x: 0, y: 0 };
    const dpr = window.devicePixelRatio || 1;
    const cam = this._scene.cameraPosition;
    const zoom = this._scene.cameraZoom;
    return {
      x: (screen.x - (this.canvas.width / dpr) / 2) / zoom + cam.x,
      y: (screen.y - (this.canvas.height / dpr) / 2) / zoom + cam.y,
    };
  }

  zoom(delta: number) {
    if (!this._scene) return;
    this._scene.cameraZoom = Math.max(0.1, Math.min(10, this._scene.cameraZoom + delta));
  }

  resetZoom() {
    if (this._scene) this._scene.cameraZoom = 1;
  }

  panCamera(dx: number, dy: number) {
    if (!this._scene) return;
    this._scene.cameraPosition.x += dx;
    this._scene.cameraPosition.y += dy;
  }

  getDisplaySize(): { w: number; h: number } {
    const dpr = window.devicePixelRatio || 1;
    return {
      w: (this.canvas?.width ?? 0) / dpr,
      h: (this.canvas?.height ?? 0) / dpr,
    };
  }

  private loop = () => {
    if (!this.running) return;
    const now = performance.now();
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;
    this.lastFrameDelta = dt;
    this.totalTime += dt;

    if (this.playMode) {
      // Update global scripts
      for (const script of this.scripts) {
        try { script.update?.(dt); } catch (err) {
          this.logCallback?.('error', `Update: ${err instanceof Error ? err.message : String(err)}`);
        }
      }
      
      // Update per-object script instances
      if (this._scene) {
        for (const instance of this.scriptInstances) {
          const obj = this._scene.objects[instance.objId];
          if (obj && obj.active && instance.updateFn) {
            try { instance.updateFn(dt, obj, instance.properties); } catch (err) {
              this.logCallback?.('error', `"${obj.name}" script update hatası: ${err instanceof Error ? err.message : String(err)}`);
            }
          }
        }
      }
    }

    this.keysJustPressed.clear();
    this.render();
    this.animFrameId = requestAnimationFrame(this.loop);
  };

  private render() {
    const { ctx, canvas, _scene: scene } = this;
    if (!ctx || !canvas || !scene) return;

    const dpr = window.devicePixelRatio || 1;
    const w = canvas.width / dpr;
    const h = canvas.height / dpr;

    ctx.save();
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = scene.backgroundColor;
    ctx.fillRect(0, 0, w, h);

    if (this.gridVisible) {
      this.drawGrid(ctx, w, h, scene);
    }

    this.drawWorldAxes(ctx, w, h, scene);

    const sortedObjects = scene.rootObjects
      .map(id => scene.objects[id])
      .filter(Boolean)
      .sort((a, b) => {
        const aOrder = Number(a.components.find(c => c.type === 'SpriteRenderer')?.properties.sortingOrder ?? 0);
        const bOrder = Number(b.components.find(c => c.type === 'SpriteRenderer')?.properties.sortingOrder ?? 0);
        return aOrder - bOrder;
      });

    for (const obj of sortedObjects) {
      if (obj.active) {
        this.drawGameObject(ctx, obj, scene, w, h);
      }
    }

    this.drawCameraOverlay(ctx, w, h, scene);

    if (!this.playMode) {
      this.drawSceneInfo(ctx, w, h, scene);
    }

    ctx.restore();
  }

  private drawGrid(ctx: CanvasRenderingContext2D, w: number, h: number, scene: Scene) {
    const zoom = scene.cameraZoom;
    const cam = scene.cameraPosition;
    const gridSize = 32 * zoom;
    if (gridSize < 3) return;

    const offsetX = (-cam.x * zoom + w / 2) % gridSize;
    const offsetY = (-cam.y * zoom + h / 2) % gridSize;

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    for (let x = offsetX; x < w; x += gridSize) {
      ctx.moveTo(Math.floor(x) + 0.5, 0);
      ctx.lineTo(Math.floor(x) + 0.5, h);
    }
    for (let y = offsetY; y < h; y += gridSize) {
      ctx.moveTo(0, Math.floor(y) + 0.5);
      ctx.lineTo(w, Math.floor(y) + 0.5);
    }
    ctx.stroke();
  }

  private drawWorldAxes(ctx: CanvasRenderingContext2D, w: number, h: number, scene: Scene) {
    const zoom = scene.cameraZoom;
    const cam = scene.cameraPosition;
    const originX = w / 2 - cam.x * zoom;
    const originY = h / 2 - cam.y * zoom;

    ctx.save();

    ctx.strokeStyle = 'rgba(244, 67, 54, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, Math.floor(originY) + 0.5);
    ctx.lineTo(w, Math.floor(originY) + 0.5);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(76, 175, 80, 0.4)';
    ctx.beginPath();
    ctx.moveTo(Math.floor(originX) + 0.5, 0);
    ctx.lineTo(Math.floor(originX) + 0.5, h);
    ctx.stroke();

    ctx.fillStyle = 'rgba(244, 67, 54, 0.7)';
    ctx.beginPath();
    ctx.moveTo(w - 4, Math.floor(originY) - 4);
    ctx.lineTo(w, Math.floor(originY));
    ctx.lineTo(w - 4, Math.floor(originY) + 4);
    ctx.fill();

    ctx.fillStyle = 'rgba(76, 175, 80, 0.7)';
    ctx.beginPath();
    ctx.moveTo(Math.floor(originX) - 4, 4);
    ctx.lineTo(Math.floor(originX), 0);
    ctx.lineTo(Math.floor(originX) + 4, 4);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.font = '9px monospace';
    ctx.fillText('X', w - 12, Math.floor(originY) - 6);
    ctx.fillText('Y', Math.floor(originX) + 6, 12);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.beginPath();
    ctx.arc(Math.floor(originX), Math.floor(originY), 3, 0, Math.PI * 2);
    ctx.fill();

    if (zoom >= 0.5) {
      const step = gridSizeLabel(zoom);
      const gridStep = 32 * zoom * step;
      if (gridStep > 20) {
        const startWorldX = Math.floor((-w / 2 + cam.x * zoom) / gridStep) * (32 * step);
        const endWorldX = Math.ceil((w / 2 + cam.x * zoom) / gridStep) * (32 * step);
        const startWorldY = Math.floor((-h / 2 + cam.y * zoom) / gridStep) * (32 * step);
        const endWorldY = Math.ceil((h / 2 + cam.y * zoom) / gridStep) * (32 * step);

        ctx.fillStyle = 'rgba(255,255,255,0.2)';
        ctx.font = '8px monospace';
        ctx.textAlign = 'center';

        for (let wx = startWorldX; wx <= endWorldX; wx += 32 * step) {
          if (wx === 0) continue;
          const sx = wx * zoom + w / 2 - cam.x * zoom;
          if (sx > 10 && sx < w - 10) {
            ctx.fillText(String(wx), sx, Math.floor(originY) + 12);
          }
        }

        ctx.textAlign = 'right';
        for (let wy = startWorldY; wy <= endWorldY; wy += 32 * step) {
          if (wy === 0) continue;
          const sy = wy * zoom + h / 2 - cam.y * zoom;
          if (sy > 10 && sy < h - 10) {
            ctx.fillText(String(wy), Math.floor(originX) - 6, sy + 3);
          }
        }
      }
    }

    ctx.restore();
  }

  private drawCameraOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, scene: Scene) {
    if (this.playMode) return;

    const margin = 20;
    ctx.save();

    ctx.strokeStyle = 'rgba(74, 158, 255, 0.15)';
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(margin, margin, w - margin * 2, h - margin * 2);
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(74, 158, 255, 0.3)';
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Kamera: ${Math.round(scene.cameraPosition.x)}, ${Math.round(scene.cameraPosition.y)}`, margin + 4, margin + 14);

    ctx.textAlign = 'right';
    ctx.fillText(`Yakınlaştırma: ${Math.round(scene.cameraZoom * 100)}%`, w - margin - 4, margin + 14);

    const cornerSize = 8;
    ctx.strokeStyle = 'rgba(74, 158, 255, 0.5)';
    ctx.lineWidth = 2;

    const corners = [
      [margin, margin], [w - margin, margin],
      [margin, h - margin], [w - margin, h - margin],
    ];

    for (const [cx, cy] of corners) {
      const dx = cx < w / 2 ? 1 : -1;
      const dy = cy < h / 2 ? 1 : -1;
      ctx.beginPath();
      ctx.moveTo(cx + dx * cornerSize, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + dy * cornerSize);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawSceneInfo(ctx: CanvasRenderingContext2D, w: number, h: number, scene: Scene) {
    ctx.save();

    const zoom = scene.cameraZoom;
    const cam = scene.cameraPosition;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(8, h - 28, 180, 20);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.font = '10px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`Kamera: (${Math.round(cam.x)}, ${Math.round(cam.y)})  Zoom: ${Math.round(zoom * 100)}%`, 14, h - 14);

    ctx.restore();
  }

  private drawGameObject(ctx: CanvasRenderingContext2D, obj: GameObject, scene: Scene, w: number, h: number) {
    const cam = scene.cameraPosition;
    const zoom = scene.cameraZoom;
    const sx = (obj.transform.position.x - cam.x) * zoom + w / 2;
    const sy = (obj.transform.position.y - cam.y) * zoom + h / 2;
    const baseSize = 32;
    const objW = baseSize * obj.transform.scale.x * zoom;
    const objH = baseSize * obj.transform.scale.y * zoom;

    const sr = obj.components.find(c => c.type === 'SpriteRenderer');
    const color = (sr?.properties.color as string) || OBJECT_COLORS[obj.name] || '#4a9eff';
    const opacity = (sr?.properties.opacity as number) ?? 1;
    const shape = OBJECT_SHAPES[obj.name] || 'rect';

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(obj.transform.rotation * Math.PI / 180);
    ctx.globalAlpha = opacity;

    const spriteId = sr?.properties.spriteId as string | null;
    if (spriteId) {
      const img = new Image();
      img.src = spriteId;
      if (img.complete && img.naturalWidth > 0) {
        const flipX = sr?.properties.flipX ? -1 : 1;
        const flipY = sr?.properties.flipY ? -1 : 1;
        ctx.scale(flipX, flipY);
        ctx.drawImage(img, -objW / 2, -objH / 2, objW, objH);
        ctx.scale(flipX, flipY);
      } else {
        this.drawShape(ctx, shape, objW, objH, color);
      }
    } else {
      this.drawShape(ctx, shape, objW, objH, color);
    }

    ctx.globalAlpha = 1;
    ctx.restore();

    if (!this.playMode) {
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(obj.name, sx, sy - objH / 2 - 6);

      if (obj.id === this.selectedObjectId) {
        ctx.strokeStyle = 'rgba(74, 158, 255, 0.8)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([3, 3]);
        const selW = objW + 10;
        const selH = objH + 10;
        ctx.strokeRect(sx - selW / 2, sy - selH / 2, selW, selH);
        ctx.setLineDash([]);

        const handleSize = 5;
        ctx.fillStyle = '#4a9eff';
        const handles = [
          [sx - selW / 2, sy - selH / 2],
          [sx + selW / 2, sy - selH / 2],
          [sx - selW / 2, sy + selH / 2],
          [sx + selW / 2, sy + selH / 2],
        ];
        for (const [hx, hy] of handles) {
          ctx.fillRect(hx - handleSize / 2, hy - handleSize / 2, handleSize, handleSize);
        }
      }

      ctx.restore();
    }
  }

  private drawShape(ctx: CanvasRenderingContext2D, shape: string, w: number, h: number, color: string) {
    const halfW = w / 2;
    const halfH = h / 2;

    switch (shape) {
      case 'circle':
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(0, 0, halfW, halfH, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.15)';
        ctx.lineWidth = 1;
        ctx.stroke();
        break;
      case 'diamond':
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, -halfH);
        ctx.lineTo(halfW, 0);
        ctx.lineTo(0, halfH);
        ctx.lineTo(-halfW, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.15)';
        ctx.lineWidth = 1;
        ctx.stroke();
        break;
      case 'triangle':
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, -halfH);
        ctx.lineTo(halfW, halfH);
        ctx.lineTo(-halfW, halfH);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.15)';
        ctx.lineWidth = 1;
        ctx.stroke();
        break;
      case 'cross':
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-halfW, 0);
        ctx.lineTo(halfW, 0);
        ctx.moveTo(0, -halfH);
        ctx.lineTo(0, halfH);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.1)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(0, 0, Math.min(halfW, halfH) * 0.6, 0, Math.PI * 2);
        ctx.stroke();
        break;
      default:
        ctx.fillStyle = color;
        ctx.fillRect(-halfW, -halfH, w, h);
        ctx.strokeStyle = 'rgba(255,255,255,0.15)';
        ctx.lineWidth = 1;
        ctx.strokeRect(-halfW, -halfH, w, h);
        break;
    }
  }
}

function gridSizeLabel(zoom: number): number {
  if (zoom >= 4) return 1;
  if (zoom >= 2) return 2;
  if (zoom >= 0.8) return 4;
  if (zoom >= 0.4) return 8;
  return 16;
}
