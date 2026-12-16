// node pack.mjs (only when models, the crab film or the reel change), then node build.mjs.
// out/  is the copy that lives on claude.ai.  docs/ is the copy GitHub serves, with tasks.json and the phone icon.
import {build} from 'esbuild';import fs from 'node:fs';import {createHash} from 'node:crypto';
await build({entryPoints:['src/main.js'],bundle:true,minify:true,format:'iife',target:'es2022',outfile:'out/app.js',legalComments:'none'});
const html=fs.readFileSync('src/index.html','utf8').replace('/*CSS*/',()=>fs.readFileSync('src/style.css','utf8'));
fs.writeFileSync('out/index.html',html);
fs.mkdirSync('docs',{recursive:true});
for(const f of fs.readdirSync('out'))if(f.endsWith('.js'))fs.copyFileSync('out/'+f,'docs/'+f);
fs.copyFileSync('tasks.json','docs/tasks.json');
const hash=b=>createHash('sha1').update(b).digest('hex').slice(0,10),heavy=fs.readdirSync('out').filter(f=>/^a-.*\.js$/.test(f)).sort();
fs.writeFileSync('docs/sw.js',fs.readFileSync('src/sw.js','utf8').replace('/*HASH*/',hash(Buffer.concat(heavy.map(f=>fs.readFileSync('out/'+f))))));
const head=`<meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#FFB41F">
<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-180.png">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Businesses"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<style>`;
fs.writeFileSync('docs/index.html',html.replace('<html lang="en">','<html lang="en" data-own>').replace(/<meta name="claude:search".*\n/,'').replace('<style>',()=>head).replace('src="app.js"',`src="app.js?v=${hash(fs.readFileSync('out/app.js'))}"`));
fs.writeFileSync('docs/manifest.webmanifest',JSON.stringify({name:'My businesses',short_name:'Businesses',start_url:'./',scope:'./',display:'standalone',background_color:'#FFB41F',theme_color:'#FFB41F',icons:[192,512].map(s=>({src:`icon-${s}.png`,sizes:`${s}x${s}`,type:'image/png',purpose:'any maskable'}))},null,1));
fs.writeFileSync('docs/.nojekyll','');
console.log('app.js',(fs.statSync('out/app.js').size/1e3|0)+'KB');
