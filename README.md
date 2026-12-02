# Little Postroom

เว็บส่งการ์ดให้เพื่อน พร้อมภาพ Kim ซองจดหมาย แมวกล้ามสี่ท่า เอฟเฟกต์ฟอยล์ และฟอนต์ Kanit ภาษาไทย ภาพและฟอนต์อยู่ในชุดนี้ครบ ไม่ต้องติดตั้งแพ็กเกจเพิ่ม (ใช้แค่ Node.js 20.19 ขึ้นไป)

---

## 🚀 เปิดใช้งานจริงบนอินเทอร์เน็ต (เลือก 1 ทาง)

ทุกทางจะได้ลิงก์ `https://…/c/<รหัส>` ที่ส่งให้เพื่อนเปิดจากมือถือหรือเครื่องไหนก็ได้

### ทาง A · Cloudflare Workers + R2 (ฟรี แนะนำ)

ไม่ต้องดูแลเซิร์ฟเวอร์ การ์ดเก็บใน R2 (ฟรี 10 GB)

1. สมัครบัญชี https://dash.cloudflare.com แล้วเปิดใช้ R2 (เมนู R2 › Purchase/Enable — แพ็กเกจฟรี แต่ Cloudflare ขอผูกบัตรก่อน)
2. เปิด Terminal ในโฟลเดอร์นี้ แล้วรัน

   ```bash
   npx wrangler login
   npx wrangler r2 bucket create little-postroom-cards
   npx wrangler deploy
   ```
3. Wrangler จะแสดง URL เช่น `https://little-postroom.<ชื่อบัญชี>.workers.dev` เปิดแล้วใช้งานได้ทันที
4. (ไม่บังคับ) ผูกโดเมนของตัวเองได้ที่ Workers › little-postroom › Settings › Domains & Routes
5. (แนะนำ) กันสแปม: Security › WAF › Rate limiting rules จำกัด `POST /api/cards` เช่น 30 ครั้ง / 10 นาที / IP

อัปเดตเว็บครั้งต่อไป: แก้ไฟล์ใน `src/` แล้วรัน `npx wrangler deploy` อีกครั้ง การ์ดเดิมยังอยู่

### ทาง B · Render.com (คลิกไม่กี่ครั้ง)

1. อัปโหลดโฟลเดอร์นี้ขึ้น GitHub
2. ใน Render เลือก **New › Blueprint** แล้วเลือก repo — ระบบอ่าน `render.yaml` และสร้างเว็บพร้อมดิสก์เก็บการ์ดให้เอง (ดิสก์ถาวรต้องใช้แพ็กเกจ Starter ขึ้นไป)
3. ถ้าผูกโดเมนเอง ให้ตั้งตัวแปร `POSTROOM_ORIGIN=https://โดเมนของคุณ`

### ทาง C · VPS / เครื่องตัวเองด้วย Docker

```bash
docker build -t little-postroom .
docker run -d --name postroom --restart unless-stopped \
  -p 8080:8080 -v postroom-data:/data \
  -e POSTROOM_ORIGIN=https://cards.example.com \
  little-postroom
```

วาง Nginx / Caddy / Cloudflare Tunnel ไว้ข้างหน้าเพื่อให้ได้ HTTPS แล้วชี้มาที่พอร์ต 8080 การ์ดทั้งหมดอยู่ใน volume `postroom-data` — สำรองโฟลเดอร์นี้เป็นระยะ

ไม่ใช้ Docker ก็ได้: `POSTROOM_HOST=0.0.0.0 PORT=8080 npm start` (ใช้ pm2 หรือ systemd คุมให้รันตลอด)

### ตัวแปรที่ตั้งได้ (โหมด Node / Docker)

