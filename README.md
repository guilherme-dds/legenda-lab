# Legenda Lab

[![CI](https://github.com/guilherme-dds/legenda-lab/actions/workflows/ci.yml/badge.svg)](https://github.com/guilherme-dds/legenda-lab/actions/workflows/ci.yml)

Editor de legendas para vídeos curtos, no navegador ou como app para Windows, com o mesmo código. Ele transcreve a fala, deixa você corrigir o texto e exporta o vídeo com a legenda animada. **O vídeo nunca sai do computador**: não há servidor, conta nem API paga.

![Demonstração: o vídeo toca com legendas, uma delas é arrastada até o centro com a grade, uma palavra é ajustada na linha do tempo e o estilo muda para Glow](docs/imagens/demonstracao.gif)

## O que ele faz

- Transcreve em português ou inglês, com o tempo de cada palavra.
- Edita texto e tempo, divide, junta e exclui legendas. Dois cliques na linha do tempo ou no vídeo abrem o texto ali mesmo.
- Mostra uma linha do tempo com forma de onda e zoom, onde cada palavra é um bloco: arraste as pontas para mudar quando ela entra ou sai da tela.
- Posiciona cada legenda arrastando-a sobre o vídeo, com uma grade que encaixa no centro e nos terços e zoom para os detalhes.
- Move ou estica várias palavras juntas, sem mudar a distância entre elas (`Ctrl` + clique para selecionar).
- Salva os projetos sozinho e guarda seus próprios estilos.
- Desfaz e refaz qualquer edição. Tudo na edição pode ser feito pelo teclado (tecle `?` para ver os atalhos).
- Importa e exporta SRT.
- Muda o quadro para 9:16, 1:1 ou 16:9, cortando ou encaixando o vídeo.
- Oferece quatro estilos com ajustes por controle deslizante ou digitando o valor, incluindo palavra destacada e animação com brilho e sombra.
- Exporta um MP4 igual à prévia e copia o áudio sem perda quando o formato permite.

![Aba de estilos, com formato do quadro, estilos prontos e ajustes de texto](docs/imagens/estilos.png)

## App para Windows

1. Baixe o `Legenda-Lab-Setup.exe` na [página da última versão](https://github.com/guilherme-dds/legenda-lab/releases/latest).
2. Abra o arquivo. Ele instala só para o seu usuário, sem pedir senha de administrador.
3. Se aparecer "O Windows protegeu o computador", clique em **Mais informações** e em **Executar assim mesmo**. O aviso aparece porque o instalador não tem assinatura digital, que é paga.

O instalador é gerado pelo [GitHub Actions](.github/workflows/app.yml) a partir deste código. O app não se atualiza sozinho: para trocar de versão, instale a nova por cima.

|                   | App para Windows                                                            | Navegador                        |
| ----------------- | --------------------------------------------------------------------------- | -------------------------------- |
| Vídeo             | Lido de onde está, sem cópia                                                | Copiado para dentro do navegador |
| Projetos          | Arquivos `.legenda` em `Documentos\Legenda Lab`, que abrem com dois cliques | Guardados no navegador           |
| Fontes instaladas | Aparecem sozinhas                                                           | Dependem do navegador            |

Um projeto exportado em uma versão abre na outra.

## Como rodar no navegador

Você precisa do Node 24 e do Chrome ou Edge no computador.

```sh
npm install
npm run dev
```

Na primeira transcrição, o navegador ou o app baixa um modelo de cerca de 570 MB e o guarda para as próximas. Sem WebGPU, o app usa um modelo menor, de cerca de 250 MB.

No navegador, limpar os dados dele apaga os projetos. Para guardar uma cópia, exporte o projeto.

Para gerar o app você também precisa do [Rust](https://rustup.rs) e das [ferramentas de C++ da Microsoft](https://v2.tauri.app/start/prerequisites/):

```sh
npm run app:build
```

## Tecnologias

| Parte       | Ferramentas                                                        |
| ----------- | ------------------------------------------------------------------ |
| Interface   | React, TypeScript, Vite, Tailwind CSS, shadcn/ui, Zustand, zundo   |
| Transcrição | Whisper com Transformers.js, em WebGPU ou WebAssembly              |
| Vídeo       | Mediabunny (WebCodecs), Canvas 2D, OffscreenCanvas e wavesurfer.js |
| Dados       | Dexie (IndexedDB) e Web Locks                                      |
| App         | Tauri 2 e Rust                                                     |
| Qualidade   | Vitest, Playwright, axe, ESLint, Prettier e GitHub Actions         |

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
| `src/storage`       | Projetos guardados no navegador ou em arquivos                   |
| `src/features`      | Telas e componentes do editor                                    |
| `src-tauri`         | App para Windows: janela, arquivos e fontes                      |
| `dev`               | Recursos que só existem no servidor de desenvolvimento           |
| `e2e`               | Testes de ponta a ponta com Playwright                           |

## Decisões técnicas

- **Uma função desenha a prévia e o MP4.** [`drawCaption`](src/rendering/draw-caption.ts) recebe o tempo e o estilo, com medidas proporcionais ao quadro. Por isso o arquivo sai igual ao que aparece na tela.
- **A animação depende só do tempo.** [`animateWord`](src/core/word-animation.ts) não usa o quadro anterior, então pular para qualquer ponto do vídeo mostra o resultado certo.
- **Cada tarefa pesada tem seu próprio worker.** Ele é encerrado no fim, o que libera a memória da GPU e torna o cancelamento imediato.
- **O áudio é cortado nas pausas antes de transcrever.** As janelas sobrepostas da biblioteca geravam tempos fora de ordem. O raciocínio e as medições estão no [relatório de viabilidade](docs/viabilidade.md).
- **A linha do tempo só desenha o que está na tela.** Com 500 legendas num vídeo de 25 minutos, ela tem 72 das 2.340 palavras na página. A forma de onda usa um [resumo do áudio](src/core/peaks.ts) feito em um worker, sem guardar o som na memória.
- **O bloco mostra o tempo real na tela.** A linha do tempo e o desenho usam a mesma função, [`wordExit`](src/core/word-animation.ts). As saídas são automáticas até você ajustar uma palavra; daí em diante, [só ela muda](src/core/edit-words.ts).
- **O histórico guarda referências, não cópias.** As edições nunca alteram o objeto antigo, então cada passo reaproveita as legendas que não mudaram. Um arraste inteiro conta como [um passo só](src/store/history.ts).
- **O vídeo é salvo à parte das legendas.** O navegador não deixa a página reabrir um arquivo do computador, então o app [guarda uma cópia](src/storage/projects.ts). Se faltar espaço, só ela fica de fora: as legendas são salvas e o app pede o arquivo ao reabrir.
- **No app, o vídeo é lido de onde está.** A [janela em Rust](src-tauri/src/videos.rs) só libera os arquivos que o usuário escolheu ou arrastou, e o editor [pede vários pedaços ao mesmo tempo](src/media/local-source.ts). O projeto guarda o caminho em vez de uma cópia.
- **No app, cada projeto é um arquivo.** Os `.legenda` ficam em `Documentos\Legenda Lab`. A [primeira linha](src/core/project-file.ts) traz o que a lista mostra, então listar não lê as legendas. A gravação [só troca o arquivo quando o novo está completo](src-tauri/src/projects.rs).
- **Um projeto pode ir da web para o app e voltar.** O arquivo é conferido campo por campo ao abrir, e um caminho de vídeo vindo de fora é ignorado.
- **Só uma aba grava cada projeto.** Um [Web Lock](src/storage/project-lock.ts) reserva o projeto, e o navegador o libera sozinho quando a aba fecha ou trava.
- **Corrigir uma palavra não perde a sincronia.** Se o número de palavras não muda, cada uma mantém o próprio tempo.

## Fontes

As fontes vêm do computador e não fazem parte do repositório. O estilo Glow usa a fonte Designer; sem ela, o app avisa e usa outra.

O app para Windows lê as fontes instaladas. Já alguns navegadores, como o Brave, escondem essas fontes. Nesse caso:

- com `npm run dev` no Windows, as fontes instaladas pelo usuário são carregadas sozinhas;
- em qualquer ambiente, dá para carregar o arquivo da fonte na aba Estilo.

## Verificações

```sh
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
npm run e2e
```

O último comando testa a versão de produção no Google Chrome: salvar e reabrir projetos, editar pelo mouse e pelo teclado, verificar a acessibilidade e exportar um MP4 de verdade. A transcrição fica de fora, porque baixaria 570 MB a cada execução.

O GitHub Actions roda as mesmas verificações a cada pull request. Quando a parte em Rust muda, ele também compila o app no Windows e [testa o programa de verdade](e2e/app.spec.ts): abre a janela, edita um vídeo, fecha e abre projetos como num clique duplo. Para fazer o mesmo no computador, com o Legenda Lab fechado:

```sh
npm run app:build
npm run app:e2e
```

## Versões

- **v0.1:** transcrição, edição e SRT
- **v0.2:** prévia, estilos e exportação em MP4
- **v0.3:** linha do tempo com forma de onda, desfazer e atalhos
- **v1.0:** projetos salvos, acessibilidade e testes de ponta a ponta
- **v1.1:** app para Windows e projetos em arquivos

## Licença

[MIT](LICENSE)
