# Legenda Lab

Editor de legendas que roda 100% no navegador. O vídeo nunca sai do computador.

## O que já funciona (v0.2)

- Abrir um vídeo clicando ou arrastando.
- Transcrever a fala em português ou inglês, com progresso e cancelamento.
- Editar texto e tempo, dividir, juntar e excluir legendas.
- Clicar numa legenda para ir até aquele ponto do vídeo.
- Importar e exportar SRT.
- Mudar o quadro para 9:16, 1:1 ou 16:9, cortando ou encaixando o vídeo.
- Escolher entre quatro estilos (Clássico, Destaque, Cinema e Glow) e ajustar fonte, tamanho, cor, contorno, brilho e altura.
- Ver a legenda sobre o vídeo e exportar um MP4 igual à prévia.

As fontes vêm do computador. O estilo Glow usa a fonte Designer; se o navegador não a encontrar, o app avisa e aceita o arquivo da fonte. O Brave, por exemplo, esconde fontes instaladas. Com `npm run dev` no Windows, as fontes instaladas pelo usuário são carregadas sozinhas.

As legendas ainda não são salvas: exporte o SRT antes de fechar a página.

Próximas etapas: linha do tempo e projetos salvos.
O teste de viabilidade está em [docs/viabilidade.md](docs/viabilidade.md).

## Como rodar

Precisa do Node 24 e do Chrome ou Edge no computador.

```sh
npm install
npm run dev
```

Na primeira transcrição, o navegador baixa um modelo de cerca de 570 MB e o guarda para as próximas.

```sh
npm run lint
npm run typecheck
npm test
npm run build
```
