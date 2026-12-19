import { useState } from 'react';
import { Trash2, Waves } from 'lucide-react';
import { LogicState, logicStateToChar } from '../engine';
import type { WaveformSample } from '../hooks/useCircuitSimulator';

interface WaveformTabProps {
  signals: readonly string[];
  samples: readonly WaveformSample[];
  onClear: () => void;
}

const STEP_W = 30;
const ROW_H = 38;
const LABEL_W = 64;
const HIGH_Y = 8;
const LOW_Y = 28;
const MID_Y = 18;

function colorForState(state: LogicState): string {
  switch (state) {
    case LogicState.HIGH:
      return 'var(--wire-high)';
    case LogicState.LOW:
      return 'var(--wire-low)';
    case LogicState.UNKNOWN:
      return 'var(--wire-unknown)';
  }
}

export function WaveformTab({ signals, samples, onClear }: WaveformTabProps) {
  const [cursorIndex, setCursorIndex] = useState<number | null>(null);

  if (signals.length === 0 || samples.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-6 text-center">
        <Waves className="mb-2 h-6 w-6 opacity-40" />
        <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
          No waveform samples yet
        </p>
        <p className="mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
          Pulse the clock or toggle inputs to capture live signal traces.
        </p>
      </div>
    );
  }

  const activeIdx = cursorIndex !== null ? Math.min(cursorIndex, samples.length - 1) : samples.length - 1;
  const activeSample = samples[activeIdx];
  const waveWidth = Math.max(220, samples.length * STEP_W + 16);
  const svgHeight = signals.length * ROW_H + 26;

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Header */}
      <div
        className="flex items-center justify-between gap-2 border-b px-3 py-2"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <span className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
          {samples.length} sample{samples.length === 1 ? '' : 's'}
          {activeSample ? ` · t=${activeSample.label}` : ''}
        </span>
        <button
          type="button"
          onClick={onClear}
          className="inline-flex cursor-pointer items-center gap-1 rounded border px-2 py-0.5 text-[10.5px] transition hover:brightness-110"
          style={{
            backgroundColor: 'var(--bg-surface-alt)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-primary)',
          }}
        >
          <Trash2 className="h-3 w-3" /> Clear
        </button>
      </div>

      {/* Logic-analyzer SVG grid */}
      <div className="flex min-h-0 flex-1 overflow-auto">
        {/* Sticky signal labels column */}
        <div
          className="shrink-0 border-r"
          style={{
            width: `${LABEL_W}px`,
            backgroundColor: 'var(--bg-surface-alt)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="h-[26px] border-b" style={{ borderColor: 'var(--border-subtle)' }} />
          {signals.map((sig) => {
            const val = activeSample?.values[sig] ?? LogicState.UNKNOWN;
            return (
              <div
                key={sig}
                className="flex items-center justify-between border-b px-2 font-mono text-[10px]"
                style={{ height: `${ROW_H}px`, borderColor: 'var(--border-subtle)' }}
              >
                <span className="truncate font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {sig}
                </span>
                <span style={{ color: colorForState(val), fontWeight: 700 }}>
                  {logicStateToChar(val)}
                </span>
              </div>
            );
          })}
        </div>

        {/* Scrollable timing tracks */}
        <div className="min-w-0 flex-1 overflow-x-auto">
          <svg
            width={waveWidth}
            height={svgHeight}
            className="block"
            role="img"
            aria-label="Digital timing waveform diagram"
            onMouseLeave={() => setCursorIndex(null)}
          >
            {/* Header time ticks */}
            <g>
              {samples.map((s, idx) => {
                const x = idx * STEP_W;
                return (
                  <g
                    key={`t-${s.step}`}
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() => setCursorIndex(idx)}
                    onClick={() => setCursorIndex(idx)}
                  >
                    <rect x={x} y={0} width={STEP_W} height={svgHeight} fill="transparent" />
                    <line
                      x1={x}
                      y1={0}
                      x2={x}
                      y2={svgHeight}
                      stroke="var(--border-subtle)"
                      strokeWidth={0.7}
                      strokeDasharray="2 3"
                    />
                    <text
                      x={x + STEP_W / 2}
                      y={16}
                      textAnchor="middle"
                      fontSize={9}
                      className="font-mono"
                      fill={idx === activeIdx ? 'var(--accent)' : 'var(--text-muted)'}
                    >
                      {s.label}
                    </text>
                  </g>
                );
              })}
              <line
                x1={0}
                y1={26}
                x2={waveWidth}
                y2={26}
                stroke="var(--border-subtle)"
                strokeWidth={1}
              />
            </g>

            {/* Signal waveform tracks */}
            {signals.map((sig, rowIdx) => {
              const rowTop = 26 + rowIdx * ROW_H;
              return (
                <g key={`wave-${sig}`}>
                  <line
                    x1={0}
                    y1={rowTop + ROW_H}
                    x2={waveWidth}
                    y2={rowTop + ROW_H}
                    stroke="var(--border-subtle)"
                    strokeWidth={0.8}
                  />
                  {samples.map((s, idx) => {
                    const state = s.values[sig] ?? LogicState.UNKNOWN;
                    const prevState = idx > 0 ? (samples[idx - 1]?.values[sig] ?? LogicState.UNKNOWN) : state;
                    const x0 = idx * STEP_W;
                    const x1 = x0 + STEP_W;
                    const yOf = (st: LogicState) =>
                      rowTop + (st === LogicState.HIGH ? HIGH_Y : st === LogicState.LOW ? LOW_Y : MID_Y);
                    const yCurr = yOf(state);
                    const yPrev = yOf(prevState);
                    const stroke = colorForState(state);

                    return (
                      <g key={`${sig}-${s.step}`} style={{ pointerEvents: 'none' }}>
                        {/* Vertical transition edge */}
                        {idx > 0 && prevState !== state && (
                          <line
                            x1={x0}
                            y1={yPrev}
                            x2={x0}
                            y2={yCurr}
                            stroke={stroke}
                            strokeWidth={2}
                          />
                        )}
                        {/* Horizontal segment */}
                        {state === LogicState.UNKNOWN ? (
                          <rect
                            x={x0}
                            y={rowTop + HIGH_Y + 2}
                            width={STEP_W}
                            height={LOW_Y - HIGH_Y - 4}
                            fill="rgba(245, 158, 11, 0.16)"
                            stroke="var(--wire-unknown)"
                            strokeWidth={1}
                            strokeDasharray="3 2"
                          />
                        ) : (
                          <line
                            x1={x0}
                            y1={yCurr}
                            x2={x1}
                            y2={yCurr}
                            stroke={stroke}
                            strokeWidth={2.2}
                          />
                        )}
                      </g>
                    );
                  })}
                </g>
              );
            })}

            {/* Time cursor line */}
            <line
              x1={activeIdx * STEP_W + STEP_W / 2}
              y1={0}
              x2={activeIdx * STEP_W + STEP_W / 2}
              y2={svgHeight}
              stroke="var(--accent)"
              strokeWidth={1.5}
              opacity={0.75}
              style={{ pointerEvents: 'none' }}
            />
          </svg>
        </div>
      </div>

      {/* Cursor readout footer */}
      <div
        className="flex flex-wrap items-center gap-2 border-t px-3 py-1.5 font-mono text-[10px]"
        style={{
          backgroundColor: 'var(--bg-surface-alt)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-muted)',
        }}
      >
        <span>Hover or click timeline to inspect values.</span>
      </div>
    </div>
  );
}
