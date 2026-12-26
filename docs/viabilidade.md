# Relatório de viabilidade

Registro dos testes feitos antes de construir o editor. Os números valem para as datas indicadas; o que mudou depois está em "Atualização".

Data da primeira rodada: 22/12/2026.

**Conclusão parcial:** o fluxo completo (abrir, transcrever com tempo por palavra e exportar MP4 com o áudio original) funciona no navegador. O teste com fala humana levou à troca do modelo e da forma de dividir o áudio, descrita em "Segunda rodada". Os números das seções seguintes são da primeira rodada, com voz sintética.

## Ambiente

- Windows 11, NVIDIA RTX 5060 Ti, 12 threads disponíveis para o navegador, 14 GB de RAM visíveis ao sistema
- Chromium 156
- Transformers.js 4.3.2, Mediabunny 1.66.8
- Página com isolamento de origem (COOP/COEP), necessário para WASM com várias threads

## Clipe de teste

Vídeo sintético 1080x1920, 30 fps, 33,5 s, H.264 + AAC, com voz sintética em português (Microsoft Maria), 59 palavras e pausas. O sintetizador informa quando cada palavra começa, o que dá uma referência independente do Whisper. Esses tempos vieram na escala errada e foram multiplicados por 16000/22050; o ajuste foi conferido com os fins de silêncio medidos pelo `ffmpeg`.

## Transcrição

| Modelo | Processamento | Precisão (encoder + decoder) | Download | Carregar do cache | Transcrever 33,5 s |
| ------ | ------------- | ---------------------------- | -------- | ----------------- | ------------------ |
| base   | WebGPU        | fp16 + q4                    | 168 MB   | 1,4 a 1,8 s       | 5,2 a 5,5 s        |
| base   | WASM          | q8 + q8                      | 80 MB    | 1,3 s             | 5,1 a 5,8 s        |
| small  | WebGPU        | fp16 + q4                    | 413 MB   | 2,6 s             | 9,0 a 9,2 s        |
| small  | WASM          | q8 + q8                      | 252 MB   | não medido        | 14,8 s             |

São uma ou poucas execuções por linha, então servem como ordem de grandeza. No base, a primeira transcrição em WebGPU levou 6,7 s, e o primeiro carregamento, com download, 12 s. A extração do áudio leva cerca de 0,2 s.

**Leitura:** no modelo base, a GPU não trouxe ganho. No small, foi cerca de 40% mais rápida.

**Texto:** com essa voz limpa, base e small em WebGPU erraram a mesma palavra ("iluminar" em vez de "ilumina"). O base em WASM errou também "rodam" em vez de "roda". Isso não permite escolher o modelo; a decisão depende de fala real.

## Tempo por palavra

