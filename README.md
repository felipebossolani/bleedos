# BleeDOS

[English](README.md) · [Português](README.pt-BR.md) · [Español](README.es.md)

A 1985 PC in the browser, written in [Blood](https://github.com/anomalyco/blood). It boots the original,
unmodified MS-DOS 2.0 and lets you send somebody a floppy disk with a message.

**Turn it on: https://felipebossolani.github.io/bleedos/**

![A beige PC on a desk, running DIR on MS-DOS 2.0](web/img/card.jpg)

## What it does

- Emulates an 8086 in real mode, 640 KB, an 80x25 text screen, keyboard, timer, speaker and two floppy drives.
  It is not cycle exact.
- Boots the real MSDOS.SYS and COMMAND.COM. DIR, COPY, CHKDSK, DEBUG, EDLIN and the rest are the original programs.
- **Write a disk**: up to 400 characters and a label become a link. Whoever opens it gets a dark room, a PC and a
  disk. The PC boots for real and a small DOS program, [CARD.COM](boot/card.asm), types the message.
- The message is inside the link, after the `#`, so it never reaches a server. Anyone with the link can read it.
- **Programs and games**: a folder on the desk with a catalog to leaf through. Each open source disk has a cover, a
  description and a screenshot, and goes into drive B: 24 disks in all, with Zork I to III, Kroz, ZZT, 99 games
  of the 1978 book BASIC Computer Games, GW-BASIC and Microsoft's own assembler. See the [full list of programs](PROGRAMS.md). Licenses and sources are in [third_party/library](third_party/library/README.md).
- The **?** at the top, or HELP in DOS, lists the commands and shortcuts.
- Every program has a page and a direct link, like `?play=zork-i`. What you save on a disk stays in your browser.
- F12 opens a live memory map. Alt+Enter, or a double click on the glass, fills the screen with the monitor.
- English, Portuguese and Spanish. DOS stays in English.

## Run it

You need Node.js 22 or newer, nasm, clang 16 or newer, wasm-ld and **Blood 0.0.29** (pinned). The build looks for
Blood in `.toolchain/blood/`, then in the `BLOOD` variable, then in the path.

| Command | What it does |
|---|---|
| `npm start` | Builds and serves http://localhost:8085 |
| `npm run fetch` | Downloads the CPU tests to `.cache/` |
| `npm test` | Runs every test. The page tests need Google Chrome |
| `npm run bench` | Measures the speed |
| `node tools/video.mjs en` | Records the demo video in `out/` (needs ffmpeg) |
| `node tools/scene/render.mjs` | Renders the desk again. Needs a GPU; `--folder` renders only the area of the folder |

There are no npm dependencies. Versions are in [CHANGELOG.md](CHANGELOG.md).

## Numbers

| | Result | Target |
|---|---:|---:|
| WebAssembly module | 23 KB gzipped, no imports | under 100 KB |
| Speed against a 4.77 MHz PC | 331 times (median) | at least 20 |
| CPU tests, v2/minimal/core | 6870 passed, 0 failed | |

Speed is the median of 9 runs of 40 emulated seconds of a loop of common instructions, typed into DEBUG, in Node.js
on an Apple Silicon laptop ([tools/bench.mjs](tools/bench.mjs)). Results per opcode are in
[docs/cpu-tests.md](docs/cpu-tests.md). Token usage is in [docs/token-usage.md](docs/token-usage.md) and the
decisions are in [docs/decisions.md](docs/decisions.md).

## How it is made

| Folder | Content |
|---|---|
| `emulator/` | CPU, memory, devices, BIOS, DOS drivers and FAT12, in Blood |
| `boot/` | 8086 assembly: the start code and CARD.COM |
| `web/` | Plain JavaScript: screen, sound, input, cards. The emulator runs in a Web Worker |
| `i18n/` | All the copy |
| `tools/font/` | An original 8x16 font with the full code page 850 |
| `tools/scene/` | The path tracer that made the pictures of the desk |
| `third_party/msdos/` | The Microsoft files and their license |
| `third_party/library/` | The programs in the catalog and their licenses |
| `tools/catalog.mjs` | Takes the screenshots of the catalog on the real DOS |

## Credits

Created by Felipe Bossolani: [X](https://x.com/felipebossolani), [GitHub](https://github.com/felipebossolani).

## License

The original code, art, font and sounds are under the [MIT license](LICENSE), copyright 2026 Felipe Bossolani.

The files in `third_party/msdos/` are not part of it. They come from [microsoft/MS-DOS](https://github.com/microsoft/MS-DOS), unmodified,
under [Microsoft's own MIT license](third_party/msdos/LICENSE). MS-DOS is a trademark of Microsoft. This project is not
affiliated with or endorsed by Microsoft.

The programs in `third_party/library/` are not part of it either. Each one keeps its own license, some of them the GPL:
see [the list](third_party/library/README.md).
