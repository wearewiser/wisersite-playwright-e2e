import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { buildTextPdf } from './pdf-builder';

/** Writes a small plain-text file (not a PDF) into `dir` and returns its path. */
export async function writeNonPdfFile(dir: string): Promise<string> {
  await mkdir(dir, { recursive: true });
  const file = path.join(dir, 'tone-of-voice-notes.txt');
  await writeFile(file, 'Our tone is warm, direct and plain-spoken.\n');
  return file;
}

/**
 * Writes a valid one-page brand guide PDF of at least `minBytes` bytes into `dir` (padded with an
 * unused stream) and returns its path. Built at run time: a 20 MB file doesn't belong in git.
 */
export async function writeOversizedPdf(dir: string, minBytes: number): Promise<string> {
  await mkdir(dir, { recursive: true });
  const file = path.join(dir, 'oversized-brand-book.pdf');
  const lines = ['Oversized brand book', 'Our voice is warm, plain and direct.'];
  await writeFile(file, buildTextPdf(lines, minBytes));
  return file;
}

/**
 * Copies `source` into `dir` under a name unique to this run ("name-<timestamp>.pdf"), so its
 * row in Brand Context can't be confused with an earlier upload of the same file.
 */
export async function copyWithUniqueName(source: string, dir: string): Promise<string> {
  await mkdir(dir, { recursive: true });
  const { name, ext } = path.parse(source);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const file = path.join(dir, `${name}-${stamp}${ext}`);
  await copyFile(source, file);
  return file;
}
