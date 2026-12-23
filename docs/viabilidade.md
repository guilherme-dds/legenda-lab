# Etapa 0: relatório de viabilidade

Data dos testes: 22/12/2026.

**Conclusão parcial:** o fluxo completo (abrir, transcrever com tempo por palavra e exportar MP4 com o áudio original) funciona no navegador. Falta validar com fala humana e no Chrome e no Edge instalados. Até aqui os testes usaram voz sintética.

## Ambiente

- Windows 11, NVIDIA RTX 5060 Ti, 12 threads disponíveis para o navegador, 14 GB de RAM visíveis ao sistema
- Chromium 156, embutido no aplicativo do Claude
- Transformers.js 4.3.2, Mediabunny 1.66.8
- Página com isolamento de origem (COOP/COEP), necessário para WASM com várias threads

## Clipe de teste

Vídeo sintético 1080x1920, 30 fps, 33,5 s, H.264 + AAC, com voz sintética em português (Microsoft Maria), 59 palavras e pausas. O sintetizador informa quando cada palavra começa, o que dá uma referência independente do Whisper. Esses tempos vieram na escala errada e foram multiplicados por 16000/22050; o ajuste foi conferido com os fins de silêncio medidos pelo `ffmpeg`.

## Transcrição

| Modelo | Processamento | Precisão (encoder + decoder) | Download | Carregar do cache | Transcrever 33,5 s |
|---|---|---|---|---|---|
| base | WebGPU | fp16 + q4 | 168 MB | 1,4 a 1,8 s | 5,2 a 5,5 s |
| base | WASM | q8 + q8 | 80 MB | 1,3 s | 5,1 a 5,8 s |
| small | WebGPU | fp16 + q4 | 413 MB | 2,6 s | 9,0 a 9,2 s |
| small | WASM | q8 + q8 | 252 MB | não medido | 14,8 s |

São uma ou poucas execuções por linha, então servem como ordem de grandeza. No base, a primeira transcrição em WebGPU levou 6,7 s, e o primeiro carregamento, com download, 12 s. A extração do áudio leva cerca de 0,2 s.

**Leitura:** no modelo base, a GPU não trouxe ganho. No small, foi cerca de 40% mais rápida.

**Texto:** com essa voz limpa, base e small em WebGPU erraram a mesma palavra ("iluminar" em vez de "ilumina"). O base em WASM errou também "rodam" em vez de "roda". Isso não permite escolher o modelo; a decisão depende de fala real.

## Tempo por palavra

O Transformers.js 4.3.2 atrasa as palavras ([PR 1809](https://github.com/huggingface/transformers.js/pull/1809), aberto na data do teste). Erro no início das 59 palavras, em segundos:

| Modelo (WebGPU) | Correção | Mediana | 90% das palavras com erro de até | Pior caso |
|---|---|---|---|---|
| base | nenhuma | +0,27 | 0,45 | 0,56 |
| base | -0,25 s | +0,02 | 0,20 | 0,31 |
| small | nenhuma | +0,27 | 0,45 | 0,76 |
| small | -0,25 s | +0,02 | 0,20 | 0,51 |

A correção é a constante `TIMESTAMP_DELAY`, em `src/transcription/whisper-transcriber.ts`. Ela foi ajustada e avaliada no mesmo clipe, então o resultado é otimista. A versão da biblioteca está fixada, porque uma atualização pode corrigir o bug e tornar a constante errada.

## Exportação

| Entrada | Tempo | Resultado |
|---|---|---|
| 1080x1920, H.264 + AAC, 33,5 s | 3,2 s | H.264 + AAC, 1004 quadros, mesma duração |
| 1080x1920, HEVC + AAC (`.mov`), 10 s | não medido | H.264 + AAC, 300 quadros, mesma duração |

- O áudio foi copiado sem recodificar: o MD5 dos pacotes é igual na entrada e na saída.
- Os dois arquivos decodificam por inteiro no `ffmpeg`, sem erros.
- O arquivo de 33,5 s cresceu de 25 para 37 MB com a qualidade `high`. A imagem de teste é difícil de comprimir; falta ver com vídeo real.

## Problemas encontrados

1. **Atraso das palavras:** contornado, como descrito acima.
2. **Vazamento de memória na GPU** ([issue 1967](https://github.com/huggingface/transformers.js/issues/1967)): a memória foi de 1,54 a 2,24 GB durante cada transcrição e voltou ao início nas quatro execuções seguidas, porque o worker é encerrado ao final. Dentro de um único vídeo longo ela ainda pode crescer.
3. **Texto inventado em silêncio:** com áudio mudo, o modelo criou frases. Agora o áudio mudo é detectado antes. Música ou ruído sem fala ainda podem gerar texto falso.
4. **Fim de palavra esticado:** em WebGPU, o small estendeu palavras por cima das pausas ("navegador", de 5,78 a 8,24 s). A Etapa 1 precisa limitar a duração ao agrupar.
5. **Progresso grosseiro:** a biblioteca só informa o avanço por trecho de fala, então a barra anda aos saltos.
6. **Tamanho do download:** o total agregado da biblioteca conta um arquivo que não é baixado. O app soma os arquivos reais.
7. **Hospedagem:** o build inclui um arquivo WASM de 26,9 MB, e o site precisa enviar os cabeçalhos COOP e COEP. Isso limita as opções de deploy na Etapa 1.

## O que foi testado

- WebGPU e WASM, cada um separadamente, com base e small
- Troca automática para WASM, com uma resposta inválida simulada do WebGPU
- Cancelamento da transcrição e da exportação
- Vídeo sem áudio, áudio mudo e arquivo que não é vídeo
- Build de produção: transcrição e exportação

## O que falta testar

- Vídeo real com fala humana: texto, sincronia e escolha entre base e small
- Chrome e Edge instalados
- Falha de rede ao baixar o modelo e falta de memória (há tratamento no código, mas não foi exercitado)
- Computador sem WebGPU e vídeos longos
