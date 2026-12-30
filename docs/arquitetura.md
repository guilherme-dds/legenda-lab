# Arquitetura e decisões técnicas

Como o [Legenda Lab](../README.md) transcreve, edita e exporta vídeos sem servidor, e o motivo de cada escolha.

## Do vídeo ao MP4

```mermaid
flowchart LR
  A[Vídeo] --> B[Extrair áudio<br/>worker]
  B --> C[Transcrever<br/>worker]
  C --> D[Agrupar palavras<br/>em legendas]
  D --> E[Editar]
  E --> F[Prévia]
  E --> G[Exportar MP4<br/>worker]
  H[drawCaption] -.-> F
  H -.-> G
```

## Pastas

| Pasta               | Responsabilidade                                                 |
| ------------------- | ---------------------------------------------------------------- |
| `src/core`          | Regras puras e testadas: agrupar, editar, SRT, animação e quadro |
| `src/media`         | Abrir o vídeo e extrair o áudio                                  |
| `src/transcription` | Interface `Transcriber` e a implementação com Whisper            |
| `src/rendering`     | Desenho da legenda, usado pela prévia e pela exportação          |
| `src/export`        | Geração do MP4                                                   |
| `src/workers`       | Execução de tarefas em Web Workers, com progresso e cancelamento |
| `src/store`         | Estado do editor                                                 |
| `src/storage`       | Projetos guardados no navegador ou em arquivos                   |
| `src/features`      | Telas e componentes do editor                                    |
| `src-tauri`         | App para Windows: janela, arquivos e fontes                      |
| `dev`               | Recursos que só existem no servidor de desenvolvimento           |
| `e2e`               | Testes de ponta a ponta com Playwright                           |

## Decisões

- **Uma função desenha a prévia e o MP4.** [`drawCaption`](../src/rendering/draw-caption.ts) recebe o tempo e o estilo, com medidas proporcionais ao quadro. Por isso o arquivo sai igual ao que aparece na tela.
- **A animação depende só do tempo.** [`animateWord`](../src/core/word-animation.ts) não usa o quadro anterior, então pular para qualquer ponto do vídeo mostra o resultado certo.
- **Cada tarefa pesada tem seu próprio worker.** Ele é encerrado no fim, o que libera a memória da GPU e torna o cancelamento imediato.
- **O áudio é cortado nas pausas antes de transcrever.** As janelas sobrepostas da biblioteca geravam tempos fora de ordem. O raciocínio e as medições estão no [relatório de viabilidade](viabilidade.md).
- **A linha do tempo só desenha o que está na tela.** Com 500 legendas num vídeo de 25 minutos, ela tem 72 das 2.340 palavras na página. A forma de onda usa um [resumo do áudio](../src/core/peaks.ts) feito em um worker, sem guardar o som na memória.
- **O bloco mostra o tempo real na tela.** A linha do tempo e o desenho usam a mesma função, [`wordExit`](../src/core/word-animation.ts). As saídas são automáticas até você ajustar uma palavra; daí em diante, [só ela muda](../src/core/edit-words.ts).
- **O histórico guarda referências, não cópias.** As edições nunca alteram o objeto antigo, então cada passo reaproveita as legendas que não mudaram. Um arraste inteiro conta como [um passo só](../src/store/history.ts).
- **O vídeo é salvo à parte das legendas.** O navegador não deixa a página reabrir um arquivo do computador, então o app [guarda uma cópia](../src/storage/projects.ts). Se faltar espaço, só ela fica de fora: as legendas são salvas e o app pede o arquivo ao reabrir.
- **No app, o vídeo é lido de onde está.** A [janela em Rust](../src-tauri/src/videos.rs) só libera os arquivos que o usuário escolheu ou arrastou, e o editor [pede vários pedaços ao mesmo tempo](../src/media/local-source.ts). O projeto guarda o caminho em vez de uma cópia.
- **No app, cada projeto é um arquivo.** Os `.legenda` ficam em `Documentos\Legenda Lab`. A [primeira linha](../src/core/project-file.ts) traz o que a lista mostra, então listar não lê as legendas. A gravação [só troca o arquivo quando o novo está completo](../src-tauri/src/projects.rs).
- **Um projeto pode ir da web para o app e voltar.** O arquivo é conferido campo por campo ao abrir, e um caminho de vídeo vindo de fora é ignorado.
- **Só uma aba grava cada projeto.** Um [Web Lock](../src/storage/project-lock.ts) reserva o projeto, e o navegador o libera sozinho quando a aba fecha ou trava.
- **Corrigir uma palavra não perde a sincronia.** Se o número de palavras não muda, cada uma mantém o próprio tempo.

## Medições

- [Viabilidade da transcrição e da exportação no navegador](viabilidade.md)
- [Viabilidade e etapas do app para Windows](viabilidade-app.md)
