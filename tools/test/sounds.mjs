/* Renders every cue and prints its length and loudness, and writes each as a .wav to listen to (tools/test/out/).
     node tools/test/sounds.mjs */
import fs from "node:fs";
import { fileURLToPath } from "node:url";
const here = f => fileURLToPath(new URL(f, import.meta.url));
const s = fs.readFileSync(here("../../js/player/audio.js"), "utf8"), a = s.indexOf("const IN="), b = s.indexOf("/* ---- Media-element");
if (a<0 || b<0) throw new Error("audio.js changed shape: fix the two markers here");
/* the breath's length comes from the engine (BR in engine/yoga.js) */
const BR = +/export const BR = ([\d.]+)/.exec(fs.readFileSync(here("../../js/engine/yoga.js"), "utf8"))[1];
const BEAT = +/export const BEAT = ([\d.]+)/.exec(fs.readFileSync(here("../../js/engine/steps.js"), "utf8"))[1];
const m = await import("data:text/javascript,"+encodeURIComponent(`const BR=${BR}, BEAT=${BEAT};\n`+s.slice(a,b)+"\nexport {CUE_SPEC,render,SR};"));
fs.mkdirSync(here("out/"), {recursive:true});
for (const [k,spec] of Object.entries(m.CUE_SPEC)){
  const x = m.render(spec); let pk=0, e=0; x.forEach(v=>{ pk=Math.max(pk,Math.abs(v)); e+=v*v; });
  const w = Buffer.alloc(44+x.length*2); w.write("RIFF",0); w.writeUInt32LE(36+x.length*2,4); w.write("WAVEfmt ",8); w.writeUInt32LE(16,16); w.writeUInt16LE(1,20); w.writeUInt16LE(1,22);
  w.writeUInt32LE(m.SR,24); w.writeUInt32LE(m.SR*2,28); w.writeUInt16LE(2,32); w.writeUInt16LE(16,34); w.write("data",36); w.writeUInt32LE(x.length*2,40);
  x.forEach((v,i)=>w.writeInt16LE(Math.round(Math.max(-1,Math.min(1,v))*32767),44+i*2)); fs.writeFileSync(here(`out/${k}.wav`), w);
  console.log(k.padEnd(9), (x.length/m.SR).toFixed(2)+" s", "peak", pk.toFixed(2), pk>1 ? "CLIPS" : "", "average", Math.sqrt(e/x.length).toFixed(3));
}
