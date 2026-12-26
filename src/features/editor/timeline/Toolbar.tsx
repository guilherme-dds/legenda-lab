import {
  KeyboardIcon,
  PauseIcon,
  PlayIcon,
  Redo2Icon,
  ScissorsIcon,
  Undo2Icon,
  Volume2Icon,
  VolumeXIcon,
  ZoomInIcon,
  ZoomOutIcon,
  type LucideIcon,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { useStore } from 'zustand';
import { Button } from '@/components/ui/button';
import { formatTime } from '@/core/time';
import { togglePlay } from '@/lib/video';
import { useEditorStore } from '@/store/editor-store';
import { useVideoClock } from '@/features/editor/use-video-clock';

type ToolProps = {
  label: string;
  shortcut?: string;
  icon: LucideIcon;
  disabled?: boolean;
  onClick: () => void;
};

function Tool({ label, shortcut, icon: Icon, disabled, onClick }: ToolProps) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={label}
      title={shortcut ? `${label} (${shortcut})` : label}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon />
    </Button>
  );
}

type Props = {
  videoRef: RefObject<HTMLVideoElement | null>;
  duration: number;
  canZoomIn: boolean;
  canZoomOut: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onShowShortcuts: () => void;
};

export function Toolbar({ videoRef, duration, ...props }: Props) {
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const busy = useEditorStore((state) => state.task !== null);
  const hasCaptions = useEditorStore((state) => state.captions.length > 0);
  const canUndo = useStore(useEditorStore.temporal, (state) => state.pastStates.length > 0);
  const canRedo = useStore(useEditorStore.temporal, (state) => state.futureStates.length > 0);
  const { cutAt, redo, undo } = useEditorStore.getState();

  // Written straight to the page: rendering on every frame would be wasted work.
  const timeRef = useRef<HTMLSpanElement>(null);
  const showTime = useCallback((time: number) => {
    if (timeRef.current) timeRef.current.textContent = formatTime(time);
  }, []);
  useVideoClock(videoRef, showTime);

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

  function toggleMuted() {
    if (videoRef.current) videoRef.current.muted = !muted;
    setMuted(!muted);
  }

  return (
    <div className="flex h-11 items-center gap-1 px-3">
      <Tool
        label={playing ? 'Pausar' : 'Reproduzir'}
        shortcut="Espaço"
        icon={playing ? PauseIcon : PlayIcon}
        onClick={() => togglePlay(videoRef.current)}
      />
      <Tool
        label={muted ? 'Ativar som' : 'Silenciar'}
        icon={muted ? VolumeXIcon : Volume2Icon}
        onClick={toggleMuted}
      />
      <span className="mx-2 text-xs text-muted-foreground tabular-nums">
        <span ref={timeRef} className="text-foreground" /> / {formatTime(duration)}
      </span>
      <div className="mx-auto flex gap-1">
        <Tool
          label="Desfazer"
          shortcut="Ctrl+Z"
          icon={Undo2Icon}
          disabled={busy || !canUndo}
          onClick={undo}
        />
        <Tool
          label="Refazer"
          shortcut="Ctrl+Shift+Z"
          icon={Redo2Icon}
          disabled={busy || !canRedo}
          onClick={redo}
        />
        <Tool
          label="Cortar legenda no cursor"
          shortcut="S"
          icon={ScissorsIcon}
          disabled={busy || !hasCaptions}
          onClick={() => cutAt(videoRef.current?.currentTime ?? 0)}
        />
      </div>
      <Tool
        label="Atalhos de teclado"
        shortcut="?"
        icon={KeyboardIcon}
        onClick={props.onShowShortcuts}
      />
      <Tool
        label="Diminuir zoom"
        icon={ZoomOutIcon}
        disabled={!props.canZoomOut}
        onClick={props.onZoomOut}
      />
      <Tool
        label="Aumentar zoom"
        icon={ZoomInIcon}
        disabled={!props.canZoomIn}
        onClick={props.onZoomIn}
      />
    </div>
  );
}
