// The shared list. Laptop and phone both read it here and send their changes here.
// The whole board is one small JSON file in a private Vercel Blob store. Each change is applied on top of
// the newest copy, and a save that collides with another device's save is simply retried.
import {get,put,BlobPreconditionFailedError} from '@vercel/blob';

const FILE='board.json',ORIGINS=[/^https:\/\/swayammozar\.github\.io$/,/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/];
const PATH=/^(businesses|items|meta)\/[A-Za-z0-9_-]{1,80}$/,MAX=500_000;

const cors=req=>{const o=req.headers.get('origin')||'';return ORIGINS.some(r=>r.test(o))?{'access-control-allow-origin':o,'access-control-allow-headers':'content-type,x-board-key','access-control-allow-methods':'GET,POST,OPTIONS','vary':'origin'}:{}};
const out=(req,body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json','cache-control':'no-store',...cors(req)}});
const allowed=req=>process.env.BOARD_KEY&&req.headers.get('x-board-key')===process.env.BOARD_KEY;

async function read(){
 try{const r=await get(FILE,{access:'private',useCache:false});if(!r||r.statusCode!==200)return{board:empty(),etag:null};
  return{board:JSON.parse(await new Response(r.stream).text()),etag:r.blob.etag?.replace(/^W\//,"")}}  // compressed reads come back as a weak tag; the store only matches the strong one
 catch(e){if(e?.name==='BlobNotFoundError'||/not.?found/i.test(e?.message))return{board:empty(),etag:null};throw e}}
const empty=()=>({rev:0,data:{businesses:{},items:{},meta:{}}});

function apply(board,ops){
 for(const o of ops){if(!o||!PATH.test(o.path)||!['set','update','delete'].includes(o.op))throw Object.assign(Error('bad op'),{status:400});
  const[c,id]=o.path.split('/'),col=board.data[c];
  if(o.op==='delete')delete col[id];
  else{if(!o.data||typeof o.data!=='object'||Array.isArray(o.data))throw Object.assign(Error('bad data'),{status:400});
   col[id]=o.op==='set'||!col[id]?{...o.data}:{...col[id],...o.data}}}
 board.rev++;board.at=new Date().toISOString();return board}

export function OPTIONS(req){return new Response(null,{status:204,headers:cors(req)})}

export async function GET(req){
 if(!allowed(req))return out(req,{error:'not allowed'},401);
 const{board}=await read();return out(req,board)}

export async function POST(req){
 if(!allowed(req))return out(req,{error:'not allowed'},401);
 const text=await req.text();if(text.length>MAX)return out(req,{error:'too big'},413);
 let ops;try{ops=JSON.parse(text).ops}catch{return out(req,{error:'bad json'},400)}
 if(!Array.isArray(ops)||!ops.length||ops.length>500)return out(req,{error:'no ops'},400);
 for(let tries=0;tries<10;tries++){if(tries)await new Promise(r=>setTimeout(r,60+Math.random()*120*tries));
  const{board,etag}=await read();
  try{apply(board,ops)}catch(e){return out(req,{error:e.message},e.status||400)}
  const body=JSON.stringify(board);if(body.length>MAX)return out(req,{error:'board too big'},413);
  const day=board.at.slice(0,10),backup=board.backupDay!==day;board.backupDay=day;
  try{
   await put(FILE,JSON.stringify(board),{access:'private',allowOverwrite:true,addRandomSuffix:false,contentType:'application/json',...(etag?{ifMatch:etag}:{})});
   if(backup)await put(`backups/${day}.json`,body,{access:'private',allowOverwrite:true,addRandomSuffix:false,contentType:'application/json'}).catch(()=>{});
   return out(req,board)}
  catch(e){if(e instanceof BlobPreconditionFailedError||e?.name==='BlobPreconditionFailedError'||e?.status===412||/precondition/i.test(e?.message))continue;throw e}}
 return out(req,{error:'busy, try again'},409)}
