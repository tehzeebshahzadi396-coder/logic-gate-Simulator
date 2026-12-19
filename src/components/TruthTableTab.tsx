import { AlertTriangle, Download, Table2 } from 'lucide-react';
import {
  LogicState,
  TruthTableGenerator,
  logicStateToChar,
  type TruthTable,
} from '../engine';
import { downloadTextFile } from '../utils/fileHelpers';

interface TruthTableTabProps {
  table: TruthTable | null;
  fileName: string;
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

export function TruthTableTab({ table, fileName, currentInputs }: TruthTableTabProps) {
  if (!table) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-6 text-center">
        <Table2 className="mb-2 h-6 w-6 opacity-40" />
        <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
          No truth table available
        </p>
        <p className="mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
          Parse a valid circuit to generate all 2<sup>N</sup> input combinations.
        </p>
      </div>
    );
  }

  if (table.truncated) {
    return (
      <div className="p-4">
        <div
          className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-xs"
          role="alert"
        >
          <div className="flex items-center gap-2 font-semibold text-amber-500">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>Large Truth Table Warning (N &gt; {TruthTableGenerator.SAFE_UI_INPUT_LIMIT})</span>
          </div>
          <p className="mt-2 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            This circuit has <strong>{table.inputNames.length}</strong> primary inputs, which
            requires <strong>{table.totalPossibleRows.toLocaleString()}</strong> rows (2
            <sup>{table.inputNames.length}</sup>). Rendering is disabled automatically to keep the
            browser responsive. Toggle individual input switches directly on the schematic instead.
          </p>
        </div>
      </div>
    );
  }

  const activeVector = table.inputNames.map((name) => currentInputs[name] ?? LogicState.LOW);
  const isDense = table.inputNames.length + table.outputNames.length >= 10;
  const cellPad = isDense ? 'px-1 py-1 text-[10px]' : 'px-2 py-1 text-[11px]';
  const headPad = isDense ? 'px-1 py-1.5 text-[10px]' : 'px-2 py-1.5 text-[11px]';

  const handleExportCsv = () => {
    const csv = TruthTableGenerator.toCsv(table);
    const baseName = fileName.replace(/\.netlist$/i, '') || 'circuit';
    downloadTextFile(`${baseName}_truth_table.csv`, csv, 'text/csv;charset=utf-8');
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Toolbar */}
      <div
        className="flex items-center justify-between gap-2 border-b px-3 py-2"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <span className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
          {table.rows.length.toLocaleString()} rows (2<sup>{table.inputNames.length}</sup>)
        </span>
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex cursor-pointer items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium transition hover:brightness-110"
          style={{
            backgroundColor: 'var(--bg-surface-alt)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-primary)',
          }}
        >
          <Download className="h-3 w-3" aria-hidden="true" />
          Export CSV
        </button>
      </div>

      {/* Scrollable table */}
      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-full border-collapse text-center font-mono">
          <thead
            className="sticky top-0 z-10"
            style={{ backgroundColor: 'var(--bg-surface-alt)' }}
          >
            <tr>
              {table.inputNames.map((name, i) => {
                const isSeparator = i === table.inputNames.length - 1;
                return (
                  <th
                    key={`in-${name}`}
                    className={`border-b ${headPad} font-semibold ${
                      isSeparator ? 'border-r-2' : 'border-r'
                    }`}
                    style={{
                      borderBottomColor: 'var(--border-subtle)',
                      borderRightColor: isSeparator ? 'var(--accent)' : 'var(--border-subtle)',
                      color: 'var(--tok-keyword)',
                    }}
                  >
                    {name}
                  </th>
                );
              })}
              {table.outputNames.map((name) => (
                <th
                  key={`out-${name}`}
                  className={`border-b border-r ${headPad} font-semibold last:border-r-0`}
                  style={{
                    borderBottomColor: 'var(--border-subtle)',
                    borderRightColor: 'var(--border-subtle)',
                    color: 'var(--wire-high)',
                  }}
                >
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row) => {
              const isCurrent = row.inputs.every((val, idx) => val === activeVector[idx]);
              return (
                <tr
                  key={row.index}
                  className="transition-colors"
                  style={{
                    backgroundColor: isCurrent ? 'var(--accent-soft)' : undefined,
                    outline: isCurrent ? '1px solid var(--accent)' : undefined,
                    outlineOffset: '-1px',
                  }}
                >
                  {row.inputs.map((val, i) => {
                    const isSeparator = i === table.inputNames.length - 1;
                    return (
                      <td
                        key={`r-${row.index}-in-${i}`}
                        className={`border-b ${cellPad} ${
                          isSeparator ? 'border-r-2' : 'border-r'
                        } ${stateBadgeClass(val)}`}
                        style={{
                          borderBottomColor: 'var(--border-subtle)',
                          borderRightColor: isSeparator ? 'var(--accent)' : 'var(--border-subtle)',
                        }}
                      >
                        {logicStateToChar(val)}
                      </td>
                    );
                  })}
                  {row.outputs.map((val, i) => (
                    <td
                      key={`r-${row.index}-out-${i}`}
                      className={`border-b border-r ${cellPad} last:border-r-0 ${stateBadgeClass(val)}`}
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
    </div>
  );
}
