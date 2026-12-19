import { Info } from 'lucide-react';
import {
  LogicState,
  logicStateToChar,
  type Circuit,
  type FlipFlopTypeName,
  type GateTypeName,
} from '../engine';

interface CircuitInfoTabProps {
  circuit: Circuit | null;
  wireStates: Readonly<Record<string, LogicState>>;
}

const GATE_ORDER: readonly GateTypeName[] = ['AND', 'OR', 'NOT', 'NAND', 'NOR', 'XOR', 'XNOR'];
const FF_ORDER: readonly FlipFlopTypeName[] = ['DFF', 'TFF', 'JKFF', 'SRFF'];

export function CircuitInfoTab({ circuit, wireStates }: CircuitInfoTabProps) {
  if (!circuit) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-6 text-center">
        <Info className="mb-2 h-6 w-6 opacity-40" />
        <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
          No circuit loaded
        </p>
      </div>
    );
  }

  const gates = circuit.getGates();
  const flipFlops = circuit.getSequentialElements();
  const wires = [...circuit.getWires().values()];
  const counts = circuit.getGateCounts();
  const ffCounts = circuit.getSequentialCounts();
  const nonZeroTypes = GATE_ORDER.filter((t) => counts[t] > 0);
  const nonZeroFfTypes = FF_ORDER.filter((t) => ffCounts[t] > 0);

  return (
    <div className="h-full space-y-4 overflow-auto p-3 text-xs">
      {/* Summary KPIs */}
      <div className={`grid gap-2 ${flipFlops.length > 0 ? 'grid-cols-4' : 'grid-cols-3'}`}>
        {[
          { label: 'Inputs', value: circuit.getPrimaryInputs().length, color: 'var(--tok-keyword)' },
          { label: 'Gates', value: gates.length, color: 'var(--tok-gate)' },
          ...(flipFlops.length > 0
            ? [{ label: 'FFs', value: flipFlops.length, color: 'var(--accent)' }]
            : []),
          { label: 'Wires', value: wires.length, color: 'var(--wire-high)' },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-lg border p-2.5 text-center"
            style={{
              backgroundColor: 'var(--bg-surface-alt)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="font-mono text-base font-bold" style={{ color: stat.color }}>
              {stat.value}
            </div>
            <div className="text-[10px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              {stat.label}
            </div>
          </div>
        ))}
      </div>

      {/* Gate Counts by Type */}
      <div>
        <h3
          className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider"
          style={{ color: 'var(--text-muted)' }}
        >
          Gate Counts by Type
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {nonZeroTypes.length === 0 ? (
            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              None
            </span>
          ) : (
            nonZeroTypes.map((type) => (
              <span
                key={type}
                className="inline-flex items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-[11px]"
                style={{
                  backgroundColor: 'var(--bg-surface-alt)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <span style={{ color: 'var(--tok-gate)', fontWeight: 600 }}>{type}</span>
                <span style={{ color: 'var(--text-secondary)' }}>&times;{counts[type]}</span>
              </span>
            ))
          )}
        </div>
      </div>

      {/* Flip-Flops by Type */}
      {flipFlops.length > 0 && (
        <div className="space-y-2">
          <h3
            className="text-[10.5px] font-semibold uppercase tracking-wider"
            style={{ color: 'var(--text-muted)' }}
          >
            Flip-Flops ({flipFlops.length})
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {nonZeroFfTypes.map((type) => (
              <span
                key={type}
                className="inline-flex items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-[11px]"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--accent)',
                }}
              >
                <span style={{ color: 'var(--accent)', fontWeight: 600 }}>{type}</span>
                <span style={{ color: 'var(--text-secondary)' }}>&times;{ffCounts[type]}</span>
              </span>
            ))}
          </div>
          <ul className="space-y-1 font-mono text-[11px]">
            {flipFlops.map((ff) => (
              <li
                key={ff.getId()}
                className="flex flex-wrap items-center justify-between gap-1 rounded border px-2 py-1"
                style={{
                  backgroundColor: 'var(--bg-surface-alt)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <span>
                  <strong style={{ color: 'var(--tok-id)' }}>{ff.getId()}</strong>{' '}
                  <span style={{ color: 'var(--accent)' }}>{ff.getTypeName()}</span>
                </span>
                <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  {ff.getQWire().getName()}={logicStateToChar(ff.getState())} &middot;{' '}
                  {ff.getQnWire().getName()}={logicStateToChar(ff.getQnWire().getState())}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Gates List */}
      <div>
        <h3
          className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider"
          style={{ color: 'var(--text-muted)' }}
        >
          Gates ({gates.length})
        </h3>
        <ul className="space-y-1 font-mono text-[11px]">
          {gates.map((gate) => (
            <li
              key={gate.getId()}
              className="flex flex-wrap items-center justify-between gap-1 rounded border px-2 py-1"
              style={{
                backgroundColor: 'var(--bg-surface-alt)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <span>
                <strong style={{ color: 'var(--tok-id)' }}>{gate.getId()}</strong>{' '}
                <span style={{ color: 'var(--tok-gate)' }}>{gate.getTypeName()}</span>
              </span>
              <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                ({gate.getInputs().map((w) => w.getName()).join(', ')}) &rarr;{' '}
                <strong style={{ color: 'var(--text-primary)' }}>
                  {gate.getOutput().getName()}
                </strong>
              </span>
            </li>
          ))}
        </ul>
      </div>

      {/* Wires List */}
      <div>
        <h3
          className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider"
          style={{ color: 'var(--text-muted)' }}
        >
          Wires ({wires.length})
        </h3>
        <ul className="space-y-1 font-mono text-[11px]">
          {wires.map((wire) => {
            const name = wire.getName();
            const state = wireStates[name] ?? wire.getState();
            const role = wire.isPrimaryInput()
              ? 'IN'
              : wire.isPrimaryOutput()
                ? 'OUT'
                : wire.hasDriver()
                  ? 'NET'
                  : 'FLOAT';
            return (
              <li
                key={name}
                className="flex items-center justify-between rounded border px-2 py-1"
                style={{
                  backgroundColor: 'var(--bg-surface-alt)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <span className="flex items-center gap-1.5">
                  <strong>{name}</strong>
                  <span
                    className="rounded px-1 py-0.2 text-[9px] font-semibold"
                    style={{
                      backgroundColor:
                        role === 'IN'
                          ? 'rgba(56, 189, 248, 0.16)'
                          : role === 'OUT'
                            ? 'rgba(34, 197, 94, 0.16)'
                            : role === 'FLOAT'
                              ? 'rgba(245, 158, 11, 0.2)'
                              : 'rgba(148, 163, 184, 0.16)',
                      color:
                        role === 'IN'
                          ? 'var(--tok-keyword)'
                          : role === 'OUT'
                            ? 'var(--wire-high)'
                            : role === 'FLOAT'
                              ? 'var(--wire-unknown)'
                              : 'var(--text-muted)',
                    }}
                  >
                    {role}
                  </span>
                </span>
                <span
                  style={{
                    color:
                      state === LogicState.HIGH
                        ? 'var(--wire-high)'
                        : state === LogicState.UNKNOWN
                          ? 'var(--wire-unknown)'
                          : 'var(--text-muted)',
                    fontWeight: 700,
                  }}
                >
                  {logicStateToChar(state)}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
