'use strict';
const kimArt="@@KIM@@";
const art="@@CAT@@";
const $=id=>document.getElementById(id);
const sample={name:'ชื่อเพื่อน',message:'ยินดีด้วยนะ เก่งมาก ๆ เลย!',image:''};
const icon=(id)=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
let chosen='',imageVersion=0,reading=null,records=[],sampleMode=false,shareId='',requestId='',busy=false,toastTimer;
const cardFontsReady=Promise.allSettled([500,600,700].map(weight=>
  document.fonts.load(weight+' 1em Kanit','ยินดีด้วยนะ')
));
function setCardText(node,value){
  const fragment=document.createDocumentFragment();
  for(const run of value.match(/[\u0e00-\u0e7f]+|[^\u0e00-\u0e7f]+/gu)||[]){
    if(/[\u0e00-\u0e7f]/u.test(run)){
      const thai=document.createElement('span');
      thai.lang='th';thai.className='thai-run';thai.textContent=run;
      fragment.append(thai);
    }else fragment.append(run);
  }
  node.replaceChildren(fragment);
}
function notice(msg){$('toast').textContent=msg;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,2600)}
// Draw the foil at a fixed design scale so the printed PNG matches the live card.
function paintFoil(ctx,x,y,size,height=size){
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(size/1000,height/1000);
  ctx.beginPath();
  ctx.rect(0,0,1000,1000);
  ctx.clip();
  const sheen=ctx.createLinearGradient(0,280,830,700);
  for(const [offset,color] of [[0,'#75daef37'],[.11,'#e8bafb42'],[.21,'#ffeaaf31'],[.33,'#ffffff00'],[.62,'#ffffff00'],[.8,'#87e9e835'],[.9,'#dba7ee48'],[1,'#fff1bb3d']])sheen.addColorStop(offset,color);
  ctx.fillStyle=sheen;
  ctx.fillRect(0,0,1000,1000);

  ctx.restore();
}
// The picture frame takes the picture's own shape, kept within sensible limits.
function cardRatio(ratio){return Math.min(1.6,Math.max(.62,ratio||1))}
function setCardShape(area,ratio){
  const r=cardRatio(ratio);
  area.style.aspectRatio=String(r);
  area.parentElement.style.setProperty('--ar',r);
  if(area.id==='letterImage')area.closest('#stage')?.style.setProperty('--ar',r);
}
function makeImage(area,src){
  area.classList.toggle('kim-art',src===kimArt);
  area.replaceChildren();
  if(src){
    const img=new Image();
    img.alt='รูปที่คนส่งเลือกให้';img.src=src;area.append(img);
    const fit=()=>{if(img.naturalWidth&&img.naturalHeight)setCardShape(area,img.naturalWidth/img.naturalHeight)};
    if(img.complete)fit();else img.addEventListener('load',fit,{once:true});
  }else{area.innerHTML=art;setCardShape(area,1)}
  const foil=document.createElement('canvas');
  foil.className='foil-print';foil.setAttribute('aria-hidden','true');
  foil.width=foil.height=800;
  paintFoil(foil.getContext('2d'),0,0,foil.width);
  const sweep=document.createElement('span');
  sweep.className='foil-sweep';sweep.setAttribute('aria-hidden','true');
  area.append(foil,sweep);
}
function draft(){return {name:$('who').value.trim()||sample.name,message:$('message').value.trim()||sample.message,image:chosen,artwork:chosen?'':'kim'}}
function update(){const c=draft();writeAddress($('deskAddress'),c.name);setCardText($('previewTo'),'ถึง '+c.name);setCardText($('previewMsg'),c.message);$('charCount').textContent=$('message').value.length+' / 500'}
function openImage(src){return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error('เปิดไฟล์รูปนี้ไม่ได้'));img.src=src})}
async function selectImage(file){if(!file)return;const v=++imageVersion;const url=URL.createObjectURL(file);$('formError').textContent='';$('save').disabled=true;
 try{if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12*1024*1024)throw Error('กรุณาเลือก JPG, PNG หรือ WEBP ขนาดไม่เกิน 12 MB');
 const img=await openImage(url);const scale=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#fffaf0';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);const encoded=canvas.toDataURL('image/jpeg',.86);if(v!==imageVersion)return;chosen=encoded;requestId='';$('fileTitle').textContent=file.name;$('fileHint').textContent='คลิกเพื่อเปลี่ยนรูป';$('clearPhoto').hidden=false;makeImage($('previewImage'),chosen);previewFace(false)
 }catch(e){if(v===imageVersion)$('formError').textContent=e.message}finally{URL.revokeObjectURL(url);if(v===imageVersion){$('save').disabled=busy;$('file').value=''}}}
