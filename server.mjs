// Little Postroom · Node.js server for local use and production hosting.
// Settings (all optional):
//   PORT / POSTROOM_PORT   port to listen on (default 4286)
//   POSTROOM_HOST          address to bind (default 127.0.0.1; use 0.0.0.0 on a server or in Docker)
//   POSTROOM_ORIGIN        public URL, e.g. https://cards.example.com (recommended in production)
//   POSTROOM_DATA          folder for saved cards (default .local/cards)
//   POSTROOM_TRUST_PROXY   "1" to read X-Forwarded-Proto/Host/For from a reverse proxy
//                          (auto-on when POSTROOM_HOST is 0.0.0.0)
//   POSTROOM_RATE_LIMIT    cards one visitor may create per 10 minutes (default 30)
import {createServer} from 'node:http';
import {mkdir,readFile,writeFile,readdir,rename} from 'node:fs/promises';
import {dirname,join,resolve} from 'node:path';
import {gzipSync} from 'node:zlib';
import worker from './dist/server/index.js';

const base=resolve(process.env.POSTROOM_DATA||'.local/cards');
const port=Number(process.env.POSTROOM_PORT||process.env.PORT||4286);
const host=process.env.POSTROOM_HOST||'127.0.0.1';
const publicOrigin=process.env.POSTROOM_ORIGIN?new URL(process.env.POSTROOM_ORIGIN).origin:'';
const trustProxy=process.env.POSTROOM_TRUST_PROXY?process.env.POSTROOM_TRUST_PROXY==='1':host!=='127.0.0.1'&&host!=='localhost';
const rateLimit=Number(process.env.POSTROOM_RATE_LIMIT||30);
const RATE_WINDOW=10*60*1000;

// File-backed stand-in for the Cloudflare R2 bucket API that src/service.mjs uses.
const inside=key=>{const file=resolve(base,key+'.json');if(!file.startsWith(base+'/')&&!file.startsWith(base+'\\'))throw Error('Bad key');return file};
const bucket={
  async put(key,data,options={}){
    const file=inside(key);await mkdir(dirname(file),{recursive:true});
    const temp=file+'.'+crypto.randomUUID()+'.tmp';
    await writeFile(temp,JSON.stringify({data,meta:options.customMetadata}));await rename(temp,file);
  },
  async get(key){
    try{const {data}=JSON.parse(await readFile(inside(key),'utf8'));return {json:async()=>JSON.parse(data)}}
    catch(e){if(e.code==='ENOENT')return null;throw e}
  },
  async list({prefix}){
    let names;
    try{names=await readdir(join(base,prefix))}catch(e){if(e.code==='ENOENT')return {objects:[],truncated:false};throw e}
    const objects=[];
    for(const name of names.filter(n=>n.endsWith('.json'))){
      try{objects.push({key:prefix+name.slice(0,-5),customMetadata:JSON.parse(await readFile(join(base,prefix,name),'utf8')).meta})}catch{}
    }
    return {objects,truncated:false};
  }
};

const zipped=new Map();
const hits=new Map();
function allowed(ip){
  const now=Date.now();
  const recent=(hits.get(ip)||[]).filter(t=>now-t<RATE_WINDOW);
  if(recent.length>=rateLimit){hits.set(ip,recent);return false}
  recent.push(now);hits.set(ip,recent);return true;
}
setInterval(()=>{const now=Date.now();for(const [ip,list] of hits)if(!list.some(t=>now-t<RATE_WINDOW))hits.delete(ip)},RATE_WINDOW).unref();

const first=value=>String(value||'').split(',')[0].trim();
function originOf(req){
  if(publicOrigin)return publicOrigin;
  const proto=trustProxy&&first(req.headers['x-forwarded-proto'])||'http';
  const hostName=trustProxy&&first(req.headers['x-forwarded-host'])||req.headers.host||'localhost';
  return proto+'://'+hostName;
}
const clientIp=req=>trustProxy&&first(req.headers['x-forwarded-for'])||req.socket.remoteAddress||'unknown';

const server=createServer(async(req,res)=>{
  try{
    if(req.method==='POST'&&req.url.split('?')[0]==='/api/cards'&&!allowed(clientIp(req))){
      res.writeHead(429,{'Content-Type':'application/json; charset=utf-8','Retry-After':'600'});
      return res.end(JSON.stringify({error:'สร้างการ์ดถี่เกินไป กรุณารอสักครู่แล้วลองใหม่'}));
    }
    const args={method:req.method,headers:req.headers};
    if(!['GET','HEAD'].includes(req.method)){args.body=req;args.duplex='half'}
    const response=await worker.fetch(new Request(originOf(req)+req.url,args),{BUCKET:bucket});
    const headers={};
    response.headers.forEach((value,name)=>{headers[name]=value});
    const cookies=response.headers.getSetCookie?.();if(cookies?.length)headers['set-cookie']=cookies;
    let body=Buffer.from(await response.arrayBuffer());
    const type=headers['content-type']||'';
    if(body.length>1024&&/gzip/.test(req.headers['accept-encoding']||'')&&/text|json|javascript/.test(type)){
      const tag=headers['etag'];
      if(tag&&zipped.has(tag))body=zipped.get(tag);else{body=gzipSync(body);if(tag)zipped.set(tag,body)}
     headers['content-encoding']='gzip';headers['vary']='Accept-Encoding';
    }
    headers['content-length']=body.length;
    res.writeHead(response.status,headers);
    res.end(req.method==='HEAD'?undefined:body);
  }catch(error){
    console.error(new Date().toISOString(),req.method,req.url,error);
    if(!res.headersSent)res.writeHead(500,{'Content-Type':'text/plain; charset=utf-8'});
    res.end('Request failed');
  }
});
server.headersTimeout=20000;
server.requestTimeout=60000;

await mkdir(base,{recursive:true});
server.listen(port,host,()=>{
  console.log('Little Postroom is running');
  console.log('  open:  '+(publicOrigin||'http://'+(host==='0.0.0.0'?'localhost':host)+':'+server.address().port));
  console.log('  data:  '+base);
});
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{console.log('Stopping…');server.close(()=>process.exit(0));setTimeout(()=>process.exit(0),5000).unref()});
