import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  CMS_SECTIONS,
  type CmsBlockOverride,
  type CmsComputedMetrics,
  type CmsContentMap,
  type CmsElementMeta,
  type CmsMessage,
  type CmsSectionId,
} from './cmsTypes';
import { fetchPublicSiteContent, getCachedPublicSiteContent } from '../services/cmsApi';
import './CmsCanvas.css';

interface CmsContextValue {
  isEditorMode: boolean;
  showHidden: boolean;
  content: CmsContentMap;
  selectedId: string | null;
  selectElement: (meta: CmsElementMeta, node: HTMLElement | null) => void;
  clearSelection: () => void;
  patchBlock: (
    id: string,
    blockType: 'text' | 'image',
    patch: Partial<CmsBlockOverride>,
    commitHistory?: boolean
  ) => void;
  resetBlock: (id: string) => void;
  requestImageUpload: (id: string) => void;
  registerElement: (meta: CmsElementMeta, node: HTMLElement | null) => void;
}

const CmsContext = createContext<CmsContextValue>({
  isEditorMode: false,
  showHidden: false,
  content: {},
  selectedId: null,
  selectElement: () => {},
  clearSelection: () => {},
  patchBlock: () => {},
  resetBlock: () => {},
  requestImageUpload: () => {},
  registerElement: () => {},
});

export function isCmsPreviewWindow(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('cms_preview') === '1';
}

function rgbToHex(rgb: string): string {
  const m = rgb.match(/\d+/g);
  if (!m || m.length < 3) return '#ffffff';
  return (
    '#' +
    m
      .slice(0, 3)
      .map((n) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, '0'))
      .join('')
  );
}

function measureElement(node: HTMLElement | null): CmsComputedMetrics {
  if (!node) {
    return {
      fontSize: 16,
      fontWeight: 500,
      color: '#ffffff',
      textAlign: 'left',
      width: 0,
      height: 0,
    };
  }
  const cs = window.getComputedStyle(node);
  const rect = node.getBoundingClientRect();
  const align = cs.textAlign === 'center' || cs.textAlign === 'right' ? cs.textAlign : 'left';
  return {
    fontSize: Math.round(parseFloat(cs.fontSize) || 16),
    fontWeight: parseInt(cs.fontWeight, 10) || 500,
    color: rgbToHex(cs.color || 'rgb(255,255,255)'),
    textAlign: align,
    width: Math.round(rect.width),
    height: Math.round(rect.height),
  };
}

