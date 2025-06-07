import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { useT } from './hooks';

const PATHS: Record<string, string> = {
  cart: 'M3 4h2l2.4 11h10.2l2-8H6.2M9 20a1 1 0 100-2 1 1 0 000 2zm8 0a1 1 0 100-2 1 1 0 000 2z',
  gear: 'M12 15a3 3 0 100-6 3 3 0 000 6zm7.4-2.5l1.6 1.2-1.6 2.8-1.9-.7a7 7 0 01-1.6.9L15.5 18h-3.2l-.4-2a7 7 0 01-1.6-.9l-1.9.7L6.8 13l1.6-1.2a7 7 0 010-1.8L6.8 8.8 8.4 6l1.9.7a7 7 0 011.6-.9L12.3 4h3.2l.4 1.8a7 7 0 011.6.9l1.9-.7 1.6 2.8-1.6 1.2a7 7 0 010 1.8z',
  share: 'M16 8a3 3 0 100-6 3 3 0 000 6zM6 15a3 3 0 100-6 3 3 0 000 6zm10 7a3 3 0 100-6 3 3 0 000 6zM8.6 13.5l4.8 2.8M13.4 7.7L8.6 10.5',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  play: 'M8 5l11 7-11 7z',
  pause: 'M8 5v14M16 5v14',
  flame: 'M12 3c1 4 5 5 5 10a5 5 0 01-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z',
  scissors: 'M6 9a3 3 0 100-6 3 3 0 000 6zm0 12a3 3 0 100-6 3 3 0 000 6zM8 8l12 11M8 16L20 5',
  check: 'M5 12l5 5 9-10',
  x: 'M6 6l12 12M18 6L6 18',
  copy: 'M9 9h10v11H9zM5 15V4h10',
  download: 'M12 4v12m-5-5l5 5 5-5M5 20h14',
  upload: 'M12 16V4m-5 5l5-5 5 5M5 20h14',
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14zm9 2l-4-4',
  edit: 'M4 20l4-1 11-11-3-3L5 16zM14 6l3 3',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3',
};

export function Icon({ name, size = 20 }: { name: keyof typeof PATHS | string; size?: number }) {
  return (
    <svg className={`${name}-ic`} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={PATHS[name] ?? ''} />
    </svg>
  );
}

export interface SegOption<T extends string | number> {
  value: T;
  label: ReactNode;
  testId?: string;
}

export function Seg<T extends string | number>({
  value, options, onChange, label, testId,
}: {
  value: T | null;
  options: SegOption<T>[];
  onChange: (v: T) => void;
  label: string;
  testId?: string;
}) {
  const gid = useId();
  return (
    <div className="seg" role="radiogroup" aria-label={label} data-testid={testId}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          className="seg__btn"
          data-testid={o.testId ?? `${testId}-${o.value}`}
          onClick={() => onChange(o.value)}
        >
          {o.value === value ? (
            <motion.span className="seg__pill" layoutId={`pill-${gid}`} transition={{ type: 'spring', stiffness: 520, damping: 34 }} />
          ) : null}
          <span className="seg__label">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

export function Modal({ title, onClose, children, testId }: { title: string; onClose: () => void; children: ReactNode; testId?: string }) {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, [onClose]);
  return (
    <motion.div className="modal__backdrop" initial={{ opacity: 0, backdropFilter: 'blur(0px)' }} animate={{ opacity: 1, backdropFilter: 'blur(6px)' }} exit={{ opacity: 0, backdropFilter: 'blur(0px)' }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <motion.div className="modal" initial={{ y: 40, scale: 0.92, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} exit={{ y: 24, scale: 0.96, opacity: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 30, mass: 0.8 }} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref} data-testid={testId}>
        <header className="modal__head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t('common.close')} data-testid="modal-close">
            <Icon name="x" />
          </button>
        </header>
        <div className="modal__body">{children}</div>
      </motion.div>
    </motion.div>
  );
}

export function money(n: number): string {
  return `NT$${n.toLocaleString('en-US')}`;
}

/** Price / number that pops whenever its value changes. The DOM text is always the final value. */
export function Pop({ value, children }: { value: string | number; children: ReactNode }) {
  return (
    <motion.span
      key={value}
      className="price-pop"
      initial={{ y: -8, scale: 1.22, opacity: 0.4 }}
      animate={{ y: 0, scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 520, damping: 16 }}
    >
      {children}
    </motion.span>
  );
}

const CONFETTI = ['#d95743', '#e6a85a', '#f6f0e6', '#5fbf6a', '#f2c14e'];

/** One-shot DOM confetti; removes itself. */
export function Confetti({ n = 36 }: { n?: number }) {
  const [alive, setAlive] = useState(true);
  useEffect(() => {
    const id = setTimeout(() => setAlive(false), 3200);
    return () => clearTimeout(id);
  }, []);
  if (!alive) return null;
  return (
    <div className="confetti" aria-hidden="true" data-testid="confetti">
      {Array.from({ length: n }, (_, i) => {
        const r = (k: number) => ((i * 9301 + k * 49297) % 233280) / 233280;
        return (
          <span
            key={i}
            style={{
              '--x': `${r(1) * 100}%`,
              '--w': `${6 + r(2) * 6}px`,
              '--c': CONFETTI[i % CONFETTI.length],
              '--t': `${1.8 + r(3) * 1.2}s`,
              '--delay': `${r(4) * 0.5}s`,
              '--cx': `${(r(5) - 0.5) * 160}px`,
              '--cr': `${360 + r(6) * 540}deg`,
            } as CSSProperties}
          />
        );
      })}
    </div>
  );
}
