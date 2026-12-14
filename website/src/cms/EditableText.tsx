import React, { useEffect, useRef, useState } from 'react';
import { useCms } from './CmsContext';
import type { CmsSectionId } from './cmsTypes';

type TextTag = 'span' | 'p' | 'h1' | 'h2' | 'h3' | 'h4' | 'div';

interface EditableTextProps {
  id: string;
  label: string;
  section: CmsSectionId;
  defaultText: string;
  defaultHref?: string;
  as?: TextTag;
  className?: string;
  style?: React.CSSProperties;
  multiline?: boolean;
}

export const EditableText: React.FC<EditableTextProps> = ({
  id,
  label,
  section,
  defaultText,
  defaultHref,
  as = 'span',
  className = '',
  style,
  multiline = true,
}) => {
  const {
    isEditorMode,
    showHidden,
    content,
    selectedId,
    selectElement,
    patchBlock,
    registerElement,
  } = useCms();

  const nodeRef = useRef<HTMLElement | null>(null);
  const textRef = useRef<HTMLElement | null>(null);
  const editSeedRef = useRef<string>('');
  const [isEditingInline, setIsEditingInline] = useState(false);
  const [dragCoords, setDragCoords] = useState<{ x: number; y: number } | null>(null);

  const override = content[id];
  const overrideStyle = override?.style || {};
  const isHidden = Boolean(overrideStyle.hidden);
  const displayText = override?.text !== undefined ? override.text : defaultText;
  const isSelected = isEditorMode && selectedId === id;

  useEffect(() => {
    registerElement(
      { id, label, section, type: 'text', defaultText, defaultHref },
      nodeRef.current
    );
    return () => registerElement({ id, label, section, type: 'text', defaultText, defaultHref }, null);
  }, [id, label, section, defaultText, defaultHref, registerElement]);

  // Exit inline edit when deselected
  useEffect(() => {
    if (!isSelected && isEditingInline) {
      setIsEditingInline(false);
    }
  }, [isSelected, isEditingInline]);

  // Keep DOM text synchronized when not actively typing (e.g. Undo/Redo/Reset)
  useEffect(() => {
    if (!isEditingInline && textRef.current && textRef.current.innerText !== displayText) {
      textRef.current.innerText = displayText;
    }
  }, [displayText, isEditingInline]);

  if (!isEditorMode && isHidden) {
    return null;
  }

  if (isEditorMode && isHidden && !showHidden) {
    return null;
  }

  const x = overrideStyle.x ?? 0;
  const y = overrideStyle.y ?? 0;
  const hasOffset = x !== 0 || y !== 0;

  const computedInlineStyle: React.CSSProperties = {
    ...(style || {}),
    ...(overrideStyle.fontSize ? { fontSize: `${overrideStyle.fontSize}px` } : {}),
    ...(overrideStyle.fontWeight ? { fontWeight: overrideStyle.fontWeight } : {}),
    ...(overrideStyle.color
      ? {
          color: overrideStyle.color,
          WebkitTextFillColor: overrideStyle.color,
          backgroundImage: 'none',
        }
      : {}),
    ...(overrideStyle.textAlign ? { textAlign: overrideStyle.textAlign } : {}),
    ...(overrideStyle.maxWidth ? { maxWidth: `${overrideStyle.maxWidth}px` } : {}),
    ...(hasOffset
      ? {
          transform: `${style?.transform ? `${style.transform} ` : ''}translate(${x}px, ${y}px)`,
        }
      : {}),
  };

  const Tag = as as any;

  // Live public website: render cleanly without any Canva chrome
  if (!isEditorMode) {
    return (
      <Tag className={className} style={computedInlineStyle}>
        {displayText}
      </Tag>
    );
  }

  const enterInlineEdit = (clientX?: number, clientY?: number) => {
    editSeedRef.current = displayText;
    setIsEditingInline(true);
    window.setTimeout(() => {
      const el = textRef.current;
      if (!el) return;
      el.focus();
      const sel = window.getSelection();
      if (!sel) return;

      let placed = false;
      if (typeof clientX === 'number' && typeof clientY === 'number') {
        const docAny = document as any;
        if (typeof docAny.caretRangeFromPoint === 'function') {
          const caretRange: Range | null = docAny.caretRangeFromPoint(clientX, clientY);
          if (caretRange && el.contains(caretRange.startContainer)) {
            sel.removeAllRanges();
            sel.addRange(caretRange);
            placed = true;
          }
        } else if (typeof docAny.caretPositionFromPoint === 'function') {
          const pos = docAny.caretPositionFromPoint(clientX, clientY);
          if (pos && el.contains(pos.offsetNode)) {
            const range = document.createRange();
            range.setStart(pos.offsetNode, pos.offset);
            range.collapse(true);
            sel.removeAllRanges();
            sel.addRange(range);
            placed = true;
          }
        }
      }

      if (!placed) {
        const range = document.createRange();
        range.selectNodeContents(el);
        range.collapse(false);
        sel.removeAllRanges();
        sel.addRange(range);
      }
    }, 0);
  };

  const handleSelectClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isEditingInline) {
      return;
    }
    e.preventDefault();
    if (!isSelected) {
      selectElement({ id, label, section, type: 'text', defaultText, defaultHref }, nodeRef.current);
    } else {
      enterInlineEdit(e.clientX, e.clientY);
    }
  };

  const handleDoubleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    selectElement({ id, label, section, type: 'text', defaultText, defaultHref }, nodeRef.current);
    if (!isEditingInline) {
      enterInlineEdit(e.clientX, e.clientY);
    }
  };

  const handleBlur = () => {
    setIsEditingInline(false);
    const nextText = (textRef.current?.innerText ?? displayText).replace(/\r\n/g, '\n');
    if (nextText !== displayText) {
      patchBlock(id, 'text', { text: nextText }, true);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    e.stopPropagation();
    if (!multiline && e.key === 'Enter') {
      e.preventDefault();
      (e.currentTarget as HTMLElement).blur();
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      if (textRef.current) textRef.current.innerText = displayText;
      setIsEditingInline(false);
      (e.currentTarget as HTMLElement).blur();
    }
  };

  const handleMovePointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const originX = x;
    const originY = y;
    let latestX = originX;
    let latestY = originY;

    const onMove = (ev: PointerEvent) => {
      latestX = Math.round(originX + (ev.clientX - startX));
      latestY = Math.round(originY + (ev.clientY - startY));
      setDragCoords({ x: latestX, y: latestY });
      patchBlock(id, 'text', { style: { x: latestX, y: latestY } }, false);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setDragCoords(null);
      if (latestX !== originX || latestY !== originY) {
        patchBlock(id, 'text', { style: { x: latestX, y: latestY } }, true);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleWidthResizeDown = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const rect = nodeRef.current?.getBoundingClientRect();
    const originWidth = overrideStyle.maxWidth || Math.round(rect?.width || 320);
    let latestWidth = originWidth;

    const onMove = (ev: PointerEvent) => {
      latestWidth = Math.max(80, Math.round(originWidth + (ev.clientX - startX)));
      patchBlock(id, 'text', { style: { maxWidth: latestWidth } }, false);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (latestWidth !== originWidth) {
        patchBlock(id, 'text', { style: { maxWidth: latestWidth } }, true);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <Tag
      ref={nodeRef}
      data-cms-editable="true"
      data-cms-id={id}
      data-cms-selected={isSelected ? 'true' : undefined}
      data-cms-editing={isEditingInline ? 'true' : undefined}
      data-cms-hidden={isHidden ? 'true' : undefined}
      className={`${className} cms-editable-node cms-editable-text`.trim()}
      style={computedInlineStyle}
      onClick={handleSelectClick}
      onDoubleClick={handleDoubleClick}
    >
      {/* Hover & selection Canva pill */}
      <span className="cms-node-tag" contentEditable={false}>
        {label}
        {isHidden ? ' (Hidden)' : ''}
        {dragCoords ? ` · ${dragCoords.x}, ${dragCoords.y}` : ''}
      </span>

      {/* Canva Move Drag Handle + Right Width Resize Handle */}
      {isSelected && (
        <>
          <span
            className="cms-move-handle"
            contentEditable={false}
            title="Drag to reposition"
            onPointerDown={handleMovePointerDown}
          >
            ✥ Move
          </span>
          <span
            className="cms-width-handle"
            contentEditable={false}
            title="Drag to resize text box width"
            onPointerDown={handleWidthResizeDown}
          />
        </>
      )}

      <span
        ref={textRef}
        className="cms-editable-inner"
        contentEditable={isEditingInline}
        suppressContentEditableWarning
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        onInput={(e) => {
          const val = (e.currentTarget.innerText ?? '').replace(/\r\n/g, '\n');
          patchBlock(id, 'text', { text: val }, false);
        }}
      >
        {isEditingInline ? editSeedRef.current : displayText}
      </span>
    </Tag>
  );
};
