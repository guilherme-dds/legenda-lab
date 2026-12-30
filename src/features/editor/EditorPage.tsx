import { useCallback, useEffect, useRef, useState } from 'react';
import { useEditorStore } from '@/store/editor-store';
import { hasUnsavedWork, startAutosave } from '@/store/projects';
import { DropArea } from './DropArea';
import { EditorHeader } from './EditorHeader';
import { Messages } from './Messages';
import { ShortcutsDialog } from './ShortcutsDialog';
import { SidePanel } from './SidePanel';
import { Timeline } from './timeline/Timeline';
import { useDesktopWindow } from './use-desktop-window';
import { useShortcuts } from './use-shortcuts';
import { VideoStage } from './VideoStage';

/** Leaving asks for confirmation only when something would be lost. */
function useLeaveWarning() {
  const atRisk = useEditorStore((state) => state.task !== null || state.saveState !== 'saved');
  useEffect(() => {
    if (!atRisk) return;
    const warn = (event: BeforeUnloadEvent) => {
      if (useEditorStore.getState().task || hasUnsavedWork()) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [atRisk]);
}

export function EditorPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const video = useEditorStore((state) => state.video);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const showShortcuts = useCallback(() => setShortcutsOpen(true), []);
  const seek = useCallback((time: number) => {
    if (videoRef.current) videoRef.current.currentTime = time;
  }, []);
  useLeaveWarning();
  useEffect(startAutosave, []);
  useDesktopWindow();
  useShortcuts(videoRef, seek, showShortcuts);
  useEffect(() => {
    useEditorStore.getState().restoreFonts().catch(console.error);
  }, []);

  return (
    <DropArea>
      <EditorHeader />
      <Messages />
      <main className="flex min-h-0 flex-1">
        <VideoStage videoRef={videoRef} />
        <SidePanel onSeek={seek} />
      </main>
      {video && (
        // The key starts the timeline and its controls again for another video.
        <Timeline
          key={video.url}
          video={video}
          videoRef={videoRef}
          onSeek={seek}
          onShowShortcuts={showShortcuts}
        />
      )}
      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
    </DropArea>
  );
}
