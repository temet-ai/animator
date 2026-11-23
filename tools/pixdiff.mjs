// node tools/pixdiff.mjs <dirA> <dirB> [--threshold 0.1]: pixelmatch every PNG name the two folders share.
// Prints name, differing pixels and total; exits 1 when any differ or a size mismatches.
import fs from "node:fs"; import path from "node:path"; import { PNG } from "pngjs"; import pixelmatch from "pixelmatch";
const [a, b] = process.argv.slice(2), thr = +(process.argv[process.argv.indexOf("--threshold") + 1] || 0);
let bad = 0;
for (const f of fs.readdirSync(a).filter((n) => n.endsWith(".png") && fs.existsSync(path.join(b, n))).sort()) {
  const A = PNG.sync.read(fs.readFileSync(path.join(a, f))), B = PNG.sync.read(fs.readFileSync(path.join(b, f)));
  if (A.width !== B.width || A.height !== B.height) { console.log(f, "SIZE MISMATCH"); bad++; continue; }
  const d = new PNG({ width: A.width, height: A.height }), n = pixelmatch(A.data, B.data, d.data, A.width, A.height, { threshold: thr });
  if (n) fs.writeFileSync(path.join(b, "diff-" + f), PNG.sync.write(d));
  console.log(f, n, "of", A.width * A.height, "pixels differ"); if (n) bad++;
}
process.exit(bad ? 1 : 0);
