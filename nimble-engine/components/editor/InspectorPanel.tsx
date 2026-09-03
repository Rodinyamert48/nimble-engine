'use client';

import { useState } from 'react';
import { useEditorStore } from '@/lib/store/editor-store';
import type { ScriptProperty } from '@/lib/engine/types';

interface Vec2InputProps { label: string; value: { x: number; y: number }; onChange: (v: { x: number; y: number }) => void; }
interface NumberInputProps { label: string; value: number; onChange: (v: number) => void; step?: number; }
interface ColorInputProps { label: string; value: string; onChange: (v: string) => void; }
interface ToggleInputProps { label: string; value: boolean; onChange: (v: boolean) => void; }
interface PropertyInputProps { prop: ScriptProperty; value: unknown; onChange: (v: unknown) => void; }

function Vec2Input({ label, value, onChange }: Vec2InputProps) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[10px] text-text-muted uppercase tracking-wide">{label}</span>
      <div className="flex gap-1.5">
        {(['x', 'y'] as const).map(axis => (
          <div key={axis} className="flex-1 flex items-center gap-1 bg-input rounded px-2 h-6 border border-border">
            <span className="text-[10px] text-text-muted">{axis.toUpperCase()}</span>
            <input type="number" value={value[axis]} onChange={e => onChange({ ...value, [axis]: parseFloat(e.target.value) || 0 })}
              className="flex-1 bg-transparent text-[11px] text-text-primary outline-none w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

function NumberInput({ label, value, onChange, step = 1 }: NumberInputProps) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-[10px] text-text-muted uppercase tracking-wide">{label}</span>
      <input type="number" value={value} step={step} onChange={e => onChange(parseFloat(e.target.value) || 0)}
        className="w-20 h-6 bg-input border border-border rounded px-2 text-[11px] text-text-primary outline-none text-right" />
    </div>
  );
}

function ColorInput({ label, value, onChange }: ColorInputProps) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-[10px] text-text-muted uppercase tracking-wide">{label}</span>
      <div className="flex items-center gap-1.5">
        <input type="color" value={value} onChange={e => onChange(e.target.value)} className="w-6 h-6 rounded border border-border cursor-pointer bg-transparent" />
        <input type="text" value={value} onChange={e => onChange(e.target.value)}
          className="w-20 h-6 bg-input border border-border rounded px-2 text-[11px] text-text-primary outline-none" />
      </div>
    </div>
  );
}

function ToggleInput({ label, value, onChange }: ToggleInputProps) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-[10px] text-text-muted uppercase tracking-wide">{label}</span>
      <button onClick={() => onChange(!value)}
        className={`w-8 h-4 rounded-full transition-colors cursor-pointer ${value ? 'bg-accent' : 'bg-input border border-border'}`}>
        <div className={`w-3 h-3 rounded-full bg-white transition-transform mx-0.5 ${value ? 'translate-x-4' : ''}`} />
      </button>
    </div>
  );
}

function PropertyInput({ prop, value, onChange }: PropertyInputProps) {
  const label = prop.label || prop.name;
  const step = prop.step ?? (prop.type === 'number' ? 1 : undefined);

  switch (prop.type) {
    case 'number':
      return (
        <NumberInput
          label={label}
          value={value as number}
          onChange={onChange as (v: number) => void}
          step={step}
        />
      );
    case 'boolean':
      return (
        <ToggleInput
          label={label}
          value={value as boolean}
          onChange={onChange as (v: boolean) => void}
        />
      );
    case 'string':
      return (
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] text-text-muted uppercase tracking-wide">{label}</span>
          <input
            type="text"
            value={value as string}
            onChange={e => onChange(e.target.value)}
            className="w-20 h-6 bg-input border border-border rounded px-2 text-[11px] text-text-primary outline-none"
          />
        </div>
      );
    case 'vector2':
      return (
        <Vec2Input
          label={label}
          value={value as { x: number; y: number }}
          onChange={onChange as (v: { x: number; y: number }) => void}
        />
      );
    default:
      return null;
  }
}

