<div align="center">

<img src="public/icon.svg" alt="Ícone do Legenda Lab" width="96" height="96">

# Legenda Lab

**Editor de legendas automáticas para vídeos curtos, grátis e de código aberto.**

Transcreva a fala com IA, anime a legenda palavra por palavra e exporte em MP4 para TikTok, Reels e Shorts. Tudo no seu computador: o vídeo nunca é enviado.

[![CI](https://github.com/guilherme-dds/legenda-lab/actions/workflows/ci.yml/badge.svg)](https://github.com/guilherme-dds/legenda-lab/actions/workflows/ci.yml)
[![Versão](https://img.shields.io/github/v/release/guilherme-dds/legenda-lab?label=vers%C3%A3o&color=f7d23e)](https://github.com/guilherme-dds/legenda-lab/releases/latest)
[![Licença MIT](https://img.shields.io/github/license/guilherme-dds/legenda-lab?label=licen%C3%A7a&color=f7d23e)](LICENSE)

[**Baixar para Windows**](https://github.com/guilherme-dds/legenda-lab/releases/latest) · [Usar no navegador](#no-navegador) · [Recursos](#recursos) · [Perguntas frequentes](#perguntas-frequentes) · [Arquitetura](docs/arquitetura.md)

![Editor de legendas em uso: a legenda é arrastada sobre o vídeo, uma palavra é ajustada na linha do tempo e o estilo muda para Glow](docs/imagens/demonstracao.gif)

</div>

## Por que usar

- **Privado:** a transcrição e a exportação rodam na sua máquina. Não há servidor nem conta.
- **Grátis:** sem assinatura, API paga ou marca d'água.
- **Feito para vídeo curto:** legenda animada, palavra em destaque e quadro vertical 9:16.
- **Navegador ou Windows:** o mesmo editor nas duas versões, com projetos que passam de uma para a outra.

## Recursos

**Transcrição**

- Legenda automática em português ou inglês com o Whisper, com o tempo de cada palavra.
- Importa e exporta arquivos SRT.

**Edição**

- Linha do tempo com forma de onda, onde cada palavra é um bloco que você arrasta ou estica.
- Dois cliques na linha do tempo ou no vídeo para corrigir o texto ali mesmo.
- Várias palavras movidas ou esticadas juntas, com `Ctrl` + clique.
- Desfazer e refazer, salvamento automático e atalhos de teclado (tecle `?` para ver todos).

**Estilo e exportação**

- Quatro estilos prontos (Clássico, Destaque, Cinema e Glow), todos ajustáveis, e os que você salvar.
- Posição livre sobre o vídeo, com uma grade que encaixa no centro e nos terços.
- Quadro 9:16, 1:1 ou 16:9, cortando ou encaixando o vídeo.
- MP4 igual à prévia, com o áudio copiado sem perda quando o formato permite.

![Aba de estilos do Legenda Lab, com o formato do quadro, os quatro estilos de legenda e a linha do tempo por palavra](docs/imagens/estilos.png)

## Como começar

### No Windows

1. Baixe o `Legenda-Lab-Setup.exe` na [página da última versão](https://github.com/guilherme-dds/legenda-lab/releases/latest).
2. Abra o arquivo. Ele instala só para o seu usuário, sem pedir senha de administrador.
3. Se aparecer "O Windows protegeu o computador", clique em **Mais informações** e em **Executar assim mesmo**. [Por que isso aparece?](#por-que-o-windows-mostra-um-aviso-ao-instalar)

### No navegador

Ainda não há um endereço público: a versão web roda a partir do código. Você precisa do [Node 24](https://nodejs.org) e do Chrome ou Edge.

```sh
git clone https://github.com/guilherme-dds/legenda-lab.git
cd legenda-lab
npm install
npm run dev
```

### Qual versão escolher

|                   | App para Windows                                                            | Navegador                        |
| ----------------- | --------------------------------------------------------------------------- | -------------------------------- |
| Vídeo             | Lido de onde está, sem cópia                                                | Copiado para dentro do navegador |
| Projetos          | Arquivos `.legenda` em `Documentos\Legenda Lab`, que abrem com dois cliques | Guardados no navegador           |
| Fontes instaladas | Aparecem sozinhas                                                           | Dependem do navegador            |

### Legendar um vídeo

1. Escolha ou arraste o vídeo.
2. Clique em **Transcrever**. Na primeira vez, o modelo de transcrição é baixado, com cerca de 570 MB.
3. Corrija o texto e ajuste o tempo das palavras.
4. Escolha um estilo e clique em **Exportar MP4**.

## Perguntas frequentes

### Meu vídeo é enviado para algum lugar?

Não. O vídeo e o áudio são processados no seu computador. A internet é usada para baixar o modelo de transcrição e o que ele precisa para rodar.

### Preciso de placa de vídeo?

Não é obrigatório. Com WebGPU, a transcrição usa a placa de vídeo. Sem ele, usa o processador e um modelo menor, de cerca de 250 MB, que erra mais palavras.

### Por que o Windows mostra um aviso ao instalar?

Porque o instalador não tem assinatura digital, que é paga. Ele é gerado pelo [GitHub Actions](.github/workflows/app.yml) a partir deste código, e você pode conferir cada passo.

### Como atualizo o app?

Baixe a versão nova e instale por cima. O app não se atualiza sozinho.

### Onde ficam meus projetos?

No app, em arquivos `.legenda` na pasta `Documentos\Legenda Lab`. No navegador, dentro dele: limpar os dados do navegador apaga os projetos, então exporte o que quiser guardar.

### Por que a fonte que instalei não aparece?

O app para Windows lê as fontes instaladas, mas alguns navegadores, como o Brave, as escondem. Nesse caso, carregue o arquivo da fonte na aba **Estilo**. O estilo Glow usa a fonte Designer, que não vem com o projeto; sem ela, o editor avisa e usa outra.

### Funciona no Mac ou no Linux?

O app é só para Windows. A versão web foi feita para o Chrome e o Edge no computador, mas só foi testada à mão no Windows.

## Como funciona

A prévia e o MP4 são desenhados pela mesma função, por isso o arquivo sai igual ao que aparece na tela. Cada tarefa pesada roda em seu próprio Web Worker, com progresso e cancelamento.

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

| Parte       | Ferramentas                                                        |
| ----------- | ------------------------------------------------------------------ |
| Interface   | React, TypeScript, Vite, Tailwind CSS, shadcn/ui, Zustand, zundo   |
| Transcrição | Whisper com Transformers.js, em WebGPU ou WebAssembly              |
| Vídeo       | Mediabunny (WebCodecs), Canvas 2D, OffscreenCanvas e wavesurfer.js |
| Dados       | Dexie (IndexedDB) e Web Locks                                      |
| App         | Tauri 2 e Rust                                                     |
| Qualidade   | Vitest, Playwright, axe, ESLint, Prettier e GitHub Actions         |

As decisões por trás disso, com medições, estão em [Arquitetura e decisões técnicas](docs/arquitetura.md).

## Desenvolvimento

| Comando             | O que faz                                         |
| ------------------- | ------------------------------------------------- |
| `npm run dev`       | Abre o editor em modo de desenvolvimento          |
| `npm test`          | Testa as regras de `src/core` e os outros módulos |
| `npm run lint`      | Procura problemas no código                       |
| `npm run typecheck` | Confere os tipos                                  |
| `npm run build`     | Gera a versão de produção da web                  |
| `npm run e2e`       | Testa a versão de produção no Google Chrome       |
| `npm run app:build` | Gera o app e o instalador para Windows            |
| `npm run app:e2e`   | Testa o app compilado, com o Legenda Lab fechado  |

Para gerar o app você também precisa do [Rust](https://rustup.rs) e das [ferramentas de C++ da Microsoft](https://v2.tauri.app/start/prerequisites/).

O GitHub Actions roda as verificações a cada pull request. Quando a parte em Rust muda, ele também compila o app no Windows e [testa o programa de verdade](e2e/app.spec.ts). A transcrição fica fora dos testes automáticos, porque baixaria 570 MB a cada execução.

Encontrou um problema ou tem uma ideia? [Abra uma issue](https://github.com/guilherme-dds/legenda-lab/issues).

## In English

Legenda Lab is a free, open-source caption editor for short videos. It transcribes speech locally with Whisper, animates captions word by word and exports MP4 or SRT, in the browser or as a Windows app. Videos never leave your computer. The interface is in Brazilian Portuguese.

## Licença

Distribuído sob a [licença MIT](LICENSE).
