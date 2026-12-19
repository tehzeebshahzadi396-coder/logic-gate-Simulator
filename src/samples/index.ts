import halfAdderNetlist from './half_adder.netlist?raw';
import fullAdderNetlist from './full_adder.netlist?raw';
import mux2to1Netlist from './mux_2to1.netlist?raw';
import carryAdder4BitNetlist from './carry_adder_4bit.netlist?raw';
import halfSubtractorNetlist from './half_subtractor.netlist?raw';
import fullSubtractorNetlist from './full_subtractor.netlist?raw';
import srLatchNetlist from './sr_latch.netlist?raw';
import decoder2to4Netlist from './decoder_2to4.netlist?raw';
import mux4to1Netlist from './mux_4to1.netlist?raw';
import comparator2BitNetlist from './comparator_2bit.netlist?raw';
import parityCheckerNetlist from './parity_checker.netlist?raw';
import majorityVoterNetlist from './majority_voter.netlist?raw';
import dffNetlist from './dff.netlist?raw';
import tffNetlist from './tff.netlist?raw';
import jkffNetlist from './jkff.netlist?raw';
import shiftRegister4BitNetlist from './shift_register_4bit.netlist?raw';
import counter2BitSyncNetlist from './counter_2bit_sync.netlist?raw';
import counter4BitRippleNetlist from './counter_4bit_ripple.netlist?raw';
import freqDividerNetlist from './freq_divider.netlist?raw';

export type SampleCategory = 'Basic' | 'Arithmetic' | 'Combinational' | 'Sequential';

export const SAMPLE_CATEGORIES: readonly SampleCategory[] = [
  'Basic',
  'Arithmetic',
  'Combinational',
  'Sequential',
];

export interface SampleCircuit {
  readonly id: string;
  readonly name: string;
  readonly fileName: string;
  readonly category: SampleCategory;
  readonly description: string;
  readonly netlist: string;
  readonly isSequential?: boolean;
}

