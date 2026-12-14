import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CMS_SECTIONS,
  type CmsBlockOverride,
  type CmsContentMap,
  type CmsElementMeta,
  type CmsMessage,
  type CmsSectionId,
  type CmsSelectedPayload,
} from '../../../cms/cmsTypes';
import {
  fetchAdminCms,
  publishAdminCms,
  resetAdminCms,
  saveAdminCmsDraft,
  uploadCmsImage,
} from '../../../services/cmsApi';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  CloudUpload,
  Eye,
  EyeOff,
  ImageIcon,
  ImageUpload,
  Layers,
  Loader2,
  Minus,
  Monitor,
  Plus,
  Redo2,
  RotateCcw,
  Smartphone,
  Tablet,
  Undo2,
  X,
} from '../../ui/icons';
import './ContentStudioView.css';

type ViewportDevice = 'desktop' | 'tablet' | 'mobile';

const DEVICE_WIDTHS: Record<ViewportDevice, number> = {
  desktop: 1440,
  tablet: 768,
  mobile: 390,
};

const QUICK_COLORS = [
  '#ffffff',
  '#e4e4e7',
  '#a1a1aa',
  '#09090b',
  '#a855f7',
  '#38bdf8',
  '#10b981',
  '#f59e0b',
];

const FONT_WEIGHTS = [
  { value: 400, label: 'Regular' },
  { value: 500, label: 'Medium' },
  { value: 600, label: 'Semibold' },
  { value: 700, label: 'Bold' },
  { value: 800, label: 'ExtraBold' },
];

function emitAdminToast(msg: string) {
  window.dispatchEvent(new CustomEvent('gymflow:admin-toast', { detail: msg }));
}

function deepClone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

function stableJson(obj: unknown): string {
  return JSON.stringify(obj || {});
}

