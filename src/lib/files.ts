import { invoke, isTauri } from '@tauri-apps/api/core';

/** Reads UTF-8 text, or Windows-1252, which many older Brazilian subtitle files use. */
export async function readTextFile(file: Blob): Promise<string> {
  const bytes = await file.arrayBuffer();
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

function downloadFile(name: string, content: Blob): void {
  const url = URL.createObjectURL(content);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // The browser reads the URL after this task, so it cannot be released right away.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Sending a whole video at once takes several times its size in memory. */
const PIECE_BYTES = 8 * 1024 ** 2;

/** The desktop side is in src-tauri/src/files.rs. */
async function saveOnDesktop(name: string, content: Blob): Promise<boolean> {
  if (!(await invoke<boolean>('start_save', { name }))) return false;
  try {
    for (let start = 0; start < content.size; start += PIECE_BYTES) {
      const piece = await content.slice(start, start + PIECE_BYTES).arrayBuffer();
      await invoke('write_save', piece);
    }
    await invoke('finish_save');
  } catch (error) {
    await invoke('cancel_save').catch(console.error);
    throw error;
  }
  return true;
}

/** Browsers download the file; the desktop app asks where to save. False when the user gives up. */
export async function saveFile(name: string, content: Blob): Promise<boolean> {
  if (isTauri()) return saveOnDesktop(name, content);
  downloadFile(name, content);
  return true;
}
