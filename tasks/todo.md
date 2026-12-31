# Plan

## Setup
- [x] Check clang, wasm-ld, git, gh, nasm
- [x] Install Blood 0.0.28 inside the project (`.toolchain/`, not in git)
- [x] Private GitHub repository

## Stage 1: CPU and boot
- [x] 8086 CPU in Blood, passing v2/minimal/core
- [x] BIOS layer, DOS drivers, FAT12
- [x] Boot to A>, screen compared in a test
- [x] Command tests
- [x] Plain text screen in the browser with a keyboard

## Stage 2: floppy card
- [x] i18n (en, pt-BR, es)
- [x] CARD.COM, card format, editor, link, reader

## Stage 3: the machine
- [x] Case, CRT, power on, drives, sound, Turbo, colors, full screen
- [x] Two rounds of visual review

## Stage 4: finish
- [x] Memory map, disk box, mobile, language switch, credits, images

## Stage 5: publish
- [ ] Public repository and GitHub Pages (approved by the owner)

## Review
- Visual round 1: flat glass, uneven small text, dark pill hints, light smeared at the edge of the tube. Fixed.
- Visual round 2: phone layout, landscape, hidden button under the disks, holes through the shared picture. Fixed.
- Not checked: real iPhone and Android devices, Safari, Firefox, a real screen reader, and how the sound feels.
