import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Circuit,
  CircuitInstabilityException,
  LogicState,
  MultipleDriverException,
  NetlistParseException,
  NetlistParser,
  SimulatorException,
  StateTableGenerator,
  TruthTableGenerator,
  logicStateToChar,
  type ClockEdgeResult,
  type PropagationPass,
  type SequentialEvaluationResult,
  type StateTable,
  type TruthTable,
  type ValidationWarning,
} from '../engine';
import { DEFAULT_SAMPLE, SAMPLE_CIRCUITS, type SampleCircuit } from '../samples';
import { computeCircuitLayout, type CircuitLayout } from '../utils/circuitLayout';

export type DiagnosticSeverity = 'info' | 'success' | 'warning' | 'error';

export interface DiagnosticEntry {
  readonly id: string;
  readonly timestamp: string;
  readonly severity: DiagnosticSeverity;
  readonly code: string;
  readonly message: string;
  readonly lineNumber?: number;
}

export interface CircuitParseError {
  readonly name: string;
  readonly message: string;
  readonly lineNumber?: number;
  readonly isSequentialWarning?: boolean;
  readonly cyclePath?: readonly string[];
}

export interface ClockEdgeLog {
  readonly id: string;
  readonly cycle: number;
  readonly timestamp: string;
  readonly events: readonly SequentialEvaluationResult[];
  readonly warnings: readonly string[];
}

export interface WaveformSample {
  readonly step: number;
  readonly label: string;
  readonly values: Readonly<Record<string, LogicState>>;
}

const MAX_WAVEFORM_SAMPLES = 24;

