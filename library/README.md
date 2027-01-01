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
| `masm/` | MIT, Microsoft | [microsoft/MS-DOS](https://github.com/microsoft/MS-DOS), `v2.0/bin/` | Microsoft released these three as programs |

The BASIC games have short names and DOS line ends. Three of them needed changes to run on GW-BASIC: spaces around the
words TO, AND and STEP in ten lines of `STARTREK.BAS`, two semicolons in line 658 of `STOCKS.BAS`,
and line 235 of `AWARI.BAS`, because GW-BASIC wants a NEXT after each FOR. Sine Wave does
not run on GW-BASIC and Russian Roulette was left out because of its subject. `MENU.BAS`, on the same disks, is ours and
is written by [web/js/basic-games.js](../../web/js/basic-games.js).

Kroz was released twice by Apogee: the finished games as freeware, which may not be reused in other projects, and the
source archive under the GPL. Only files from the source archive are here. Its terms are in `kroz/README.TXT`.

ZORK, KROZ and ZZT are names that belong to their owners. This project is not affiliated with them.
