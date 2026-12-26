// Sculpts one of the finely made heroes into a mesh: node build.mjs gwen '{"pose":"idle"}' out.bin
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';

const [who, opts, out] = process.argv.slice(2);
const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
const ctx = vm.createContext({ console, Math, Float32Array, Int32Array });
vm.runInContext(`${['sdf.js', 'sheet.js', `${who}.js`].map(read).join('\n')}\nglobalThis.RUN = (o) => { sd = 11; const k = new Sculpt(); ${who}(k, o); return k; };`, ctx);
const k = ctx.RUN(JSON.parse(opts));
const v = new Float32Array(k.v), i = new Int32Array(k.i);
if (v.some((x) => !Number.isFinite(x))) throw new Error('a point went missing');
writeFileSync(out, Buffer.concat([new Int32Array([v.length / 11, i.length]), v, i].map((a) => Buffer.from(a.buffer))));