export const ContentStudioView: React.FC = () => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTargetIdRef = useRef<string | null>(null);

  const [draft, setDraft] = useState<CmsContentMap>({});
  const [savedDraftSnapshot, setSavedDraftSnapshot] = useState<string>('{}');
  const [published, setPublished] = useState<CmsContentMap>({});
  const [publishedAt, setPublishedAt] = useState<string | null>(null);

  const [past, setPast] = useState<CmsContentMap[]>([]);
  const [future, setFuture] = useState<CmsContentMap[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isIframeReady, setIsIframeReady] = useState(false);

  const [device, setDevice] = useState<ViewportDevice>('desktop');
  const [zoom, setZoom] = useState<number>(0.72);
  const [activeSection, setActiveSection] = useState<CmsSectionId>('hero');
  const [isLayersOpen, setIsLayersOpen] = useState<boolean>(true);
  const [showHidden, setShowHidden] = useState<boolean>(true);
  const [resetMenuOpen, setResetMenuOpen] = useState<boolean>(false);

  const [elements, setElements] = useState<CmsElementMeta[]>([]);
  const [selected, setSelected] = useState<CmsSelectedPayload | null>(null);

  const draftRef = useRef(draft);
  draftRef.current = draft;

  const isDirtyLocal = stableJson(draft) !== savedDraftSnapshot;
  const hasUnpublishedChanges = stableJson(draft) !== stableJson(published);
  const editedCount = Object.keys(draft).length;

  const postToCanvas = useCallback((msg: CmsMessage) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(msg, window.location.origin);
  }, []);

  // Load saved draft & published state from Laravel SQLite backend
  useEffect(() => {
    let active = true;
    void fetchAdminCms()
      .then((res) => {
        if (!active) return;
        setDraft(res.draft);
        setSavedDraftSnapshot(stableJson(res.draft));
        setPublished(res.published);
        setPublishedAt(res.published_at);
      })
      .catch((err) => {
        if (!active) return;
        emitAdminToast(err?.message || 'Could not load CMS state from server.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Compute comfortable initial fit-to-stage zoom whenever device or layers panel changes
  const computeFitZoom = useCallback(
    (targetDevice: ViewportDevice) => {
      const stageWidth = stageRef.current?.clientWidth || 1080;
      const available = Math.max(320, stageWidth - 56);
      const artboardWidth = DEVICE_WIDTHS[targetDevice];
      if (targetDevice === 'mobile') return 1;
      if (targetDevice === 'tablet') return Math.min(0.95, Number((available / artboardWidth).toFixed(2)));
      return Math.max(0.5, Math.min(0.95, Number((available / artboardWidth).toFixed(2))));
    },
    []
  );

  useEffect(() => {
    setZoom(computeFitZoom(device));
  }, [device, isLayersOpen, computeFitZoom]);

  // Push current draft + showHidden down to iframe whenever ready or mutated
  useEffect(() => {
    if (!isIframeReady) return;
    postToCanvas({ type: 'CMS_SYNC_CONTENT', content: draft, showHidden });
  }, [draft, showHidden, isIframeReady, postToCanvas]);

  const applyBlockPatch = useCallback(
    (
      id: string,
      blockType: 'text' | 'image',
      patch: Partial<CmsBlockOverride>,
      commitHistory = true
    ) => {
      setDraft((prev) => {
        if (commitHistory) {
          setPast((h) => [...h.slice(-39), deepClone(prev)]);
          setFuture([]);
        }
        const existing = prev[id] || { type: blockType };
        const nextStyle = {
          ...(existing.style || {}),
          ...(patch.style || {}),
        };
        return {
          ...prev,
          [id]: {
            ...existing,
            ...patch,
            type: blockType,
            style: nextStyle,
          },
        };
      });
    },
    []
  );

  const handleResetElement = useCallback((id: string) => {
    setDraft((prev) => {
      if (!(id in prev)) return prev;
      setPast((h) => [...h.slice(-39), deepClone(prev)]);
      setFuture([]);
      const next = { ...prev };
      delete next[id];
      return next;
    });
    emitAdminToast('Element reset to default.');
  }, []);

  const handleUndo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0) return prevPast;
      const previous = prevPast[prevPast.length - 1];
      setFuture((f) => [deepClone(draftRef.current), ...f.slice(0, 39)]);
      setDraft(previous);
      return prevPast.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setFuture((prevFuture) => {
      if (prevFuture.length === 0) return prevFuture;
      const next = prevFuture[0];
      setPast((p) => [...p.slice(-39), deepClone(draftRef.current)]);
      setDraft(next);
      return prevFuture.slice(1);
    });
  }, []);

  const handleSaveDraft = useCallback(async () => {
    if (isSavingDraft) return;
    setIsSavingDraft(true);
    try {
      const res = await saveAdminCmsDraft(draftRef.current);
      setSavedDraftSnapshot(stableJson(res.draft));
      setPublished(res.published);
      setPublishedAt(res.published_at);
      emitAdminToast('Draft saved to database.');
    } catch (err: any) {
      emitAdminToast(err?.message || 'Failed to save draft.');
    } finally {
      setIsSavingDraft(false);
    }
  }, [isSavingDraft]);

  const handlePublish = useCallback(async () => {
    if (isPublishing) return;
    setIsPublishing(true);
    try {
      const res = await publishAdminCms(draftRef.current);
      setDraft(res.draft);
      setSavedDraftSnapshot(stableJson(res.draft));
      setPublished(res.published);
      setPublishedAt(res.published_at);
      emitAdminToast('Published live! Public website updated.');
    } catch (err: any) {
      emitAdminToast(err?.message || 'Failed to publish changes.');
    } finally {
      setIsPublishing(false);
    }
  }, [isPublishing]);

  const handleResetScope = useCallback(async (scope: 'discard_draft' | 'defaults') => {
    setResetMenuOpen(false);
    try {
      setPast((h) => [...h.slice(-39), deepClone(draftRef.current)]);
      setFuture([]);
      const res = await resetAdminCms(scope, false);
      setDraft(res.draft);
      setSavedDraftSnapshot(stableJson(res.draft));
      setPublished(res.published);
      setPublishedAt(res.published_at);
      emitAdminToast(
        scope === 'discard_draft'
          ? 'Draft reverted to currently published version.'
          : 'Canvas reset to original defaults. Click Publish Live to apply publicly.'
      );
    } catch (err: any) {
      emitAdminToast(err?.message || 'Failed to reset content.');
    }
  }, []);

  const triggerUploadFor = useCallback((id: string) => {
    uploadTargetIdRef.current = id;
    fileInputRef.current?.click();
  }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const targetId = uploadTargetIdRef.current || selected?.id;
    if (!file || !targetId) return;

    setIsUploading(true);
    try {
      const { url } = await uploadCmsImage(file);
      applyBlockPatch(targetId, 'image', { imageUrl: url }, true);
      emitAdminToast('Image uploaded and applied on canvas.');
    } catch (err: any) {
      emitAdminToast(err?.message || 'Image upload failed.');
    } finally {
      setIsUploading(false);
    }
  };

  // Listen to messages from the preview iframe
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const msg = event.data as CmsMessage | undefined;
      if (!msg || typeof msg !== 'object' || !('type' in msg)) return;

      if (msg.type === 'CMS_READY') {
        setIsIframeReady(true);
        postToCanvas({ type: 'CMS_SYNC_CONTENT', content: draftRef.current, showHidden });
      } else if (msg.type === 'CMS_REGISTER_ELEMENTS') {
        setElements(msg.elements || []);
      } else if (msg.type === 'CMS_SELECT_ELEMENT') {
        setSelected(msg.payload);
        if (msg.payload?.meta?.section) {
          setActiveSection(msg.payload.meta.section);
        }
      } else if (msg.type === 'CMS_PATCH_BLOCK') {
        applyBlockPatch(msg.id, msg.blockType, msg.patch, msg.commitHistory ?? true);
      } else if (msg.type === 'CMS_RESET_BLOCK') {
        handleResetElement(msg.id);
      } else if (msg.type === 'CMS_REQUEST_IMAGE_UPLOAD') {
        triggerUploadFor(msg.id);
      } else if (msg.type === 'CMS_SHORTCUT') {
        if (msg.action === 'undo') handleUndo();
        else if (msg.action === 'redo') handleRedo();
        else if (msg.action === 'save') void handleSaveDraft();
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [
    applyBlockPatch,
    handleRedo,
    handleResetElement,
    handleSaveDraft,
    handleUndo,
    postToCanvas,
    showHidden,
    triggerUploadFor,
  ]);

  // Global keyboard shortcuts when focused in the parent Admin window
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA') return;
      if (e.ctrlKey || e.metaKey) {
        if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
          e.preventDefault();
          handleUndo();
        } else if (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey)) {
          e.preventDefault();
          handleRedo();
        } else if (e.key.toLowerCase() === 's') {
          e.preventDefault();
          void handleSaveDraft();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, handleSaveDraft]);

  const handleJumpSection = (sectionId: CmsSectionId) => {
    setActiveSection(sectionId);
    postToCanvas({ type: 'CMS_SCROLL_TO_SECTION', sectionId });
  };

  const handleSelectLayer = (el: CmsElementMeta) => {
    setActiveSection(el.section);
    postToCanvas({ type: 'CMS_FOCUS_ELEMENT', id: el.id });
  };

  const activeOverride: CmsBlockOverride | undefined = selected ? draft[selected.id] : undefined;
  const activeStyle = activeOverride?.style || {};

  const currentFontSize = activeStyle.fontSize ?? selected?.computed.fontSize ?? 16;
  const currentFontWeight = activeStyle.fontWeight ?? selected?.computed.fontWeight ?? 500;
  const currentColor = activeStyle.color ?? selected?.computed.color ?? '#ffffff';
  const currentAlign = activeStyle.textAlign ?? selected?.computed.textAlign ?? 'left';
  const currentScale = activeStyle.scale ?? 1;
  const currentRadius = activeStyle.borderRadius ?? 0;
  const currentFit = activeStyle.objectFit ?? 'cover';
  const currentX = activeStyle.x ?? 0;
  const currentY = activeStyle.y ?? 0;
  const isSelectedHidden = Boolean(activeStyle.hidden);

  const sectionElements = useMemo(
    () => elements.filter((el) => el.section === activeSection),
    [elements, activeSection]
  );

  const artboardWidth = DEVICE_WIDTHS[device];

  return (
    <div className="cms-studio-root">
      {/* Hidden File Input for Direct Image Replacement */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
        style={{ display: 'none' }}
        onChange={handleFileChange}
      />

      {/* ─── Row 1: Canva Top Studio Action Bar ──────────────────────────── */}
      <div className="cms-topbar">
        <div className="cms-topbar-left">
          <button
            type="button"
            className={`cms-icon-btn ${isLayersOpen ? 'active' : ''}`}
            onClick={() => setIsLayersOpen((v) => !v)}
            title="Toggle Sections & Layers Panel"
          >
            <Layers size={15} />
            <span>Layers</span>
          </button>

          <div className="cms-divider" />

          <button
            type="button"
            className="cms-icon-btn"
            disabled={past.length === 0}
            onClick={handleUndo}
            title="Undo (Ctrl+Z)"
          >
            <Undo2 size={15} />
          </button>
          <button
            type="button"
            className="cms-icon-btn"
            disabled={future.length === 0}
            onClick={handleRedo}
            title="Redo (Ctrl+Y)"
          >
            <Redo2 size={15} />
          </button>

          <div className="cms-divider" />

          <div className="cms-status-pill" data-state={hasUnpublishedChanges || isDirtyLocal ? 'draft' : 'live'}>
            <span className="cms-status-dot" />
            <span>
              {isLoading
                ? 'Syncing...'
                : isDirtyLocal
                ? 'Unsaved edits'
                : hasUnpublishedChanges
                ? 'Draft saved · Unpublished'
                : publishedAt
                ? 'Published live'
                : 'Default live'}
            </span>
            {editedCount > 0 && <span className="cms-edit-badge">{editedCount}</span>}
          </div>
        </div>

        {/* Center: Device Breakpoint Switcher + Zoom */}
        <div className="cms-topbar-center">
          <div className="cms-segmented">
            <button
              type="button"
              className={`cms-seg-btn ${device === 'desktop' ? 'active' : ''}`}
              onClick={() => setDevice('desktop')}
              title="Desktop 1440px"
            >
              <Monitor size={14} />
              <span>Desktop</span>
            </button>
            <button
              type="button"
              className={`cms-seg-btn ${device === 'tablet' ? 'active' : ''}`}
              onClick={() => setDevice('tablet')}
              title="Tablet 768px"
            >
              <Tablet size={14} />
            </button>
            <button
              type="button"
              className={`cms-seg-btn ${device === 'mobile' ? 'active' : ''}`}
              onClick={() => setDevice('mobile')}
              title="Mobile 390px"
            >
              <Smartphone size={14} />
            </button>
          </div>

          <div className="cms-zoom-group">
            <button
              type="button"
              className="cms-zoom-btn"
              onClick={() => setZoom((z) => Math.max(0.45, Number((z - 0.08).toFixed(2))))}
              title="Zoom out"
            >
              <Minus size={13} />
            </button>
            <button
              type="button"
              className="cms-zoom-val"
              onClick={() => setZoom(computeFitZoom(device))}
              title="Fit to screen"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              className="cms-zoom-btn"
              onClick={() => setZoom((z) => Math.min(1.15, Number((z + 0.08).toFixed(2))))}
              title="Zoom in"
            >
              <Plus size={13} />
            </button>
          </div>
        </div>

        {/* Right: Reset / Save Draft / Publish Live */}
        <div className="cms-topbar-right">
          <div className="cms-reset-wrap">
            <button
              type="button"
              className="cms-secondary-btn"
              onClick={() => setResetMenuOpen((v) => !v)}
              title="Reset options"
            >
              <RotateCcw size={14} />
              <span>Reset</span>
            </button>
            {resetMenuOpen && (
              <div className="cms-reset-dropdown">
                <button
                  type="button"
                  onClick={() => handleResetScope('discard_draft')}
                  disabled={!hasUnpublishedChanges && !isDirtyLocal}
                >
                  <strong>Discard Draft</strong>
                  <span>Revert canvas back to currently published live site</span>
                </button>
                <button type="button" onClick={() => handleResetScope('defaults')}>
                  <strong>Reset to Original Defaults</strong>
                  <span>Clear all text, image, and style overrides</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            className="cms-secondary-btn"
            onClick={handleSaveDraft}
            disabled={isSavingDraft || !isDirtyLocal}
          >
            {isSavingDraft ? <Loader2 size={14} className="animate-spin" /> : null}
            <span>{isSavingDraft ? 'Saving...' : 'Save Draft'}</span>
          </button>

          <button
            type="button"
            className="cms-publish-btn"
            onClick={handlePublish}
            disabled={isPublishing}
          >
            {isPublishing ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <CloudUpload size={14} />
            )}
            <span>{isPublishing ? 'Publishing...' : 'Publish Live'}</span>
          </button>
        </div>
      </div>

      {/* ─── Row 2: Canva Contextual Formatting Toolbar ─────────────────── */}
      <div className="cms-context-bar">
        {!selected ? (
          <div className="cms-context-empty">
            <span className="cms-hint-pill">Visual Editor Ready</span>
            <span className="cms-hint-text">
              Click any text or image directly on the website to style it. Double-click text to edit
              inline, or drag <strong>✥ Move</strong> and image corners to reposition &amp; resize.
            </span>
            <label className="cms-hidden-toggle">
              <input
                type="checkbox"
                checked={showHidden}
                onChange={(e) => setShowHidden(e.target.checked)}
              />
              <span>Show hidden elements</span>
            </label>
          </div>
        ) : selected.meta.type === 'text' ? (
          <div className="cms-context-tools">
            <div className="cms-selected-badge">
              <span className="cms-badge-type">T</span>
              <span>{selected.meta.label}</span>
            </div>

            <div className="cms-divider" />

            {/* Font Size Stepper */}
            <div className="cms-tool-group" title="Font Size">
              <button
                type="button"
                className="cms-step-btn"
                onClick={() =>
                  applyBlockPatch(
                    selected.id,
                    'text',
                    { style: { fontSize: Math.max(10, currentFontSize - 2) } },
                    true
                  )
                }
              >
                <Minus size={12} />
              </button>
              <span className="cms-step-val">{currentFontSize}px</span>
              <button
                type="button"
                className="cms-step-btn"
                onClick={() =>
                  applyBlockPatch(
                    selected.id,
                    'text',
                    { style: { fontSize: Math.min(120, currentFontSize + 2) } },
                    true
                  )
                }
              >
                <Plus size={12} />
              </button>
            </div>

            {/* Font Weight */}
            <select
              className="cms-weight-select"
              value={currentFontWeight}
              onChange={(e) =>
                applyBlockPatch(
                  selected.id,
                  'text',
                  { style: { fontWeight: Number(e.target.value) } },
                  true
                )
              }
              title="Font Weight"
            >
              {FONT_WEIGHTS.map((w) => (
                <option key={w.value} value={w.value}>
                  {w.label}
                </option>
              ))}
            </select>

            <div className="cms-divider" />

            {/* Color Swatches + Custom Color Picker */}
            <div className="cms-color-row">
              {QUICK_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  className={`cms-swatch ${currentColor.toLowerCase() === hex ? 'active' : ''}`}
                  style={{ backgroundColor: hex }}
                  onClick={() =>
                    applyBlockPatch(selected.id, 'text', { style: { color: hex } }, true)
                  }
                  title={`Color ${hex}`}
                />
              ))}
              <label className="cms-color-picker-wrap" title="Custom color">
                <input
                  type="color"
                  value={currentColor}
                  onChange={(e) =>
                    applyBlockPatch(selected.id, 'text', { style: { color: e.target.value } }, true)
                  }
                />
              </label>
            </div>

            <div className="cms-divider" />

            {/* Text Alignment */}
            <div className="cms-align-group">
              <button
                type="button"
                className={`cms-tool-btn ${currentAlign === 'left' ? 'active' : ''}`}
                onClick={() =>
                  applyBlockPatch(selected.id, 'text', { style: { textAlign: 'left' } }, true)
                }
                title="Align Left"
              >
                <AlignLeft size={14} />
              </button>
              <button
                type="button"
                className={`cms-tool-btn ${currentAlign === 'center' ? 'active' : ''}`}
                onClick={() =>
                  applyBlockPatch(selected.id, 'text', { style: { textAlign: 'center' } }, true)
                }
                title="Align Center"
              >
                <AlignCenter size={14} />
              </button>
              <button
                type="button"
                className={`cms-tool-btn ${currentAlign === 'right' ? 'active' : ''}`}
                onClick={() =>
                  applyBlockPatch(selected.id, 'text', { style: { textAlign: 'right' } }, true)
                }
                title="Align Right"
              >
                <AlignRight size={14} />
              </button>
            </div>

            <div className="cms-divider" />

            {/* Offset Position Readout */}
            {(currentX !== 0 || currentY !== 0) && (
              <button
                type="button"
                className="cms-chip-btn"
                onClick={() =>
                  applyBlockPatch(selected.id, 'text', { style: { x: 0, y: 0 } }, true)
                }
                title="Reset X/Y offset to 0"
              >
                <span>
                  Pos {currentX},{currentY}
                </span>
                <X size={11} />
              </button>
            )}

            {/* Editable Link URL for Link Text Blocks */}
            {selected.meta.defaultHref !== undefined && (
              <>
                <div className="cms-divider" />
                <input
                  type="url"
                  className="cms-url-input"
                  placeholder={selected.meta.defaultHref || 'https://...'}
                  value={activeOverride?.linkUrl ?? selected.meta.defaultHref}
                  onChange={(e) =>
                    applyBlockPatch(selected.id, 'text', { linkUrl: e.target.value }, false)
                  }
                  onBlur={(e) =>
                    applyBlockPatch(
                      selected.id,
                      'text',
                      { linkUrl: e.target.value.trim() || selected.meta.defaultHref },
                      true
                    )
                  }
                  title="Edit destination URL"
                  aria-label="Edit destination URL"
                />
              </>
            )}

            {/* Visibility + Reset Element */}
            <div className="cms-context-right">
              <button
                type="button"
                className={`cms-tool-btn ${isSelectedHidden ? 'active' : ''}`}
                onClick={() =>
                  applyBlockPatch(
                    selected.id,
                    'text',
                    { style: { hidden: !isSelectedHidden } },
                    true
                  )
                }
                title={isSelectedHidden ? 'Show element' : 'Hide element'}
              >
                {isSelectedHidden ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>

              <button
                type="button"
                className="cms-chip-btn"
                onClick={() => handleResetElement(selected.id)}
                disabled={!activeOverride}
                title="Reset this element to original"
              >
                <RotateCcw size={12} />
                <span>Reset</span>
              </button>
            </div>
          </div>
        ) : (
          /* ─── Image Contextual Toolbar ─── */
          <div className="cms-context-tools">
            <div className="cms-selected-badge">
              <ImageIcon size={13} />
              <span>{selected.meta.label}</span>
            </div>

            <div className="cms-divider" />

            <button
              type="button"
              className="cms-upload-primary-btn"
              disabled={isUploading}
              onClick={() => triggerUploadFor(selected.id)}
            >
              {isUploading ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <ImageUpload size={14} />
              )}
              <span>{isUploading ? 'Uploading...' : 'Replace Image'}</span>
            </button>

            <input
              type="url"
              className="cms-url-input"
              placeholder="Or paste image URL..."
              value={activeOverride?.imageUrl || ''}
              onChange={(e) =>
                applyBlockPatch(selected.id, 'image', { imageUrl: e.target.value }, false)
              }
              onBlur={(e) =>
                applyBlockPatch(selected.id, 'image', { imageUrl: e.target.value.trim() }, true)
              }
            />

            <div className="cms-divider" />

            {/* Scale Slider */}
            <div className="cms-slider-group">
              <span className="cms-mini-label">Scale</span>
              <input
                type="range"
                min={0.4}
                max={2}
                step={0.05}
                value={currentScale}
                onChange={(e) =>
                  applyBlockPatch(
                    selected.id,
                    'image',
                    { style: { scale: Number(e.target.value) } },
                    true
                  )
                }
              />
              <span className="cms-step-val">{Math.round(currentScale * 100)}%</span>
            </div>

            {/* Border Radius Stepper */}
            <div className="cms-tool-group" title="Corner Radius">
              <span className="cms-mini-label" style={{ paddingLeft: 6 }}>
                Radius
              </span>
              <button
                type="button"
                className="cms-step-btn"
                onClick={() =>
                  applyBlockPatch(
                    selected.id,
                    'image',
                    { style: { borderRadius: Math.max(0, currentRadius - 4) } },
                    true
                  )
                }
              >
                <Minus size={11} />
              </button>
              <span className="cms-step-val">{currentRadius}px</span>
              <button
                type="button"
                className="cms-step-btn"
                onClick={() =>
                  applyBlockPatch(
                    selected.id,
                    'image',
                    { style: { borderRadius: Math.min(64, currentRadius + 4) } },
                    true
                  )
                }
              >
                <Plus size={11} />
              </button>
            </div>

            {/* Fit Toggle */}
            <div className="cms-align-group">
              <button
                type="button"
                className={`cms-fit-btn ${currentFit === 'cover' ? 'active' : ''}`}
                onClick={() =>
                  applyBlockPatch(selected.id, 'image', { style: { objectFit: 'cover' } }, true)
                }
              >
                Cover
              </button>
              <button
                type="button"
                className={`cms-fit-btn ${currentFit === 'contain' ? 'active' : ''}`}
                onClick={() =>
                  applyBlockPatch(selected.id, 'image', { style: { objectFit: 'contain' } }, true)
                }
              >
                Contain
              </button>
            </div>

            <div className="cms-context-right">
              <button
                type="button"
                className={`cms-tool-btn ${isSelectedHidden ? 'active' : ''}`}
                onClick={() =>
                  applyBlockPatch(
                    selected.id,
                    'image',
                    { style: { hidden: !isSelectedHidden } },
                    true
                  )
                }
                title={isSelectedHidden ? 'Show image' : 'Hide image'}
              >
                {isSelectedHidden ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>

              <button
                type="button"
                className="cms-chip-btn"
                onClick={() => handleResetElement(selected.id)}
                disabled={!activeOverride}
              >
                <RotateCcw size={12} />
                <span>Reset</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ─── Main Canva Workspace Body: Left Navigator + Dot-Grid Stage ─── */}
      <div className="cms-workspace-body">
        {isLayersOpen && (
          <aside className="cms-layers-rail">
            <div className="cms-rail-section">
              <div className="cms-rail-heading">Page Sections</div>
              <div className="cms-section-list">
                {CMS_SECTIONS.map((sec) => {
                  const sectionPrefix =
                    sec.id === 'footer-modals'
                      ? 'footerModal.'
                      : sec.id === 'exercises'
                        ? 'exercises.'
                        : sec.id === 'footer'
                          ? 'footer.'
                          : null;
                  const sectionEditCount = sectionPrefix
                    ? Object.keys(draft).filter((k) => k.startsWith(sectionPrefix)).length
                    : elements.filter((el) => el.section === sec.id && Boolean(draft[el.id])).length;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      className={`cms-section-btn ${activeSection === sec.id ? 'active' : ''}`}
                      onClick={() => handleJumpSection(sec.id)}
                    >
                      <span>{sec.label}</span>
                      {sectionEditCount > 0 && (
                        <span className="cms-section-dot" title={`${sectionEditCount} edited`} />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="cms-rail-section cms-rail-layers-scroll">
              <div className="cms-rail-heading">
                Elements ({sectionElements.length})
              </div>
              <div className="cms-elements-list">
                {sectionElements.map((el) => {
                  const ov = draft[el.id];
                  const isItemSelected = selected?.id === el.id;
                  const isItemHidden = Boolean(ov?.style?.hidden);
                  return (
                    <button
                      key={el.id}
                      type="button"
                      className={`cms-layer-item ${isItemSelected ? 'active' : ''} ${
                        isItemHidden ? 'is-hidden' : ''
                      }`}
                      onClick={() => handleSelectLayer(el)}
                    >
                      <span className="cms-layer-kind">
                        {el.type === 'image' ? <ImageIcon size={12} /> : 'T'}
                      </span>
                      <span className="cms-layer-label">{el.label}</span>
                      {isItemHidden && <EyeOff size={12} className="cms-layer-muted-icon" />}
                      {ov && !isItemHidden && <span className="cms-layer-edited-dot" />}
                    </button>
                  );
                })}
                {sectionElements.length === 0 && (
                  <div className="cms-layers-empty">Loading canvas layers...</div>
                )}
              </div>
            </div>
          </aside>
        )}

        {/* Dot-Grid Infinite Artboard Stage */}
        <div className="cms-canvas-stage" ref={stageRef}>
          <div
            className="cms-artboard-sizer"
            style={{
              width: `${Math.round(artboardWidth * zoom)}px`,
              height: `calc(100% - 24px)`,
              minHeight: '600px',
            }}
          >
            <div
              className="cms-artboard-frame"
              style={{
                width: `${artboardWidth}px`,
                height: `${Math.round(100 / zoom)}%`,
                transform: `scale(${zoom})`,
                transformOrigin: 'top left',
              }}
            >
              <iframe
                ref={iframeRef}
                src="/?cms_preview=1"
                title="GymFlow Visual Content Canvas"
                className="cms-preview-iframe"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ContentStudioView;
