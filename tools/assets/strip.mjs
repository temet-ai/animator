#!/usr/bin/env node
// Shrink a rigged glTF for the web: keep only the clips you use, then dedup, prune, weld, reorder,
// quantize and meshopt-compress. Load the result with GLTFLoader plus setMeshoptDecoder(MeshoptDecoder).
//   node tools/assets/strip.mjs in.glb out.glb [--keep 'Walk$|Clapping$|Jump$']
// Quaternius characters drop from about 2 MB to about 200 KB with three clips.
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { prune, dedup, weld, reorder, quantize, meshopt } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";
import fs from "node:fs";
import { parseArgs } from "node:util";

const { values, positionals: [inp, out] } = parseArgs({ allowPositionals: true, options: { keep: { type: "string" } } });
if (!inp || !out) { console.error("usage: strip.mjs in.glb out.glb [--keep REGEX]"); process.exit(1); }
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const doc = await io.read(inp);
const anims = doc.getRoot().listAnimations();
console.log("clips in", anims.map((a) => a.getName()).join(", "));
if (values.keep) { const re = new RegExp(values.keep); for (const a of anims) if (!re.test(a.getName())) a.dispose(); }
console.log("kept", doc.getRoot().listAnimations().map((a) => a.getName()).join(", "));
// keepLeaves: the skeleton's end bones (toes, finger tips) have no mesh but the rig needs them
await doc.transform(dedup(), prune({ keepLeaves: true }), weld(), reorder({ encoder: MeshoptEncoder }), quantize(), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
await io.write(out, doc);
const r = doc.getRoot();
console.log(`${out}: ${(fs.statSync(inp).size / 1024).toFixed(0)} KB -> ${(fs.statSync(out).size / 1024).toFixed(0)} KB, skins ${r.listSkins().length}, joints ${r.listSkins()[0]?.listJoints().length ?? 0}`);
