# Decision log

Decisions made without waiting for the owner. Each one is easy to reverse.

| # | Decision | Why |
|---|---|---|
| 1 | Blood lives in `.toolchain/` inside the project, not in `~/.blood` | No change to the global environment |
| 2 | `bleedos-proof/` was not found on this machine | The key facts in the brief were used instead |
| 3 | nasm came from Homebrew | Needed at build time only |
| 4 | The main disk has no AUTOEXEC.BAT | DOS then asks for date and time, as in 1985 |
| 5 | The system disk starts inside drive A | One click is enough to reach DOS |
| 6 | PRN and AUX answer "not ready" | Printers and serial ports are out of scope |
| 7 | Turbo goes up to 250 times a 4.77 MHz PC and makes disk delays 8 times shorter | It adapts to the visitor's computer and leaves it room |
| 8 | The desk is an original 3D scene, path traced once and kept as pictures | Real light and shadow, no cost for the visitor |
| 9 | A message may use at most 18 rows of 76 columns | It always fits on one screen |
| 10 | Characters that DOS lacks become "?" while typing, except quotes, dashes, ellipses and hearts, which have a plain version | What you see is what DOS shows |
| 11 | Shift+Tab leaves the PC; Tab goes to DOS | Nobody gets trapped with a keyboard |
| 12 | At the prompt the memory map draws most of the memory as free | COMMAND.COM borrows all of it while it waits and gives it back to each program |
| 13 | A shared disk links to `disk/<language>/<label color>/#...`, a page with its own preview | Preview robots do not run JavaScript and never see the fragment. Only the language and the color reach the server; the label text and the message do not |
| 14 | GitHub Pages serves the `gh-pages` branch, written by `tools/publish.mjs` | Blood does not need to be installed on GitHub |
| 15 | Stages 2 to 4 were built together and share one token reading | The page, the card and the machine use the same code |
| 16 | The original code is under the MIT license, chosen by the owner after stage 5 | The Microsoft files keep their own license in `third_party/msdos/` |
| 17 | The main disk has BLEEDOS.BAT, in the language the page had when it opened | DOS itself tells what the project is |
| 18 | The console driver obeys one escape sequence, ESC [ 2 J | COMMAND.COM uses it for CLS. Messages still cannot carry escape codes |
| 19 | `tools/video.mjs` records the demo video, with sound, into `out/` | It can be recorded again after any change; the video stays out of git |