export const CmsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isEditorMode = useMemo(() => isCmsPreviewWindow(), []);
  const [content, setContent] = useState<CmsContentMap>(() =>
    isEditorMode ? {} : getCachedPublicSiteContent()
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showHidden, setShowHidden] = useState<boolean>(true);

  const elementsMapRef = useRef<Map<string, { meta: CmsElementMeta; node: HTMLElement | null }>>(
    new Map()
  );
  const registerTimerRef = useRef<number | null>(null);

  const postToParent = useCallback((msg: CmsMessage) => {
    if (typeof window === 'undefined' || window.parent === window) return;
    window.parent.postMessage(msg, window.location.origin);
  }, []);

  const flushRegisteredElements = useCallback(() => {
    if (!isEditorMode) return;
    const list = Array.from(elementsMapRef.current.values()).map((entry) => entry.meta);
    postToParent({ type: 'CMS_REGISTER_ELEMENTS', elements: list });
  }, [isEditorMode, postToParent]);

  const registerElement = useCallback(
    (meta: CmsElementMeta, node: HTMLElement | null) => {
      if (!isEditorMode) return;
      if (!node) {
        elementsMapRef.current.delete(meta.id);
      } else {
        elementsMapRef.current.set(meta.id, { meta, node });
      }
      if (registerTimerRef.current) window.clearTimeout(registerTimerRef.current);
      registerTimerRef.current = window.setTimeout(flushRegisteredElements, 120);
    },
    [isEditorMode, flushRegisteredElements]
  );

  // Live mode: hydrate from Laravel public endpoint
  useEffect(() => {
    if (isEditorMode) return;
    let active = true;
    void fetchPublicSiteContent().then((loaded) => {
      if (active) setContent(loaded);
    });

    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'gymflow_site_content_published_v1') {
        setContent(getCachedPublicSiteContent());
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => {
      active = false;
      window.removeEventListener('storage', handleStorage);
    };
  }, [isEditorMode]);

  // Editor mode: wire body class, parent postMessage sync, click-outside & keyboard shortcuts
  useEffect(() => {
    if (!isEditorMode) return;
    document.body.classList.add('cms-editor-canvas-body');

    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const msg = event.data as CmsMessage | undefined;
      if (!msg || typeof msg !== 'object' || !('type' in msg)) return;

      if (msg.type === 'CMS_SYNC_CONTENT') {
        setContent(msg.content || {});
        if (typeof msg.showHidden === 'boolean') {
          setShowHidden(msg.showHidden);
        }
      } else if (msg.type === 'CMS_FOCUS_ELEMENT') {
        setSelectedId(msg.id);
        if (msg.id) {
          const entry = elementsMapRef.current.get(msg.id);
          if (entry?.node) {
            entry.node.scrollIntoView({ behavior: 'smooth', block: 'center' });
            postToParent({
              type: 'CMS_SELECT_ELEMENT',
              payload: {
                id: msg.id,
                meta: entry.meta,
                computed: measureElement(entry.node),
              },
            });
          }
        }
      } else if (msg.type === 'CMS_SCROLL_TO_SECTION') {
        window.dispatchEvent(
          new CustomEvent('gymflow:cms-section-jump', {
            detail: { sectionId: msg.sectionId },
          })
        );
        const sec = CMS_SECTIONS.find((s) => s.id === msg.sectionId);
        if (sec && msg.sectionId !== 'exercises') {
          window.setTimeout(() => {
            const el =
              document.getElementById(sec.domId) ||
              document.querySelector(`[data-cms-section="${sec.id}"]`);
            if (el) {
              el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            } else if (sec.id === 'hero') {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          }, 70);
        }
      }
    };

    const handleBackgroundClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('[data-cms-editable="true"]')) return;
      setSelectedId(null);
      postToParent({ type: 'CMS_SELECT_ELEMENT', payload: null });
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingText = Boolean(target?.isContentEditable || target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA');

      if (e.key === 'Escape') {
        if (target?.isContentEditable) {
          target.blur();
        }
        setSelectedId(null);
        postToParent({ type: 'CMS_SELECT_ELEMENT', payload: null });
        return;
      }

      if ((e.ctrlKey || e.metaKey) && !isEditingText) {
        if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
          e.preventDefault();
          postToParent({ type: 'CMS_SHORTCUT', action: 'undo' });
        } else if (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey)) {
          e.preventDefault();
          postToParent({ type: 'CMS_SHORTCUT', action: 'redo' });
        } else if (e.key.toLowerCase() === 's') {
          e.preventDefault();
          postToParent({ type: 'CMS_SHORTCUT', action: 'save' });
        }
      }
    };

    window.addEventListener('message', handleMessage);
    document.addEventListener('mousedown', handleBackgroundClick);
    window.addEventListener('keydown', handleKeyDown);

    postToParent({ type: 'CMS_READY' });
    const regTimer = window.setTimeout(flushRegisteredElements, 350);

    return () => {
      document.body.classList.remove('cms-editor-canvas-body');
      window.removeEventListener('message', handleMessage);
      document.removeEventListener('mousedown', handleBackgroundClick);
      window.removeEventListener('keydown', handleKeyDown);
      window.clearTimeout(regTimer);
      if (registerTimerRef.current) window.clearTimeout(registerTimerRef.current);
    };
  }, [isEditorMode, postToParent, flushRegisteredElements]);

  const selectElement = useCallback(
    (meta: CmsElementMeta, node: HTMLElement | null) => {
      if (!isEditorMode) return;
      setSelectedId(meta.id);
      postToParent({
        type: 'CMS_SELECT_ELEMENT',
        payload: {
          id: meta.id,
          meta,
          computed: measureElement(node),
        },
      });
    },
    [isEditorMode, postToParent]
  );

  const clearSelection = useCallback(() => {
    setSelectedId(null);
    postToParent({ type: 'CMS_SELECT_ELEMENT', payload: null });
  }, [postToParent]);

  const patchBlock = useCallback(
    (
      id: string,
      blockType: 'text' | 'image',
      patch: Partial<CmsBlockOverride>,
      commitHistory = true
    ) => {
      setContent((prev) => {
        const existing = prev[id] || { type: blockType };
        return {
          ...prev,
          [id]: {
            ...existing,
            ...patch,
            type: blockType,
            style: {
              ...(existing.style || {}),
              ...(patch.style || {}),
            },
          },
        };
      });
      postToParent({
        type: 'CMS_PATCH_BLOCK',
        id,
        blockType,
        patch,
        commitHistory,
      });
    },
    [postToParent]
  );

  const resetBlock = useCallback(
    (id: string) => {
      setContent((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      postToParent({ type: 'CMS_RESET_BLOCK', id });
    },
    [postToParent]
  );

  const requestImageUpload = useCallback(
    (id: string) => {
      postToParent({ type: 'CMS_REQUEST_IMAGE_UPLOAD', id });
    },
    [postToParent]
  );

  const value = useMemo<CmsContextValue>(
    () => ({
      isEditorMode,
      showHidden,
      content,
      selectedId,
      selectElement,
      clearSelection,
      patchBlock,
      resetBlock,
      requestImageUpload,
      registerElement,
    }),
    [
      isEditorMode,
      showHidden,
      content,
      selectedId,
      selectElement,
      clearSelection,
      patchBlock,
      resetBlock,
      requestImageUpload,
      registerElement,
    ]
  );

  return <CmsContext.Provider value={value}>{children}</CmsContext.Provider>;
};

export function useCms() {
  return useContext(CmsContext);
}

export function useCmsSectionScrollHelper(sectionId: CmsSectionId) {
  const { isEditorMode } = useCms();
  return isEditorMode ? { 'data-cms-section': sectionId } : {};
}
