/**
 * @file syntaxHighlight.ts
 * @brief Tokenizer for netlist syntax highlighting inside the code editor.
 */

export type TokenKind = 'keyword' | 'gateType' | 'comment' | 'gateId' | 'wire' | 'whitespace';

export interface HighlightToken {
  readonly kind: TokenKind;
  readonly value: string;
}

const KEYWORDS = new Set(['INPUT', 'OUTPUT', 'WIRE', 'GATE', 'DFF', 'TFF', 'JKFF', 'SRFF', 'INIT']);
const GATE_TYPES = new Set(['AND', 'OR', 'NOT', 'NAND', 'NOR', 'XOR', 'XNOR']);
const FF_TYPES = new Set(['DFF', 'TFF', 'JKFF', 'SRFF']);

export function tokenizeNetlistLine(line: string): HighlightToken[] {
  const tokens: HighlightToken[] = [];
  const commentIdx = line.indexOf('#');
  const codePart = commentIdx >= 0 ? line.slice(0, commentIdx) : line;
  const commentPart = commentIdx >= 0 ? line.slice(commentIdx) : '';

  const parts = codePart.split(/(\s+)/);
  let nonEmptyIndex = 0;
  let isGateLine = false;
  let isFfLine = false;
  let isInitLine = false;

  for (const part of parts) {
    if (part.length === 0) {
      continue;
    }
    if (/^\s+$/.test(part)) {
      tokens.push({ kind: 'whitespace', value: part });
      continue;
    }

    const upper = part.toUpperCase();
    if (nonEmptyIndex === 0 && KEYWORDS.has(upper)) {
      tokens.push({ kind: FF_TYPES.has(upper) ? 'gateType' : 'keyword', value: part });
      isGateLine = upper === 'GATE';
      isFfLine = FF_TYPES.has(upper);
      isInitLine = upper === 'INIT';
    } else if (isGateLine && nonEmptyIndex === 1 && GATE_TYPES.has(upper)) {
      tokens.push({ kind: 'gateType', value: part });
    } else if ((isGateLine && nonEmptyIndex === 2) || ((isFfLine || isInitLine) && nonEmptyIndex === 1)) {
      tokens.push({ kind: 'gateId', value: part });
    } else if (isInitLine && nonEmptyIndex === 2 && (part === '0' || part === '1')) {
      tokens.push({ kind: 'gateType', value: part });
    } else {
      tokens.push({ kind: 'wire', value: part });
    }
    nonEmptyIndex += 1;
  }

  if (commentPart.length > 0) {
    tokens.push({ kind: 'comment', value: commentPart });
  }

  return tokens;
}
