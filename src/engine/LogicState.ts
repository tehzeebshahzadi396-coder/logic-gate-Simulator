/**
 * @file LogicState.ts
 * @brief Three-valued (Kleene) logic state enumeration and Boolean algebra helpers.
 *
 * Maps directly to C++17 `enum class LogicState : std::uint8_t` in LogicState.h.
 * Demonstrates strongly-typed enumerations and pure functional helpers for
 * propagating UNKNOWN ('X') signals through combinational logic gates.
 */

export enum LogicState {
  LOW = 0,
  HIGH = 1,
  UNKNOWN = 2,
}

/** Single-character representation ('0', '1', or 'X'). */
export function logicStateToChar(state: LogicState): '0' | '1' | 'X' {
  switch (state) {
    case LogicState.LOW:
      return '0';
    case LogicState.HIGH:
      return '1';
    case LogicState.UNKNOWN:
      return 'X';
  }
}

/** Human-readable name for tooltips, diagnostics, and accessibility labels. */
export function logicStateToLabel(state: LogicState): 'LOW' | 'HIGH' | 'UNKNOWN' {
  switch (state) {
    case LogicState.LOW:
      return 'LOW';
    case LogicState.HIGH:
      return 'HIGH';
    case LogicState.UNKNOWN:
      return 'UNKNOWN';
  }
}

/** Converts a standard boolean to a LogicState. */
export function fromBool(value: boolean): LogicState {
  return value ? LogicState.HIGH : LogicState.LOW;
}

/**
 * Kleene NOT:
 * - NOT LOW     = HIGH
 * - NOT HIGH    = LOW
 * - NOT UNKNOWN = UNKNOWN
 */
export function logicNot(state: LogicState): LogicState {
  switch (state) {
    case LogicState.LOW:
      return LogicState.HIGH;
    case LogicState.HIGH:
      return LogicState.LOW;
    case LogicState.UNKNOWN:
      return LogicState.UNKNOWN;
  }
}

/**
 * Kleene AND (LOW dominates):
 * - LOW  AND X    = LOW
 * - HIGH AND X    = X
 * - HIGH AND HIGH = HIGH
 */
export function logicAnd(a: LogicState, b: LogicState): LogicState {
  if (a === LogicState.LOW || b === LogicState.LOW) {
    return LogicState.LOW;
  }
  if (a === LogicState.UNKNOWN || b === LogicState.UNKNOWN) {
    return LogicState.UNKNOWN;
  }
  return LogicState.HIGH;
}

/**
 * Kleene OR (HIGH dominates):
 * - HIGH OR X   = HIGH
 * - LOW  OR X   = X
 * - LOW  OR LOW = LOW
 */
export function logicOr(a: LogicState, b: LogicState): LogicState {
  if (a === LogicState.HIGH || b === LogicState.HIGH) {
    return LogicState.HIGH;
  }
  if (a === LogicState.UNKNOWN || b === LogicState.UNKNOWN) {
    return LogicState.UNKNOWN;
  }
  return LogicState.LOW;
}

/**
 * Kleene XOR:
 * - Any UNKNOWN input produces UNKNOWN.
 * - Equal known inputs produce LOW; differing known inputs produce HIGH.
 */
export function logicXor(a: LogicState, b: LogicState): LogicState {
  if (a === LogicState.UNKNOWN || b === LogicState.UNKNOWN) {
    return LogicState.UNKNOWN;
  }
  return a !== b ? LogicState.HIGH : LogicState.LOW;
}
