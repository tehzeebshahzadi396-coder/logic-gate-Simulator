/**
 * @file fileHelpers.ts
 * @brief Browser download helpers for `.netlist` and `.csv` exports.
 */

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read file as UTF-8 text.'));
      }
    };
    reader.onerror = () => {
      reject(new Error(`Could not read file '${file.name}'.`));
    };
    reader.readAsText(file);
  });
}
