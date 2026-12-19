import { describe, expect, it } from 'vitest';
import dffNetlist from '../src/samples/dff.netlist?raw';
import tffNetlist from '../src/samples/tff.netlist?raw';
import jkffNetlist from '../src/samples/jkff.netlist?raw';
import shiftRegister4BitNetlist from '../src/samples/shift_register_4bit.netlist?raw';
import counter2BitSyncNetlist from '../src/samples/counter_2bit_sync.netlist?raw';
import counter4BitRippleNetlist from '../src/samples/counter_4bit_ripple.netlist?raw';
import freqDividerNetlist from '../src/samples/freq_divider.netlist?raw';
import {
  CircuitInstabilityException,
  DFlipFlop,
  JKFlipFlop,
  LogicState,
  MultipleDriverException,
  NetlistParseException,
  NetlistParser,
  SRFlipFlop,
  SequentialElement,
  StateTableGenerator,
  TFlipFlop,
  Wire,
} from '../src/engine';

const L = LogicState.LOW;
const H = LogicState.HIGH;
const X = LogicState.UNKNOWN;

function makeClockWires() {
  return {
    clk: new Wire('CLK'),
    q: new Wire('Q'),
    qn: new Wire('Qn'),
  };
}

function triggerRisingEdge(ff: SequentialElement, clk: Wire) {
  clk.setState(L);
  ff.syncClockBaseline();
  clk.setState(H);
  expect(ff.prepareEdge()).toBe(true);
  return ff.commitEdge();
}

