// node pack.mjs (only when models or film change), then node build.mjs. Publish everything in out/ except reel.mp4.
import {build} from 'esbuild';import fs from 'node:fs';
await build({entryPoints:['src/main.js'],bundle:true,minify:true,format:'iife',target:'es2022',outfile:'out/app.js',legalComments:'none'});
fs.writeFileSync('out/index.html',fs.readFileSync('src/index.html','utf8').replace('/*CSS*/',()=>fs.readFileSync('src/style.css','utf8')));
console.log('app.js',(fs.statSync('out/app.js').size/1e3|0)+'KB');
