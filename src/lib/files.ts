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

/** Browsers download the file; the desktop app asks where to save. False when the user gives up. */
export async function saveFile(name: string, content: Blob): Promise<boolean> {
  if (isTauri()) {
    const bytes = new Uint8Array(await content.arrayBuffer());
    return invoke<boolean>('save_file', bytes, { headers: { name: encodeURIComponent(name) } });
  }
  downloadFile(name, content);
  return true;
}
