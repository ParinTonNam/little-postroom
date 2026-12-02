import {createHash} from 'node:crypto';
import {readFile,mkdir,writeFile,copyFile} from 'node:fs/promises';
const read=name=>readFile(new URL(name,import.meta.url),'utf8');
const [template,style,client,hero,cat,api]=await Promise.all(['src/page.html','src/style.css','src/client.js','src/hero.svg','src/cat.svg','src/service.mjs'].map(read));
const asset=async name=>'data:image/'+name.split('.').pop()+';base64,'+(await readFile(new URL('src/'+name,import.meta.url))).toString('base64');
const [kim,front,back,flap,pocket,lining,inside,address,reader,readerStyle,readerLogic]=await Promise.all([
  asset('kim.png'),asset('envelope-front.png'),asset('envelope-back.png'),asset('envelope-flap.png'),
  asset('envelope-pocket.png'),asset('envelope-lining.webp'),asset('flap-inside.webp'),asset('address-paper.webp'),
  read('src/reader.html'),read('src/reader.css'),read('src/reader.js')
]);
const js=client.replace('"@@CAT@@"',()=>JSON.stringify(cat)).replace('"@@KIM@@"',()=>JSON.stringify(kim)).replace('/*READER*/',()=>readerLogic);
let mail=reader.replace('@@FRONT@@',()=>front).replace('@@BACK@@',()=>back).replace('@@POCKET@@',()=>pocket);
for(const pose of ['flex','punch','nap','orange']){
  const sticker=await asset('cat-'+pose+'.webp');
  mail=mail.replace('@@'+pose.toUpperCase()+'@@',()=>sticker);
}
const weights=[['Regular',400],['Medium',500],['SemiBold',600],['Bold',700]];
const fontFaces=await Promise.all(weights.map(async ([name,weight])=>{
  const bytes=await readFile(new URL('src/Kanit-'+name+'.ttf',import.meta.url));
  return "@font-face{font-family:Kanit;unicode-range:U+0E00-0E7F;font-style:normal;font-weight:"+weight+";src:url(data:font/ttf;base64,"+bytes.toString('base64')+") format('truetype')}";
}));
const license=await read('src/Kanit-OFL.txt');
const css="/* "+license+" */\n"+fontFaces.join("\n")+style+'\n'+readerStyle.replace('@@FLAP@@',()=>flap).replace('@@INSIDE@@',()=>inside)
  .replace('@@LINING@@',()=>lining).replace('@@ADDRESS@@',()=>address);
const page=template.replace('@@READER@@',()=>mail).replace('/*STYLE*/',()=>css).replace('/*SCRIPT*/',()=>js).replace('@@HERO@@',()=>hero);
await mkdir('dist/server',{recursive:true});await mkdir('dist/.openai',{recursive:true});
await copyFile('.openai/hosting.json','dist/.openai/hosting.json');
const pageHeaders={
  "Content-Type":"text/html; charset=utf-8",
  "Cache-Control":"no-cache",
  "Referrer-Policy":"no-referrer",
  "X-Content-Type-Options":"nosniff",
  "X-Frame-Options":"DENY",
  "Permissions-Policy":"camera=(), microphone=(), geolocation=(), interest-cohort=()",
  "Content-Security-Policy":"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data: blob:; font-src data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
};
const worker=api+`
const page=${JSON.stringify(page)};
const pageHeaders=${JSON.stringify(pageHeaders)};
const pageTag=${JSON.stringify('"'+createHash('sha256').update(page).digest('hex').slice(0,24)+'"')};
function secure(response,url){if(url.protocol==='https:')response.headers.set('Strict-Transport-Security','max-age=31536000');return response}
export default {async fetch(request,env){
  const url=new URL(request.url);const path=url.pathname;
  if(path==="/healthz")return new Response("ok",{headers:{"Content-Type":"text/plain","Cache-Control":"no-store"}});
  if(path.startsWith("/api/")){
    try{return secure(await handleApi(request,env.BUCKET),url)}
    catch(error){console.error(error);return json({error:"บันทึกหรืออ่านการ์ดไม่สำเร็จ กรุณาลองอีกครั้ง"},503)}
  }
  if(path==="/"||/^\\/c\\/[a-f0-9]{32}\\/?$/.test(path)){
    if(!["GET","HEAD"].includes(request.method))return new Response("Method not allowed",{status:405,headers:{Allow:"GET, HEAD"}});
    const headers={...pageHeaders,ETag:pageTag};
    if(request.headers.get("If-None-Match")===pageTag)return secure(new Response(null,{status:304,headers}),url);
    return secure(new Response(request.method==="HEAD"?null:page,{headers}),url);
  }
  if(path==="/robots.txt")return new Response("User-agent: *\\nDisallow: /c/\\nDisallow: /api/\\n",{headers:{"Content-Type":"text/plain"}});
  return new Response("Not found",{status:404,headers:{"Content-Type":"text/plain; charset=utf-8"}});
}};
`;
await writeFile('dist/server/index.js',worker);
console.log('Built Little Postroom');
