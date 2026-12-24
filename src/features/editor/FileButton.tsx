import { useRef, type ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { openFile } from './open-file';

type Props = ComponentProps<typeof Button> & { accept: string };

/** Button that opens the file picker of a hidden input. */
export function FileButton({ accept, ...props }: Props) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button {...props} onClick={() => input.current?.click()} />
      <input
        ref={input}
        type="file"
        accept={accept}
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = ''; // lets the same file be chosen again
          if (file) openFile(file);
        }}
      />
    </>
  );
}
