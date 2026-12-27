import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const SHORTCUTS = [
  ['Espaço', 'Reproduzir ou pausar'],
  ['← / →', 'Voltar ou avançar um quadro'],
  ['Shift + ← / →', 'Voltar ou avançar 1 segundo'],
  ['↑ / ↓', 'Legenda anterior ou próxima'],
  [', / .', 'Palavra anterior ou próxima'],
  ['I / O', 'Começar ou terminar a palavra ou a legenda no cursor'],
  ['S', 'Cortar a legenda no cursor'],
  ['Delete', 'Excluir o que está selecionado'],
  ['Ctrl + Z', 'Desfazer'],
  ['Ctrl + Shift + Z', 'Refazer'],
  ['Dois cliques', 'Editar o texto na linha do tempo ou no vídeo'],
  ['Ctrl + clique', 'Selecionar várias palavras para mover ou esticar juntas'],
  ['Shift + arrastar', 'Mover a legenda inteira na linha do tempo'],
  ['Ctrl + setas', 'Mover no vídeo as legendas selecionadas'],
  ['Arrastar no vídeo', 'Mover a legenda, com encaixe na grade'],
  ['Ctrl + roda do mouse', 'Zoom no vídeo ou na linha do tempo'],
  ['?', 'Mostrar esta lista'],
];

type Props = { open: boolean; onOpenChange: (open: boolean) => void };

export function ShortcutsDialog({ open, onOpenChange }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Atalhos de teclado</DialogTitle>
          <DialogDescription>Eles não funcionam enquanto você digita um texto.</DialogDescription>
        </DialogHeader>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 text-sm">
          {SHORTCUTS.map(([keys, action]) => (
            <div key={keys} className="col-span-2 grid grid-cols-subgrid">
              <dt className="font-medium">{keys}</dt>
              <dd className="text-muted-foreground">{action}</dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  );
}