async function api(path,options){const res=await fetch(path,options);const data=await res.json().catch(()=>({error:'เชื่อมต่อห้องเขียนการ์ดไม่ได้'}));if(!res.ok)throw Error(data.error||'เกิดข้อผิดพลาด กรุณาลองใหม่');return data}
let deskLoaded;
async function loadDesk(){records=await api('/api/desk');$('navCount').textContent=records.length;renderBox()}
function labelButton(text,cls,action,svg){const b=document.createElement('button');b.className='button '+cls;if(svg)b.innerHTML=icon(svg);b.append(document.createTextNode(text));b.onclick=action;return b}
function renderBox(){const num=new Set(records.map(x=>x.name.trim().normalize().toLowerCase())).size;$('total').textContent='พร้อมส่ง '+records.length+' ใบ · ผู้รับ '+num+' คน';const area=$('cards');area.replaceChildren();if(!records.length){const el=document.createElement('div');el.className='empty';el.textContent='ยังไม่มีการ์ดในกล่องของคุณ';el.append(document.createElement('br'),labelButton('เขียนการ์ดใบแรก','outline',()=>view('desk'),'pen'));area.append(el);return}
 for(const c of records){const row=document.createElement('div');row.className='row';const mark=document.createElement('div');mark.className='tile';mark.innerHTML=icon('mail');const info=document.createElement('div');info.className='detail';const name=document.createElement('strong');name.textContent='ถึง '+c.name;const meta=document.createElement('small');meta.textContent='พร้อมส่ง · '+new Date(c.date).toLocaleDateString('th-TH',{day:'numeric',month:'short',year:'numeric'});info.append(name,meta);const actions=document.createElement('div');actions.className='actions';const open=document.createElement('a');open.className='button outline';open.href=link(c.id);open.textContent='เปิดการ์ด';actions.append(open,labelButton('คัดลอกลิงก์','outline',()=>copyLink(c.id),'copyGlyph'));row.append(mark,info,actions);area.append(row)}}
