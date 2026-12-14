import React from 'react';
import SpecularButton from '../SpecularButton';

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'danger' | 'approve';
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  title,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'danger',
  onConfirm,
  onCancel,
}) => {
  if (!isOpen) return null;

  const isApprove = tone === 'approve';

  return (
    <div className="admin-modal-backdrop" onClick={onCancel}>
      <div
        className="admin-modal-card confirm-modal-card is-simple"
        onClick={(e) => e.stopPropagation()}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="admin-simple-confirm-title"
      >
        <div className="confirm-simple-body">
          <h3 id="admin-simple-confirm-title" className="confirm-title">
            {title}
          </h3>
        </div>

        <div className="confirm-modal-footer">
          <SpecularButton
            size="sm"
            radius={12}
            tint="#ffffff"
            tintOpacity={0.04}
            onClick={onCancel}
          >
            {cancelLabel}
          </SpecularButton>
          <SpecularButton
            size="sm"
            radius={12}
            tint={isApprove ? '#10b981' : '#ef4444'}
            tintOpacity={0.09}
            lineColor={isApprove ? '#34d399' : '#f87171'}
            baseColor={isApprove ? '#065f46' : '#7f1d1d'}
            textColor={isApprove ? '#6ee7b7' : '#fca5a5'}
            onClick={onConfirm}
          >
            {confirmLabel}
          </SpecularButton>
        </div>
      </div>
    </div>
  );
};

export default ConfirmModal;
