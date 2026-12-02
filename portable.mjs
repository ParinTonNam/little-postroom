import {readFile,writeFile,mkdir} from 'node:fs/promises';
import worker from './dist/server/index.js';
const template=await(await worker.fetch(new Request('https://example.test/'),{})).text();
const newApi=await readFile('src/portable.js','utf8');
let page=template.replace('async function api(path,options)', 'async function unusedRemoteApi(path,options)').replace('let deskLoaded;',()=>newApi+'\nlet deskLoaded;');
page=page.replace('สร้างลิงก์การ์ด</button>','เก็บการ์ดเข้ากล่อง</button>').replace('ลิงก์สำหรับคนรับ</label>','ไฟล์ซองจดหมายสำหรับคนรับ</label>').replace('คัดลอกลิงก์</button>','ดาวน์โหลดซองจดหมาย</button>').replace("labelButton('คัดลอกลิงก์','outline',()=>copyLink(c.id),'copyGlyph')","labelButton('โหลดไฟล์ซอง','outline',()=>exportLetter(c.id),'down')").replace('open.href=link(c.id);','open.href="#";open.onclick=async e=>{e.preventDefault();sampleMode=true;reader(await api("/api/cards/"+c.id))};').replace("$('shareUrl').value=link(id);","$('shareUrl').value='Little-Postroom-letter.html';").replace("$('copy').onclick=()=>copyLink(shareId);","$('copy').onclick=()=>exportLetter(shareId);").replace("const cardId=location.pathname.match", "const cardId=location.pathname.match").replace('if(cardId){readerShell();','if(window.postroomGift){reader(window.postroomGift)}else if(cardId){readerShell();');
await mkdir('outputs',{recursive:true});await writeFile('outputs/Little-Postroom.html',page);


const gift={name:'KIM',message:'ยินดีด้วยนะ Kim!',image:'',artwork:'kim'};
const kimLetter=page.replace('<head>',()=>'<head><script>window.postroomGift='+JSON.stringify(gift)+';</script>').replace('<body>','<body class="reader-mode">');
await writeFile('outputs/For-Kim.html',kimLetter);