O Transformers.js 4.3.2 atrasa as palavras ([PR 1809](https://github.com/huggingface/transformers.js/pull/1809), aberto na data do teste). Erro no início das 59 palavras, em segundos:

| Modelo (WebGPU) | Correção | Mediana | 90% das palavras com erro de até | Pior caso |
| --------------- | -------- | ------- | -------------------------------- | --------- |
| base            | nenhuma  | +0,27   | 0,45                             | 0,56      |
| base            | -0,25 s  | +0,02   | 0,20                             | 0,31      |
| small           | nenhuma  | +0,27   | 0,45                             | 0,76      |
| small           | -0,25 s  | +0,02   | 0,20                             | 0,51      |

A correção é a constante `TIMESTAMP_DELAY`, em `src/transcription/whisper-transcriber.ts`. Ela foi ajustada e avaliada no mesmo clipe, então o resultado é otimista. A versão da biblioteca está fixada, porque uma atualização pode corrigir o bug e tornar a constante errada.

## Exportação

| Entrada                              | Tempo      | Resultado                                |
| ------------------------------------ | ---------- | ---------------------------------------- |
| 1080x1920, H.264 + AAC, 33,5 s       | 3,2 s      | H.264 + AAC, 1004 quadros, mesma duração |
| 1080x1920, HEVC + AAC (`.mov`), 10 s | não medido | H.264 + AAC, 300 quadros, mesma duração  |

- O áudio foi copiado sem recodificar: o MD5 dos pacotes é igual na entrada e na saída.
- Os dois arquivos decodificam por inteiro no `ffmpeg`, sem erros.
- O arquivo de 33,5 s cresceu de 25 para 37 MB com a qualidade `high`. A imagem de teste é difícil de comprimir; falta ver com vídeo real.

## Problemas encontrados

1. **Atraso das palavras:** contornado, como descrito acima.
2. **Vazamento de memória na GPU** ([issue 1967](https://github.com/huggingface/transformers.js/issues/1967)): a memória foi de 1,54 a 2,24 GB durante cada transcrição e voltou ao início nas quatro execuções seguidas, porque o worker é encerrado ao final. Dentro de um único vídeo longo ela ainda pode crescer.
3. **Texto inventado em silêncio:** com áudio mudo, o modelo criou frases. Agora o áudio mudo é detectado antes. Música ou ruído sem fala ainda podem gerar texto falso.
4. **Fim de palavra esticado:** em WebGPU, o small estendeu palavras por cima das pausas ("navegador", de 5,78 a 8,24 s). A segunda rodada resolveu isso.
5. **Progresso grosseiro:** a biblioteca só informa o avanço por trecho de fala, então a barra anda aos saltos.
6. **Tamanho do download:** o total agregado da biblioteca conta um arquivo que não é baixado. O app soma os arquivos reais.
7. **Hospedagem:** o build inclui um arquivo WASM de 26,9 MB, e o site precisa enviar os cabeçalhos COOP e COEP. Isso limita as opções de deploy.

## Segunda rodada: fala humana (24/12/2026)

Vídeo real em português, 38 s, 2560x1440 a 60 fps, com a mesma frase repetida, erros de fala, pausas longas e volume médio de -39,8 dB.

**Relato do teste manual com a versão anterior:** o base inventou palavras sem relação com a fala. O small acertou mais e ficou mais sincronizado, mas ainda com palavras sem sentido.

**Causa encontrada na divisão do áudio:** acima de 30 s, o Transformers.js usa janelas sobrepostas e as une comparando o texto. Com o large-v3-turbo, isso gerou tempos fora de ordem até no clipe sintético limpo. Mudanças:

1. O áudio é cortado nas pausas, e cada trecho é transcrito sozinho (`src/core/segments.ts`).
2. O alinhamento das palavras para no fim do áudio real, e não nos 30 s de preenchimento (`src/transcription/limit-alignment.ts`). Isso usa um método interno da biblioteca, com a versão fixada.
3. Um trecho isolado com tempos ruins mantém o texto, com as palavras distribuídas por igual. O resultado só é rejeitado se a maioria dos trechos falhar.

| Modelo (WebGPU)        | Download | Transcrever 38 s | Vídeo real                                           |
| ---------------------- | -------- | ---------------- | ---------------------------------------------------- |
| small                  | 413 MB   | ~10 s            | errou o nome próprio em 4 das 5 repetições completas |
| large-v3-turbo (q4f16) | 566 MB   | ~11 s            | errou o nome em 1 das 5, e um verbo em outra         |

- No clipe sintético, o turbo acertou as 59 palavras.
- Com ruído e tons de fundo, os dois ainda inventam palavras em alguns trechos.
- Normalizar o volume não melhorou o texto.
- A repetição em que a fala foi interrompida não foi avaliada: falta conferir de ouvido.

**Decisão:** large-v3-turbo quando houver WebGPU. Sem WebGPU, o small em WASM.

Os itens 4 e 5 da lista de problemas mudaram: as palavras não passam mais do fim do trecho, e o progresso avança a cada trecho.

## O que foi testado

- WebGPU e WASM, cada um separadamente, com base e small
- Troca automática para WASM, com uma resposta inválida simulada do WebGPU
- Cancelamento da transcrição e da exportação
- Vídeo sem áudio, áudio mudo e arquivo que não é vídeo
- Build de produção: transcrição e exportação

## Atualização (26/12/2026)

Testado depois, já no editor:

- Falha de rede ao baixar o modelo: aconteceu de verdade uma vez, o app avisou e a segunda tentativa funcionou.
- Exportação em 9:16 com a legenda animada: o vídeo real de 38 s levou cerca de 8 s.
- Prévia e MP4: os quadros comparados nos quatro estilos só diferiram pela compressão.

Ainda falta testar:

- Fala com trilha sonora de verdade
- Chrome e Edge instalados
- Falta de memória e vídeos longos
- Computador sem WebGPU
