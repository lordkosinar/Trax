import { useEffect, useRef, useState, type ReactNode } from 'react';
import { t } from '../i18n';
import { Icon, type IconName } from './icons';

export function Sheet({ title, subtitle, onClose, children }: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', onKey);
    return () => {
      removeEventListener('keydown', onKey);
      opener?.focus?.();
    };
    // Only when the sheet opens and closes.
  }, []);
  return (
    <div className="scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet glass" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={panel}>
        <header>
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button className="round" onClick={onClose} aria-label={t('close')}>
            <Icon name="close" size={18} />
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}

export function Option({ icon, label, hint, danger, disabled, onClick }: {
  icon: IconName;
  label: string;
  hint?: string;
  danger?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button className={`option ${danger ? 'danger' : ''}`} disabled={disabled} onClick={onClick}>
      <Icon name={icon} />
      <span>
        {label}
        {hint && <small>{hint}</small>}
      </span>
    </button>
  );
}

/** Deletes only on the second tap. */
export function ConfirmOption({ label, confirm, hint, disabled, onConfirm }: {
  label: string;
  confirm: string;
  hint?: string;
  disabled?: boolean;
  onConfirm: () => void;
}) {
  const [armed, setArmed] = useState(false);
  return (
    <Option
      icon="trash"
      danger
      disabled={disabled}
      label={armed ? confirm : label}
      hint={armed ? undefined : hint}
      onClick={() => {
        if (armed) onConfirm();
        setArmed(!armed);
      }}
    />
  );
}
