import { useEffect } from 'react';
import { Cpu, X } from 'lucide-react';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
}

export function AboutModal({ open, onClose }: AboutModalProps) {
  useEffect(() => {
    if (!open) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, open]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-modal-title"
    >
      <div
        className="w-full max-w-lg rounded-xl border p-5 shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          color: 'var(--text-primary)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-lg border"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--accent)',
                color: 'var(--accent)',
              }}
            >
              <Cpu className="h-5 w-5" />
            </div>
            <div>
              <h2 id="about-modal-title" className="text-base font-semibold">
                Digital Circuit &amp; Logic Gate Simulator
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Object Oriented Programming Language (CSC241)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-md p-1 transition hover:bg-slate-500/15"
            aria-label="Close about dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <dl className="mt-4 grid grid-cols-1 gap-2 rounded-lg border p-3 text-xs sm:grid-cols-2"
          style={{
            backgroundColor: 'var(--bg-surface-alt)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div>
            <dt className="text-[10px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Category
            </dt>
            <dd className="mt-0.5 font-medium">Digital Circuit / Logic Gate Simulator</dd>
          </div>
          <div>
            <dt className="text-[10px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Course
            </dt>
            <dd className="mt-0.5 font-medium">Object Oriented Programming Language (CSC241)</dd>
          </div>
          <div>
            <dt className="text-[10px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Original Stack
            </dt>
            <dd className="mt-0.5 font-mono text-[11px]">C++17 / STL / OOP Architecture</dd>
          </div>
          <div>
            <dt className="text-[10px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Companion Frontend
            </dt>
            <dd className="mt-0.5 font-mono text-[11px]">React + TypeScript + SVG + Tailwind</dd>
          </div>
        </dl>

        <p className="mt-4 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          This visual simulator is an interactive companion to the C++17 netlist simulation
          engine. It ports the exact object-oriented hierarchy into TypeScript inside{' '}
          <code className="rounded bg-slate-500/15 px-1 py-0.5 text-[11px]">src/engine/</code>{' '}
          with three-valued Kleene logic (<code className="text-[11px]">LOW</code>,{' '}
          <code className="text-[11px]">HIGH</code>, <code className="text-[11px]">UNKNOWN</code>),
          polymorphic gate evaluation, multi-pass signal convergence, cycle detection, and
          exhaustive truth-table generation.
        </p>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-md bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
