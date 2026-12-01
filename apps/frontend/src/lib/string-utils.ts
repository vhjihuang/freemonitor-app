export function getStringPrefix(str: string | null | undefined, length: number, suffix: string = '...'): string {
  if (!str) return '';
  if (str.length <= length) return str;
  return `${str.substring(0, length)}${suffix}`;
}

export function getArraySlice<T>(array: T[], start?: number, end?: number): T[] {
  if (!array || array.length === 0) return [];
  if (start === undefined && end === undefined) return [...array];
  if (start === undefined) return array.slice(0, end);
  if (end === undefined) return array.slice(start);
  return array.slice(start, end);
}

export function getArrayLast<T>(array: T[], count: number): T[] {
  if (!array || array.length === 0) return [];
  if (array.length <= count) return [...array];
  return array.slice(-count);
}

export function splitAndClean(str: string, separator: string = ','): string[] {
  if (!str || str.trim().length === 0) return [];
  return str.split(separator).map(part => part.trim()).filter(part => part.length > 0);
}

export function cleanString(str: string): string {
  return str ? str.trim() : '';
}

export function isValidIP(ip: string): boolean {
  const ipRegex = /^(\d{1,3}\.){3}\d{1,3}$/;
  if (!ipRegex.test(ip)) return false;
  
  const ipParts = ip.split('.').map(Number);
  return ipParts.every(part => part >= 0 && part <= 255);
}

export function parseIP(ip: string): number[] {
  return ip.split('.').map(Number);
}

export function highlightText(text: string, regex: RegExp): {text: string, match: boolean} {
  const parts = text.split(regex);
  const matches = text.match(regex);
  return {text: parts.join(''), match: !!matches};
}

export function getBufferSlice(buffer: Uint8Array, length: number): Uint8Array {
  if (!buffer || buffer.length === 0) return new Uint8Array(0);
  if (buffer.length <= length) return buffer;
  return buffer.slice(0, length);
}

export function createSafeFileName(prefix: string, date: Date | string, extension: string = 'json'): string {
  const dateStr = formatDateForFileName(date);
  return `${prefix}-${dateStr}.${extension}`;
}

export function formatDateForFileName(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toISOString().split('T')[0];
}