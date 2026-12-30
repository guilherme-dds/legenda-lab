# Viabilidade do app para Windows (Tauri)

Teste feito em 28/12/2026, na branch `teste/tauri`, para saber se o editor da web roda bem numa janela do Tauri antes de investir no app completo. Os critérios foram definidos antes das medições.

**Conclusão:** viável. As cinco verificações passaram, com o mesmo código da web, e nenhuma exigiu trocar a transcrição ou a exportação.

## Ambiente

- Windows 11, NVIDIA RTX 5060 Ti, 12 threads
- Tauri 2 (CLI 2.13.1), Rust 1.101, WebView2 159
- Comparação com o Google Chrome 159, os dois com o build de produção
- Clipe sintético de 33,5 s, 1080x1920, 30 fps, H.264 + AAC

## Resultados

| Verificação | Critério                               | Chrome            | Tauri                      | Passou |
| ----------- | -------------------------------------- | ----------------- | -------------------------- | ------ |
| Transcrição | mesmo texto, até 20% mais lenta        | 4,65 a 4,85 s     | 4,75 a 4,94 s, mesmo texto | sim    |
| Exportação  | H.264 com áudio, até 20% mais lenta    | 2,9 a 3,0 s       | 3,1 s                      | sim    |
| Fonte       | Designer sem escolher arquivo          | não se aplica     | carregada ao abrir         | sim    |
| Arquivos    | ler do local original e escolher pasta | não se aplica     | sem cópia, por trechos     | sim    |
| Fluidez     | igual, com 500 legendas em Glow        | 7,9 ms por quadro | 7,6 ms por quadro          | sim    |

- **Transcrição e exportação:** três passadas em cada um, uma de cada vez. O tempo da transcrição não inclui carregar o modelo, que leva cerca de 4 s nos dois.
- **Exportação:** no Chrome o tempo vai até o aviso de concluído; no Tauri, até a janela de salvar. Escrever os 41 MB depois da escolha levou cerca de 0,4 s.
- **MP4:** depois de decodificados, vídeo e áudio dos dois arquivos são idênticos do início ao fim.
- **Arquivos:** um vídeo de 50 MB começou a tocar em 32 ms, e o Mediabunny o leu pelo endereço local. Um arquivo que o usuário não escolheu é recusado.
- **Fluidez:** mediana durante a reprodução. Nenhum quadro do vídeo foi perdido, e arrastar e rolar a linha do tempo ficou em 5,5 a 5,7 ms nos dois.

## Instalador

- Um `.exe` de 6,5 MB, que instala em 1 s sem administrador e ocupa cerca de 9 MB. O modelo de transcrição continua sendo baixado no primeiro uso.
- Cria o atalho no menu Iniciar, abre e é desinstalado sem deixar o programa nem o registro. A pasta de dados (projetos e modelo) permanece na desinstalação silenciosa.
- A primeira compilação levou 5,5 min; as seguintes, cerca de 1 min.

## Como ficou o código

- `src-tauri/`: a janela e os comandos em Rust, para listar e ler fontes, abrir vídeos e salvar arquivos.
- `src/lib/local-fonts.ts` e `src/lib/files.ts` escolhem entre app e navegador. O resto do editor não sabe onde está rodando.
- **Segurança:** a página não tem acesso livre ao disco. Só lê fontes instaladas e o que o usuário escolheu ou arrastou, e só grava onde o usuário indicar na janela de salvar.

## Etapa 6: vídeo sem cópia

O editor passou a abrir o vídeo pelo caminho original, pelo botão ou arrastando. O projeto guarda só o caminho, e o app pede o arquivo de novo se ele mudar de lugar. O teste usou um vídeo de 506 MB, com 6 min 22 s em 2560 × 1440 a 60 quadros por segundo.

| Medida                               | Resultado  |
| ------------------------------------ | ---------- |
| Abrir o vídeo                        | 0,2 s      |
| Reabrir pelo projeto                 | 0,2 s      |
| Pular para outro ponto               | 0,1–0,3 s  |
| Transcrever, com o modelo já baixado | 1 min 50 s |
| Gerar o MP4                          | 1 min 25 s |

- **Leitura:** pedir vários pedaços ao mesmo tempo leva 2,4 s para percorrer o arquivo todo, contra 4,0 s um por vez.
- **Gravação em partes:** enviar o MP4 de 1 GB de uma vez levou a memória a 6 GB e derrubou a janela. Em partes de 8 MB, ele foi salvo inteiro. A gravação usa um arquivo `.part`, trocado pelo definitivo só no fim.
- **Tempo para salvar:** depende do disco. O envio passa de 80 MB/s, mas o disco do teste ficou mais lento que isso depois dos primeiros 400 MB.

## Etapa 7: projetos em arquivos

Cada projeto do app é um arquivo `.legenda` em `Documentos\Legenda Lab`. Os projetos que estavam nos dados internos da janela viram arquivos na primeira abertura, e os originais ficam onde estavam.

- **Gravar:** 6 a 13 ms com 500 legendas (133 kB). O arquivo anterior só é trocado quando o novo está no disco.
- **Listar:** 12 ms com mais de 100 projetos, pois só a primeira linha de cada um é lida. A primeira leitura levou 0,5 s.
- **Levar entre web e app:** "Exportar projeto" e "Abrir projeto". O arquivo exportado não leva o caminho do vídeo.
- **Segurança:** o app só reabre um vídeo que o usuário já escolheu. Um caminho desconhecido é recusado sem consulta ao disco, porque consultar um caminho de rede já contataria outro computador.

## Etapa 8: janela do Windows

- **Dois cliques num `.legenda`:** o instalador associa a extensão ao app, que abre o projeto recebido.
- **Uma janela só:** abrir o app de novo mostra a janela que já existe, mesmo minimizada.
- **Tamanho e posição:** voltam iguais ao reabrir. A janela começa escondida, para não aparecer num lugar e pular para outro.
- **Fechar:** salva a última mudança antes. Só pergunta se houver uma tarefa em andamento ou se não conseguir salvar.

## Etapa 9: instalador para baixar

- **Testes do app de verdade:** o Playwright se conecta à janela do programa compilado. Eles não passam pelas janelas de abrir e salvar do Windows; essa parte é coberta com o lado Rust simulado.
- **Instalador:** o GitHub compila e testa o app no Windows. Uma tag de versão cria um rascunho de release, publicado à mão depois de experimentar o instalador.
- **Aviso do Windows:** o instalador baixado do GitHub mostra "O Windows protegeu o computador", com fornecedor desconhecido. Em "Mais informações", "Executar assim mesmo" instala normalmente.
- **Fora desta versão:** atualização automática, assinatura paga, Mac e Linux.

## O que não foi testado

- Vídeos acima de 506 MB e falta de memória
- Computador sem placa de vídeo dedicada ou sem WebGPU
- Uso manual com um vídeo real
