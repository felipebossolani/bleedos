# BleeDOS

[English](README.md) · [Português](README.pt-BR.md) · [Español](README.es.md)

Um PC de 1985 no navegador, escrito em [Blood](https://github.com/anomalyco/blood). Ele dá boot no MS-DOS 2.0
original, sem modificações, e permite mandar para alguém um disquete com um recado.

**Ligue aqui: https://felipebossolani.github.io/bleedos/**

![Um PC bege sobre a mesa, rodando DIR no MS-DOS 2.0](web/img/card.jpg)

## O que ele faz

- Emula um 8086 em modo real, 640 KB, tela de texto 80x25, teclado, timer, alto-falante e dois drives de disquete.
  A emulação não é exata ciclo a ciclo.
- Dá boot com os MSDOS.SYS e COMMAND.COM de verdade. DIR, COPY, CHKDSK, DEBUG, EDLIN e os demais são os originais.
- **Grave um disquete**: até 400 caracteres e uma etiqueta viram um link. Quem abre encontra uma sala escura, um PC
  e um disquete. O PC dá boot de verdade e um pequeno programa DOS, o [CARD.COM](boot/card.asm), digita o recado.
- O recado fica dentro do link, depois do `#`, e por isso nunca chega a um servidor. Quem tiver o link consegue ler.
- **Programas e jogos**: uma pasta na mesa com um catálogo para folhear. Cada disquete de código aberto tem capa,
  descrição e uma tela, e entra no drive B: 24 disquetes ao todo, com Zork I a III, Kroz, ZZT, 99 jogos do
  livro BASIC Computer Games, de 1978, GW-BASIC e o montador da própria Microsoft. Veja a [lista completa de programas](PROGRAMS.md). Licenças e fontes em [third_party/library](third_party/library/README.md).
- O **?** no alto da página, ou HELP no DOS, lista os comandos e atalhos.
- Cada programa tem uma página e um link direto, como `?play=zork-i`. O que você salva no disquete fica no seu navegador.
- F12 abre um mapa da memória ao vivo. Alt+Enter, ou dois cliques no vidro, enche a tela com o monitor.
- Inglês, português e espanhol. O DOS continua em inglês.

## Como rodar

Você precisa de Node.js 22 ou mais novo, nasm, clang 16 ou mais novo, wasm-ld e **Blood 0.0.29** (versão fixa). O
build procura o Blood em `.toolchain/blood/`, depois na variável `BLOOD` e depois no path.

| Comando | O que faz |
|---|---|
| `npm start` | Compila e serve em http://localhost:8085 |
| `npm run fetch` | Baixa os testes de CPU para `.cache/` |
| `npm test` | Roda todos os testes. Os da página precisam do Google Chrome |
| `npm run bench` | Mede a velocidade |
| `node tools/video.mjs pt-BR` | Grava o vídeo de demonstração em `out/` (precisa do ffmpeg) |
| `node tools/scene/render.mjs` | Renderiza a mesa de novo. Precisa de GPU; `--folder` renderiza só a área da pasta |

Não há dependências do npm. As versões estão no [CHANGELOG.md](CHANGELOG.md).

## Números

| | Resultado | Meta |
|---|---:|---:|
| Módulo WebAssembly | 23 KB com gzip, sem imports | menos de 100 KB |
| Velocidade em relação a um PC de 4,77 MHz | 331 vezes (mediana) | pelo menos 20 |
| Testes de CPU, v2/minimal/core | 6870 passaram, 0 falharam | |

A velocidade é a mediana de 9 rodadas de 40 segundos emulados de um laço de instruções comuns, digitado no DEBUG, em
Node.js num laptop Apple Silicon ([tools/bench.mjs](tools/bench.mjs)). O resultado por opcode está em
[docs/cpu-tests.md](docs/cpu-tests.md), o uso de tokens em [docs/token-usage.md](docs/token-usage.md) e as decisões em
[docs/decisions.md](docs/decisions.md).

## Créditos

Criado por Felipe Bossolani: [X](https://x.com/felipebossolani), [GitHub](https://github.com/felipebossolani).

## Licença

O código, a arte, a fonte e os sons originais estão sob a [licença MIT](LICENSE), copyright 2026 Felipe Bossolani.

Os arquivos em `third_party/msdos/` ficam à parte. Eles vêm de [microsoft/MS-DOS](https://github.com/microsoft/MS-DOS), sem modificações,
sob a [licença MIT da própria Microsoft](third_party/msdos/LICENSE). MS-DOS é uma marca registrada da Microsoft. Este projeto não é
afiliado à Microsoft nem endossado por ela.

Os programas em `third_party/library/` também ficam à parte. Cada um mantém sua própria licença, alguns deles a GPL: veja
[a lista](third_party/library/README.md).