describe('Flip-Flop Unit Tests (Characteristic Tables, Hold, Falling Edge, INIT, UNKNOWN)', () => {
  it('DFlipFlop: captures D on rising edge, ignores falling edge, holds between edges', () => {
    const d = new Wire('D');
    const { clk, q, qn } = makeClockWires();
    const ff = new DFlipFlop('ff_d', d, clk, q, qn);
    expect(ff).toBeInstanceOf(SequentialElement);

    // Defaults to UNKNOWN
    expect(ff.getState()).toBe(X);
    expect(q.getState()).toBe(X);
    expect(qn.getState()).toBe(X);

    // Capture 1
    d.setState(H);
    const ev1 = triggerRisingEdge(ff, clk);
    expect(ev1?.nextState).toBe(H);
    expect(q.getState()).toBe(H);
    expect(qn.getState()).toBe(L);

    // Change D while clock stays HIGH -> must hold
    d.setState(L);
    expect(ff.prepareEdge()).toBe(false);
    expect(q.getState()).toBe(H);

    // Falling edge (1 -> 0) -> must NOT capture
    clk.setState(L);
    expect(ff.prepareEdge()).toBe(false);
    ff.commitEdge();
    expect(q.getState()).toBe(H);
    expect(qn.getState()).toBe(L);

    // Rising edge with D=0 -> captures 0
    clk.setState(H);
    expect(ff.prepareEdge()).toBe(true);
    ff.commitEdge();
    expect(q.getState()).toBe(L);
    expect(qn.getState()).toBe(H);

    // Rising edge with D=X -> captures X
    d.setState(X);
    triggerRisingEdge(ff, clk);
    expect(q.getState()).toBe(X);
    expect(qn.getState()).toBe(X);
  });

  it('TFlipFlop: T=0 holds, T=1 toggles, T=X gives UNKNOWN', () => {
    const t = new Wire('T');
    const { clk, q, qn } = makeClockWires();
    const ff = new TFlipFlop('ff_t', t, clk, q, qn);
    ff.setInitialState(L);
    expect(q.getState()).toBe(L);
    expect(qn.getState()).toBe(H);

    // T=0 -> hold 0
    t.setState(L);
    triggerRisingEdge(ff, clk);
    expect(q.getState()).toBe(L);

    // T=1 -> toggle 0 -> 1
    t.setState(H);
    triggerRisingEdge(ff, clk);
    expect(q.getState()).toBe(H);
    expect(qn.getState()).toBe(L);

    // T=0 -> hold 1
    t.setState(L);
    triggerRisingEdge(ff, clk);
    expect(q.getState()).toBe(H);

    // T=1 -> toggle 1 -> 0
    t.setState(H);
    triggerRisingEdge(ff, clk);
    expect(q.getState()).toBe(L);

    // T=X -> X
    t.setState(X);
    triggerRisingEdge(ff, clk);
    expect(q.getState()).toBe(X);
  });

  it('JKFlipFlop: 00 hold, 01 reset, 10 set, 11 toggle', () => {
    const j = new Wire('J');
    const k = new Wire('K');
    const { clk, q, qn } = makeClockWires();
    const ff = new JKFlipFlop('ff_jk', j, k, clk, q, qn);
    ff.setInitialState(L);

    // 00 hold (0)
    j.setState(L);
    k.setState(L);
    triggerRisingEdge(ff, clk);
    expect(q.getState()).toBe(L);

    // 10 set (1)
    j.setState(H);
    k.setState(L);
    triggerRisingEdge(ff, clk);
    expect(q.getState()).toBe(H);
    expect(qn.getState()).toBe(L);

    // 00 hold (1)
    j.setState(L);
    k.setState(L);
    triggerRisingEdge(ff, clk);
    expect(q.getState()).toBe(H);

    // 11 toggle (1 -> 0)
    j.setState(H);
    k.setState(H);
    triggerRisingEdge(ff, clk);
    expect(q.getState()).toBe(L);

    // 11 toggle (0 -> 1)
    triggerRisingEdge(ff, clk);
    expect(q.getState()).toBe(H);

    // 01 reset (0)
    j.setState(L);
    k.setState(H);
    triggerRisingEdge(ff, clk);
    expect(q.getState()).toBe(L);
    expect(qn.getState()).toBe(H);
  });

  it('SRFlipFlop: 00 hold, 01 reset, 10 set, 11 invalid (UNKNOWN + warning)', () => {
    const s = new Wire('S');
    const r = new Wire('R');
    const { clk, q, qn } = makeClockWires();
    const ff = new SRFlipFlop('ff_sr', s, r, clk, q, qn);
    ff.setInitialState(L);

    // 10 set
    s.setState(H);
    r.setState(L);
    const evSet = triggerRisingEdge(ff, clk);
    expect(evSet?.nextState).toBe(H);
    expect(evSet?.warning).toBeUndefined();

    // 00 hold
    s.setState(L);
    r.setState(L);
    triggerRisingEdge(ff, clk);
    expect(q.getState()).toBe(H);

    // 01 reset
    s.setState(L);
    r.setState(H);
    triggerRisingEdge(ff, clk);
    expect(q.getState()).toBe(L);

    // 11 invalid -> UNKNOWN + warning message
    s.setState(H);
    r.setState(H);
    const evBad = triggerRisingEdge(ff, clk);
    expect(evBad?.nextState).toBe(X);
    expect(q.getState()).toBe(X);
    expect(qn.getState()).toBe(X);
    expect(evBad?.warning).toContain('S=1 and R=1');
  });

  it('defaults to UNKNOWN without INIT and honors INIT 0 / 1 on parse and reset', () => {
    const noInit = ['INPUT D CLK', 'OUTPUT Q Qn', 'DFF ff1 D CLK Q Qn'].join('\n');
    const { circuit, warnings } = NetlistParser.parse(noInit, 'no_init.netlist');
    expect(circuit.getWire('Q').getState()).toBe(X);
    expect(warnings.some((w) => w.code === 'UNKNOWN_INIT')).toBe(true);

    const withInit = [
      'INPUT D CLK',
      'OUTPUT Q Qn',
      'DFF ff1 D CLK Q Qn',
      'INIT ff1 1',
    ].join('\n');
    const { circuit: c2 } = NetlistParser.parse(withInit, 'init1.netlist');
    expect(c2.getWire('Q').getState()).toBe(H);
    expect(c2.getWire('Qn').getState()).toBe(L);

    c2.setInput('D', L);
    c2.clockTick();
    expect(c2.getWire('Q').getState()).toBe(L);
    c2.resetAll(true);
    expect(c2.getWire('Q').getState()).toBe(H);
  });
});

