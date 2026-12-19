/**
 * @file exportDiagram.ts
 * @brief Serializes the live SVG schematic to standalone SVG or high-DPI PNG files.
 */

import { downloadTextFile } from './fileHelpers';

export interface ExportDiagramOptions {
  readonly fileName: string;
  readonly width: number;
  readonly height: number;
  readonly whiteBackground: boolean;
  readonly isDarkTheme: boolean;
}

const LIGHT_VARS: Readonly<Record<string, string>> = {
  '--bg-surface': '#ffffff',
  '--bg-canvas': '#ffffff',
  '--border-strong': '#475569',
  '--text-primary': '#0f172a',
  '--text-muted': '#475569',
  '--accent': '#0284c7',
  '--accent-soft': 'rgba(2, 132, 199, 0.12)',
  '--wire-high': '#059669',
  '--wire-low': '#64748b',
  '--wire-unknown': '#d97706',
  '--gate-fill': '#ffffff',
  '--gate-stroke': '#1e293b',
  '--gate-label': '#0f172a',
  '--fault-color': '#dc2626',
};

const DARK_VARS: Readonly<Record<string, string>> = {
  '--bg-surface': '#0f172a',
  '--bg-canvas': '#09101f',
  '--border-strong': '#334155',
  '--text-primary': '#f1f5f9',
  '--text-muted': '#94a3b8',
  '--accent': '#22d3ee',
  '--accent-soft': 'rgba(34, 211, 238, 0.12)',
  '--wire-high': '#22c55e',
  '--wire-low': '#64748b',
  '--wire-unknown': '#f59e0b',
  '--gate-fill': '#131f35',
  '--gate-stroke': '#94a3b8',
  '--gate-label': '#e2e8f0',
  '--fault-color': '#ef4444',
};

function inlineCssVars(markup: string, vars: Readonly<Record<string, string>>): string {
  return markup.replace(/var\((--[a-z0-9-]+)\)/gi, (match, name: string) => vars[name] ?? match);
}

/** Clones the live schematic SVG group and wraps it in a clean standalone SVG document. */
export function serializeSchematicSvg(
  contentGroup: SVGGElement,
  options: ExportDiagramOptions
): string {
  const vars = options.whiteBackground ? LIGHT_VARS : options.isDarkTheme ? DARK_VARS : LIGHT_VARS;
  const bg = options.whiteBackground ? '#ffffff' : options.isDarkTheme ? '#09101f' : '#f8fafc';

  const cloned = contentGroup.cloneNode(true) as SVGGElement;
  cloned.setAttribute('transform', 'translate(0, 0) scale(1)');

  // Strip animations/glow classes that may render oddly in static SVG viewers
  const serializer = new XMLSerializer();
  const inner = inlineCssVars(serializer.serializeToString(cloned), vars);

  const w = Math.ceil(options.width);
  const h = Math.ceil(options.height);
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="font-family: 'JetBrains Mono', ui-monospace, monospace;">`,
    `<rect width="${w}" height="${h}" fill="${bg}" />`,
    inner,
    '</svg>',
  ].join('\n');
}

export function exportSchematicAsSvg(
  contentGroup: SVGGElement,
  options: ExportDiagramOptions
): void {
  const svgString = serializeSchematicSvg(contentGroup, options);
  const base = options.fileName.replace(/\.netlist$/i, '') || 'circuit';
  downloadTextFile(`${base}.svg`, svgString, 'image/svg+xml;charset=utf-8');
}

export function exportSchematicAsPng(
  contentGroup: SVGGElement,
  options: ExportDiagramOptions
): Promise<void> {
  return new Promise((resolve, reject) => {
    const svgString = serializeSchematicSvg(contentGroup, options);
    const scale = 2;
    const width = Math.ceil(options.width);
    const height = Math.ceil(options.height);

    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();

    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = width * scale;
        canvas.height = height * scale;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          reject(new Error('Could not initialize canvas context for PNG export.'));
          return;
        }
        ctx.scale(scale, scale);
        ctx.fillStyle = options.whiteBackground
          ? '#ffffff'
          : options.isDarkTheme
            ? '#09101f'
            : '#f8fafc';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        URL.revokeObjectURL(url);

        canvas.toBlob((blob) => {
          if (!blob) {
            reject(new Error('Failed to encode PNG image.'));
            return;
          }
          const dlUrl = URL.createObjectURL(blob);
          const a = document.createElement('a');
          const base = options.fileName.replace(/\.netlist$/i, '') || 'circuit';
          a.href = dlUrl;
          a.download = `${base}.png`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(dlUrl);
          resolve();
        }, 'image/png');
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to rasterize SVG schematic for PNG export.'));
    };

    img.src = url;
  });
}