function nowTimeLabel(): string {
  const d = new Date();
  return d.toLocaleTimeString([], {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

let entryCounter = 0;
function createLog(
  severity: DiagnosticSeverity,
  code: string,
  message: string,
  lineNumber?: number
): DiagnosticEntry {
  entryCounter += 1;
  return {
    id: `diag-${entryCounter}`,
    timestamp: nowTimeLabel(),
    severity,
    code,
    message,
    lineNumber,
  };
}

export interface SimulatorState {
  selectedSampleId: string;
  fileName: string;
  netlistText: string;
  isParsing: boolean;
  circuit: Circuit | null;
  layout: CircuitLayout | null;
  hasSequential: boolean;
  clockValue: LogicState;
  clockCycle: number;
  isAutoClock: boolean;
  clockFreqHz: number;
  clockEdgeLogs: readonly ClockEdgeLog[];
  waveformSamples: readonly WaveformSample[];
  waveformSignals: readonly string[];
  capturedFfIds: ReadonlySet<string>;
  inputValues: Readonly<Record<string, LogicState>>;
  displayWireStates: Readonly<Record<string, LogicState>>;
  trace: readonly PropagationPass[];
  activeTraceIndex: number | null;
  isPlayingTrace: boolean;
  lastPassCount: number;
  truthTable: TruthTable | null;
  stateTable: StateTable | null;
  warnings: readonly ValidationWarning[];
  error: CircuitParseError | null;
  diagnostics: readonly DiagnosticEntry[];
  changedWiresPulse: ReadonlySet<string>;
  selectSample: (sampleId: string) => void;
  setNetlistText: (text: string, customFileName?: string) => void;
  loadUploadedFile: (fileName: string, content: string) => void;
  toggleInput: (wireName: string) => void;
  toggleClock: () => void;
  stepClock: () => void;
  pulseClock: () => void;
  toggleAutoClock: () => void;
  setClockFreqHz: (hz: number) => void;
  clearWaveform: () => void;
  runSimulation: () => void;
  resetInputs: () => void;
  setTraceStep: (index: number | null) => void;
  stepTraceForward: () => void;
  stepTraceBack: () => void;
  toggleTracePlayback: () => void;
  clearDiagnostics: () => void;
  appendDiagnostic: (severity: DiagnosticSeverity, code: string, message: string) => void;
}

export function useCircuitSimulator(): SimulatorState {
  const [selectedSampleId, setSelectedSampleId] = useState<string>(DEFAULT_SAMPLE.id);
  const [fileName, setFileName] = useState<string>(DEFAULT_SAMPLE.fileName);
  const [netlistText, setNetlistTextState] = useState<string>(DEFAULT_SAMPLE.netlist);
  const [isParsing, setIsParsing] = useState<boolean>(false);

  const [circuit, setCircuit] = useState<Circuit | null>(null);
  const [layout, setLayout] = useState<CircuitLayout | null>(null);
  const [inputValues, setInputValues] = useState<Record<string, LogicState>>({});
  const [finalWireStates, setFinalWireStates] = useState<Record<string, LogicState>>({});
  const [trace, setTrace] = useState<readonly PropagationPass[]>([]);
  const [activeTraceIndex, setActiveTraceIndex] = useState<number | null>(null);
  const [isPlayingTrace, setIsPlayingTrace] = useState<boolean>(false);
  const [lastPassCount, setLastPassCount] = useState<number>(0);
  const [truthTable, setTruthTable] = useState<TruthTable | null>(null);
  const [stateTable, setStateTable] = useState<StateTable | null>(null);
  const [warnings, setWarnings] = useState<readonly ValidationWarning[]>([]);
  const [error, setError] = useState<CircuitParseError | null>(null);
  const [diagnostics, setDiagnostics] = useState<readonly DiagnosticEntry[]>([]);
  const [changedWiresPulse, setChangedWiresPulse] = useState<ReadonlySet<string>>(new Set());

  // Sequential / clock state
  const [clockValue, setClockValue] = useState<LogicState>(LogicState.LOW);
  const [clockCycle, setClockCycle] = useState<number>(0);
  const [isAutoClock, setIsAutoClock] = useState<boolean>(false);
  const [clockFreqHz, setClockFreqHzState] = useState<number>(1);
  const [clockEdgeLogs, setClockEdgeLogs] = useState<readonly ClockEdgeLog[]>([]);
  const [waveformSamples, setWaveformSamples] = useState<readonly WaveformSample[]>([]);
  const [capturedFfIds, setCapturedFfIds] = useState<ReadonlySet<string>>(new Set());

  const inputValuesRef = useRef<Record<string, LogicState>>({});
  inputValuesRef.current = inputValues;

  const pulseTimeoutRef = useRef<number | null>(null);
  const captureTimeoutRef = useRef<number | null>(null);
  const debounceTimeoutRef = useRef<number | null>(null);
  const waveCounterRef = useRef<number>(0);
  const edgeLogCounterRef = useRef<number>(0);
  const didInitRef = useRef<boolean>(false);

  const hasSequential = circuit?.hasSequentialElements() ?? false;

  const waveformSignals = useMemo<readonly string[]>(() => {
    if (!circuit) {
      return [];
    }
    const ordered: string[] = [];
    const seen = new Set<string>();
    const add = (name: string): void => {
      if (!seen.has(name)) {
        seen.add(name);
        ordered.push(name);
      }
    };
    for (const clk of circuit.getClockWireNames()) {
      add(clk);
    }
    for (const inp of circuit.getPrimaryInputs()) {
      add(inp);
    }
    for (const ff of circuit.getSequentialElements()) {
      add(ff.getQWire().getName());
    }
    for (const out of circuit.getPrimaryOutputs()) {
      add(out);
    }
    return ordered;
  }, [circuit]);

  const recordWaveformSample = useCallback(
    (label: string, snapshot: Readonly<Record<string, LogicState>>) => {
      waveCounterRef.current += 1;
      const sample: WaveformSample = {
        step: waveCounterRef.current,
        label,
        values: { ...snapshot },
      };
      setWaveformSamples((prev) => [...prev.slice(-(MAX_WAVEFORM_SAMPLES - 1)), sample]);
    },
    []
  );

  const triggerPulse = useCallback((wireNames: Iterable<string>) => {
    const next = new Set(wireNames);
    if (next.size === 0) {
      return;
    }
    setChangedWiresPulse(next);
    if (pulseTimeoutRef.current !== null) {
      window.clearTimeout(pulseTimeoutRef.current);
    }
    pulseTimeoutRef.current = window.setTimeout(() => {
      setChangedWiresPulse(new Set());
      pulseTimeoutRef.current = null;
    }, 520);
  }, []);

  const triggerCaptureFlash = useCallback((ffIds: Iterable<string>) => {
    const next = new Set(ffIds);
    if (next.size === 0) {
      return;
    }
    setCapturedFfIds(next);
    if (captureTimeoutRef.current !== null) {
      window.clearTimeout(captureTimeoutRef.current);
    }
    captureTimeoutRef.current = window.setTimeout(() => {
      setCapturedFfIds(new Set());
      captureTimeoutRef.current = null;
    }, 420);
  }, []);

  const appendDiagnostic = useCallback(
    (severity: DiagnosticSeverity, code: string, message: string, lineNumber?: number) => {
      setDiagnostics((prev) => [...prev.slice(-119), createLog(severity, code, message, lineNumber)]);
    },
    []
  );

  const compileAndSimulate = useCallback(
    (source: string, sourceName: string, resetInputsToLow = false) => {
      setIsParsing(true);
      setIsPlayingTrace(false);
      setIsAutoClock(false);
      setActiveTraceIndex(null);

      try {
        const { circuit: parsed, warnings: parseWarnings } = NetlistParser.parse(source, sourceName, {
          strict: false,
        });

        const clockNames = new Set(parsed.getClockWireNames());
        const nextInputs: Record<string, LogicState> = {};
        for (const name of parsed.getPrimaryInputs()) {
          if (clockNames.has(name)) {
            nextInputs[name] = LogicState.LOW;
            continue;
          }
          const existing = resetInputsToLow ? undefined : inputValuesRef.current[name];
          nextInputs[name] =
            existing === LogicState.HIGH || existing === LogicState.LOW ? existing : LogicState.LOW;
        }

        // Apply inputs, settle combinational logic, and sync flip-flop clock baselines
        parsed.resetAll(false);
        for (const [name, state] of Object.entries(nextInputs)) {
          parsed.setInput(name, state);
        }

        const simResult = parsed.simulate({
          maxPasses: Circuit.DEFAULT_MAX_PASSES,
          captureTrace: true,
        });
        parsed.syncAllClockBaselines();

        const newWireStates = { ...parsed.snapshotWires() };
        const newLayout = computeCircuitLayout(parsed);
        const isSeq = parsed.hasSequentialElements();
        const newTruthTable = isSeq ? null : TruthTableGenerator.generate(parsed);
        const newStateTable = isSeq ? StateTableGenerator.generate(parsed) : null;

        waveCounterRef.current = 0;
        edgeLogCounterRef.current = 0;

        setCircuit(parsed);
        setLayout(newLayout);
        setInputValues(nextInputs);
        setFinalWireStates(newWireStates);
        setClockValue(LogicState.LOW);
        setClockCycle(0);
        setClockEdgeLogs([]);
        setCapturedFfIds(new Set());
        setTrace(simResult.trace);
        setLastPassCount(simResult.passes);
        setTruthTable(newTruthTable);
        setStateTable(newStateTable);
        setWarnings(parseWarnings);
        setError(null);
        setWaveformSamples([
          {
            step: 0,
            label: 'init',
            values: { ...newWireStates },
          },
        ]);

        const ffCount = parsed.getSequentialElements().length;
        const summaryExtra = ffCount > 0 ? `, ${ffCount} flip-flop(s)` : '';
        const newLogs: DiagnosticEntry[] = [
          createLog(
            'success',
            'SIM_OK',
            `Parsed '${sourceName}' (${parsed.getGates().length} gates${summaryExtra}, ${parsed.getWires().size} wires). Converged in ${simResult.passes} pass(es).`
          ),
        ];
        for (const warn of parseWarnings) {
          newLogs.push(createLog('warning', warn.code, warn.message, warn.lineNumber));
        }
        if (newTruthTable?.truncated) {
          newLogs.push(
            createLog(
              'warning',
              'TABLE_LIMIT',
              `Truth table paused: ${newTruthTable.inputNames.length} inputs exceeds safe display limit (${TruthTableGenerator.SAFE_UI_INPUT_LIMIT}).`
            )
          );
        }
        if (newStateTable?.truncated) {
          newLogs.push(
            createLog(
              'warning',
              'STATE_TABLE_LIMIT',
              `State table paused: ${newStateTable.totalPossibleRows.toLocaleString()} rows exceeds safe display limit.`
            )
          );
        }
        setDiagnostics((prev) => [...prev.slice(-119), ...newLogs]);
      } catch (err: unknown) {
        setCircuit(null);
        setLayout(null);
        setTrace([]);
        setTruthTable(null);
        setStateTable(null);
        setWarnings([]);
        setClockEdgeLogs([]);
        setWaveformSamples([]);
        setLastPassCount(0);

        if (err instanceof NetlistParseException) {
          const msg = err.rawMessage;
          setError({ name: err.name, message: msg, lineNumber: err.lineNumber });
          appendDiagnostic('error', err.name, `Line ${err.lineNumber}: ${msg}`, err.lineNumber);
        } else if (err instanceof MultipleDriverException) {
          setError({ name: err.name, message: err.message, lineNumber: err.lineNumber });
          appendDiagnostic('error', err.name, err.message, err.lineNumber);
        } else if (err instanceof CircuitInstabilityException) {
          const cycleSummary = err.cyclePath?.length ? ` (${err.cyclePath.join(' → ')})` : '';
          const friendlyMsg =
            `Sequential circuit detected: feedback loop${cycleSummary}. ` +
            'This simulator models acyclic combinational logic and safely halted propagation to prevent infinite oscillation.';
          setError({
            name: err.name,
            message: friendlyMsg,
            lineNumber: err.lineNumber,
            isSequentialWarning: true,
            cyclePath: err.cyclePath,
          });
          appendDiagnostic('warning', 'SEQUENTIAL_FEEDBACK', friendlyMsg, err.lineNumber);
        } else if (err instanceof SimulatorException) {
          setError({ name: err.name, message: err.message });
          appendDiagnostic('error', err.name, err.message);
        } else {
          const message = err instanceof Error ? err.message : 'Unexpected simulator error.';
          setError({ name: 'Error', message });
          appendDiagnostic('error', 'ERROR', message);
        }
      } finally {
        setIsParsing(false);
      }
    },
    [appendDiagnostic]
  );

  // Initial load of default sample (Full Adder), guarded against StrictMode double-log
  useEffect(() => {
    if (!didInitRef.current) {
      didInitRef.current = true;
      compileAndSimulate(DEFAULT_SAMPLE.netlist, DEFAULT_SAMPLE.fileName, true);
    }
    return () => {
      if (debounceTimeoutRef.current !== null) window.clearTimeout(debounceTimeoutRef.current);
      if (pulseTimeoutRef.current !== null) window.clearTimeout(pulseTimeoutRef.current);
      if (captureTimeoutRef.current !== null) window.clearTimeout(captureTimeoutRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-play timer when stepping through combinational propagation passes
  useEffect(() => {
    if (!isPlayingTrace || trace.length === 0) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveTraceIndex((curr) => {
        if (curr === null) return 0;
        if (curr + 1 >= trace.length) {
          setIsPlayingTrace(false);
          return curr;
        }
        return curr + 1;
      });
    }, 900);
    return () => window.clearInterval(timer);
  }, [isPlayingTrace, trace.length]);

  const applyEdgeResult = useCallback(
    (result: ClockEdgeResult, previousWires: Readonly<Record<string, LogicState>>, label: string) => {
      if (!circuit) return;
      const updatedWires = { ...result.snapshot };
      const changedWires = new Set<string>();
      for (const [wName, wState] of Object.entries(updatedWires)) {
        if (previousWires[wName] !== wState) {
          changedWires.add(wName);
        }
      }
      triggerPulse(changedWires);

      const clkNames = circuit.getClockWireNames();
      const firstClk = clkNames[0];
      const nextClkState = firstClk
        ? (updatedWires[firstClk] ?? LogicState.LOW)
        : LogicState.LOW;

      const syncedInputs: Record<string, LogicState> = {};
      for (const name of circuit.getPrimaryInputs()) {
        syncedInputs[name] = updatedWires[name] ?? LogicState.LOW;
      }

      setInputValues(syncedInputs);
      setClockValue(nextClkState);
      setClockCycle(result.cycle);
      setFinalWireStates(updatedWires);
      setTrace(result.trace);
      setLastPassCount(result.passes);
      recordWaveformSample(label, updatedWires);

      if (result.events.length > 0) {
        triggerCaptureFlash(result.events.map((ev) => ev.id));
        edgeLogCounterRef.current += 1;
        const log: ClockEdgeLog = {
          id: `edge-${edgeLogCounterRef.current}`,
          cycle: result.cycle,
          timestamp: nowTimeLabel(),
          events: result.events,
          warnings: result.warnings,
        };
        setClockEdgeLogs((prev) => [log, ...prev.slice(0, 49)]);

        const summary = result.events
          .map(
            (ev) =>
              `${ev.id}: ${logicStateToChar(ev.previousState)}→${logicStateToChar(ev.nextState)}`
          )
          .join(', ');
        appendDiagnostic('info', `CLK#${result.cycle}`, `Rising edge captured — ${summary}.`);
      }

      for (const warn of result.warnings) {
        appendDiagnostic('warning', 'SR_INVALID', warn);
      }
    },
    [appendDiagnostic, circuit, recordWaveformSample, triggerCaptureFlash, triggerPulse]
  );

  const toggleClock = useCallback(() => {
    if (!circuit || !circuit.hasSequentialElements()) return;
    setIsPlayingTrace(false);
    setActiveTraceIndex(null);

    const prev = { ...circuit.snapshotWires() };
    const nextClk = clockValue === LogicState.HIGH ? LogicState.LOW : LogicState.HIGH;
    const result = circuit.setClock(nextClk, true);
    applyEdgeResult(result, prev, nextClk === LogicState.HIGH ? `↑${result.cycle}` : `↓${result.cycle}`);
  }, [applyEdgeResult, circuit, clockValue]);

  const stepClock = useCallback(() => {
    if (!circuit || !circuit.hasSequentialElements()) return;
    setIsPlayingTrace(false);
    setActiveTraceIndex(null);

    const prev = { ...circuit.snapshotWires() };
    const result = circuit.clockTick(true);
    applyEdgeResult(result, prev, `↑${result.cycle}`);
  }, [applyEdgeResult, circuit]);

  const pulseClock = useCallback(() => {
    if (!circuit || !circuit.hasSequentialElements()) return;
    setIsPlayingTrace(false);
    setActiveTraceIndex(null);

    const prev = { ...circuit.snapshotWires() };
    // Record rising pulse then falling edge cleanly in waveform
    const rising = circuit.clockTick(true);
    recordWaveformSample(`↑${rising.cycle}`, rising.snapshot);

    const clkNames = circuit.getClockWireNames();
    for (const name of clkNames) {
      const wire = circuit.getWire(name);
      if (wire.isPrimaryInput()) {
        wire.setState(LogicState.LOW);
      }
    }
    for (const ff of circuit.getSequentialElements()) {
      ff.commitEdge();
    }
    const fallSim = circuit.simulate({ captureTrace: true });
    const finalSnap = { ...circuit.snapshotWires() };

    const merged: ClockEdgeResult = {
      cycle: rising.cycle,
      events: rising.events,
      warnings: rising.warnings,
      passes: rising.passes + fallSim.passes,
      trace: rising.trace.length > 0 ? rising.trace : fallSim.trace,
      snapshot: finalSnap,
    };
    applyEdgeResult(merged, prev, `↓${rising.cycle}`);
  }, [applyEdgeResult, circuit, recordWaveformSample]);

  // Auto-clock interval (0.5 Hz - 4 Hz)
  useEffect(() => {
    if (!isAutoClock || !circuit || !circuit.hasSequentialElements()) {
      return;
    }
    const periodMs = Math.max(250, Math.round(1000 / Math.max(0.5, Math.min(4, clockFreqHz))));
    const timer = window.setInterval(() => {
      pulseClock();
    }, periodMs);
    return () => window.clearInterval(timer);
  }, [circuit, clockFreqHz, isAutoClock, pulseClock]);

  const toggleAutoClock = useCallback(() => {
    if (!circuit || !circuit.hasSequentialElements()) return;
    setIsAutoClock((v) => !v);
  }, [circuit]);

  const setClockFreqHz = useCallback((hz: number) => {
    setClockFreqHzState(Math.max(0.5, Math.min(4, hz)));
  }, []);

  const clearWaveform = useCallback(() => {
    if (!circuit) {
      setWaveformSamples([]);
      return;
    }
    waveCounterRef.current = 0;
    setWaveformSamples([{ step: 0, label: 'clr', values: { ...circuit.snapshotWires() } }]);
  }, [circuit]);

  const setNetlistText = useCallback(
    (text: string, customFileName?: string) => {
      const targetName = customFileName ?? fileName;
      if (customFileName) {
        setFileName(customFileName);
      }
      setNetlistTextState(text);
      setIsParsing(true);

      if (debounceTimeoutRef.current !== null) {
        window.clearTimeout(debounceTimeoutRef.current);
      }
      debounceTimeoutRef.current = window.setTimeout(() => {
        compileAndSimulate(text, targetName, false);
        debounceTimeoutRef.current = null;
      }, 280);
    },
    [compileAndSimulate, fileName]
  );

  const selectSample = useCallback(
    (sampleId: string) => {
      const sample: SampleCircuit | undefined = SAMPLE_CIRCUITS.find((s) => s.id === sampleId);
      if (!sample) return;
      if (debounceTimeoutRef.current !== null) {
        window.clearTimeout(debounceTimeoutRef.current);
        debounceTimeoutRef.current = null;
      }
      setSelectedSampleId(sample.id);
      setFileName(sample.fileName);
      setNetlistTextState(sample.netlist);
      compileAndSimulate(sample.netlist, sample.fileName, true);
    },
    [compileAndSimulate]
  );

  const loadUploadedFile = useCallback(
    (uploadedName: string, content: string) => {
      if (debounceTimeoutRef.current !== null) {
        window.clearTimeout(debounceTimeoutRef.current);
        debounceTimeoutRef.current = null;
      }
      setSelectedSampleId('custom');
      setFileName(uploadedName);
      setNetlistTextState(content);
      compileAndSimulate(content, uploadedName, true);
    },
    [compileAndSimulate]
  );

  const resimulateWithInputs = useCallback(
    (nextInputs: Record<string, LogicState>, toggledWire?: string) => {
      if (!circuit) return;
      setIsPlayingTrace(false);
      setActiveTraceIndex(null);

      try {
        const previousWires = { ...circuit.snapshotWires() };
        if (circuit.hasSequentialElements()) {
          // Preserve flip-flop state when changing data inputs between clock edges
          for (const [name, state] of Object.entries(nextInputs)) {
            circuit.setInput(name, state);
          }
        } else {
          circuit.resetAll(false);
          for (const [name, state] of Object.entries(nextInputs)) {
            circuit.setInput(name, state);
          }
        }
        const simResult = circuit.simulate({
          maxPasses: Circuit.DEFAULT_MAX_PASSES,
          captureTrace: true,
        });
        const updatedWires = { ...circuit.snapshotWires() };

        const changed = new Set<string>();
        if (toggledWire) changed.add(toggledWire);
        for (const [wName, wState] of Object.entries(updatedWires)) {
          if (previousWires[wName] !== wState) changed.add(wName);
        }
        triggerPulse(changed);

        setInputValues(nextInputs);
        setFinalWireStates(updatedWires);
        setTrace(simResult.trace);
        setLastPassCount(simResult.passes);
        setError(null);
        recordWaveformSample(toggledWire ? `${toggledWire}=${logicStateToChar(nextInputs[toggledWire] ?? LogicState.LOW)}` : 'upd', updatedWires);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Simulation failed.';
        const name = err instanceof Error ? err.name : 'Error';
        setError({ name, message });
        appendDiagnostic('error', name, message);
      }
    },
    [appendDiagnostic, circuit, recordWaveformSample, triggerPulse]
  );

  const toggleInput = useCallback(
    (wireName: string) => {
      if (circuit?.getClockWireNames().includes(wireName)) {
        toggleClock();
        return;
      }
      const current = inputValuesRef.current[wireName] ?? LogicState.LOW;
      const nextState = current === LogicState.HIGH ? LogicState.LOW : LogicState.HIGH;
      const nextInputs = { ...inputValuesRef.current, [wireName]: nextState };
      resimulateWithInputs(nextInputs, wireName);
    },
    [circuit, resimulateWithInputs, toggleClock]
  );

  const runSimulation = useCallback(() => {
    if (debounceTimeoutRef.current !== null) {
      window.clearTimeout(debounceTimeoutRef.current);
      debounceTimeoutRef.current = null;
    }
    compileAndSimulate(netlistText, fileName, false);
  }, [compileAndSimulate, fileName, netlistText]);

  const resetInputs = useCallback(() => {
    setIsAutoClock(false);
    if (!circuit) {
      compileAndSimulate(netlistText, fileName, true);
      return;
    }
    const zeroed: Record<string, LogicState> = {};
    for (const name of circuit.getPrimaryInputs()) {
      zeroed[name] = LogicState.LOW;
    }
    circuit.resetAll(false);
    for (const [name, state] of Object.entries(zeroed)) {
      circuit.setInput(name, state);
    }
    circuit.simulate({ captureTrace: true });
    circuit.syncAllClockBaselines();
    const snap = { ...circuit.snapshotWires() };

    waveCounterRef.current = 0;
    setInputValues(zeroed);
    setFinalWireStates(snap);
    setClockValue(LogicState.LOW);
    setClockCycle(0);
    setClockEdgeLogs([]);
    setCapturedFfIds(new Set());
    setWaveformSamples([{ step: 0, label: 'rst', values: { ...snap } }]);
    appendDiagnostic(
      'info',
      'RESET',
      circuit.hasSequentialElements()
        ? 'Inputs reset to LOW (0) and flip-flops restored to INIT state.'
        : 'All primary inputs reset to LOW (0).'
    );
  }, [appendDiagnostic, circuit, compileAndSimulate, fileName, netlistText]);

  const setTraceStep = useCallback(
    (index: number | null) => {
      setIsPlayingTrace(false);
      if (index === null || trace.length === 0) {
        setActiveTraceIndex(null);
        return;
      }
      setActiveTraceIndex(Math.max(0, Math.min(trace.length - 1, index)));
    },
    [trace.length]
  );

  const stepTraceForward = useCallback(() => {
    setIsPlayingTrace(false);
    if (trace.length === 0) return;
    setActiveTraceIndex((curr) => (curr === null ? 0 : Math.min(trace.length - 1, curr + 1)));
  }, [trace.length]);

  const stepTraceBack = useCallback(() => {
    setIsPlayingTrace(false);
    if (trace.length === 0) return;
    setActiveTraceIndex((curr) => (curr === null ? trace.length - 1 : Math.max(0, curr - 1)));
  }, [trace.length]);

  const toggleTracePlayback = useCallback(() => {
    if (trace.length === 0) return;
    setIsPlayingTrace((playing) => {
      if (playing) return false;
      setActiveTraceIndex((curr) => (curr === null || curr >= trace.length - 1 ? 0 : curr));
      return true;
    });
  }, [trace.length]);

  const clearDiagnostics = useCallback(() => {
    setDiagnostics([]);
  }, []);

  const displayWireStates = useMemo<Readonly<Record<string, LogicState>>>(() => {
    if (activeTraceIndex !== null && trace[activeTraceIndex]) {
      return trace[activeTraceIndex].snapshot;
    }
    return finalWireStates;
  }, [activeTraceIndex, finalWireStates, trace]);

  return {
    selectedSampleId,
    fileName,
    netlistText,
    isParsing,
    circuit,
    layout,
    hasSequential,
    clockValue,
    clockCycle,
    isAutoClock,
    clockFreqHz,
    clockEdgeLogs,
    waveformSamples,
    waveformSignals,
    capturedFfIds,
    inputValues,
    displayWireStates,
    trace,
    activeTraceIndex,
    isPlayingTrace,
    lastPassCount,
    truthTable,
    stateTable,
    warnings,
    error,
    diagnostics,
    changedWiresPulse,
    selectSample,
    setNetlistText,
    loadUploadedFile,
    toggleInput,
    toggleClock,
    stepClock,
    pulseClock,
    toggleAutoClock,
    setClockFreqHz,
    clearWaveform,
    runSimulation,
    resetInputs,
    setTraceStep,
    stepTraceForward,
    stepTraceBack,
    toggleTracePlayback,
    clearDiagnostics,
    appendDiagnostic: (severity, code, message) => appendDiagnostic(severity, code, message),
  };
}
