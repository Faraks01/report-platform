/** MIME types for report file extensions (no leading dot). */
export const MIME_TYPES_BY_EXTENSION: Readonly<Record<string, string>> = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pdf: 'application/pdf',
  csv: 'text/csv',
  json: 'application/json',
};

const DEFAULT_MIME = 'application/octet-stream';

/**
 * Resolves Content-Type for a file extension or format id (e.g. `xlsx`, `.PDF`).
 */
export function getMimeTypeForExtension(ext: string): string {
  const key = ext.replace(/^\./, '').toLowerCase();
  return MIME_TYPES_BY_EXTENSION[key] ?? DEFAULT_MIME;
}
