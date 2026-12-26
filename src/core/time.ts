/** Formats seconds as m:ss.cc, or h:mm:ss.cc from one hour on. */
export function formatTime(seconds: number): string {
  const total = Math.max(0, Math.round(seconds * 100));
  const pad = (value: number) => String(value).padStart(2, '0');
  const hours = Math.floor(total / 360_000);
  const minutes = Math.floor(total / 6000) % 60;
  const rest = `${pad(Math.floor(total / 100) % 60)}.${pad(total % 100)}`;
  return hours > 0 ? `${hours}:${pad(minutes)}:${rest}` : `${minutes}:${rest}`;
}

/** Reads "5.3", "1:05,30" or "1:02:03.5"; returns null when the text is not a time. */
export function parseTime(text: string): number | null {
  const match = /^(?:(?:(\d+):)?(\d+):)?(\d+(?:[.,]\d+)?)$/.exec(text.trim());
  if (!match) return null;
  const [, hours, minutes, rest = ''] = match;
  const seconds = Number(rest.replace(',', '.'));
  if (minutes !== undefined && seconds >= 60) return null;
  if (hours !== undefined && Number(minutes) >= 60) return null;
  return Number(hours ?? 0) * 3600 + Number(minutes ?? 0) * 60 + seconds;
}

/** Time inside the frame that is `steps` away, a little after its start to survive rounding. */
export function stepFrames(time: number, frameRate: number, steps: number): number {
  const frame = Math.floor(time * frameRate + 0.01);
  return Math.max(0, (frame + steps + 0.05) / frameRate);
}
