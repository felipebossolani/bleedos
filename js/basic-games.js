// The games of the book "BASIC Computer Games", in six disks for GW-BASIC.
// Each disk also gets a menu of our own, MENU.BAS: file, name.

export const BASIC_DISKS = {
  space: [
    ["STARTREK", "Super Star Trek"], ["TREKHELP", "Star Trek: instructions"], ["LUNAR", "Lunar lander"], ["ROCKET", "Lunar lander: rocket"],
    ["LEM", "Lunar lander: module"], ["ORBIT", "Orbit"], ["SPLAT", "Splat"], ["TARGET", "Target"], ["BOMBARD", "Bombardment"],
    ["BOMBS", "Bombs away"], ["CIVILWAR", "Civil war"], ["COMBAT", "Combat"], ["DEPTH", "Depth charge"], ["GUNNER", "Gunner"],
    ["SALVO", "Salvo"], ["BATTLE", "Battle"],
  ],
  casino: [
    ["BLACKJCK", "Blackjack"], ["POKER", "Poker"], ["ROULETTE", "Roulette"], ["CRAPS", "Craps"], ["SLOTS", "Slots"],
    ["ACEYDUCY", "Acey ducey"], ["WAR", "War"], ["HORSES", "Horse race"], ["DICE", "Dice"],
  ],
  sports: [
    ["BASKET", "Basketball"], ["FOOTBALL", "Football"], ["FTBALL", "Football: Dartmouth"], ["GOLF", "Golf"], ["HOCKEY", "Hockey"],
    ["BOXING", "Boxing"], ["BOWLING", "Bowling"], ["BULLFGHT", "Bullfight"], ["BULLSEYE", "Bullseye"], ["SLALOM", "Slalom"],
  ],
  board: [
    ["CHECKERS", "Checkers"], ["QUBIC", "3-D tic-tac-toe"], ["TICTAC1", "Tic-tac-toe 1"], ["TICTAC2", "Tic-tac-toe 2"], ["GOMOKO", "Gomoko"],
    ["AWARI", "Awari"], ["HEXAPAWN", "Hexapawn"], ["NIM", "Nim"], ["QUEEN", "Queen"], ["TOWER", "Tower"], ["CHOMP", "Chomp"],
    ["CUBE", "Cube"], ["REVERSE", "Reverse"], ["HIGHIQ", "High I-Q"], ["ONECHECK", "One check"], ["FLIPFLOP", "Flip flop"],
    ["EVENWINS", "Even wins"], ["BATNUM", "Batnum"], ["MATCHES", "23 matches"], ["LIFE2", "Life for two"],
  ],
  empires: [
    ["HAMURABI", "Hammurabi"], ["KING", "King"], ["FURTRADR", "Fur trader"], ["STOCKS", "Stock market"], ["PIZZA", "Pizza"],
    ["ANIMAL", "Animal"], ["BUG", "Bug"], ["MASTERMD", "Mastermind"], ["HANGMAN", "Hangman"], ["BAGELS", "Bagels"], ["MUGWUMP", "Mugwump"],
    ["HURKLE", "Hurkle"], ["GUESS", "Guess"], ["HILO", "Hi-lo"], ["LETTER", "Letter"], ["NUMBER", "Number"], ["STARS", "Stars"],
    ["TRAP", "Trap"], ["WORD", "Word"], ["DIGITS", "Digits"], ["CHIEF", "Chief"], ["NICOMACH", "Nicomachus"],
  ],
  oddities: [
    ["AMAZING", "Amazing: mazes"], ["LIFE", "Life"], ["LOVE", "Love"], ["POETRY", "Poetry"], ["BANNER", "Banner"], ["BUNNY", "Bunny"],
    ["BUZZWORD", "Buzzword"], ["CALENDAR", "Calendar"], ["WEEKDAY", "Weekday"], ["3DPLOT", "3-D plot"], ["BOUNCE", "Bounce"],
    ["CHANGE", "Change"], ["CHEMIST", "Chemist"], ["DIAMOND", "Diamond"], ["HELLO", "Hello"], ["KINEMA", "Kinema"],
    ["LITQUIZ", "Literature quiz"], ["MATHDICE", "Math dice"], ["NAME", "Name"], ["ROCKSCIS", "Rock, scissors, paper"], ["SYNONYM", "Synonym"],
    ["TRAIN", "Train"],
  ],
};

/** MENU.BAS: pick a number. F1 comes back to it from any game and F2 leaves to DOS. */
export function basicMenu(title, games) {
  const half = Math.ceil(games.length / 2);
  return [
    `10 REM Menu of the disk, written for BleeDOS`,
    `20 KEY 1,"RUN"+CHR$(34)+"MENU"+CHR$(13):KEY 2,"SYSTEM"+CHR$(13)`,
    `30 FOR I=3 TO 10:KEY I,"":NEXT:KEY OFF:CLS`,
    `40 PRINT:PRINT TAB(8);"${title.toUpperCase()}":PRINT TAB(8);"from the book BASIC Computer Games, 1978"`,
    `50 N=${games.length}:H=${half}:DIM F$(N):FOR I=1 TO N:READ F$(I),T$`,
    `60 LOCATE 5+(I-1) MOD H,8-36*(I>H):PRINT USING "##";I;:PRINT "  ";T$:NEXT`,
    `70 LOCATE 19,8:PRINT "Ctrl+C stops a game. Then F1 brings this list back and F2 goes to DOS."`,
    `80 LOCATE 20,8:PRINT "Play with CAPITAL LETTERS, as in 1978."`,
    `90 LOCATE 22,8:PRINT SPACE$(60);:LOCATE 22,8:INPUT "Number of the game (0 for DOS)";A$:A=VAL(A$)`,
    `100 IF A$="0" THEN SYSTEM`,
    `110 IF A<1 OR A>N OR A<>INT(A) THEN BEEP:GOTO 90`,
    `120 CLS:RUN F$(A)`,
    ...games.map(([file, name], i) => `${200 + i * 10} DATA "${file}","${name}"`),
  ];
}
