/**
 * @file TruthTableGenerator.ts
 * @brief Generates exhaustive 2^N truth tables and CSV exports for any Circuit.
 *
 * Restores the circuit's original primary input states after generation so the
 * live simulation diagram is never disturbed.
 */

import type { Circuit } from './Circuit';
import { LogicState, fromBool, logicStateToChar } from './LogicState';

export interface TruthTableRow {
  readonly index: number;
  readonly inputs: readonly LogicState[];
  readonly outputs: readonly LogicState[];
}

export interface TruthTable {
  readonly inputNames: readonly string[];
  readonly outputNames: readonly string[];
  readonly rows: readonly TruthTableRow[];
  readonly truncated: boolean;
  readonly totalPossibleRows: number;
}

export class TruthTableGenerator {
  /** Threshold above which interactive UI displays a performance warning. */
  public static readonly SAFE_UI_INPUT_LIMIT = 10;

  /**
   * Enumerates all 2^N input combinations without mutating the final state of `circuit`.
   * If `maxInputs` is provided and N > maxInputs, returns an empty truncated table.
   */
  public static generate(
    circuit: Circuit,
    maxInputs = TruthTableGenerator.SAFE_UI_INPUT_LIMIT
  ): TruthTable {
    const inputNames = [...circuit.getPrimaryInputs()];
    const outputNames = [...circuit.getPrimaryOutputs()];
    const n = inputNames.length;
    const totalPossibleRows = Math.pow(2, n);

    if (n > maxInputs) {
      return {
        inputNames,
        outputNames,
        rows: [],
        truncated: true,
        totalPossibleRows,
      };
    }

    // Save current input states before sweeping
    const savedInputs = new Map<string, LogicState>();
    for (const name of inputNames) {
      savedInputs.set(name, circuit.getWire(name).getState());
    }

    const rows: TruthTableRow[] = [];
    const totalRows = 1 << n;

    try {
      for (let mask = 0; mask < totalRows; mask += 1) {
        circuit.resetAll(false);
        const inputValues: LogicState[] = [];

        for (let bit = 0; bit < n; bit += 1) {
          const name = inputNames[bit];
          if (!name) {
            continue;
          }
          // MSB-first ordering so table reads 000, 001, 010, ...
          const isHigh = ((mask >> (n - 1 - bit)) & 1) === 1;
          const state = fromBool(isHigh);
          circuit.setInput(name, state);
          inputValues.push(state);
        }

        circuit.simulate({ captureTrace: false });
        const outputValues = circuit.getOutputs().map((o) => o.state);
        rows.push({
          index: mask,
          inputs: inputValues,
          outputs: outputValues,
        });
      }
    } finally {
      // Always restore original inputs and re-settle the circuit
      circuit.resetAll(false);
      for (const [name, state] of savedInputs.entries()) {
        circuit.setInput(name, state);
      }
      circuit.simulate({ captureTrace: false });
    }

    return {
      inputNames,
      outputNames,
      rows,
      truncated: false,
      totalPossibleRows,
    };
  }

  /** Serializes a TruthTable into RFC-4180 CSV text. */
  public static toCsv(table: TruthTable): string {
    const header = [...table.inputNames, ...table.outputNames].join(',');
    const lines = table.rows.map((row) => {
      const cols = [
        ...row.inputs.map(logicStateToChar),
        ...row.outputs.map(logicStateToChar),
      ];
      return cols.join(',');
    });
    return [header, ...lines].join('\n');
  }
}
