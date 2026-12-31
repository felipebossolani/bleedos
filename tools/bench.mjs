// How many times faster than a 4.77 MHz PC the emulator runs.
// A DEBUG program loops over typical instructions; we time emulated cycles.
import { bootedPc } from "../tests/pc.mjs";

const LOOP = [
  "MOV CX,FFFF", "MOV BX,200", "MOV AX,[BX]", "ADD AX,CX", "MOV [BX+2],AX", "PUSH AX",
  "XOR DX,DX", "POP DX", "INC BX", "AND BX,3FF", "CMP AX,DX", "LOOP 106", "JMP 100",
];

const pc = await bootedPc();
pc.type("DEBUG\nA\n");
for (const line of LOOP) pc.type(`${line}\n`);
pc.type("\n");
for (const c of "G\n") {
  pc.core.key(c === "\n" ? 0x1c0d : c.charCodeAt(0));
  pc.runFor(0.2);
}

const HZ = 4772727;
const samples = [];
for (let i = 0; i < 9; i++) {
  const start = performance.now();
  const busy = pc.core.run(HZ * 40);
  samples.push(busy / HZ / ((performance.now() - start) / 1000));
}
samples.sort((a, b) => a - b);
const show = (n) => n.toFixed(0);
console.log(`median ${show(samples[4])}x a 4.77 MHz PC (min ${show(samples[0])}x, max ${show(samples[8])}x, 9 runs of 40 emulated seconds)`);