describe('Sequential Circuits (Shift Register, Counters, Frequency Divider)', () => {
  it('4-Bit Shift Register shifts serial bits into Q0..Q3 in exact order over 4 clock edges', () => {
    const { circuit } = NetlistParser.parse(shiftRegister4BitNetlist, 'shift_register_4bit.netlist');
    circuit.setInput('CLK', L);
    circuit.syncAllClockBaselines();

    // Shift in bit sequence: 1, 0, 1, 1 (so after 4 edges Q0=1, Q1=1, Q2=0, Q3=1)
    const sequence = [H, L, H, H];
    for (const bit of sequence) {
      circuit.setInput('SI', bit);
      circuit.pulseClock(false);
    }

    expect(circuit.getWire('Q0').getState()).toBe(H);
    expect(circuit.getWire('Q1').getState()).toBe(H);
    expect(circuit.getWire('Q2').getState()).toBe(L);
    expect(circuit.getWire('Q3').getState()).toBe(H);
    expect(circuit.getClockCycle()).toBe(4);
  });

  it('2-Bit Synchronous Up Counter counts 0, 1, 2, 3, 0, 1', () => {
    const { circuit } = NetlistParser.parse(counter2BitSyncNetlist, 'counter_2bit_sync.netlist');
    circuit.setInput('CLK', L);
    circuit.setInput('EN', H);
    circuit.simulate({ captureTrace: false });
    circuit.syncAllClockBaselines();

    const readVal = () =>
      (circuit.getWire('Q1').getState() === H ? 2 : 0) +
      (circuit.getWire('Q0').getState() === H ? 1 : 0);

    const observed: number[] = [readVal()];
    for (let i = 0; i < 5; i += 1) {
      circuit.pulseClock(false);
      observed.push(readVal());
    }
    expect(observed).toEqual([0, 1, 2, 3, 0, 1]);
  });

  it('4-Bit Asynchronous Ripple Counter counts 0..15 and wraps back to 0', () => {
    const { circuit } = NetlistParser.parse(counter4BitRippleNetlist, 'counter_4bit_ripple.netlist');
    circuit.setInput('CLK', L);
    circuit.setInput('EN', H);
    circuit.simulate({ captureTrace: false });
    circuit.syncAllClockBaselines();

    const readVal = () =>
      (circuit.getWire('Q3').getState() === H ? 8 : 0) +
      (circuit.getWire('Q2').getState() === H ? 4 : 0) +
      (circuit.getWire('Q1').getState() === H ? 2 : 0) +
      (circuit.getWire('Q0').getState() === H ? 1 : 0);

    const observed: number[] = [readVal()];
    for (let i = 0; i < 16; i += 1) {
      circuit.pulseClock(false);
      observed.push(readVal());
    }
    expect(observed).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 0,
    ]);
  });

  it('Frequency Divider produces /2 and /4 outputs', () => {
    const { circuit } = NetlistParser.parse(freqDividerNetlist, 'freq_divider.netlist');
    circuit.setInput('CLK', L);
    circuit.setInput('EN', H);
    circuit.simulate({ captureTrace: false });
    circuit.syncAllClockBaselines();

    const div2: number[] = [];
    const div4: number[] = [];
    for (let i = 0; i < 6; i += 1) {
      circuit.pulseClock(false);
      div2.push(circuit.getWire('F_div2').getState() === H ? 1 : 0);
      div4.push(circuit.getWire('F_div4').getState() === H ? 1 : 0);
    }
    expect(div2).toEqual([1, 0, 1, 0, 1, 0]);
    expect(div4).toEqual([0, 1, 1, 0, 0, 1]);
  });

  it('generates StateTable for DFF, TFF, and JKFF samples without mutating live state', () => {
    for (const raw of [dffNetlist, tffNetlist, jkffNetlist]) {
      const { circuit } = NetlistParser.parse(raw, 'ff.netlist');
      circuit.setInput('CLK', L);
      circuit.syncAllClockBaselines();
      const table = StateTableGenerator.generate(circuit);
      expect(table.truncated).toBe(false);
      expect(table.rows.length).toBeGreaterThan(0);
      expect(table.characteristicTables).toHaveLength(1);
      // Original state preserved
      expect(circuit.getClockCycle()).toBe(0);
    }
  });
});

