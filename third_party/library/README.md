# Programs on the shelf

Programs for DOS, downloaded on 2026-12-31. They are unmodified, except for the BASIC games (see below). Each one keeps its own license, in its folder. The list of disks
is in [web/js/library.js](../../web/js/library.js).

| Folder | License | Where the program came from | Source code |
|---|---|---|---|
| `zork/` | MIT, Microsoft | [zork1](https://github.com/historicalsource/zork1), [zork2](https://github.com/historicalsource/zork2), [zork3](https://github.com/historicalsource/zork3), `COMPILED/` | Same repositories |
| `frotz/` | GPL-2.0, Stefan Jokisch | Frotz 2.43, [FreeDOS package](https://www.ibiblio.org/pub/micro/pc-stuff/freedos/files/repositories/latest/emulator/frotz.zip) | `frotz/SOURCES.ZIP` |
| `kroz/` | GPL, Apogee Software | [tangentforks/kroz](https://github.com/tangentforks/kroz) at `5d080fb`, `source/KROZTRLI/SHAREWAR/` | `kroz/SOURCES.ZIP`: the Pascal files next to those programs |
| `zzt/` | MIT, Adrian Siekierka | [Reconstruction of ZZT 1.0](https://github.com/asiekierka/reconstruction-of-zzt/releases/tag/v1.0) | Same repository |
| `gwbasic/` | MIT, Microsoft; build by TK Chia | [Release 20261005](https://gitlab.com/tkchia/GW-BASIC/-/releases/20261005) | Same repository |
| `rogue/` | BSD-2-Clause, Oscar Toledo G. | [bootRogue](https://github.com/nanochess/bootRogue), `rogue.com` | Same repository |
| `eliza/` | Public domain, Michael Day | Eliza 1.01, [FreeDOS package](https://www.ibiblio.org/pub/micro/pc-stuff/freedos/files/repositories/latest/games/eliza.zip) | `eliza/ELIZA.PAS` |
| `tinyasm/` | BSD-2-Clause, Oscar Toledo G. | [FreeDOS package](https://www.ibiblio.org/pub/micro/pc-stuff/freedos/files/repositories/latest/devel/tinyasm.zip) | [tinyasm](https://github.com/nanochess/tinyasm) |
| `uhex/` | BSD-2-Clause, Mateusz Viste | uHex 1.0.4, [FreeDOS package](https://www.ibiblio.org/pub/micro/pc-stuff/freedos/files/repositories/latest/edit/uhex.zip) | [uhex.sourceforge.net](https://uhex.sourceforge.net) |
| `rcal/` | MIT, Mateusz Viste | rcal 1.0.1, [FreeDOS package](https://www.ibiblio.org/pub/micro/pc-stuff/freedos/files/repositories/latest/util/rcal.zip) | [rcal.sourceforge.net](https://rcal.sourceforge.net) |
| `basicgames/` | Unlicense; the book was edited by David H. Ahl | [coding-horror/basic-computer-games](https://github.com/coding-horror/basic-computer-games) at `a81c331` | The programs are the source |
| `2048/` | MIT, Trinh Nguyen | [2048](https://github.com/dzutrinh/2048), release `BPC2048.ZIP` | Same repository |
| `zmiy/` | BSD-2-Clause, Mateusz Viste | Zmiy 0.85.2, [FreeDOS package](https://www.ibiblio.org/pub/micro/pc-stuff/freedos/files/repositories/latest/games/zmiy.zip) | [zmiy.sourceforge.net](https://zmiy.sourceforge.net) |
| `lights/` | BSD-2-Clause, Oscar Toledo G. | [lights](https://github.com/nanochess/lights) at `4f92b32` | Same repository |
| `senet/` | GPL-2.0, James Hall | Senet 1.0a, [FreeDOS package](https://www.ibiblio.org/pub/micro/pc-stuff/freedos/files/repositories/latest/games/senet.zip) | `senet/SOURCES.ZIP` |
| `7iles/` | MIT, Sylvain Maltais | [7iles](https://github.com/gladir/7iles) at `ead70a7`, `BIN16/` | Same repository |
| `tanks/` | MIT, XT Battle City contributors | [xt-battle-city](https://github.com/BurimBasic/xt-battle-city) 0.35 at `97b82fb`, `dist/` | Same repository |
| `haunted/` | MIT, C. Schweda | [i6-haunted-house](https://github.com/cschweda/i6-haunted-house) at `d51d1be` | Same repository |
| `madman/` | MIT, Fredrik Ramsberg | [madman](https://github.com/fredrikr/madman) at `ae4a545` | Same repository |
| `tictac/` | Unlicense, schef | [if_a_tic_tac_story](https://github.com/schef/if_a_tic_tac_story) at `3eb98ac` | Same repository |
| `trono/` | MIT, Baltasar García Perez-Schofield | [Trono](https://github.com/Baltasarq/Trono), release | Same repository |
| `volksforth/` | BSD-2-Clause, Forth Gesellschaft | [VolksForth](https://github.com/forth-ev/VolksForth) at `9fbb463`, `8086/msdos/volks4th.com` | Same repository |
| `boottiny/` | BSD-2-Clause, Oscar Toledo G. | [bootBASIC](https://github.com/nanochess/bootBASIC) at `b2eba2b`, [bootLogo](https://github.com/nanochess/bootLogo) at `e3ce458` | Same repositories |
| `edit/`, `hexed/`, `arj/`, `gzip/` | GPL-2.0, and GPL-3.0 for HEXED | [FreeDOS packages](https://www.ibiblio.org/pub/micro/pc-stuff/freedos/files/repositories/latest/) | `SOURCES.ZIP` in each folder |
| `grep/`, `tree/`, `du/`, `fc/` | GPL-2.0 | Same FreeDOS packages | `SOURCES.ZIP` in each folder |
| `less/`, `xgrep/` | BSD | Same FreeDOS packages | `less/SOURCES.ZIP`, `xgrep/XGREP.S` |
| `masm/` | MIT, Microsoft | [microsoft/MS-DOS](https://github.com/microsoft/MS-DOS), `v2.0/bin/` | Microsoft released these three as programs |

`FROGGER`, `BREAKOUT`, `CENTIPED`, `TILT`, `DRAIN`, `TTT` and `ANAGRAM`, in `7iles/`, are not in `BIN16/`, or need a graphics
driver that may not be given away. They were compiled here from the unmodified Pascal files at the same commit, with Free Pascal 3.2.2
for 16-bit DOS: `ppcross8086 -n -Tmsdos -WmLarge -CX -XXs -O2 -Mtp -uFPC`.

Some files got a shorter name, and nothing else: `V4TH.COM`, `BOOTBAS.COM`, `TICTAC.Z3`, `MADMAN.Z3`.

The BASIC games have short names and DOS line ends. Three of them needed changes to run on GW-BASIC: spaces around the
words TO, AND and STEP in ten lines of `STARTREK.BAS`, two semicolons in line 658 of `STOCKS.BAS`,
and line 235 of `AWARI.BAS`, because GW-BASIC wants a NEXT after each FOR. Sine Wave does
not run on GW-BASIC and Russian Roulette was left out because of its subject. `MENU.BAS`, on the same disks, is ours and
is written by [web/js/basic-games.js](../../web/js/basic-games.js).

Kroz was released twice by Apogee: the finished games as freeware, which may not be reused in other projects, and the
source archive under the GPL. Only files from the source archive are here. Its terms are in `kroz/README.TXT`.

ZORK, KROZ and ZZT are names that belong to their owners. This project is not affiliated with them.