export const SAMPLE_CIRCUITS: readonly SampleCircuit[] = [
  // Basic
  {
    id: 'parity-checker-3bit',
    name: '3-Bit Even Parity Checker',
    fileName: 'parity_checker.netlist',
    category: 'Basic',
    description: 'Flags odd number of 1s across 3 input bits (ParityErr = A ^ B ^ C).',
    netlist: parityCheckerNetlist,
  },
  {
    id: 'majority-voter',
    name: 'Majority Voter (3 inputs)',
    fileName: 'majority_voter.netlist',
    category: 'Basic',
    description: 'Outputs 1 when at least 2 of 3 inputs (A, B, C) are HIGH.',
    netlist: majorityVoterNetlist,
  },

  // Arithmetic
  {
    id: 'half-adder',
    name: 'Half Adder',
    fileName: 'half_adder.netlist',
    category: 'Arithmetic',
    description: '1-bit adder producing Sum (XOR) and Carry (AND).',
    netlist: halfAdderNetlist,
  },
  {
    id: 'full-adder',
    name: 'Full Adder',
    fileName: 'full_adder.netlist',
    category: 'Arithmetic',
    description: '1-bit adder with carry-in: 5 gates across 3 logic levels.',
    netlist: fullAdderNetlist,
  },
  {
    id: 'half-subtractor',
    name: 'Half Subtractor',
    fileName: 'half_subtractor.netlist',
    category: 'Arithmetic',
    description: '1-bit subtractor producing Diff (A ^ B) and Borrow (~A & B).',
    netlist: halfSubtractorNetlist,
  },
  {
    id: 'full-subtractor',
    name: 'Full Subtractor',
    fileName: 'full_subtractor.netlist',
    category: 'Arithmetic',
    description: '1-bit subtractor with borrow-in producing Diff and Bout.',
    netlist: fullSubtractorNetlist,
  },
  {
    id: 'carry-adder-4bit',
    name: '4-Bit Carry Adder',
    fileName: 'carry_adder_4bit.netlist',
    category: 'Arithmetic',
    description: 'Four cascaded full adders (20 gates, 512 truth-table rows).',
    netlist: carryAdder4BitNetlist,
  },

  // Combinational
  {
    id: 'mux-2to1',
    name: '2:1 Multiplexer',
    fileName: 'mux_2to1.netlist',
    category: 'Combinational',
    description: 'Selects D0 or D1 based on control line S.',
    netlist: mux2to1Netlist,
  },
  {
    id: 'mux-4to1',
    name: '4-to-1 Multiplexer',
    fileName: 'mux_4to1.netlist',
    category: 'Combinational',
    description: 'Selects one of four inputs (D0..D3) via select lines (S1, S0).',
    netlist: mux4to1Netlist,
  },
  {
    id: 'decoder-2to4',
    name: '2-to-4 Decoder',
    fileName: 'decoder_2to4.netlist',
    category: 'Combinational',
    description: 'Decodes 2-bit input (A1, A0) into one-hot outputs (Y0..Y3).',
    netlist: decoder2to4Netlist,
  },
  {
    id: 'comparator-2bit',
    name: '2-Bit Comparator',
    fileName: 'comparator_2bit.netlist',
    category: 'Combinational',
    description: 'Compares 2-bit unsigned A and B, outputting GT, EQ, and LT.',
    netlist: comparator2BitNetlist,
  },

  // Sequential
  {
    id: 'dff',
    name: 'D Flip-Flop',
    fileName: 'dff.netlist',
    category: 'Sequential',
    description: 'Rising-edge-triggered D flip-flop (Q_next = D).',
    netlist: dffNetlist,
    isSequential: true,
  },
  {
    id: 'tff',
    name: 'T Flip-Flop',
    fileName: 'tff.netlist',
    category: 'Sequential',
    description: 'Rising-edge-triggered Toggle flip-flop (T=1 toggles Q).',
    netlist: tffNetlist,
    isSequential: true,
  },
  {
    id: 'jkff',
    name: 'JK Flip-Flop',
    fileName: 'jkff.netlist',
    category: 'Sequential',
    description: 'Rising-edge JK flip-flop (00 hold, 01 reset, 10 set, 11 toggle).',
    netlist: jkffNetlist,
    isSequential: true,
  },
  {
    id: 'shift-register-4bit',
    name: '4-Bit Shift Register',
    fileName: 'shift_register_4bit.netlist',
    category: 'Sequential',
    description: 'Serial-in parallel-out (SIPO) shift register using 4 D flip-flops.',
    netlist: shiftRegister4BitNetlist,
    isSequential: true,
  },
  {
    id: 'counter-2bit-sync',
    name: '2-Bit Sync Up Counter',
    fileName: 'counter_2bit_sync.netlist',
    category: 'Sequential',
    description: '2-bit synchronous up counter (0→1→2→3→0) using TFF + AND.',
    netlist: counter2BitSyncNetlist,
    isSequential: true,
  },
  {
    id: 'counter-4bit-ripple',
    name: '4-Bit Ripple Counter',
    fileName: 'counter_4bit_ripple.netlist',
    category: 'Sequential',
    description: '4-bit asynchronous ripple counter (0..15→0) using cascaded TFFs.',
    netlist: counter4BitRippleNetlist,
    isSequential: true,
  },
  {
    id: 'freq-divider',
    name: 'Frequency Divider (÷2 / ÷4)',
    fileName: 'freq_divider.netlist',
    category: 'Sequential',
    description: 'Clock frequency divider producing ÷2 and ÷4 square waves.',
    netlist: freqDividerNetlist,
    isSequential: true,
  },
  {
    id: 'sr-latch',
    name: 'SR Latch (NOR)',
    fileName: 'sr_latch.netlist',
    category: 'Sequential',
    description: 'Cross-coupled NOR feedback latch (unclocked cycle demo).',
    netlist: srLatchNetlist,
    isSequential: true,
  },
];

export const DEFAULT_SAMPLE: SampleCircuit =
  SAMPLE_CIRCUITS.find((s) => s.id === 'full-adder') ?? SAMPLE_CIRCUITS[0]!;
