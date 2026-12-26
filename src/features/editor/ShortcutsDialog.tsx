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
  ['S', 'Cortar a legenda no cursor'],
  ['Delete', 'Excluir a palavra ou a legenda selecionada'],
  ['Ctrl + Z', 'Desfazer'],
  ['Ctrl + Shift + Z', 'Refazer'],
  ['Shift + arrastar', 'Mover a legenda inteira na linha do tempo'],
  ['Arrastar no vídeo', 'Mudar a posição da legenda'],
  ['Ctrl + roda do mouse', 'Zoom na linha do tempo'],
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
