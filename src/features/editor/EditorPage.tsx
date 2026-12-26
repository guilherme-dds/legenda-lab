import { useCallback, useEffect, useRef } from 'react';
import { useEditorStore } from '@/store/editor-store';
import { DropArea } from './DropArea';
import { EditorHeader } from './EditorHeader';
import { Messages } from './Messages';
import { SidePanel } from './SidePanel';
import { VideoStage } from './VideoStage';

/** Work is not saved yet, so leaving the page with captions asks for confirmation. */
function useLeaveWarning() {
  const hasCaptions = useEditorStore((state) => state.captions.length > 0);
  useEffect(() => {
    if (!hasCaptions) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasCaptions]);
}

export function EditorPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const seek = useCallback((time: number) => {
    if (videoRef.current) videoRef.current.currentTime = time;
  }, []);
  useLeaveWarning();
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
    </DropArea>
  );
}
