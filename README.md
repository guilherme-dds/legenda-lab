# Legenda Lab

Editor de legendas que roda 100% no navegador. O vídeo nunca sai do computador.

## O que já funciona (v0.1)

- Abrir um vídeo clicando ou arrastando.
- Transcrever a fala em português ou inglês, com progresso e cancelamento.
- Editar texto e tempo, dividir, juntar e excluir legendas.
- Clicar numa legenda para ir até aquele ponto do vídeo.
- Importar e exportar SRT.

As legendas ainda não são salvas: exporte o SRT antes de fechar a página.

Próximas etapas: estilos e exportação em MP4, linha do tempo e projetos salvos.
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
