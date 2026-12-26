import { PauseIcon, PlayIcon, Volume2Icon, VolumeXIcon } from 'lucide-react';
import { useEffect, useState, type RefObject } from 'react';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { formatTime } from '@/core/time';
import { useVideoClock } from './use-video-clock';

type Props = { videoRef: RefObject<HTMLVideoElement | null>; duration: number };

/** Play controls outside the picture, where they never cover the captions. */
export function Transport({ videoRef, duration }: Props) {
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  useVideoClock(videoRef, setTime);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const update = () => setPlaying(!video.paused);
    video.addEventListener('play', update);
    video.addEventListener('pause', update);
    return () => {
      video.removeEventListener('play', update);
      video.removeEventListener('pause', update);
    };
  }, [videoRef]);

  function togglePlay() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) void video.play();
    else video.pause();
  }

  function toggleMuted() {
    if (videoRef.current) videoRef.current.muted = !muted;
    setMuted(!muted);
  }

  return (
    <div className="flex h-12 shrink-0 items-center gap-3 border-t bg-background px-4">
      <Button
        variant="ghost"
        size="icon"
        aria-label={playing ? 'Pausar' : 'Reproduzir'}
        onClick={togglePlay}
      >
        {playing ? <PauseIcon /> : <PlayIcon />}
      </Button>
      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
        <span className="text-foreground">{formatTime(time)}</span> / {formatTime(duration)}
      </span>
      <Slider
        aria-label="Posição do vídeo"
        aria-valuetext={formatTime(time)}
        min={0}
        max={duration}
        step={0.01}
        value={[Math.min(time, duration)]}
        onValueChange={([value]) => {
          if (videoRef.current && value !== undefined) videoRef.current.currentTime = value;
        }}
      />
      <Button
        variant="ghost"
        size="icon"
        aria-label={muted ? 'Ativar som' : 'Silenciar'}
        onClick={toggleMuted}
      >
        {muted ? <VolumeXIcon /> : <Volume2Icon />}
      </Button>
    </div>
  );
}
