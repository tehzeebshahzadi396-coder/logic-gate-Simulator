import { Activity, Clock, Pause, Play, StepForward } from 'lucide-react';
import { LogicState } from '../engine';

interface ClockControlsBarProps {
  clockValue: LogicState;
  clockCycle: number;
  isAutoClock: boolean;
  clockFreqHz: number;
  onToggleClock: () => void;
  onStepClock: () => void;
  onPulseClock: () => void;
  onToggleAutoClock: () => void;
  onChangeFreqHz: (hz: number) => void;
}

export function ClockControlsBar({
  clockValue,
  clockCycle,
  isAutoClock,
  clockFreqHz,
  onToggleClock,
  onStepClock,
  onPulseClock,
  onToggleAutoClock,
  onChangeFreqHz,
}: ClockControlsBarProps) {
  const isHigh = clockValue === LogicState.HIGH;

  return (
    <div
      className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-1.5"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
      role="region"
      aria-label="Clock controls"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        {/* Manual Clock Toggle */}
        <button
          type="button"
          onClick={onToggleClock}
          aria-pressed={isHigh}
          className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border px-2 text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-2"
          style={{
            backgroundColor: isHigh ? 'rgba(34, 197, 94, 0.16)' : 'var(--bg-surface-alt)',
            borderColor: isHigh ? 'var(--wire-high)' : 'var(--border-strong)',
            color: isHigh ? 'var(--wire-high)' : 'var(--text-primary)',
          }}
          title="Toggle CLK between 0 (LOW) and 1 (HIGH)"
        >
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="font-mono">CLK: {isHigh ? '1' : '0'}</span>
        </button>

        {/* Pulse (0 -> 1 -> 0) */}
        <button
          type="button"
          onClick={onPulseClock}
          className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition hover:brightness-110"
          style={{
            backgroundColor: 'var(--bg-surface-alt)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-primary)',
          }}
          title="Emit one full clock pulse (0 → 1 → 0)"
        >
          <Activity className="h-3 w-3 text-cyan-400" aria-hidden="true" />
          Pulse
        </button>

        {/* Step (rising edge) */}
        <button
          type="button"
          onClick={onStepClock}
          className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition hover:brightness-110"
          style={{
            backgroundColor: 'var(--bg-surface-alt)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-primary)',
          }}
          title="Advance one rising clock edge (LOW → HIGH)"
        >
          <StepForward className="h-3 w-3 text-emerald-400" aria-hidden="true" />
          Step
        </button>

        {/* Auto-clock Play/Pause */}
        <button
          type="button"
          onClick={onToggleAutoClock}
          aria-pressed={isAutoClock}
          className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border px-2 text-[11px] font-semibold transition hover:brightness-110"
          style={{
            backgroundColor: isAutoClock ? 'var(--accent-soft)' : 'var(--bg-surface-alt)',
            borderColor: isAutoClock ? 'var(--accent)' : 'var(--border-strong)',
            color: isAutoClock ? 'var(--accent)' : 'var(--text-primary)',
          }}
          title="Toggle automatic clock pulses"
        >
          {isAutoClock ? (
            <>
              <Pause className="h-3 w-3" aria-hidden="true" /> Pause
            </>
          ) : (
            <>
              <Play className="h-3 w-3" aria-hidden="true" /> Auto
            </>
          )}
        </button>

        {/* Speed slider (0.5 Hz to 4 Hz) */}
        <label className="inline-flex items-center gap-1.5 pl-1 text-[10px]" style={{ color: 'var(--text-muted)' }}>
          <input
            type="range"
            min={0.5}
            max={4}
            step={0.5}
            value={clockFreqHz}
            onChange={(e) => onChangeFreqHz(Number(e.target.value))}
            aria-label="Auto clock frequency in Hertz"
            className="h-1.5 w-16 cursor-pointer accent-cyan-400"
          />
          <span className="w-10 font-mono">{clockFreqHz.toFixed(1)} Hz</span>
        </label>
      </div>

      {/* Cycle Counter */}
      <div
        className="inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[10.5px]"
        style={{
          backgroundColor: 'var(--bg-surface-alt)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-secondary)',
        }}
      >
        <span style={{ color: 'var(--text-muted)' }}>Cycle</span>
        <strong style={{ color: 'var(--accent)' }}>{clockCycle}</strong>
      </div>
    </div>
  );
}
