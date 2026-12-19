/**
 * @file StateTableGenerator.ts
 * @brief Generates Present State | Inputs | Next State transition tables for sequential circuits.
 *
 * Restores all flip-flop states, clock state, primary inputs, and settled wires after sweeping
 * so the live simulation is never disturbed.
 */

import type { Circuit } from './Circuit';
import { LogicState, fromBool } from './LogicState';
import type { CharacteristicRow, FlipFlopTypeName } from './SequentialElement';

export interface StateTableRow {
  readonly index: number;
  readonly presentStates: readonly LogicState[];
  readonly inputs: readonly LogicState[];
  readonly nextStates: readonly LogicState[];
  readonly outputs: readonly LogicState[];
}

export interface CharacteristicTableGroup {
  readonly type: FlipFlopTypeName;
  readonly inputPinNames: readonly string[];
  readonly rows: readonly CharacteristicRow[];
}

export interface StateTable {
  readonly stateNames: readonly string[];
  readonly stateFfIds: readonly string[];
  readonly inputNames: readonly string[];
  readonly outputNames: readonly string[];
  readonly rows: readonly StateTableRow[];
  readonly characteristicTables: readonly CharacteristicTableGroup[];
  readonly truncated: boolean;
  readonly totalPossibleRows: number;
}

export class StateTableGenerator {
  /** Safe upper bound on total (flip-flops + non-clock inputs) bits (2^8 = 256 rows). */
  public static readonly SAFE_BIT_LIMIT = 8;

  public static generate(
    circuit: Circuit,
    maxBits = StateTableGenerator.SAFE_BIT_LIMIT
  ): StateTable {
    const seqElements = circuit.getSequentialElements();
    const clockNames = new Set(seqElements.map((ff) => ff.getClockWire().getName()));
    const nonClockInputs = circuit.getPrimaryInputs().filter((name) => !clockNames.has(name));
    const outputNames = [...circuit.getPrimaryOutputs()];
    const stateFfIds = seqElements.map((ff) => ff.getId());
    const stateNames = seqElements.map((ff) => ff.getQWire().getName());

    // Unique characteristic tables per flip-flop type present in the circuit
    const seenTypes = new Set<FlipFlopTypeName>();
    const characteristicTables: CharacteristicTableGroup[] = [];
    for (const ff of seqElements) {
      const t = ff.getTypeName();
      if (!seenTypes.has(t)) {
        seenTypes.add(t);
        characteristicTables.push({
          type: t,
          inputPinNames: ff.getInputPinNames(),
          rows: ff.getCharacteristicTable(),
        });
      }
    }

    const totalBits = seqElements.length + nonClockInputs.length;
    const totalPossibleRows = Math.pow(2, totalBits);

    if (totalBits > maxBits) {
      return {
        stateNames,
        stateFfIds,
        inputNames: nonClockInputs,
        outputNames,
        rows: [],
        characteristicTables,
        truncated: true,
        totalPossibleRows,
      };
    }

    // Save current circuit state completely
    const savedInputs = new Map<string, LogicState>();
    for (const name of circuit.getPrimaryInputs()) {
      savedInputs.set(name, circuit.getWire(name).getState());
    }
    const savedFfStates = seqElements.map((ff) => ff.getState());
    const savedPrevClocks = seqElements.map((ff) => ff.getPrevClock());
    const savedCycle = circuit.getClockCycle();

    const rows: StateTableRow[] = [];
    const totalRows = 1 << totalBits;

    try {
      for (let mask = 0; mask < totalRows; mask += 1) {
        // Split bits: MSB = Present States, LSB = non-clock Inputs
        const presentStates: LogicState[] = [];
        const inputValues: LogicState[] = [];

        for (let i = 0; i < seqElements.length; i += 1) {
          const bitPos = totalBits - 1 - i;
          presentStates.push(fromBool(((mask >> bitPos) & 1) === 1));
        }
        for (let j = 0; j < nonClockInputs.length; j += 1) {
          const bitPos = nonClockInputs.length - 1 - j;
          inputValues.push(fromBool(((mask >> bitPos) & 1) === 1));
        }

        // Load inputs and present states with clock at LOW
        for (const clkName of clockNames) {
          if (circuit.getWire(clkName).isPrimaryInput()) {
            circuit.setInput(clkName, LogicState.LOW);
          }
        }
        nonClockInputs.forEach((name, idx) => {
          circuit.setInput(name, inputValues[idx] ?? LogicState.LOW);
        });
        seqElements.forEach((ff, idx) => {
          ff.loadStateForAnalysis(presentStates[idx] ?? LogicState.LOW);
        });
        circuit.syncAllClockBaselines();
        circuit.simulate({ captureTrace: false });

        // Capture one rising clock edge on all primary clock inputs
        circuit.settleRisingEdgeForAnalysis(clockNames);
        const nextStates = seqElements.map((ff) => ff.getState());
        const outputValues = circuit.getOutputs().map((o) => o.state);

        rows.push({
          index: mask,
          presentStates,
          inputs: inputValues,
          nextStates,
          outputs: outputValues,
        });
      }
    } finally {
      // Restore exact original states
      for (const [name, state] of savedInputs.entries()) {
        circuit.setInput(name, state);
      }
      seqElements.forEach((ff, idx) => {
        ff.loadStateForAnalysis(savedFfStates[idx] ?? LogicState.UNKNOWN);
      });
      circuit.restoreClockMetadata(savedPrevClocks, savedCycle);
      circuit.simulate({ captureTrace: false });
    }

    return {
      stateNames,
      stateFfIds,
      inputNames: nonClockInputs,
      outputNames,
      rows,
      characteristicTables,
      truncated: false,
      totalPossibleRows,
    };
  }
}
