import { isTauri } from '@tauri-apps/api/core';
import { XIcon } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { findMissingFeatures } from '@/lib/browser-support';
import { useEditorStore } from '@/store/editor-store';

const missingFeatures = findMissingFeatures();

export function Messages() {
  const message = useEditorStore((state) => state.message);
  const setMessage = useEditorStore((state) => state.setMessage);

  return (
    <>
      {missingFeatures.length > 0 && (
        <Alert variant="destructive" className="rounded-none border-x-0 border-t-0">
          <AlertDescription>
            {isTauri()
              ? `O WebView2 deste computador não oferece ${missingFeatures.join(', ')}. Atualize o Windows.`
              : `Este navegador não oferece ${missingFeatures.join(', ')}. Use o Chrome ou o Edge atualizado, no computador.`}
          </AlertDescription>
        </Alert>
      )}
      {message && (
        <Alert
          role={message.kind === 'error' ? 'alert' : 'status'}
          variant={message.kind === 'error' ? 'destructive' : 'default'}
          className="flex items-center justify-between rounded-none border-x-0 border-t-0 py-1.5"
        >
          <AlertDescription>{message.text}</AlertDescription>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Fechar aviso"
            onClick={() => setMessage(null)}
          >
            <XIcon />
          </Button>
        </Alert>
      )}
    </>
  );
}
