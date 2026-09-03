'use client';

import { useState, useRef, useEffect, useCallback } from 'react';

export type MenuItem = {
  label: string;
  shortcut?: string;
  action?: () => void;
  divider?: boolean;
  disabled?: boolean;
  checked?: boolean;
  children?: MenuItem[];
} | {
  divider: true;
  label?: string;
};

interface MenuBarProps {
  menus: Record<string, MenuItem[]>;
}

export default function MenuBar({ menus }: MenuBarProps) {
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [hovering, setHovering] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const closeMenu = useCallback(() => {
    setOpenMenu(null);
    setHovering(false);
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        closeMenu();
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [closeMenu]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeMenu();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [closeMenu]);

  const handleMenuClick = (name: string) => {
    if (openMenu === name) {
      closeMenu();
    } else {
      setOpenMenu(name);
      setHovering(true);
    }
  };

  const handleMenuHover = (name: string) => {
    if (hovering && openMenu) {
      setOpenMenu(name);
    }
  };

  const renderItems = (items: MenuItem[], depth = 0) => {
    return items.map((item, i) => {
      if ('divider' in item && item.divider) {
        return <div key={i} className="h-px bg-border my-1 mx-2" />;
      }

      if ('children' in item && item.children) {
        return (
          <div key={i} className="relative group/submenu">
            <div
              className="flex items-center justify-between px-3 py-1.5 text-[11px] text-text-secondary
                         hover:bg-surface-hover hover:text-text-primary cursor-pointer"
            >
              <span>{item.label}</span>
              <span className="text-[10px] text-text-muted ml-4">▸</span>
            </div>
            <div className="hidden group-hover/submenu:block absolute left-full top-0
                           bg-panel border border-border rounded shadow-xl min-w-[180px] py-1 z-50">
              {renderItems(item.children, depth + 1)}
            </div>
          </div>
        );
      }

      return (
        <div
          key={i}
          className={`flex items-center justify-between px-3 py-1.5 text-[11px] cursor-pointer transition-colors ${
            'disabled' in item && item.disabled
              ? 'text-text-muted cursor-default'
              : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary'
          }`}
          onClick={() => {
            if (!('disabled' in item && item.disabled) && 'action' in item && item.action) {
              item.action();
              closeMenu();
            }
          }}
        >
          <div className="flex items-center gap-2">
            {'checked' in item && item.checked !== undefined && (
              <span className="w-3 text-center text-[10px]">
                {item.checked ? '✓' : ''}
              </span>
            )}
            <span>{item.label}</span>
          </div>
          {'shortcut' in item && item.shortcut && (
            <span className="text-[10px] text-text-muted ml-6">{item.shortcut}</span>
          )}
        </div>
      );
    });
  };

  return (
    <div ref={menuRef} className="flex items-center">
      {Object.entries(menus).map(([name, items]) => (
        <div key={name} className="relative">
          <button
            className={`h-7 px-2.5 rounded text-[11px] cursor-pointer transition-colors ${
              openMenu === name
                ? 'bg-surface-hover text-text-primary'
                : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary'
            }`}
            onClick={() => handleMenuClick(name)}
            onMouseEnter={() => handleMenuHover(name)}
          >
            {name}
          </button>
          {openMenu === name && (
            <div className="absolute left-0 top-full bg-panel border border-border rounded shadow-xl min-w-[220px] py-1 z-50">
              {renderItems(items)}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