describe('NetlistParser Sequential Rules & Cycle Cut Points', () => {
  it('accepts feedback loops passing through a flip-flop', () => {
    const netlist = [
      'INPUT CLK',
      'OUTPUT Q',
      'WIRE Qn d_next',
      'GATE NOT g_inv Q d_next',
      'DFF ff1 d_next CLK Q Qn',
      'INIT ff1 0',
    ].join('\n');
    const { circuit } = NetlistParser.parse(netlist, 'ff_feedback.netlist');
    circuit.setInput('CLK', L);
    circuit.simulate({ captureTrace: false });
    circuit.syncAllClockBaselines();

    circuit.pulseClock(false);
    expect(circuit.getWire('Q').getState()).toBe(H);
    circuit.pulseClock(false);
    expect(circuit.getWire('Q').getState()).toBe(L);
  });

  it('still throws CircuitInstabilityException for gate-only feedback loops even with flip-flops present', () => {
    const netlist = [
      'INPUT D CLK',
      'OUTPUT Q Y',
      'WIRE Qn w1 w2',
      'DFF ff1 D CLK Q Qn',
      'GATE NOT g1 w1 w2',
      'GATE NOT g2 w2 w1',
      'GATE AND g3 Q w2 Y',
    ].join('\n');
    expect(() => NetlistParser.parse(netlist, 'bad_loop.netlist')).toThrow(
      CircuitInstabilityException
    );
  });

  it('throws NetlistParseException on wrong pin count', () => {
    const badDff = ['INPUT D CLK', 'OUTPUT Q', 'DFF ff1 D CLK Q'].join('\n');
    expect(() => NetlistParser.parse(badDff, 'bad.netlist')).toThrow(NetlistParseException);

    const badJk = ['INPUT J K CLK', 'OUTPUT Q Qn', 'JKFF ff1 J CLK Q Qn'].join('\n');
    expect(() => NetlistParser.parse(badJk, 'bad.netlist')).toThrow(NetlistParseException);
  });

  it('throws NetlistParseException on undeclared wire in flip-flop', () => {
    const bad = ['INPUT D CLK', 'OUTPUT Q Qn', 'DFF ff1 ghost CLK Q Qn'].join('\n');
    expect(() => NetlistParser.parse(bad, 'bad.netlist')).toThrow(NetlistParseException);
  });

  it('throws NetlistParseException on duplicate ID across gates and flip-flops', () => {
    const bad = [
      'INPUT D CLK',
      'OUTPUT Q Qn Y',
      'GATE NOT u1 D Y',
      'DFF u1 D CLK Q Qn',
    ].join('\n');
    expect(() => NetlistParser.parse(bad, 'bad.netlist')).toThrow(NetlistParseException);
  });

  it('throws NetlistParseException on INIT for unknown flip-flop or invalid value', () => {
    const unknown = ['INPUT D CLK', 'OUTPUT Q Qn', 'DFF ff1 D CLK Q Qn', 'INIT ff9 0'].join('\n');
    expect(() => NetlistParser.parse(unknown, 'bad.netlist')).toThrow(NetlistParseException);

    const badVal = ['INPUT D CLK', 'OUTPUT Q Qn', 'DFF ff1 D CLK Q Qn', 'INIT ff1 2'].join('\n');
    expect(() => NetlistParser.parse(badVal, 'bad.netlist')).toThrow(NetlistParseException);
  });

  it('throws MultipleDriverException / NetlistParseException when same wire is driven twice', () => {
    const sameQq = ['INPUT D CLK', 'OUTPUT Q', 'DFF ff1 D CLK Q Q'].join('\n');
    expect(() => NetlistParser.parse(sameQq, 'bad.netlist')).toThrow(NetlistParseException);

    const conflictWithGate = [
      'INPUT D CLK',
      'OUTPUT Q Qn',
      'GATE NOT g1 D Q',
      'DFF ff1 D CLK Q Qn',
    ].join('\n');
    expect(() => NetlistParser.parse(conflictWithGate, 'bad.netlist')).toThrow(
      MultipleDriverException
    );
  });
});
