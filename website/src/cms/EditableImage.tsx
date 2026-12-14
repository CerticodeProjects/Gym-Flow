import React, { useEffect, useRef, useState } from 'react';
import { useCms } from './CmsContext';
import type { CmsSectionId } from './cmsTypes';

interface EditableImageProps {
  id: string;
  label: string;
  section: CmsSectionId;
  defaultSrc: string;
  alt: string;
  className?: string;
  style?: React.CSSProperties;
  wrapperClassName?: string;
}

export const EditableImage: React.FC<EditableImageProps> = ({
  id,
  label,
  section,
  defaultSrc,
  alt,
  className = '',
  style,
  wrapperClassName = '',
}) => {
  const {
    isEditorMode,
    showHidden,
    content,
    selectedId,
    selectElement,
    patchBlock,
    requestImageUpload,
    registerElement,
  } = useCms();

  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [liveBadge, setLiveBadge] = useState<string | null>(null);

  const override = content[id];
  const overrideStyle = override?.style || {};
  const isHidden = Boolean(overrideStyle.hidden);
  const src = override?.imageUrl || defaultSrc;
  const resolvedAlt = override?.alt || alt;
  const isSelected = isEditorMode && selectedId === id;

  useEffect(() => {
    registerElement(
      { id, label, section, type: 'image', defaultImageUrl: defaultSrc },
      wrapRef.current
    );
    return () =>
      registerElement({ id, label, section, type: 'image', defaultImageUrl: defaultSrc }, null);
  }, [id, label, section, defaultSrc, registerElement]);

  if (!isEditorMode && isHidden) return null;
  if (isEditorMode && isHidden && !showHidden) return null;

  const x = overrideStyle.x ?? 0;
  const y = overrideStyle.y ?? 0;
  const scale = overrideStyle.scale ?? 1;
  const transformParts: string[] = [];
  if (style?.transform) transformParts.push(style.transform);
  if (x !== 0 || y !== 0) transformParts.push(`translate(${x}px, ${y}px)`);
  if (scale !== 1) transformParts.push(`scale(${scale})`);

  const mergedImgStyle: React.CSSProperties = {
    ...(style || {}),
    ...(overrideStyle.width ? { width: `${overrideStyle.width}px` } : {}),
    ...(overrideStyle.height ? { height: `${overrideStyle.height}px` } : {}),
    ...(overrideStyle.borderRadius !== undefined
      ? { borderRadius: `${overrideStyle.borderRadius}px` }
      : {}),
    ...(overrideStyle.objectFit ? { objectFit: overrideStyle.objectFit } : {}),
    ...(transformParts.length ? { transform: transformParts.join(' ') } : {}),
  };

  if (!isEditorMode) {
    return <img src={src} alt={resolvedAlt} className={className} style={mergedImgStyle} />;
  }

  const handleSelect = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    selectElement({ id, label, section, type: 'image', defaultImageUrl: defaultSrc }, wrapRef.current);
  };

  const handleDragMove = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    selectElement({ id, label, section, type: 'image', defaultImageUrl: defaultSrc }, wrapRef.current);
    const startX = e.clientX;
    const startY = e.clientY;
    const originX = x;
    const originY = y;
    let latestX = originX;
    let latestY = originY;

    const onMove = (ev: PointerEvent) => {
      latestX = Math.round(originX + (ev.clientX - startX));
      latestY = Math.round(originY + (ev.clientY - startY));
      setLiveBadge(`${latestX}, ${latestY}`);
      patchBlock(id, 'image', { style: { x: latestX, y: latestY } }, false);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setLiveBadge(null);
      if (latestX !== originX || latestY !== originY) {
        patchBlock(id, 'image', { style: { x: latestX, y: latestY } }, true);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleCornerResize = (corner: 'nw' | 'ne' | 'sw' | 'se') => (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const originScale = scale;
    const sign = corner === 'ne' || corner === 'se' ? 1 : -1;
    let latestScale = originScale;

    const onMove = (ev: PointerEvent) => {
      const delta = ((ev.clientX - startX) * sign) / 220;
      latestScale = Math.max(0.35, Math.min(2.2, Number((originScale + delta).toFixed(2))));
      setLiveBadge(`${Math.round(latestScale * 100)}%`);
      patchBlock(id, 'image', { style: { scale: latestScale } }, false);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setLiveBadge(null);
      if (latestScale !== originScale) {
        patchBlock(id, 'image', { style: { scale: latestScale } }, true);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <div
      ref={wrapRef}
      data-cms-editable="true"
      data-cms-id={id}
      data-cms-selected={isSelected ? 'true' : undefined}
      data-cms-hidden={isHidden ? 'true' : undefined}
      className={`cms-editable-node cms-editable-img-wrap ${wrapperClassName}`.trim()}
      onClick={handleSelect}
    >
      <span className="cms-node-tag">
        {label}
        {isHidden ? ' (Hidden)' : ''}
        {liveBadge ? ` · ${liveBadge}` : ''}
      </span>

      {isSelected && (
        <div className="cms-img-quick-bar" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            className="cms-quick-btn"
            onClick={() => requestImageUpload(id)}
          >
            Replace Image
          </button>
          <button
            type="button"
            className="cms-quick-btn cms-quick-move"
            onPointerDown={handleDragMove}
            title="Drag to move image"
          >
            ✥ Move
          </button>
        </div>
      )}

      <img
        src={src}
        alt={resolvedAlt}
        className={className}
        style={mergedImgStyle}
        draggable={false}
      />

      {isSelected && (
        <>
          <span className="cms-corner-handle nw" onPointerDown={handleCornerResize('nw')} />
          <span className="cms-corner-handle ne" onPointerDown={handleCornerResize('ne')} />
          <span className="cms-corner-handle sw" onPointerDown={handleCornerResize('sw')} />
          <span className="cms-corner-handle se" onPointerDown={handleCornerResize('se')} />
        </>
      )}
    </div>
  );
};
