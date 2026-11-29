/** Le decor commun des editeurs : cadre d'ecran, champs, boutons-symboles. */
import type { ReactNode } from 'react';
import { HeaderButton } from '../../components/Buttons';
import { navigate } from '../../router';

export function Frame({
  children,
  title,
  back,
  onBack,
}: {
  children: ReactNode;
  title?: string;
  back?: string;
  onBack?: () => void;
}) {
  return (
    <div className="min-h-dvh bg-ink">
      <header className="pad-top pad-x pb-3">
        <HeaderButton onClick={() => (onBack ? onBack() : navigate('/'))}>
          ← {back ?? 'dojo'}
        </HeaderButton>
        <h1 className="fight-shadow truncate text-p3 font-bold uppercase leading-8 text-bone">
          {title ?? 'programmes'}
        </h1>
      </header>
      <main className="pad-x pad-bottom">{children}</main>
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="bevel-sm block bg-ink-2 px-3 py-2">
      <span className="label-text block text-p2 text-ash">{label}</span>
      {children}
    </label>
  );
}

export function Num({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number | null;
  onChange: (v: number) => void;
}) {
  return (
    <label className="bevel-in block min-w-0 bg-ink-3 px-2 py-1.5">
      <span className="label-text block text-p1 text-ash">{label}</span>
      <input
        type="number"
        inputMode="numeric"
        value={value ?? ''}
        onChange={(e) => onChange(Number(e.target.value))}
        className="numeric w-full min-w-0 bg-transparent font-bold text-bone outline-none"
      />
    </label>
  );
}

/** Un bouton-symbole : le symbole se voit, `label` se lit (lecteur d'ecran). */
export function IconButton({
  children,
  label,
  onClick,
}: {
  children: ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="bevel-sm keycap h-9 w-9 shrink-0 bg-ink-3 text-p2 text-ash active:bg-blood active:text-bone"
    >
      {children}
    </button>
  );
}