function view(which){cleanScene();document.body.classList.remove('reader-mode');$('reader').hidden=true;$('workspace').hidden=false;const box=which==='box';$('box').hidden=!box;$('desk').hidden=box;$('deskNav').classList.toggle('on',!box);$('boxNav').classList.toggle('on',box);if(box){renderBox();loadDesk().catch(e=>{$('total').textContent=e.message})}window.scrollTo({top:0})}
const link=id=>new URL('/c/'+id,location.origin).href;
async function copyLink(id){try{if(!navigator.clipboard)throw Error();await navigator.clipboard.writeText(link(id));notice('คัดลอกลิงก์แล้ว ส่งให้เพื่อนได้เลย')}catch{showSaved(id);$('shareUrl').select();notice('เลือกลิงก์แล้ว กดคัดลอกจากช่องลิงก์ได้เลย')}}
function showSaved(id){shareId=id;$('shareUrl').value=link(id);const entry=records.find(c=>c.id===id);$('savedName').textContent=entry?'ส่งซองนี้ให้ '+entry.name:'ส่งลิงก์นี้ให้เพื่อนเพื่อเปิดซอง';if(!$('saved').open)$('saved').showModal()}
/*READER*/
// Save only the picture the sender attached (or the built-in drawing), at its original size.
function dataUrlBlob(url){
  const m=/^data:([^;,]+);base64,(.*)$/s.exec(url);
  if(!m)return null;
  const bin=atob(m[2]);const bytes=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
  return new Blob([bytes],{type:m[1]});
}
$('download').onclick=async()=>{if(!reading)return;const c=reading;$('download').disabled=true;try{
let src=c.image||(c.artwork==='kim'?kimArt:'');
let blob=src?dataUrlBlob(src):null;
if(!blob){
  const img=await openImage(src||'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(art));
  const cv=document.createElement('canvas');
  cv.width=img.naturalWidth||1200;cv.height=img.naturalHeight||1200;
  cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);
  blob=await new Promise(resolve=>cv.toBlob(resolve,'image/png'));
}
if(!blob)throw Error();
const ext={'image/jpeg':'jpg','image/webp':'webp'}[blob.type]||'png';
const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='Little-Postroom-'+c.name.replace(/[^\p{L}\p{M}\p{N} _-]/gu,'').slice(0,48)+'.'+ext;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);notice('บันทึกรูปแล้ว')}catch{$('readerError').textContent='ดาวน์โหลดไม่สำเร็จ กรุณาลองอีกครั้ง'}finally{$('download').disabled=false}};
$('form').onsubmit=async e=>{e.preventDefault();if(busy)return;if(!$('who').value.trim()||!$('message').value.trim()){$('formError').textContent='กรุณาใส่ชื่อเพื่อนและข้อความก่อนสร้างลิงก์';return}busy=true;$('save').disabled=true;$('formError').textContent='';try{await deskLoaded;if(!requestId)requestId=crypto.randomUUID().replaceAll('-','');const c=draft();const saved=await api('/api/cards',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...c,requestId})});records=[saved,...records.filter(x=>x.id!==saved.id)];$('navCount').textContent=records.length;renderBox();showSaved(saved.id);$('form').reset();clearImage();update();requestId=''}catch(e){$('formError').textContent=e.message;deskLoaded=loadDesk().catch(()=>{})}finally{busy=false;$('save').disabled=false}};
function clearImage(){imageVersion++;chosen='';requestId='';$('fileTitle').textContent='คลิกเลือกรูป หรือลากรูปมาวาง';$('fileHint').textContent='JPG, PNG หรือ WEBP · สูงสุด 12 MB';$('clearPhoto').hidden=true;makeImage($('previewImage'),kimArt)}
$('clearPhoto').onclick=clearImage;$('file').onchange=e=>selectImage(e.target.files[0]);$('drop').ondragover=e=>{e.preventDefault();$('drop').classList.add('over')};$('drop').ondragleave=()=>$('drop').classList.remove('over');$('drop').ondrop=e=>{e.preventDefault();$('drop').classList.remove('over');selectImage(e.dataTransfer.files[0])};
$('who').oninput=$('message').oninput=()=>{requestId='';update()};$('try').onclick=()=>{sampleMode=true;reader(draft())};$('back').onclick=()=>{sampleMode=false;view('desk')};$('deskNav').onclick=$('newCard').onclick=()=>view('desk');$('boxNav').onclick=()=>view('box');document.querySelector('.brand').onclick=e=>{e.preventDefault();if(!document.body.classList.contains('reader-mode'))view('desk')};$('done').onclick=()=>{$('saved').close();view('box')};$('copy').onclick=()=>copyLink(shareId);
const cardId=location.pathname.match(/^\/c\/([a-f0-9]{32})\/?$/)?.[1];
if(cardId){readerShell();$('readerError').textContent='กำลังรับซองจดหมาย…';api('/api/cards/'+cardId).then(reader).catch(e=>$('readerError').textContent=e.message)}else{makeImage($('previewImage'),kimArt);update();deskLoaded=loadDesk().catch(e=>{$('formError').textContent=e.message})}

