import {
  Activity,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { logicStateToChar, type PropagationPass } from '../engine';
import type { ClockEdgeLog } from '../hooks/useCircuitSimulator';

interface SignalTraceTabProps {
  trace: readonly PropagationPass[];
  clockEdgeLogs: readonly ClockEdgeLog[];
  hasSequential: boolean;
  activeTraceIndex: number | null;
  isPlayingTrace: boolean;
  lastPassCount: number;
  onSelectStep: (index: number | null) => void;
  onStepForward: () => void;
  onStepBack: () => void;
  onTogglePlay: () => void;
}

export function SignalTraceTab({
  trace,
  clockEdgeLogs,
  hasSequential,
  activeTraceIndex,
  isPlayingTrace,
  lastPassCount,
  onSelectStep,
  onStepForward,
  onStepBack,
  onTogglePlay,
}: SignalTraceTabProps) {
  if (trace.length === 0 && clockEdgeLogs.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-6 text-center">
        <Activity className="mb-2 h-6 w-6 opacity-40" />
        <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
          No propagation trace yet
        </p>
        <p className="mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
          Run the simulation or toggle an input to inspect multi-pass settling.
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Stepper Controls */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <span className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
          Settled in <strong style={{ color: 'var(--wire-high)' }}>{lastPassCount}</strong> pass(es)
        </span>
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={onStepBack}
            className="cursor-pointer rounded border p-1 transition hover:brightness-110"
            style={{
              backgroundColor: 'var(--bg-surface-alt)',
              borderColor: 'var(--border-strong)',
            }}
            title="Previous pass"
            aria-label="Previous pass"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            className="inline-flex cursor-pointer items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium transition hover:brightness-110"
            style={{
              backgroundColor: isPlayingTrace ? 'var(--accent-soft)' : 'var(--bg-surface-alt)',
              borderColor: isPlayingTrace ? 'var(--accent)' : 'var(--border-strong)',
              color: isPlayingTrace ? 'var(--accent)' : 'var(--text-primary)',
            }}
            title="Step through passes automatically"
          >
            {isPlayingTrace ? (
              <>
                <Pause className="h-3 w-3" /> Pause
              </>
            ) : (
              <>
                <Play className="h-3 w-3" /> Step-Through
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onStepForward}
            className="cursor-pointer rounded border p-1 transition hover:brightness-110"
            style={{
              backgroundColor: 'var(--bg-surface-alt)',
              borderColor: 'var(--border-strong)',
            }}
            title="Next pass"
            aria-label="Next pass"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
          {activeTraceIndex !== null && (
            <button
              type="button"
              onClick={() => onSelectStep(null)}
              className="cursor-pointer rounded border p-1 transition hover:brightness-110"
              style={{
                backgroundColor: 'var(--bg-surface-alt)',
                borderColor: 'var(--border-strong)',
              }}
              title="Exit trace mode (show final state)"
              aria-label="Show final settled state"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Pass List + Clock Edge History */}
      <div className="min-h-0 flex-1 space-y-2 overflow-auto p-3">
        {hasSequential && (
          <div className="space-y-1.5 pb-1">
            <div
              className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider"
              style={{ color: 'var(--text-muted)' }}
            >
              <Clock className="h-3 w-3" style={{ color: 'var(--accent)' }} />
              <span>Clock Edge Log ({clockEdgeLogs.length})</span>
            </div>
            {clockEdgeLogs.length === 0 ? (
              <p
                className="rounded border border-dashed p-2 text-[10.5px]"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
              >
                No rising edges captured yet. Click Pulse or Step to clock the flip-flops.
              </p>
            ) : (
              clockEdgeLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-lg border p-2 font-mono text-[10.5px]"
                  style={{
                    backgroundColor: 'var(--bg-surface-alt)',
                    borderColor: log.warnings.length > 0 ? 'var(--wire-unknown)' : 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center justify-between">
                    <strong style={{ color: 'var(--accent)' }}>Cycle #{log.cycle} ↑</strong>
                    <span className="text-[9.5px]" style={{ color: 'var(--text-muted)' }}>
                      {log.timestamp}
                    </span>
                  </div>
                  <ul className="mt-1 space-y-0.5">
                    {log.events.map((ev) => (
                      <li key={ev.id} className="flex items-center justify-between">
                        <span>
                          <strong style={{ color: 'var(--tok-id)' }}>{ev.id}</strong>{' '}
                          <span style={{ color: 'var(--tok-gate)' }}>({ev.type})</span>
                        </span>
                        <span>
                          <span style={{ color: 'var(--text-muted)' }}>
                            {logicStateToChar(ev.previousState)}
                          </span>{' '}
                          &rarr;{' '}
                          <strong
                            style={{
                              color:
                                ev.nextState === 1
                                  ? 'var(--wire-high)'
                                  : ev.nextState === 2
                                    ? 'var(--wire-unknown)'
                                    : 'var(--text-secondary)',
                            }}
                          >
                            {logicStateToChar(ev.nextState)}
                          </strong>
                          {ev.changed ? '' : ' (hold)'}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {log.warnings.map((w, wi) => (
                    <div
                      key={wi}
                      className="mt-1 flex items-start gap-1 text-[10px] text-amber-500"
                    >
                      <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                      <span>{w}</span>
                    </div>
                  ))}
                </div>
              ))
            )}
          </div>
        )}

        {trace.map((pass, idx) => {
          const isActive = activeTraceIndex === idx;
          return (
            <button
              key={pass.passNumber}
              type="button"
              onClick={() => onSelectStep(isActive ? null : idx)}
              className="w-full cursor-pointer rounded-lg border p-2.5 text-left transition"
              style={{
                backgroundColor: isActive ? 'var(--accent-soft)' : 'var(--bg-surface-alt)',
                borderColor: isActive ? 'var(--accent)' : 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold">
                  Pass {pass.passNumber}
                </span>
                <span
                  className="rounded px-1.5 py-0.5 font-mono text-[10px]"
                  style={{
                    backgroundColor:
                      pass.changes.length === 0
                        ? 'rgba(34, 197, 94, 0.16)'
                        : 'rgba(34, 211, 238, 0.14)',
                    color: pass.changes.length === 0 ? 'var(--wire-high)' : 'var(--accent)',
                  }}
                >
                  {pass.changes.length === 0
                    ? 'CONVERGED'
                    : `${pass.changes.length} update${pass.changes.length > 1 ? 's' : ''}`}
                </span>
              </div>

              {pass.changes.length > 0 ? (
                <ul className="mt-2 space-y-1 font-mono text-[10.5px]">
                  {pass.changes.map((ch, cIdx) => (
                    <li
                      key={`${pass.passNumber}-${ch.gateId}-${cIdx}`}
                      className="flex flex-wrap items-center justify-between gap-1 rounded px-1.5 py-0.5"
                      style={{ backgroundColor: 'var(--bg-surface)' }}
                    >
                      <span style={{ color: 'var(--text-secondary)' }}>
                        <strong style={{ color: 'var(--tok-id)' }}>{ch.gateId}</strong>{' '}
                        <span style={{ color: 'var(--tok-gate)' }}>({ch.gateType})</span> &rarr;{' '}
                        <strong>{ch.wireName}</strong>
                      </span>
                      <span>
                        <span style={{ color: 'var(--text-muted)' }}>
                          {logicStateToChar(ch.previousState)}
                        </span>{' '}
                        &rarr;{' '}
                        <strong
                          style={{
                            color:
                              ch.nextState === 1
                                ? 'var(--wire-high)'
                                : ch.nextState === 2
                                  ? 'var(--wire-unknown)'
                                  : 'var(--text-secondary)',
                          }}
                        >
                          {logicStateToChar(ch.nextState)}
                        </strong>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1.5 text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
                  No wire states changed. Circuit reached logical stability.
                </p>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
