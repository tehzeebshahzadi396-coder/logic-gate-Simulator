import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Terminal, Trash2 } from 'lucide-react';
import type { DiagnosticEntry, DiagnosticSeverity } from '../hooks/useCircuitSimulator';

interface DiagnosticConsoleProps {
  entries: readonly DiagnosticEntry[];
  warningCount: number;
  hasError: boolean;
  onClear: () => void;
  onJumpToLine: (lineNumber: number) => void;
}

const SEVERITY_STYLE: Record<DiagnosticSeverity, { text: string; badge: string }> = {
  error: { text: 'text-red-400', badge: 'bg-red-500/20 text-red-400' },
  warning: { text: 'text-amber-400', badge: 'bg-amber-500/20 text-amber-400' },
  success: { text: 'text-emerald-400', badge: 'bg-emerald-500/20 text-emerald-400' },
  info: { text: 'text-sky-400', badge: 'bg-sky-500/20 text-sky-400' },
};

export function DiagnosticConsole({
  entries,
  warningCount,
  hasError,
  onClear,
  onJumpToLine,
}: DiagnosticConsoleProps) {
  const [isOpen, setIsOpen] = useState<boolean>(true);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [entries.length, isOpen]);

  return (
    <section
      className="border-t"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
      aria-label="Diagnostics console"
    >
      {/* Header bar */}
      <div
        className="flex items-center justify-between px-3 py-1.5"
        style={{ backgroundColor: 'var(--bg-surface-alt)' }}
      >
        <button
          type="button"
          onClick={() => setIsOpen((v) => !v)}
          className="flex cursor-pointer items-center gap-2 text-xs font-semibold"
          aria-expanded={isOpen}
        >
          <Terminal className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
          <span className="uppercase tracking-wider">Console</span>
          {hasError && (
            <span className="rounded bg-red-500/20 px-1.5 py-0.5 font-mono text-[10px] text-red-400">
              ERROR
            </span>
          )}
          {warningCount > 0 && (
            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] text-amber-400">
              {warningCount} WARN
            </span>
          )}
          <span className="font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
            ({entries.length})
          </span>
          {isOpen ? (
            <ChevronDown className="h-3.5 w-3.5 opacity-70" />
          ) : (
            <ChevronUp className="h-3.5 w-3.5 opacity-70" />
          )}
        </button>

        <button
          type="button"
          onClick={onClear}
          className="inline-flex cursor-pointer items-center gap-1 rounded px-2 py-0.5 text-[10.5px] transition hover:bg-slate-500/15"
          style={{ color: 'var(--text-muted)' }}
          title="Clear console output"
        >
          <Trash2 className="h-3 w-3" />
          Clear
        </button>
      </div>

      {/* Collapsible terminal body */}
      {isOpen && (
        <div
          ref={scrollRef}
          className="h-28 overflow-auto border-t px-3 py-2 font-mono text-[11px] leading-relaxed"
          style={{
            backgroundColor: 'var(--bg-code)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {entries.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>Ready. Waiting for simulation diagnostics…</p>
          ) : (
            entries.map((entry) => {
              const style = SEVERITY_STYLE[entry.severity];
              return (
                <div key={entry.id} className="flex flex-wrap items-baseline gap-2 py-0.5">
                  <span style={{ color: 'var(--text-muted)' }}>[{entry.timestamp}]</span>
                  <span className={`rounded px-1 text-[9.5px] font-semibold ${style.badge}`}>
                    {entry.code}
                  </span>
                  <span className={`min-w-0 flex-1 break-words ${style.text}`}>
                    {entry.message}
                  </span>
                  {entry.lineNumber !== undefined && entry.lineNumber > 0 && (
                    <button
                      type="button"
                      onClick={() => onJumpToLine(entry.lineNumber!)}
                      className="cursor-pointer underline decoration-dotted hover:opacity-80"
                      style={{ color: 'var(--accent)' }}
                    >
                      line {entry.lineNumber}
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </section>
  );
}
