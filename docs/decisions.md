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
| 14 | GitHub Pages serves the `gh-pages` branch, written by `tools/publish.mjs` | The published files stay in git and can be compared or put back |
| 15 | Stages 2 to 4 were built together and share one token reading | The page, the card and the machine use the same code |
| 16 | The original code is under the MIT license, chosen by the owner after stage 5 | The Microsoft files keep their own license in `third_party/msdos/` |
| 17 | The main disk has BLEEDOS.BAT, in the language the page had when it opened | DOS itself tells what the project is |
| 18 | The console driver obeys one escape sequence, ESC [ 2 J | COMMAND.COM uses it for CLS. Messages still cannot carry escape codes |
| 19 | `tools/video.mjs` records the demo video, with sound, into `out/` | It can be recorded again after any change; the video stays out of git |
| 20 | Programs from other people are in a catalog, a folder on the desk, and always go into drive B | The box on the desk holds few disks, and drive A keeps DOS |
| 21 | Programs are in git, unmodified, with their licenses; GPL sources are served from the same site | The page works without other servers and the source is always beside the program |
| 22 | The console driver gives ESC and scan codes to programs and VT52 codes only to the DOS line editor | It looks at the function of the last INT 21h, because this MS-DOS build wants VT52 codes |
| 23 | The covers of the catalog are original drawings; the screens are real, taken by `tools/catalog.mjs` | The open licenses cover the programs, not the art of the old boxes |
| 24 | The folder was rendered alone, over the old pictures of the desk | The rest of the desk did not change, and the area is small enough for a CPU |
| 25 | A workflow tests every pull request, and publishes `main` when the tests pass | Publishing by hand was easy to forget; Blood is downloaded with a pinned checksum |
| 26 | Ctrl+C is also Ctrl+Break: the BIOS calls INT 1Bh and then delivers the key | Keyboards of today have no Break key, and it is the only way to stop a program in GW-BASIC |
| 27 | The 16 colors of the card become shades of one color, and two shades that are too close are moved apart | Boards and tiles drawn only with background colors were invisible |
| 28 | The catalog is split in four parts, with one tab each | Seventeen tabs do not fit |
| 29 | Each disk of the 1978 book has a menu in BASIC, written by us | DOS 2.0 file names say little, and F1 brings the list back after a game |
| 30 | The help is in two quiet places: the ? at the top and HELP.BAT on the main disk | People type HELP, and MS-DOS 2.0 has none |
| 31 | Each program has a page in plain HTML, `play/<address>/`, with a real screen, its text and, for the 1978 book, the listing | Search engines and AI agents read text, and most agents do not run JavaScript |
| 32 | The pages of single programs are only in English; Portuguese and Spanish have one page each with every disk | 128 translated pages with little of their own would look like spam |
| 33 | `?play=<address>` turns the PC on by itself, with an AUTOEXEC.BAT made for the program, and runs fast until the disk has been read | One click from a search result to the game |
| 34 | Disks that were written on are kept in IndexedDB, in the browser | Saved games survive without accounts or servers |
| 35 | Publishing tells IndexNow which pages changed | Bing and the agents that use it learn in minutes; Google reads the sitemap |
| 36 | The card is a CGA: text in 40 or 80 columns and dots in 320x200 or 640x200, on a screen of one color | It fits a PC of 1985; games for VGA stay out |
| 37 | INT 2Fh points to an IRET once DOS has started, as INT 33h does | DOS 2 leaves it empty, and programs made for later versions call it without looking |
| 38 | Port 60h brings each key going down and up, one per interrupt | Action games read it there and ignore the BIOS |
