import { useEffect, type RefObject } from 'react';

/**
 * Calls `onTime` on every frame while the video plays and whenever the position changes.
 * `timeupdate` alone fires only about 4 times a second. `onTime` must be memoized: a new
 * function also runs at once, so a paused video reflects changes in captions or style.
 * A new `refreshKey` has the same effect.
 */
export function useVideoClock(
  videoRef: RefObject<HTMLVideoElement | null>,
  onTime: (time: number) => void,
  refreshKey?: unknown,
): void {
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let frame = 0;
    const update = () => onTime(video.currentTime);
    const loop = () => {
      update();
      frame = requestAnimationFrame(loop);
    };
    const start = () => {
      cancelAnimationFrame(frame);
      loop();
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      update();
    };
    video.addEventListener('play', start);
    video.addEventListener('pause', stop);
    video.addEventListener('seeking', update);
    if (video.paused) update();
    else start();
    return () => {
      cancelAnimationFrame(frame);
      video.removeEventListener('play', start);
      video.removeEventListener('pause', stop);
      video.removeEventListener('seeking', update);
    };
  }, [videoRef, onTime, refreshKey]);
}
