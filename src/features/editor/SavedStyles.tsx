import { Trash2Icon } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { deleteStyle, saveStyle, watchStyles } from '@/storage/styles';
import { useEditorStore } from '@/store/editor-store';
import { useStored } from './use-stored';

function SaveStyleForm() {
  const [name, setName] = useState('');
  const trimmed = name.trim();

  function save(event: FormEvent) {
    event.preventDefault();
    if (!trimmed) return;
    saveStyle(trimmed, useEditorStore.getState().style).then(
      () => setName(''),
      (error: unknown) => {
        console.error(error);
        useEditorStore
          .getState()
          .setMessage({ kind: 'error', text: 'Não foi possível salvar o estilo.' });
      },
    );
  }

  return (
    <form className="flex gap-2" onSubmit={save}>
      <Input
        aria-label="Nome do estilo"
        placeholder="Nome para o estilo atual"
        className="h-8"
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <Button type="submit" variant="secondary" size="sm" className="h-8" disabled={!trimmed}>
        Salvar
      </Button>
    </form>
  );
}

/** Styles of the user, available in every project. */
export function SavedStyles() {
  const styles = useStored(watchStyles);
  const updateStyle = useEditorStore((state) => state.updateStyle);
  return (
    <>
      {styles && styles.length > 0 && (
        <ul aria-label="Meus estilos" className="flex flex-col">
          {styles.map(({ id, name, style }) => (
            <li key={id} className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                className="min-w-0 flex-1 justify-start"
                onClick={() => updateStyle(style)}
              >
                <span className="truncate">{name}</span>
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                className="text-muted-foreground"
                aria-label={`Excluir o estilo ${name}`}
                title="Excluir"
                onClick={() => {
                  if (window.confirm(`Excluir o estilo "${name}"?`)) {
                    deleteStyle(id).catch(console.error);
                  }
                }}
              >
                <Trash2Icon />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <SaveStyleForm />
    </>
  );
}
