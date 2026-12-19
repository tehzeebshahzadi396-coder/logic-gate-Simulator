import { useEffect, useMemo, useRef } from 'react';
import { AlertCircle, AlertTriangle, FileCode2 } from 'lucide-react';
import type { CircuitParseError } from '../hooks/useCircuitSimulator';
import { tokenizeNetlistLine, type TokenKind } from '../utils/syntaxHighlight';

interface NetlistEditorProps {
  value: string;
  fileName: string;
  error: CircuitParseError | null;
  focusLineRequest: { line: number; nonce: number } | null;
  onChange: (nextValue: string) => void;
}

const TOKEN_COLOR: Record<TokenKind, string> = {
  keyword: 'var(--tok-keyword)',
  gateType: 'var(--tok-gate)',
  comment: 'var(--tok-comment)',
  gateId: 'var(--tok-id)',
  wire: 'var(--tok-wire)',
  whitespace: 'inherit',
};

const LINE_HEIGHT_PX = 22;

export function NetlistEditor({
  value,
  fileName,
  error,
  focusLineRequest,
  onChange,
}: NetlistEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const highlightRef = useRef<HTMLDivElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);

  const lines = useMemo(() => value.split(/\r?\n/), [value]);
  const errorLine = error?.lineNumber;
  const isSeqWarn = error?.isSequentialWarning === true;

  const syncScroll = () => {
    const ta = textareaRef.current;
    if (!ta) {
      return;
    }
    if (highlightRef.current) {
      highlightRef.current.scrollTop = ta.scrollTop;
      highlightRef.current.scrollLeft = ta.scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = ta.scrollTop;
    }
  };

  useEffect(() => {
    if (!focusLineRequest || !textareaRef.current) {
      return;
    }
    const targetLine = Math.max(1, focusLineRequest.line);
    const targetTop = (targetLine - 1) * LINE_HEIGHT_PX - 66;
    textareaRef.current.scrollTop = Math.max(0, targetTop);
    syncScroll();
    textareaRef.current.focus();
  }, [focusLineRequest]);

  return (
    <section
      className="flex h-full min-h-[260px] flex-col overflow-hidden border-r"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
      aria-label="Netlist editor"
    >
      {/* Panel Header */}
      <div
        className="flex items-center justify-between border-b px-3 py-2"
        style={{
          backgroundColor: 'var(--bg-surface-alt)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex min-w-0 items-center gap-2">
          <FileCode2 className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
          <span className="truncate text-xs font-semibold uppercase tracking-wider">
            Netlist Editor
          </span>
        </div>
        <span
          className="truncate rounded px-1.5 py-0.5 font-mono text-[10px]"
          style={{
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--text-muted)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          {fileName}
        </span>
      </div>

      {/* Inline error or sequential-circuit warning banner */}
      {error && (
        <div
          className="flex items-start gap-2 border-b px-3 py-2 text-xs"
          style={{
            backgroundColor: error.isSequentialWarning
              ? 'rgba(245, 158, 11, 0.14)'
              : 'var(--tok-error-bg)',
            borderColor: error.isSequentialWarning
              ? 'var(--wire-unknown)'
              : 'var(--tok-error-border)',
            color: 'var(--text-primary)',
          }}
          role={error.isSequentialWarning ? 'status' : 'alert'}
        >
          {error.isSequentialWarning ? (
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden="true" />
          ) : (
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500" aria-hidden="true" />
          )}
          <div className="min-w-0 leading-snug">
            <span
              className={`font-mono font-semibold ${
                error.isSequentialWarning ? 'text-amber-500' : 'text-red-400'
              }`}
            >
              {error.isSequentialWarning ? 'Sequential Circuit Warning' : error.name}
            </span>
            {error.lineNumber !== undefined && (
              <span
                className={`ml-1.5 rounded px-1 py-0.2 font-mono text-[10px] ${
                  error.isSequentialWarning
                    ? 'bg-amber-500/20 text-amber-400'
                    : 'bg-red-500/20 text-red-300'
                }`}
              >
                Line {error.lineNumber}
              </span>
            )}
            <p className="mt-0.5 break-words text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              {error.message}
            </p>
          </div>
        </div>
      )}

      {/* Synchronized gutter + syntax-highlight overlay + editable textarea */}
      <div
        className="relative flex min-h-0 flex-1 overflow-hidden"
        style={{ backgroundColor: 'var(--bg-code)' }}
      >
        {/* Line number gutter */}
        <div
          ref={gutterRef}
          aria-hidden="true"
          className="w-10 shrink-0 select-none overflow-hidden border-r py-3 text-right font-mono text-xs"
          style={{
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-muted)',
            backgroundColor: 'var(--bg-surface-alt)',
          }}
        >
          {lines.map((_, idx) => {
            const num = idx + 1;
            const isError = errorLine === num;
            return (
              <div
                key={num}
                className="pr-2"
                style={{
                  height: `${LINE_HEIGHT_PX}px`,
                  lineHeight: `${LINE_HEIGHT_PX}px`,
                  backgroundColor: isError
                    ? isSeqWarn
                      ? 'rgba(245, 158, 11, 0.14)'
                      : 'var(--tok-error-bg)'
                    : undefined,
                  color: isError ? (isSeqWarn ? '#f59e0b' : '#ef4444') : undefined,
                  fontWeight: isError ? 700 : 400,
                }}
              >
                {num}
              </div>
            );
          })}
        </div>

        {/* Overlay container */}
        <div className="relative min-w-0 flex-1 overflow-hidden">
          <div
            ref={highlightRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden py-3 font-mono text-xs"
            style={{ tabSize: 2 }}
          >
            {lines.map((line, idx) => {
              const num = idx + 1;
              const isError = errorLine === num;
              const tokens = tokenizeNetlistLine(line);
              return (
                <div
                  key={num}
                  className="whitespace-pre px-3"
                  style={{
                    height: `${LINE_HEIGHT_PX}px`,
                    lineHeight: `${LINE_HEIGHT_PX}px`,
                    backgroundColor: isError
                      ? isSeqWarn
                        ? 'rgba(245, 158, 11, 0.14)'
                        : 'var(--tok-error-bg)'
                      : undefined,
                    borderLeft: isError
                      ? `2px solid ${isSeqWarn ? 'var(--wire-unknown)' : 'var(--tok-error-border)'}`
                      : '2px solid transparent',
                  }}
                >
                  {tokens.length === 0 ? (
                    ' '
                  ) : (
                    tokens.map((tok, tIdx) => (
                      <span
                        key={tIdx}
                        style={{
                          color: TOKEN_COLOR[tok.kind],
                          fontWeight:
                            tok.kind === 'keyword' || tok.kind === 'gateType' ? 600 : 400,
                          fontStyle: tok.kind === 'comment' ? 'italic' : 'normal',
                        }}
                      >
                        {tok.value}
                      </span>
                    ))
                  )}
                </div>
              );
            })}
          </div>

          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onScroll={syncScroll}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            aria-label="Netlist source code"
            className="absolute inset-0 h-full w-full resize-none overflow-auto bg-transparent py-3 pl-[14px] pr-3 font-mono text-xs text-transparent outline-none focus-visible:ring-1 focus-visible:ring-inset"
            style={{
              lineHeight: `${LINE_HEIGHT_PX}px`,
              caretColor: 'var(--text-primary)',
              tabSize: 2,
              whiteSpace: 'pre',
            }}
          />
        </div>
      </div>

      {/* Editor hint bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-t px-3 py-1.5 text-[10px]"
        style={{
          backgroundColor: 'var(--bg-surface-alt)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-muted)',
        }}
      >
        <span className="font-mono">{lines.length} lines &middot; Live parse enabled</span>
        <span className="font-mono">Ctrl+Enter: Run &middot; Ctrl+S: Save</span>
      </div>
    </section>
  );
}
