import { AlertTriangle, Table2 } from 'lucide-react';
import {
  LogicState,
  logicStateToChar,
  type Circuit,
  type StateTable,
} from '../engine';

interface StateTableTabProps {
  circuit: Circuit | null;
  table: StateTable | null;
  currentInputs: Readonly<Record<string, LogicState>>;
}

function stateBadgeClass(state: LogicState): string {
  switch (state) {
    case LogicState.HIGH:
      return 'text-emerald-500 font-semibold';
    case LogicState.LOW:
      return 'opacity-75';
    case LogicState.UNKNOWN:
      return 'text-amber-500 font-semibold';
  }
}

export function StateTableTab({ circuit, table, currentInputs }: StateTableTabProps) {
  if (!table || !circuit) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-6 text-center">
        <Table2 className="mb-2 h-6 w-6 opacity-40" />
        <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
          No state table available
        </p>
      </div>
    );
  }

  const livePresent = circuit.getSequentialElements().map((ff) => ff.getState());
  const liveInputs = table.inputNames.map((n) => currentInputs[n] ?? LogicState.LOW);

  return (
    <div className="flex h-full flex-col overflow-auto">
      {/* Characteristic Tables */}
      <div className="space-y-2 border-b p-3" style={{ borderColor: 'var(--border-subtle)' }}>
        <h3
          className="text-[10.5px] font-semibold uppercase tracking-wider"
          style={{ color: 'var(--text-muted)' }}
        >
          Characteristic Table
        </h3>
        {table.characteristicTables.map((group) => (
          <div
            key={group.type}
            className="overflow-hidden rounded-md border"
            style={{
              backgroundColor: 'var(--bg-surface-alt)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div
              className="border-b px-2 py-1 font-mono text-[10.5px] font-semibold"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--tok-gate)' }}
            >
              {group.type} (Rising Edge ↑)
            </div>
            <table className="w-full border-collapse text-center font-mono text-[10.5px]">
              <thead>
                <tr style={{ color: 'var(--text-muted)' }}>
                  {group.inputPinNames.map((pin) => (
                    <th key={pin} className="border-b px-2 py-1" style={{ borderColor: 'var(--border-subtle)' }}>
                      {pin}
                    </th>
                  ))}
                  <th className="border-b px-2 py-1" style={{ borderColor: 'var(--border-subtle)' }}>
                    Q(next)
                  </th>
                  <th className="border-b px-2 py-1 text-left" style={{ borderColor: 'var(--border-subtle)' }}>
                    Action
                  </th>
                </tr>
              </thead>
              <tbody>
                {group.rows.map((r, idx) => (
                  <tr key={idx}>
                    {r.inputs.map((v, i) => (
                      <td key={i} className="px-2 py-0.5">
                        {v}
                      </td>
                    ))}
                    <td className="px-2 py-0.5 font-semibold" style={{ color: 'var(--accent)' }}>
                      {r.nextQ}
                    </td>
                    <td className="px-2 py-0.5 text-left" style={{ color: 'var(--text-secondary)' }}>
                      {r.description}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>

      {/* State Transition Table */}
      <div className="flex items-center justify-between px-3 py-2">
        <h3
          className="text-[10.5px] font-semibold uppercase tracking-wider"
          style={{ color: 'var(--text-muted)' }}
        >
          State Transition Table
        </h3>
        {!table.truncated && (
          <span className="font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
            {table.rows.length} rows
          </span>
        )}
      </div>

      {table.truncated ? (
        <div className="px-3 pb-3">
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
            <div className="flex items-center gap-2 font-semibold text-amber-500">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>State table paused ({table.totalPossibleRows.toLocaleString()} rows)</span>
            </div>
            <p className="mt-1 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              Use the Clock controls and live Waveform tab to observe transitions interactively.
            </p>
          </div>
        </div>
      ) : (
        <div className="overflow-auto">
          <table className="w-full border-collapse text-center font-mono text-[10.5px]">
            <thead
              className="sticky top-0 z-10"
              style={{ backgroundColor: 'var(--bg-surface-alt)' }}
            >
              <tr>
                {table.stateNames.map((n, i) => (
                  <th
                    key={`p-${n}`}
                    className={`border-b px-1.5 py-1 font-semibold ${
                      i === table.stateNames.length - 1 ? 'border-r-2' : 'border-r'
                    }`}
                    style={{
                      borderBottomColor: 'var(--border-subtle)',
                      borderRightColor:
                        i === table.stateNames.length - 1
                          ? 'var(--border-strong)'
                          : 'var(--border-subtle)',
                      color: 'var(--tok-id)',
                    }}
                    title={`Present state ${n}`}
                  >
                    {n}
                  </th>
                ))}
                {table.inputNames.map((n, i) => (
                  <th
                    key={`i-${n}`}
                    className={`border-b px-1.5 py-1 font-semibold ${
                      i === table.inputNames.length - 1 ? 'border-r-2' : 'border-r'
                    }`}
                    style={{
                      borderBottomColor: 'var(--border-subtle)',
                      borderRightColor:
                        i === table.inputNames.length - 1
                          ? 'var(--accent)'
                          : 'var(--border-subtle)',
                      color: 'var(--tok-keyword)',
                    }}
                  >
                    {n}
                  </th>
                ))}
                {table.stateNames.map((n) => (
                  <th
                    key={`n-${n}`}
                    className="border-b border-r px-1.5 py-1 font-semibold last:border-r-0"
                    style={{
                      borderBottomColor: 'var(--border-subtle)',
                      borderRightColor: 'var(--border-subtle)',
                      color: 'var(--wire-high)',
                    }}
                    title={`Next state ${n}+`}
                  >
                    {n}+
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row) => {
                const isCurrent =
                  row.presentStates.every((v, idx) => v === livePresent[idx]) &&
                  row.inputs.every((v, idx) => v === liveInputs[idx]);
                return (
                  <tr
                    key={row.index}
                    style={{
                      backgroundColor: isCurrent ? 'var(--accent-soft)' : undefined,
                      outline: isCurrent ? '1px solid var(--accent)' : undefined,
                      outlineOffset: '-1px',
                    }}
                  >
                    {row.presentStates.map((val, i) => (
                      <td
                        key={`ps-${i}`}
                        className={`border-b px-1.5 py-1 ${
                          i === row.presentStates.length - 1 ? 'border-r-2' : 'border-r'
                        } ${stateBadgeClass(val)}`}
                        style={{
                          borderBottomColor: 'var(--border-subtle)',
                          borderRightColor:
                            i === row.presentStates.length - 1
                              ? 'var(--border-strong)'
                              : 'var(--border-subtle)',
                        }}
                      >
                        {logicStateToChar(val)}
                      </td>
                    ))}
                    {row.inputs.map((val, i) => (
                      <td
                        key={`in-${i}`}
                        className={`border-b px-1.5 py-1 ${
                          i === row.inputs.length - 1 ? 'border-r-2' : 'border-r'
                        } ${stateBadgeClass(val)}`}
                        style={{
                          borderBottomColor: 'var(--border-subtle)',
                          borderRightColor:
                            i === row.inputs.length - 1
                              ? 'var(--accent)'
                              : 'var(--border-subtle)',
                        }}
                      >
                        {logicStateToChar(val)}
                      </td>
                    ))}
                    {row.nextStates.map((val, i) => (
                      <td
                        key={`ns-${i}`}
                        className={`border-b border-r px-1.5 py-1 last:border-r-0 ${stateBadgeClass(val)}`}
                        style={{
                          borderBottomColor: 'var(--border-subtle)',
                          borderRightColor: 'var(--border-subtle)',
                        }}
                      >
                        {logicStateToChar(val)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
