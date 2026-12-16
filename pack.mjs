// Packs models, film frames and the reel into plain .js files, so the page can use them anywhere.
import fs from 'node:fs';import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {MeshoptDecoder} from 'meshoptimizer';import {dequantize} from '@gltf-transform/functions';
const b64=b=>Buffer.from(b).toString('base64'),R='..';
await MeshoptDecoder.ready;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
const d=await io.read(R+'/jack-solves-box/public/box/jack.glb');
d.getRoot().listExtensionsUsed().forEach(e=>/meshopt/.test(e.extensionName)&&e.dispose());
const jack=await io.writeBinary(d);
fs.writeFileSync('out/a-jack.js',`(window.A??={}).jack="${b64(jack)}";`);
const f=(dir,i)=>b64(fs.readFileSync(`${R}/just-crabs-site/public/film/${dir}/${String(i).padStart(3,'0')}.webp`));
fs.writeFileSync('out/a-crab.js',`(window.A??={}).crabStill=${JSON.stringify({0:f('d',0),138:f('d',138)})};`);
const fr={};for(let i=0;i<=138;i+=2)fr[i]=f('m',i);
fs.writeFileSync('out/a-film.js',`(window.A??={}).crab=${JSON.stringify(fr)};`);
fs.writeFileSync('out/a-reel.js',`(window.A??={}).reel="${b64(fs.readFileSync('out/reel.mp4'))}";`);
for(const n of fs.readdirSync('out'))console.log(n,(fs.statSync('out/'+n).size/1e6).toFixed(2)+'MB');
