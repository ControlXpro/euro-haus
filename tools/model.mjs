import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, prune, weld, simplify, textureCompress, meshopt, dequantize } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';import sharp from 'sharp';import fs from 'fs';
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready,MeshoptSimplifier.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const d=await io.read('assets-src/CarConcept.glb');const r=d.getRoot();
r.listTextures()[3].setImage(fs.readFileSync('assets-src/plate.png')).setMimeType('image/png').setName('plate');
r.listTextures()[10].setImage(fs.readFileSync('assets-src/tyre_c.png')).setMimeType('image/png');r.listTextures()[11].setImage(fs.readFileSync('assets-src/tyre_n.png')).setMimeType('image/png');
for(const m of r.listMeshes())for(const p of m.listPrimitives())p.setExtension('KHR_materials_variants',null);
for(const e of r.listExtensionsUsed())if(e.extensionName==='KHR_materials_variants')e.dispose();
r.listMaterials().forEach((m,i)=>{if(!m.getName())m.setName('Trim');m.setName(m.getName().replace(' Carmine',''))});
let k=0;const tidy=(n)=>{if(!n.getName())n.setName('Tyre'+(k++));n.listChildren().forEach(tidy)};r.getDefaultScene().listChildren().forEach(tidy);
await d.transform(prune(),dedup(),weld());
// the wipers alone are 24k triangles; interior is barely seen
const heavy=/Wipers|SeatsFrame|InteriorCage|InteriorPillar/;
for(const n of r.listNodes())if(heavy.test(n.getName())&&n.getMesh())for(const p of n.getMesh().listPrimitives()){const {simplifyPrimitive}=await import('@gltf-transform/functions');simplifyPrimitive(p,{simplifier:MeshoptSimplifier,ratio:/Wipers/.test(n.getName())?.12:.5,error:.01})}
await d.transform(prune(),textureCompress({encoder:sharp,targetFormat:'webp',resize:[1024,1024],quality:82}),meshopt({encoder:MeshoptEncoder,level:'medium'}));
await io.write('public/models/car.glb',d);
let t=0;for(const m of r.listMeshes())for(const p of m.listPrimitives())t+=p.getIndices().getCount()/3;console.log('tris',t|0,'MB',(fs.statSync('public/models/car.glb').size/1e6).toFixed(2));
