import type { ReactNode } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Maximize2, Minus, Plus, RotateCcw, Zap } from 'lucide-react';
import {
  LogicState,
  logicStateToChar,
  logicStateToLabel,
  type PropagationPass,
} from '../engine';
import type { CircuitLayout } from '../utils/circuitLayout';
import { GateSymbol } from './GateSymbols';

interface CircuitDiagramProps {
  layout: CircuitLayout | null;
  wireStates: Readonly<Record<string, LogicState>>;
  changedWiresPulse: ReadonlySet<string>;
  capturedFfIds?: ReadonlySet<string>;
  activePass: PropagationPass | null;
  clockControls?: ReactNode;
  hasError: boolean;
  isSequentialWarning?: boolean;
  errorMessage?: string;
  onToggleInput: (wireName: string) => void;
}

interface TooltipState {
  wireName: string;
  state: LogicState;
  sourceLabel: string;
  targetLabel: string;
  x: number;
  y: number;
}

function wireColor(state: LogicState): string {
  switch (state) {
    case LogicState.HIGH:
      return 'var(--wire-high)';
    case LogicState.LOW:
      return 'var(--wire-low)';
    case LogicState.UNKNOWN:
      return 'var(--wire-unknown)';
  }
}

export function CircuitDiagram({
  layout,
  wireStates,
  changedWiresPulse,
  capturedFfIds,
  activePass,
  clockControls,
  hasError,
  isSequentialWarning = false,
  errorMessage,
  onToggleInput,
}: CircuitDiagramProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const dragOriginRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const [hoveredWire, setHoveredWire] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  const activePassChangedWires = useMemo(() => {
    const set = new Set<string>();
    if (activePass) {
      for (const ch of activePass.changes) {
        set.add(ch.wireName);
      }
    }
    return set;
  }, [activePass]);

  const activePassChangedGates = useMemo(() => {
    const set = new Set<string>();
    if (activePass) {
      for (const ch of activePass.changes) {
        set.add(ch.gateId);
      }
    }
    return set;
  }, [activePass]);

  const fitToView = useCallback(() => {
    const el = containerRef.current;
    if (!el || !layout) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      return;
    }
    const cw = el.clientWidth;
    const ch = el.clientHeight;
    if (cw <= 0 || ch <= 0) {
      return;
    }
    const scaleX = (cw - 36) / layout.width;
    const scaleY = (ch - 44) / layout.height;
    const nextZoom = Math.max(0.18, Math.min(1.5, Math.min(scaleX, scaleY)));
    const nextPanX = (cw - layout.width * nextZoom) / 2;
    const nextPanY = (ch - layout.height * nextZoom) / 2;
    setZoom(nextZoom);
    setPan({ x: nextPanX, y: nextPanY });
  }, [layout]);

  // Fit whenever a different circuit layout loads or the pane resizes
  useEffect(() => {
    fitToView();
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') {
      return;
    }
    let resizeRaf = 0;
    const observer = new ResizeObserver(() => {
      window.cancelAnimationFrame(resizeRaf);
      resizeRaf = window.requestAnimationFrame(fitToView);
    });
    observer.observe(el);
    return () => {
      window.cancelAnimationFrame(resizeRaf);
      observer.disconnect();
    };
  }, [fitToView]);

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const el = containerRef.current;
    if (!el) {
      return;
    }
    const rect = el.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const delta = e.deltaY < 0 ? 1.12 : 0.89;
    setZoom((prev) => {
      const next = Math.max(0.25, Math.min(3, prev * delta));
      const ratio = next / prev;
      setPan((p) => ({
        x: mx - (mx - p.x) * ratio,
        y: my - (my - p.y) * ratio,
      }));
      return next;
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('[data-interactive="true"]')) {
      return;
    }
    setIsDragging(true);
    dragOriginRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (tooltip && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      setTooltip((prev) =>
        prev ? { ...prev, x: e.clientX - rect.left, y: e.clientY - rect.top } : null
      );
    }
    if (!isDragging || !dragOriginRef.current) {
      return;
    }
    const dx = e.clientX - dragOriginRef.current.x;
    const dy = e.clientY - dragOriginRef.current.y;
    setPan({
      x: dragOriginRef.current.panX + dx,
      y: dragOriginRef.current.panY + dy,
    });
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    dragOriginRef.current = null;
  };

  const zoomBy = (factor: number) => {
    const el = containerRef.current;
    if (!el) {
      return;
    }
    const cx = el.clientWidth / 2;
    const cy = el.clientHeight / 2;
    setZoom((prev) => {
      const next = Math.max(0.25, Math.min(3, prev * factor));
      const ratio = next / prev;
      setPan((p) => ({
        x: cx - (cx - p.x) * ratio,
        y: cy - (cy - p.y) * ratio,
      }));
      return next;
    });
  };

  return (
    <section
      className="relative flex h-full min-h-[340px] flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--bg-canvas)' }}
      aria-label="Live circuit diagram"
    >
      {/* Diagram toolbar header */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2"
        style={{
          backgroundColor: 'var(--bg-surface-alt)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex items-center gap-2">
          <Zap className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
          <span className="text-xs font-semibold uppercase tracking-wider">Circuit Schematic</span>
          {activePass && (
            <span
              className="rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold"
              style={{
                borderColor: 'var(--accent)',
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent)',
              }}
            >
              Trace: Pass {activePass.passNumber}
              {activePass.changes.length > 0
                ? ` (${activePass.changes.length} changed)`
                : ' (stable)'}
            </span>
          )}
        </div>

        {/* Legend + Zoom controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden items-center gap-2.5 text-[10px] sm:flex" style={{ color: 'var(--text-muted)' }}>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--wire-high)' }} />
              HIGH (1)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--wire-low)' }} />
              LOW (0)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--wire-unknown)' }} />
              UNKNOWN (X)
            </span>
          </div>

          <div
            className="inline-flex items-center overflow-hidden rounded-md border"
            style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-surface)' }}
          >
            <button
              type="button"
              onClick={() => zoomBy(0.85)}
              className="cursor-pointer p-1.5 transition hover:bg-slate-500/15"
              title="Zoom out"
              aria-label="Zoom out"
            >
              <Minus className="h-3 w-3" />
            </button>
            <span className="w-10 text-center font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => zoomBy(1.18)}
              className="cursor-pointer p-1.5 transition hover:bg-slate-500/15"
              title="Zoom in"
              aria-label="Zoom in"
            >
              <Plus className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={fitToView}
              className="cursor-pointer border-l p-1.5 transition hover:bg-slate-500/15"
              style={{ borderColor: 'var(--border-subtle)' }}
              title="Fit circuit to viewport"
              aria-label="Fit to view"
            >
              <Maximize2 className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Optional Sequential Clock Controls Bar */}
      {clockControls}

      {/* Pan/Zoom Viewport */}
      <div
        ref={containerRef}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`relative min-h-0 flex-1 overflow-hidden ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        style={{
          backgroundImage: 'radial-gradient(var(--grid-dot) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
      >
        {!layout ? (
          <div className="flex h-full flex-col items-center justify-center p-6 text-center">
            <div
              className="max-w-md rounded-xl border p-5"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: isSequentialWarning
                  ? 'var(--wire-unknown)'
                  : hasError
                    ? 'var(--tok-error-border)'
                    : 'var(--border-subtle)',
              }}
            >
              {isSequentialWarning ? (
                <AlertTriangle
                  className="mx-auto mb-2.5 h-7 w-7 text-amber-500"
                  aria-hidden="true"
                />
              ) : (
                <RotateCcw
                  className="mx-auto mb-2 h-6 w-6 opacity-70"
                  style={{ color: hasError ? '#ef4444' : 'var(--text-muted)' }}
                  aria-hidden="true"
                />
              )}
              <p className="text-sm font-semibold">
                {isSequentialWarning
                  ? 'Sequential Circuit Detected (Feedback Loop)'
                  : hasError
                    ? 'Cannot render schematic'
                    : 'No circuit loaded'}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {isSequentialWarning
                  ? errorMessage ??
                    'This circuit contains a feedback loop (such as an SR Latch). Because this simulator targets acyclic combinational circuits, simulation was safely paused instead of oscillating indefinitely.'
                  : hasError
                    ? errorMessage ??
                      'Fix the netlist error highlighted in the editor to resume live simulation.'
                    : 'Select a sample circuit or enter a valid netlist to visualize it here.'}
              </p>
              {isSequentialWarning && (
                <p
                  className="mt-3 rounded-md border px-2.5 py-1.5 font-mono text-[10.5px]"
                  style={{
                    backgroundColor: 'rgba(245, 158, 11, 0.1)',
                    borderColor: 'rgba(245, 158, 11, 0.35)',
                    color: 'var(--wire-unknown)',
                  }}
                >
                  Handled gracefully via CircuitInstabilityException (3-color DFS)
                </p>
              )}
            </div>
          </div>
        ) : (
          <svg
            className="absolute inset-0 h-full w-full select-none"
            role="img"
            aria-label="Interactive digital logic circuit diagram"
          >
            <defs>
              <filter id="glow-high" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="2.6" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <filter id="glow-cyan" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
              {/* Orthogonal Wires */}
              <g>
                {layout.edges.map((edge) => {
                  const state = wireStates[edge.wireName] ?? LogicState.UNKNOWN;
                  const isHovered = hoveredWire === edge.wireName;
                  const isPulsing = changedWiresPulse.has(edge.wireName);
                  const isTraceChanged = activePassChangedWires.has(edge.wireName);
                  const color = isHovered || isTraceChanged ? 'var(--accent)' : wireColor(state);

                  return (
                    <g key={edge.id}>
                      {/* Invisible wider hit target for effortless hovering */}
                      <path
                        d={edge.pathD}
                        fill="none"
                        stroke="transparent"
                        strokeWidth={12}
                        style={{ cursor: 'pointer' }}
                        onMouseEnter={(e) => {
                          setHoveredWire(edge.wireName);
                          if (containerRef.current) {
                            const rect = containerRef.current.getBoundingClientRect();
                            setTooltip({
                              wireName: edge.wireName,
                              state,
                              sourceLabel: edge.sourceLabel,
                              targetLabel: edge.targetLabel,
                              x: e.clientX - rect.left,
                              y: e.clientY - rect.top,
                            });
                          }
                        }}
                        onMouseLeave={() => {
                          setHoveredWire(null);
                          setTooltip(null);
                        }}
                      />
                      {/* Visible wire path */}
                      <path
                        d={edge.pathD}
                        fill="none"
                        stroke={color}
                        strokeWidth={isHovered || isTraceChanged ? 3 : 2.1}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        filter={
                          isTraceChanged || isHovered
                            ? 'url(#glow-cyan)'
                            : state === LogicState.HIGH
                              ? 'url(#glow-high)'
                              : undefined
                        }
                        className={[
                          state === LogicState.UNKNOWN && !isTraceChanged ? 'wire-unknown-dash' : '',
                          isTraceChanged ? 'wire-active-trace' : '',
                          isPulsing ? 'wire-pulse' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        style={{ pointerEvents: 'none', transition: 'stroke 160ms ease' }}
                      />
                    </g>
                  );
                })}
              </g>

              {/* Fan-out Junction Dots */}
              <g>
                {layout.junctions.map((j) => {
                  const state = wireStates[j.wireName] ?? LogicState.UNKNOWN;
                  const isActive =
                    hoveredWire === j.wireName || activePassChangedWires.has(j.wireName);
                  return (
                    <circle
                      key={`j-${j.wireName}`}
                      cx={j.point.x}
                      cy={j.point.y}
                      r={isActive ? 4 : 3.2}
                      fill={isActive ? 'var(--accent)' : wireColor(state)}
                      style={{ pointerEvents: 'none' }}
                    />
                  );
                })}
              </g>

              {/* Logic Gates */}
              <g>
                {layout.gates.map((gate) => {
                  const outState = wireStates[gate.outWireName] ?? LogicState.UNKNOWN;
                  const isTraceGate = activePassChangedGates.has(gate.id);
                  return (
                    <g key={gate.id} transform={`translate(${gate.x}, ${gate.y})`}>
                      {isTraceGate && (
                        <rect
                          x={-5}
                          y={-5}
                          width={gate.width + 10}
                          height={gate.height + 10}
                          rx={10}
                          fill="var(--accent-soft)"
                          stroke="var(--accent)"
                          strokeWidth={1.5}
                          strokeDasharray="4 3"
                        />
                      )}

                      {/* Input pin stubs leading from x=0 into the gate body */}
                      {gate.inputPins.map((pin, idx) => {
                        const localY = pin.point.y - gate.y;
                        const pState = wireStates[pin.wireName] ?? LogicState.UNKNOWN;
                        return (
                          <line
                            key={`${gate.id}-pin-${idx}`}
                            x1={0}
                            y1={localY}
                            x2={gate.type === 'XOR' || gate.type === 'XNOR' ? 18 : 14}
                            y2={localY}
                            stroke={wireColor(pState)}
                            strokeWidth={1.9}
                          />
                        );
                      })}

                      <GateSymbol
                        type={gate.type}
                        width={gate.width}
                        height={gate.height}
                        highlighted={isTraceGate}
                        outputHigh={outState === LogicState.HIGH}
                      />

                      {/* Gate ID label above symbol */}
                      <text
                        x={gate.width / 2}
                        y={-7}
                        textAnchor="middle"
                        fontSize={10}
                        fontWeight={600}
                        className="font-mono"
                        fill={isTraceGate ? 'var(--accent)' : 'var(--text-muted)'}
                      >
                        {gate.id}
                      </text>

                      {/* Gate type label inside/below symbol */}
                      <text
                        x={gate.width / 2}
                        y={gate.height + 12}
                        textAnchor="middle"
                        fontSize={9.5}
                        fontWeight={600}
                        className="font-mono"
                        fill="var(--gate-label)"
                        opacity={0.78}
                      >
                        {gate.type}
                      </text>

                      {/* Output state micro-badge */}
                      <circle
                        cx={gate.width}
                        cy={gate.height / 2}
                        r={2.8}
                        fill={wireColor(outState)}
                      />
                    </g>
                  );
                })}
              </g>

              {/* Flip-Flops (Sequential Elements) */}
              <g>
                {layout.flipFlops.map((ff) => {
                  const qState = wireStates[ff.qWireName] ?? LogicState.UNKNOWN;
                  const qnState = wireStates[ff.qnWireName] ?? LogicState.UNKNOWN;
                  const isCaptured = capturedFfIds?.has(ff.id) ?? false;
                  const borderColor = isCaptured
                    ? 'var(--accent)'
                    : qState === LogicState.HIGH
                      ? 'var(--wire-high)'
                      : qState === LogicState.UNKNOWN
                        ? 'var(--wire-unknown)'
                        : 'var(--gate-stroke)';

                  return (
                    <g key={ff.id} transform={`translate(${ff.x}, ${ff.y})`}>
                      {/* Brief capture flash aura on rising clock edge */}
                      {isCaptured && (
                        <rect
                          x={-5}
                          y={-5}
                          width={ff.width + 10}
                          height={ff.height + 10}
                          rx={11}
                          fill="var(--accent-soft)"
                          stroke="var(--accent)"
                          strokeWidth={1.8}
                          filter="url(#glow-cyan)"
                        />
                      )}

                      {/* Flip-flop ID & type above body */}
                      <text
                        x={ff.width / 2}
                        y={-7}
                        textAnchor="middle"
                        fontSize={10}
                        fontWeight={600}
                        className="font-mono"
                        fill={isCaptured ? 'var(--accent)' : 'var(--text-muted)'}
                      >
                        {ff.id}
                      </text>

                      {/* Main rectangular body */}
                      <rect
                        width={ff.width}
                        height={ff.height}
                        rx={8}
                        fill="var(--gate-fill)"
                        stroke={borderColor}
                        strokeWidth={isCaptured ? 2.4 : 1.8}
                        style={{ transition: 'stroke 180ms ease' }}
                      />

                      {/* Subtle header type badge */}
                      <text
                        x={ff.width / 2}
                        y={15}
                        textAnchor="middle"
                        fontSize={9.5}
                        fontWeight={700}
                        className="font-mono"
                        fill="var(--tok-gate)"
                      >
                        {ff.type}
                      </text>

                      {/* Centered stored Q state readout */}
                      <text
                        x={ff.width / 2 + 2}
                        y={ff.height / 2 + 8}
                        textAnchor="middle"
                        fontSize={19}
                        fontWeight={700}
                        className="font-mono"
                        fill={wireColor(qState)}
                      >
                        {logicStateToChar(qState)}
                      </text>

                      {/* Input pins (D/T/J/K/S/R + CLK with triangle edge marker) */}
                      {ff.inputPins.map((pin) => {
                        const localY = pin.point.y - ff.y;
                        const pState = wireStates[pin.wireName] ?? LogicState.UNKNOWN;
                        return (
                          <g key={`${ff.id}-${pin.label}`}>
                            {pin.isClock ? (
                              <>
                                <polygon
                                  points={`0,${localY - 6} 10,${localY} 0,${localY + 6}`}
                                  fill="none"
                                  stroke={wireColor(pState)}
                                  strokeWidth={1.6}
                                />
                                <text
                                  x={14}
                                  y={localY + 3.5}
                                  fontSize={9}
                                  fontWeight={600}
                                  className="font-mono"
                                  fill="var(--text-secondary)"
                                >
                                  CLK
                                </text>
                              </>
                            ) : (
                              <text
                                x={8}
                                y={localY + 3.5}
                                fontSize={10}
                                fontWeight={700}
                                className="font-mono"
                                fill="var(--text-primary)"
                              >
                                {pin.label}
                              </text>
                            )}
                            <circle cx={0} cy={localY} r={2.8} fill={wireColor(pState)} />
                          </g>
                        );
                      })}

                      {/* Output pins (Q and Qn) */}
                      <text
                        x={ff.width - 8}
                        y={ff.qPin.y - ff.y + 3.5}
                        textAnchor="end"
                        fontSize={10}
                        fontWeight={700}
                        className="font-mono"
                        fill={wireColor(qState)}
                      >
                        Q
                      </text>
                      <circle
                        cx={ff.width}
                        cy={ff.qPin.y - ff.y}
                        r={3}
                        fill={wireColor(qState)}
                      />

                      <text
                        x={ff.width - 8}
                        y={ff.qnPin.y - ff.y + 3.5}
                        textAnchor="end"
                        fontSize={9.5}
                        fontWeight={600}
                        className="font-mono"
                        fill="var(--text-muted)"
                      >
                        Q&apos;
                      </text>
                      <circle
                        cx={ff.width}
                        cy={ff.qnPin.y - ff.y}
                        r={3}
                        fill={wireColor(qnState)}
                      />
                    </g>
                  );
                })}
              </g>

              {/* Primary Input Toggle Switches & Floating Wire Stubs */}
              <g>
                {layout.inputs.map((inp) => {
                  const state = inp.floating
                    ? LogicState.UNKNOWN
                    : (wireStates[inp.wireName] ?? LogicState.LOW);
                  const isHigh = state === LogicState.HIGH;

                  if (inp.floating) {
                    return (
                      <g key={inp.id} transform={`translate(${inp.x}, ${inp.y})`}>
                        <rect
                          width={inp.width}
                          height={inp.height}
                          rx={7}
                          fill="var(--bg-surface)"
                          stroke="var(--wire-unknown)"
                          strokeWidth={1.6}
                          strokeDasharray="4 3"
                        />
                        <text
                          x={10}
                          y={inp.height / 2 + 4}
                          fontSize={11}
                          fontWeight={600}
                          className="font-mono"
                          fill="var(--wire-unknown)"
                        >
                          {inp.wireName}
                        </text>
                        <text
                          x={inp.width - 10}
                          y={inp.height / 2 + 4}
                          textAnchor="end"
                          fontSize={11}
                          fontWeight={700}
                          className="font-mono"
                          fill="var(--wire-unknown)"
                        >
                          X
                        </text>
                      </g>
                    );
                  }

                  return (
                    <g
                      key={inp.id}
                      transform={`translate(${inp.x}, ${inp.y})`}
                      data-interactive="true"
                      role="switch"
                      tabIndex={0}
                      aria-checked={isHigh}
                      aria-label={`Input ${inp.wireName}: ${isHigh ? '1 (HIGH)' : '0 (LOW)'}`}
                      style={{ cursor: 'pointer', outline: 'none' }}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleInput(inp.wireName);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onToggleInput(inp.wireName);
                        }
                      }}
                    >
                      <rect
                        width={inp.width}
                        height={inp.height}
                        rx={8}
                        fill="var(--bg-surface)"
                        stroke={isHigh ? 'var(--wire-high)' : 'var(--border-strong)'}
                        strokeWidth={isHigh ? 2 : 1.4}
                        filter={isHigh ? 'url(#glow-high)' : undefined}
                      />
                      <text
                        x={11}
                        y={inp.height / 2 + 4}
                        fontSize={12}
                        fontWeight={600}
                        className="font-mono"
                        fill="var(--text-primary)"
                      >
                        {inp.wireName}
                      </text>
                      {/* Toggle switch pill */}
                      <rect
                        x={inp.width - 40}
                        y={7}
                        width={32}
                        height={20}
                        rx={10}
                        fill={isHigh ? 'var(--wire-high)' : 'var(--wire-low)'}
                        style={{ transition: 'fill 150ms ease' }}
                      />
                      <circle
                        cx={isHigh ? inp.width - 18 : inp.width - 30}
                        cy={17}
                        r={7}
                        fill="#ffffff"
                        style={{ transition: 'cx 150ms ease' }}
                      />
                      <text
                        x={isHigh ? inp.width - 32 : inp.width - 17}
                        y={20.5}
                        textAnchor="middle"
                        fontSize={9}
                        fontWeight={700}
                        className="font-mono"
                        fill="#ffffff"
                      >
                        {isHigh ? '1' : '0'}
                      </text>
                    </g>
                  );
                })}
              </g>

              {/* Primary Output LED Indicators */}
              <g>
                {layout.outputs.map((out) => {
                  const state = wireStates[out.wireName] ?? LogicState.UNKNOWN;
                  const isHigh = state === LogicState.HIGH;
                  const isUnknown = state === LogicState.UNKNOWN;
                  const ledColor = wireColor(state);

                  return (
                    <g key={out.id} transform={`translate(${out.x}, ${out.y})`}>
                      <rect
                        width={out.width}
                        height={out.height}
                        rx={8}
                        fill="var(--bg-surface)"
                        stroke={ledColor}
                        strokeWidth={isHigh ? 2 : 1.4}
                        filter={isHigh ? 'url(#glow-high)' : undefined}
                      />
                      {/* LED indicator dome */}
                      <circle
                        cx={20}
                        cy={out.height / 2}
                        r={9.5}
                        fill={isHigh ? ledColor : isUnknown ? 'rgba(245, 158, 11, 0.2)' : 'rgba(100, 116, 139, 0.22)'}
                        stroke={ledColor}
                        strokeWidth={1.6}
                      />
                      <text
                        x={20}
                        y={out.height / 2 + 4}
                        textAnchor="middle"
                        fontSize={10.5}
                        fontWeight={700}
                        className="font-mono"
                        fill={isHigh ? '#ffffff' : ledColor}
                      >
                        {logicStateToChar(state)}
                      </text>
                      <text
                        x={38}
                        y={out.height / 2 + 4}
                        fontSize={12}
                        fontWeight={600}
                        className="font-mono"
                        fill="var(--text-primary)"
                      >
                        {out.wireName}
                      </text>
                    </g>
                  );
                })}
              </g>
            </g>
          </svg>
        )}

        {/* Wire Hover Tooltip */}
        {tooltip && (
          <div
            className="pointer-events-none absolute z-20 rounded-lg border px-2.5 py-1.5 text-[11px] shadow-lg"
            style={{
              left: Math.min(
                (containerRef.current?.clientWidth ?? 400) - 180,
                tooltip.x + 14
              ),
              top: Math.max(8, tooltip.y - 54),
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          >
            <div className="flex items-center gap-2 font-mono font-semibold">
              <span>{tooltip.wireName}</span>
              <span
                className="rounded px-1 py-0.5 text-[10px]"
                style={{
                  backgroundColor:
                    tooltip.state === LogicState.HIGH
                      ? 'rgba(34, 197, 94, 0.2)'
                      : tooltip.state === LogicState.UNKNOWN
                        ? 'rgba(245, 158, 11, 0.2)'
                        : 'rgba(100, 116, 139, 0.2)',
                  color: wireColor(tooltip.state),
                }}
              >
                {logicStateToLabel(tooltip.state)} ({logicStateToChar(tooltip.state)})
              </span>
            </div>
            <div className="mt-0.5 font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
              {tooltip.sourceLabel} &rarr; {tooltip.targetLabel}
            </div>
          </div>
        )}

        {/* Subtle interaction hint */}
        {layout && (
          <div
            className="pointer-events-none absolute bottom-2 left-3 rounded border px-2 py-0.5 font-mono text-[10px] opacity-80"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-muted)',
            }}
          >
            Click switches to toggle &middot; Scroll to zoom &middot; Drag to pan
          </div>
        )}
      </div>
    </section>
  );
}
