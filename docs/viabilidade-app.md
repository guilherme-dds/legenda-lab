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

- `src-tauri/`: a janela e quatro comandos em Rust, para listar e ler fontes, escolher um vídeo e salvar um arquivo.
- `src/lib/local-fonts.ts` e `src/lib/files.ts` escolhem entre app e navegador. O resto do editor não sabe onde está rodando.
- **Segurança:** a página não tem acesso livre ao disco. Só lê fontes instaladas e o vídeo escolhido, e só grava onde o usuário indicar na janela de salvar.

## O que falta para o app completo

1. **Usar a leitura sem cópia no editor.** O comando existe e foi medido, mas o botão "Escolher vídeo" ainda usa o caminho da web, que guarda uma cópia.
2. **Projetos em arquivos.** Hoje ficam nos dados internos da janela, separados dos projetos do navegador.
3. **Exportações muito grandes.** O MP4 é montado na memória e enviado inteiro para ser salvo. O envio foi testado até 300 MB; o ideal é gravar em partes.
4. **Textos da interface** que falam em "navegador".
5. **Testes automáticos do app.** O Playwright controla a janela, mas a inspeção de rede dele derruba a página ao enviar arquivos grandes. Com uma conexão sem inspeção isso não acontece.

## O que não foi testado

- Vídeos longos e falta de memória
- Computador sem placa de vídeo dedicada ou sem WebGPU
- Instalador baixado da internet, com o aviso do SmartScreen
- Uso manual com um vídeo real
