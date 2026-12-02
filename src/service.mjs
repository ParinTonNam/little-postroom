const json = (data, status = 200, extra = {}) => Response.json(data, {status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...extra}});
const idPattern = /^[a-f0-9]{32}$/;
const fresh = () => crypto.randomUUID().replaceAll('-','');
async function hash(value){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));return Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('')}
export async function handleApi(request, bucket) {
  const {pathname,origin,protocol}=new URL(request.url);
  if(!bucket)return json({error:'พื้นที่เก็บการ์ดยังไม่พร้อม กรุณาลองอีกครั้ง'},503);
  const cookie=request.headers.get('Cookie')?.match(/(?:^|;\s*)postroom=([a-f0-9]{32})(?:;|$)/)?.[1];
  if(pathname==='/api/desk' && request.method==='GET'){
    const identity=cookie||fresh();
    const prefix='desks/'+await hash(identity)+'/';
    const cards=[];let cursor;
    do{const page=await bucket.list({prefix,cursor,include:['customMetadata']});for(const item of page.objects){if(item.customMetadata)cards.push({id:item.key.slice(prefix.length),name:decodeURIComponent(item.customMetadata.name),date:item.customMetadata.date})}cursor=page.truncated?page.cursor:undefined}while(cursor);
    return json(cards.sort((a,b)=>b.date.localeCompare(a.date)),200,cookie?{}:{'Set-Cookie':'postroom='+identity+'; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000'+(protocol==='https:'?'; Secure':'')});
  }
  if(pathname==='/api/cards' && request.method==='POST'){
    if(request.headers.get('Origin')!==origin)return json({error:'กรุณาสร้างการ์ดผ่านหน้าโต๊ะเขียนการ์ด'},403);
    if(!cookie)return json({error:'กรุณาอนุญาตคุกกี้แล้วโหลดหน้าใหม่'},401);
    const limit=3400000;
    if(Number(request.headers.get('Content-Length'))>limit)return json({error:'รูปภาพใหญ่เกินไป'},413);
    const reader=request.body?.getReader();if(!reader)return json({error:'ไม่พบข้อมูล'},400);
    let size=0;const chunks=[];
    for(;;){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>limit){await reader.cancel();return json({error:'รูปภาพใหญ่เกินไป'},413)}chunks.push(value)}
    let data;try{data=await new Response(new Blob(chunks)).json()}catch{return json({error:'อ่านข้อมูลการ์ดไม่ได้'},400)}
    const {name,message,image,requestId}=data||{};
    if(typeof name!=='string'||!name.trim()||name.length>60||typeof message!=='string'||!message.trim()||message.length>500||!idPattern.test(requestId)||typeof image!=='string'||(image && !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/=]+$/.test(image)))return json({error:'กรุณาตรวจชื่อ ข้อความ และไฟล์รูป'},400);
    const id=(await hash(cookie+'-'+requestId)).slice(0,32);
    const key='cards/'+id;
    const existing=await bucket.get(key);
    const card=existing?await existing.json():{name:name.trim(),message:message.trim(),image,artwork:data.artwork==="kim"?"kim":"",date:new Date().toISOString()};
    if(!existing)await bucket.put(key,JSON.stringify(card));
    await bucket.put('desks/'+await hash(cookie)+'/'+id,'',{customMetadata:{name:encodeURIComponent(card.name),date:card.date}});
    return json({id,name:card.name,date:card.date},201);
  }
  const id=pathname.split('/')[3];
  if(request.method==='GET' && pathname==='/api/cards/'+id && idPattern.test(id)){
    const card=await bucket.get('cards/'+id);return card?json(await card.json()):json({error:'ไม่พบการ์ดใบนี้ ลองขอลิงก์ใหม่จากคนส่งนะ'},404);
  }
  return json({error:'ไม่พบหน้าที่ต้องการ'},404);
}
