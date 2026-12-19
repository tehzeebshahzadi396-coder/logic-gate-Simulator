import type { GateTypeName } from '../engine';

interface GateSymbolProps {
  type: GateTypeName;
  width: number;
  height: number;
  highlighted?: boolean;
  outputHigh?: boolean;
}

/**
 * Standard ANSI/IEEE SVG logic gate symbols for all 7 supported gate types.
 * Input pins attach at x=0; output pin attaches at x=width.
 */
export function GateSymbol({
  type,
  width,
  height,
  highlighted = false,
  outputHigh = false,
}: GateSymbolProps) {
  const strokeColor = highlighted
    ? 'var(--accent)'
    : outputHigh
      ? 'var(--wire-high)'
      : 'var(--gate-stroke)';
  const strokeWidth = highlighted ? 2.4 : 1.7;
  const padX = 10;
  const padY = 6;
  const hasBubble = type === 'NOT' || type === 'NAND' || type === 'NOR' || type === 'XNOR';
  const bubbleR = 4.6;
  const bodyLeft = padX;
  const bodyRight = width - padX - (hasBubble ? bubbleR * 2 + 1 : 0);
  const top = padY;
  const bottom = height - padY;
  const midY = height / 2;
  const bodyW = bodyRight - bodyLeft;

  const isOrFamily = type === 'OR' || type === 'NOR' || type === 'XOR' || type === 'XNOR';
  const isXorFamily = type === 'XOR' || type === 'XNOR';

  // Left lead stubs so wires always touch the gate curve cleanly
  const leadLeft = (xTarget: number) => xTarget;

  let bodyPath = '';
  let extraArcPath = '';

  if (type === 'NOT') {
    bodyPath = `M ${bodyLeft} ${top} L ${bodyRight} ${midY} L ${bodyLeft} ${bottom} Z`;
  } else if (type === 'AND' || type === 'NAND') {
    const arcX = bodyLeft + bodyW * 0.5;
    bodyPath = [
      `M ${bodyLeft} ${top}`,
      `L ${arcX} ${top}`,
      `C ${bodyRight + 4} ${top}, ${bodyRight + 4} ${bottom}, ${arcX} ${bottom}`,
      `L ${bodyLeft} ${bottom}`,
      'Z',
    ].join(' ');
  } else if (isOrFamily) {
    const startX = isXorFamily ? bodyLeft + 6 : bodyLeft;
    const curveIndent = startX + 10;
    bodyPath = [
      `M ${startX} ${top}`,
      `Q ${startX + bodyW * 0.58} ${top}, ${bodyRight} ${midY}`,
      `Q ${startX + bodyW * 0.58} ${bottom}, ${startX} ${bottom}`,
      `Q ${curveIndent} ${midY}, ${startX} ${top}`,
      'Z',
    ].join(' ');
    if (isXorFamily) {
      extraArcPath = `M ${bodyLeft} ${top} Q ${bodyLeft + 10} ${midY}, ${bodyLeft} ${bottom}`;
    }
  }

  return (
    <g>
      {/* Output lead stub */}
      <line
        x1={hasBubble ? bodyRight + bubbleR * 2 + 1 : bodyRight}
        y1={midY}
        x2={width}
        y2={midY}
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
      {/* Left lead stub */}
      <line
        x1={0}
        y1={midY}
        x2={leadLeft(0)}
        y2={midY}
        stroke={strokeColor}
        strokeWidth={strokeWidth}
      />

      {/* Extra concave arc for XOR / XNOR */}
      {extraArcPath && (
        <path
          d={extraArcPath}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
        />
      )}

      {/* Main gate shape */}
      <path
        d={bodyPath}
        fill="var(--gate-fill)"
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />

      {/* Inversion bubble */}
      {hasBubble && (
        <circle
          cx={bodyRight + bubbleR + 0.5}
          cy={midY}
          r={bubbleR}
          fill="var(--gate-fill)"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
        />
      )}
    </g>
  );
}
