# Legenda Lab

[![CI](https://github.com/guilherme-dds/legenda-lab/actions/workflows/ci.yml/badge.svg)](https://github.com/guilherme-dds/legenda-lab/actions/workflows/ci.yml)

Editor de legendas para vídeos curtos que roda 100% no navegador. Ele transcreve a fala, deixa você corrigir o texto e exporta o vídeo com a legenda animada. **O vídeo nunca sai do computador**: não há servidor, conta nem API paga.

![Editor com o vídeo no centro, a lista de legendas à direita e a linha do tempo embaixo](docs/imagens/editor.png)

## O que ele faz

- Transcreve em português ou inglês, com o tempo de cada palavra.
- Edita texto e tempo, divide, junta e exclui legendas.
- Mostra uma linha do tempo com forma de onda e zoom, onde cada palavra é um bloco: arraste as pontas para mudar quando ela entra ou sai da tela.
- Posiciona cada legenda arrastando-a sobre o vídeo, com uma grade que encaixa no centro e nos terços.
- Desfaz e refaz qualquer edição, com atalhos de teclado (tecle `?` para ver a lista).
- Importa e exporta SRT.
- Muda o quadro para 9:16, 1:1 ou 16:9, cortando ou encaixando o vídeo.
- Oferece quatro estilos ajustáveis, incluindo palavra destacada e animação com brilho.
- Exporta um MP4 igual à prévia e copia o áudio sem perda quando o formato permite.

![Aba de estilos, com formato do quadro, estilos prontos e ajustes de texto](docs/imagens/estilos.png)

## Como rodar

Você precisa do Node 24 e do Chrome ou Edge no computador.

```sh
npm install
npm run dev
```

Na primeira transcrição, o navegador baixa um modelo de cerca de 570 MB e o guarda para as próximas. Sem WebGPU, o app usa um modelo menor, de cerca de 250 MB.

As legendas ainda não são salvas: exporte o SRT antes de fechar a página.

## Tecnologias

| Parte       | Ferramentas                                                        |
| ----------- | ------------------------------------------------------------------ |
| Interface   | React, TypeScript, Vite, Tailwind CSS, shadcn/ui, Zustand, zundo   |
| Transcrição | Whisper com Transformers.js, em WebGPU ou WebAssembly              |
| Vídeo       | Mediabunny (WebCodecs), Canvas 2D, OffscreenCanvas e wavesurfer.js |
| Qualidade   | Vitest, ESLint, Prettier e GitHub Actions                          |

## Como funciona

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

| Pasta               | Responsabilidade                                                 |
| ------------------- | ---------------------------------------------------------------- |
| `src/core`          | Regras puras e testadas: agrupar, editar, SRT, animação e quadro |
| `src/media`         | Abrir o vídeo e extrair o áudio                                  |
| `src/transcription` | Interface `Transcriber` e a implementação com Whisper            |
| `src/rendering`     | Desenho da legenda, usado pela prévia e pela exportação          |
| `src/export`        | Geração do MP4                                                   |
| `src/workers`       | Execução de tarefas em Web Workers, com progresso e cancelamento |
| `src/store`         | Estado do editor                                                 |
| `src/storage`       | Dados guardados no navegador                                     |
| `src/features`      | Telas e componentes do editor                                    |
| `dev`               | Recursos que só existem no servidor de desenvolvimento           |

## Decisões técnicas

- **Uma função desenha a prévia e o MP4.** [`drawCaption`](src/rendering/draw-caption.ts) recebe o tempo e o estilo, com medidas proporcionais ao quadro. Por isso o arquivo sai igual ao que aparece na tela.
- **A animação depende só do tempo.** [`animateWord`](src/core/word-animation.ts) não usa o quadro anterior, então pular para qualquer ponto do vídeo mostra o resultado certo.
- **Cada tarefa pesada tem seu próprio worker.** Ele é encerrado no fim, o que libera a memória da GPU e torna o cancelamento imediato.
- **O áudio é cortado nas pausas antes de transcrever.** As janelas sobrepostas da biblioteca geravam tempos fora de ordem. O raciocínio e as medições estão no [relatório de viabilidade](docs/viabilidade.md).
- **A linha do tempo só desenha o que está na tela.** Com 500 legendas num vídeo de 25 minutos, ela tem 72 das 2.340 palavras na página. A forma de onda usa um [resumo do áudio](src/core/peaks.ts) feito em um worker, sem guardar o som na memória.
- **O bloco mostra o tempo real na tela.** A linha do tempo e o desenho usam a mesma função, [`wordExit`](src/core/word-animation.ts). As saídas são automáticas até você ajustar uma palavra; daí em diante, [só ela muda](src/core/edit-words.ts).
- **O histórico guarda referências, não cópias.** As edições nunca alteram o objeto antigo, então cada passo reaproveita as legendas que não mudaram. Um arraste inteiro conta como [um passo só](src/store/history.ts).
- **Corrigir uma palavra não perde a sincronia.** Se o número de palavras não muda, cada uma mantém o próprio tempo.

## Fontes

As fontes vêm do computador e não fazem parte do repositório. O estilo Glow usa a fonte Designer; sem ela, o app avisa e usa outra.

Alguns navegadores, como o Brave, escondem as fontes instaladas. Nesse caso:

- com `npm run dev` no Windows, as fontes instaladas pelo usuário são carregadas sozinhas;
- em qualquer ambiente, dá para carregar o arquivo da fonte na aba Estilo.

## Verificações

```sh
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
```

O GitHub Actions roda as mesmas verificações a cada envio.

## Próximas etapas

- [x] **v0.1:** transcrição, edição e SRT
- [x] **v0.2:** prévia, estilos e exportação em MP4
- [x] **v0.3:** linha do tempo com forma de onda, desfazer e atalhos
- [ ] **v1.0:** projetos salvos, acessibilidade e testes de ponta a ponta

## Licença

[MIT](LICENSE)
