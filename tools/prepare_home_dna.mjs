// Run with the pinned development packages documented in home-card-graphics.md.
// The original master is an input only; this writes a card-scale derivative.
import { NodeIO } from '@gltf-transform/core';
import { dedup, flatten, join, prune, simplify, weld } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import { writeFile } from 'node:fs/promises';

const [source, destination] = process.argv.slice(2);
const io = new NodeIO();
const doc = await io.read(source);
await MeshoptSimplifier.ready;
const metrics = () => ({
    meshes: doc.getRoot().listMeshes().length,
    materials: doc.getRoot().listMaterials().length,
    vertices: doc.getRoot().listMeshes().reduce((sum, mesh) => sum + mesh.listPrimitives().reduce((n,p) => n + (p.getAttribute('POSITION')?.getCount() ?? 0), 0), 0),
});
const original = metrics();
doc.getRoot().listMaterials().forEach(material => {
    material.setMetallicFactor(Math.round(material.getMetallicFactor() * 20) / 20);
    material.setRoughnessFactor(Math.round(material.getRoughnessFactor() * 20) / 20);
});
doc.getRoot().listNodes().filter(node => /soft_glow_shell|true_3D_bar_alpha0/.test(node.getMesh()?.getName() ?? '')).forEach(node => node.dispose());
await doc.transform(dedup(), prune(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: .12, error: .001 }), flatten(), join(), dedup(), prune());
await io.write(destination, doc);
await writeFile(destination.replace(/\.glb$/, '.json'), JSON.stringify({ source: source.split('/').pop(), original, runtime: metrics(), simplificationError: .001, policy: 'Original master preserved. Invisible support bars and alpha glow shells omitted at card scale; PBR scalars rounded to .05. No runtime decoder extension required.' }, null, 2) + '\n');
console.log({ original, runtime: metrics() });