export default function InspectorPanel() {
  const {
    activeScene, activeObjectId, updateObjectTransform, updateComponentProperty,
    project, attachScript, detachScript, openScript,
  } = useEditorStore();
  const [showScriptPicker, setShowScriptPicker] = useState(false);

  const obj = activeObjectId && activeScene ? activeScene.objects[activeObjectId] : null;

  if (!obj) {
    return (
      <div className="flex flex-col h-full">
        <div className="h-8 flex items-center px-3 border-b border-border flex-shrink-0">
          <span className="text-[11px] font-medium text-text-secondary">Denetçi</span>
        </div>
        <div className="flex-1 flex items-center justify-center text-text-muted text-[11px]">Nesne seçin</div>
      </div>
    );
  }

  const availableScripts = project ? Object.values(project.assets).filter(a => a.type === 'js' || a.type === 'nimble') : [];

  return (
    <div className="flex flex-col h-full">
      <div className="h-8 flex items-center px-3 border-b border-border flex-shrink-0">
        <span className="text-[11px] font-medium text-text-secondary">Denetçi</span>
      </div>
      <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-[10px]text-text-muted uppercase tracking-wide">Ad</span>
          <div className="h-6 bg-input border border-border rounded px-2 flex items-center">
            <span className="text-[11px] text-text-primary">{obj.name}</span>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-[10px] text-text-secondary font-medium">Dönüşüm</span>
          <Vec2Input label="Pozisyon" value={obj.transform.position} onChange={v => updateObjectTransform(obj.id, 'position', v)} />
          <NumberInput label="Döndürme" value={obj.transform.rotation} onChange={v => updateObjectTransform(obj.id, 'rotation', v)} />
          <Vec2Input label="Ölçek" value={obj.transform.scale} onChange={v => updateObjectTransform(obj.id, 'scale', v)} />
        </div>

        <div className="h-px bg-border" />

        {obj.components.map(comp => (
          <div key={comp.type} className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-text-secondary font-medium">{comp.type}</span>
              <button onClick={() => updateComponentProperty(obj.id, comp.type, 'enabled', !comp.enabled)}
                className={`w-5 h-3 rounded-full transition-colors cursor-pointer ${comp.enabled ? 'bg-success' : 'bg-input border border-border'}`}>
                <div className={`w-2 h-2 rounded-full bg-white transition-transform mx-0.5 ${comp.enabled ? 'translate-x-2.5' : ''}`} />
              </button>
            </div>
            {comp.enabled && comp.type === 'SpriteRenderer' && (
              <div className="flex flex-col gap-1.5 pl-2">
                <ColorInput label="Renk" value={(comp.properties.color as string) || '#ffffff'} onChange={v => updateComponentProperty(obj.id, comp.type, 'color', v)} />
                <NumberInput label="Opaklık" value={(comp.properties.opacity as number) ?? 1} onChange={v => updateComponentProperty(obj.id, comp.type, 'opacity', v)} step={0.1} />
                <ToggleInput label="X Aynala" value={(comp.properties.flipX as boolean) ?? false} onChange={v => updateComponentProperty(obj.id, comp.type, 'flipX', v)} />
                <ToggleInput label="Y Aynala" value={(comp.properties.flipY as boolean) ?? false} onChange={v => updateComponentProperty(obj.id, comp.type, 'flipY', v)} />
              </div>
            )}
            {comp.enabled && comp.type === 'AnimationPlayer' && (
              <div className="text-[10px] text-text-muted pl-2">Klip sayısı: {((comp.properties.clips as unknown[]) || []).length}</div>
            )}
            {comp.enabled && comp.type === 'Rigidbody' && (
              <div className="flex flex-col gap-1.5 pl-2">
                <NumberInput label="Kütle" value={(comp.properties.mass as number) ?? 1} onChange={v => updateComponentProperty(obj.id, comp.type, 'mass', v)} step={0.1} />
                <NumberInput label="Yerçekimi" value={(comp.properties.gravityScale as number) ?? 1} onChange={v => updateComponentProperty(obj.id, comp.type, 'gravityScale', v)} step={0.1} />
                <ToggleInput label="Kinematik" value={(comp.properties.isKinematic as boolean) ?? false} onChange={v => updateComponentProperty(obj.id, comp.type, 'isKinematic', v)} />
              </div>
            )}
            {comp.enabled && comp.type === 'BoxCollider' && (
              <div className="flex flex-col gap-1.5 pl-2">
                <Vec2Input label="Boyut" value={(comp.properties.size as { x: number; y: number }) ?? { x: 1, y: 1 }} onChange={v => updateComponentProperty(obj.id, comp.type, 'size', v)} />
                <ToggleInput label="Tetikleyici" value={(comp.properties.isTrigger as boolean) ?? false} onChange={v => updateComponentProperty(obj.id, comp.type, 'isTrigger', v)} />
              </div>
            )}
            <div className="h-px bg-border/50" />
          </div>
        ))}

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-text-secondary font-medium">Scriptler</span>
            <button onClick={() => setShowScriptPicker(!showScriptPicker)}
              className="text-[10px] text-accent hover:text-accent-hover cursor-pointer">+ Ekle</button>
          </div>

          {obj.scriptBindings.length === 0 && (
            <div className="text-[10px] text-text-muted pl-2">Script yok</div>
          )}

          {obj.scriptBindings.map(binding => {
            const asset = project?.assets[binding.scriptId];
            const scriptProps = asset?.scriptProperties || [];
            return (
              <div key={binding.scriptId} className="flex flex-col gap-1 pl-2 py-1 rounded hover:bg-surface-hover group">
                <div className="flex items-center gap-2">
                  <span className="text-[9px] font-mono font-bold" style={{ color: binding.scriptType === 'js' ? '#f59e0b' : '#7c3aed' }}>
                    {binding.scriptType === 'js' ? 'JS' : 'NB'}
                  </span>
                  <button onClick={() => openScript(binding.scriptId)}
                    className="flex-1 text-left text-[11px] text-text-secondary hover:text-text-primary cursor-pointer truncate">
                    {asset?.name || 'Bilinmeyen'}
                  </button>
                  <button onClick={() => detachScript(obj.id, binding.scriptId)}
                    className="w-4 h-4 flex items-center justify-center text-[9px] text-text-muted opacity-0 group-hover:opacity-100 hover:text-error cursor-pointer">
                    ✕
                  </button>
                </div>
                
                {scriptProps.length > 0 && (
                  <div className="flex flex-col gap-1 pl-4 border-l border-border/30">
                    <span className="text-[9px] text-text-muted uppercase tracking-wide">Properties</span>
                    {scriptProps.map(prop => (
                      <PropertyInput
                        key={prop.name}
                        prop={prop}
                        value={binding.properties?.[prop.name] ?? prop.defaultValue}
                        onChange={(v) => updateComponentProperty(obj.id, `Script:${binding.scriptId}`, prop.name, v)}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {showScriptPicker && availableScripts.length > 0 && (
            <div className="bg-input border border-border rounded p-1.5 flex flex-col gap-0.5">
              {availableScripts.map(asset => {
                const isBound = obj.scriptBindings.some(b => b.scriptId === asset.id);
                return (
                  <button key={asset.id}
                    onClick={() => { if (!isBound) attachScript(obj.id, asset.id, asset.type as 'js' | 'nimble'); setShowScriptPicker(false); }}
                    className={`flex items-center gap-2 px-2 py-1 rounded text-[11px] text-left cursor-pointer ${
                      isBound ? 'text-text-muted' : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary'
                    }`}
                    disabled={isBound}
                  >
                    <span className="text-[9px] font-mono font-bold" style={{ color: asset.type === 'js' ? '#f59e0b' : '#7c3aed' }}>
                      {asset.type === 'js' ? 'JS' : 'NB'}
                    </span>
                    <span className="truncate">{asset.name}</span>
                    {isBound && <span className="text-[9px] text-text-muted ml-auto">bağlı</span>}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