| ตัวแปร | ค่าเริ่มต้น | ใช้ทำอะไร |
|---|---|---|
| `PORT` หรือ `POSTROOM_PORT` | 4286 | พอร์ตของเว็บ |
| `POSTROOM_HOST` | 127.0.0.1 | ตั้งเป็น `0.0.0.0` เมื่อรันบนเซิร์ฟเวอร์ |
| `POSTROOM_ORIGIN` | (อ่านจาก proxy) | URL สาธารณะ เช่น `https://cards.example.com` |
| `POSTROOM_DATA` | `.local/cards` | โฟลเดอร์เก็บการ์ด ต้องเป็นดิสก์ถาวร |
| `POSTROOM_TRUST_PROXY` | เปิดเองเมื่อ host ไม่ใช่ 127.0.0.1 | อ่าน `X-Forwarded-*` จาก reverse proxy |
| `POSTROOM_RATE_LIMIT` | 30 | จำนวนการ์ดที่สร้างได้ต่อ IP ต่อ 10 นาที |

ตรวจสถานะเว็บได้ที่ `/healthz` (ตอบ `ok`)

---

## 💻 เปิดบนเครื่องตัวเอง (Windows)

1. คลิกขวาที่ ZIP เลือก Extract All แล้วเข้าโฟลเดอร์ที่แตกไฟล์
2. ดับเบิลคลิก **START.cmd**
3. ถ้ามี Node.js 20.19 ขึ้นไป ให้เปิด http://127.0.0.1:4286 ปล่อยหน้าต่างไว้ขณะใช้งาน กด Ctrl+C เพื่อหยุด
4. ถ้าเครื่องยังไม่มี Node.js ตัวเปิดจะเปิดหน้าเขียนการ์ดแบบออฟไลน์ให้อัตโนมัติ

ลิงก์ 127.0.0.1 เปิดได้เฉพาะเครื่องที่รันอยู่ ถ้าจะส่งให้เพื่อนต้องใช้วิธี "เปิดใช้งานจริง" ด้านบน

## ✉️ ส่งการ์ดแบบออฟไลน์ (ไม่ต้องมีเซิร์ฟเวอร์)

เปิด **outputs/Little-Postroom.html** ใน Chrome หรือ Edge ใส่ชื่อผู้รับ ข้อความ และเลือกรูป กด **เก็บการ์ดเข้ากล่อง** แล้วกด **ดาวน์โหลดซองจดหมาย** ส่งไฟล์ HTML ที่ได้ให้เพื่อนเปิดในเบราว์เซอร์ เปิด **outputs/For-Kim.html** เพื่อลองซองตัวอย่าง

---

## 🛠 แก้ซอร์สโค้ด

- **npm start** สร้างเว็บจากซอร์สแล้วเปิดเซิร์ฟเวอร์
- **npm run build** สร้าง `dist/` และไฟล์ออฟไลน์ใน `outputs/` ใหม่
- **npm run deploy:cloudflare** build แล้วอัปขึ้น Cloudflare
- **src/page.html, style.css, client.js** หน้าเขียนการ์ด กล่องการ์ด และดาวน์โหลด PNG
- **src/reader.html, reader.css, reader.js** หน้าผู้รับ การเปิดซอง แมว และการลากเอียงการ์ด
- **src/service.mjs** API บันทึก/อ่านการ์ด (ใช้ร่วมกันทั้ง Cloudflare และ Node)
- **build.mjs** รวมทุกอย่างเป็น `dist/server/index.js` พร้อม security headers
- **server.mjs** เซิร์ฟเวอร์ Node สำหรับใช้งานจริง (บีบอัด gzip, ETag, จำกัดการสร้างการ์ดต่อ IP, /healthz, รองรับ reverse proxy)
- **src/portable.js, portable.mjs** โหมดออฟไลน์และการสร้างซอง HTML

### เรื่องที่ควรรู้

- กล่องการ์ดของผู้ส่งผูกกับคุกกี้ในเบราว์เซอร์ ถ้าล้างคุกกี้หรือเปลี่ยนเครื่อง กล่องจะว่าง แต่ลิงก์การ์ดที่ส่งไปแล้วยังเปิดได้ตามปกติ
- ใครมีลิงก์ `/c/…` ก็เปิดการ์ดได้ (รหัสสุ่ม 128 บิต เดาไม่ได้) อย่าใส่ข้อมูลลับในการ์ด
