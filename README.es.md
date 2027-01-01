# BleeDOS

[English](README.md) · [Português](README.pt-BR.md) · [Español](README.es.md)

Un PC de 1985 en el navegador, escrito en [Blood](https://github.com/anomalyco/blood). Arranca el MS-DOS 2.0
original, sin modificaciones, y permite enviar a alguien un disquete con un mensaje.

**Enciéndelo aquí: https://felipebossolani.github.io/bleedos/**

![Un PC beige sobre un escritorio, ejecutando DIR en MS-DOS 2.0](web/img/card.jpg)

## Qué hace

- Emula un 8086 en modo real, 640 KB, pantalla de texto de 80x25, teclado, temporizador, altavoz y dos disqueteras.
  La emulación no es exacta ciclo a ciclo.
- Arranca los MSDOS.SYS y COMMAND.COM de verdad. DIR, COPY, CHKDSK, DEBUG, EDLIN y los demás son los originales.
- **Graba un disquete**: hasta 400 caracteres y una etiqueta se convierten en un enlace. Quien lo abre encuentra una
  habitación oscura, un PC y un disquete. El PC arranca de verdad y un pequeño programa de DOS,
  [CARD.COM](boot/card.asm), escribe el mensaje.
- El mensaje va dentro del enlace, después del `#`, así que nunca llega a un servidor. Quien tenga el enlace puede
  leerlo.
- **Programas y juegos**: una carpeta en el escritorio con un catálogo para hojear. Cada disquete de código abierto tiene
  portada, descripción y una pantalla, y entra en la unidad B: 24 disquetes en total, con Zork I a III, Kroz, ZZT, 99 juegos
  del libro BASIC Computer Games, de 1978, GW-BASIC y el ensamblador de la propia Microsoft. Mira la [lista completa de programas](PROGRAMS.md). Licencias y fuentes en [third_party/library](third_party/library/README.md).
- El **?** de arriba, o HELP en DOS, lista los comandos y atajos.
- Cada programa tiene una página y un enlace directo, como `?play=zork-i`. Lo que guardas en el disquete se queda en tu navegador.
- F12 abre un mapa de memoria en vivo. Alt+Enter, o un doble clic en el cristal, llena la pantalla con el monitor.
- Inglés, portugués y español. El DOS sigue en inglés.

## Cómo ejecutarlo

Necesitas Node.js 22 o posterior, nasm, clang 16 o posterior, wasm-ld y **Blood 0.0.29** (versión fija). La
compilación busca Blood en `.toolchain/blood/`, luego en la variable `BLOOD` y luego en el path.

| Comando | Qué hace |
|---|---|
| `npm start` | Compila y sirve en http://localhost:8085 |
| `npm run fetch` | Descarga las pruebas de CPU en `.cache/` |
| `npm test` | Ejecuta todas las pruebas. Las de la página necesitan Google Chrome |
| `npm run bench` | Mide la velocidad |
| `node tools/video.mjs es` | Graba el video de demostración en `out/` (necesita ffmpeg) |
| `node tools/scene/render.mjs` | Vuelve a renderizar el escritorio. Necesita GPU; `--folder` renderiza solo la zona de la carpeta |

No hay dependencias de npm. Las versiones están en [CHANGELOG.md](CHANGELOG.md).

## Números

| | Resultado | Objetivo |
|---|---:|---:|
| Módulo WebAssembly | 23 KB con gzip, sin imports | menos de 100 KB |
| Velocidad frente a un PC de 4,77 MHz | 331 veces (mediana) | al menos 20 |
| Pruebas de CPU, v2/minimal/core | 6870 correctas, 0 fallidas | |

La velocidad es la mediana de 9 ejecuciones de 40 segundos emulados de un bucle de instrucciones comunes, escrito en
DEBUG, en Node.js en un portátil Apple Silicon ([tools/bench.mjs](tools/bench.mjs)). Los resultados por opcode están en
[docs/cpu-tests.md](docs/cpu-tests.md), el uso de tokens en [docs/token-usage.md](docs/token-usage.md) y las decisiones
en [docs/decisions.md](docs/decisions.md).

## Créditos

Creado por Felipe Bossolani: [X](https://x.com/felipebossolani), [GitHub](https://github.com/felipebossolani).

## Licencia

El código, el arte, la fuente y los sonidos originales están bajo la [licencia MIT](LICENSE), copyright 2026 Felipe Bossolani.

Los archivos de `third_party/msdos/` van aparte. Provienen de [microsoft/MS-DOS](https://github.com/microsoft/MS-DOS), sin
modificaciones, bajo la [licencia MIT de la propia Microsoft](third_party/msdos/LICENSE). MS-DOS es una marca registrada de Microsoft. Este
proyecto no está afiliado a Microsoft ni respaldado por ella.

Los programas de `third_party/library/` también van aparte. Cada uno conserva su propia licencia, algunos la GPL: mira
[la lista](third_party/library/README.md).
