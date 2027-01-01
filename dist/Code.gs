// Sổ tay — file gộp tự động, đừng sửa tay. Nguồn: core/ và apps-script/
// Lõi bóc tách chi tiêu tiếng Việt: thuần, không mạng, không AI.
// Dùng chung cho Apps Script (copy vào Code.gs khi build) và web app.
var ViCore=(function(){
// Bộ nhóm gọn Logan chốt 11/12/2026: chỉ quản lý CHI, 9 nhóm. Không có thu, không có vay/nợ.
const CATS=[
 ['Ăn uống','#e8251a',0],['Di chuyển','#2f6fdd',0],['Gia đình','#8a5a2b',0],['Quan hệ & Quà','#d98a1e',0],['Mua sắm','#c4397a',0],
 ['Sức khỏe & Cá nhân','#1f9d6b',0],['Giải trí & Du lịch','#7b4fd6',0],['Hoá đơn & Công việc','#3a9bb5',0],['Others','#4b4f8a',0]];
const CAT=Object.fromEntries(CATS.map(([n,c,i])=>[n,{c,i,pos:false}]));
// nhóm cũ thuộc thu hoặc vay/nợ: không phải chi, bỏ khỏi sổ
const NOT_SPEND=new Set(['Lương','Thưởng','Thu nhập khác','Thu khác','Cho vay','Trả nợ','Rút tiền','Thu nợ','Đi vay','Thu lãi','Được tặng','Bán đồ']);
// tên nhóm cũ (bộ 18 nhóm và Money Lover) -> nhóm mới
const REMAP={'Vợ / Người yêu':'Gia đình','Bạn bè & Quan hệ':'Quan hệ & Quà','Quà tặng & Hiếu hỷ':'Quan hệ & Quà','Thời trang':'Mua sắm',
 'Sức khỏe':'Sức khỏe & Cá nhân','Chăm sóc cá nhân':'Sức khỏe & Cá nhân','Giải trí & Thể thao':'Giải trí & Du lịch','Du lịch':'Giải trí & Du lịch',
 'Hoá đơn & Liên lạc':'Hoá đơn & Công việc','Học tập & Phát triển':'Hoá đơn & Công việc','Công việc':'Hoá đơn & Công việc','Phí & Phạt':'Hoá đơn & Công việc',
 'Khác':'Others','Khác (chưa rõ)':'Others'};
// trả '' nếu là nhóm thu/vay (không phải chi)
const remap=c=>{c=String(c||'').trim();return CAT[c]?c:NOT_SPEND.has(c)?'':(REMAP[c]||'Others')};
// gộp nhóm Money Lover gốc
const ML={'Love':'Vợ / Người yêu','Bạn bè & Người yêu':'Vợ / Người yêu','Quần áo':'Thời trang','Giày dép':'Thời trang','Phụ kiện':'Thời trang','Đồ dùng cá nhân':'Mua sắm',
 'Thuốc':'Sức khỏe','Khám chữa bệnh':'Sức khỏe','Thể thao':'Giải trí & Thể thao','Giải trí':'Giải trí & Thể thao','Bạn bè':'Bạn bè & Quan hệ','Networking':'Bạn bè & Quan hệ',
 'Liên lạc':'Hoá đơn & Liên lạc','Hoá đơn điện thoại':'Hoá đơn & Liên lạc','Hoá đơn nước':'Hoá đơn & Liên lạc','Hoá đơn & Tiện ích':'Hoá đơn & Liên lạc',
 'Others':'Others','Các chi phí khác':'Others','Chi phí':'Others','Tang lễ':'Quà tặng & Hiếu hỷ','Cưới hỏi':'Quà tặng & Hiếu hỷ','Quà tặng & Quyên góp':'Quà tặng & Hiếu hỷ',
 'Đầu tư':'Học tập & Phát triển','Sách':'Học tập & Phát triển','Working Cost':'Công việc','Kinh doanh':'Công việc',
 'Thu lãi':'Thu nhập khác','Được tặng':'Thu nhập khác','Bán đồ':'Thu nhập khác'};
const MAP=Object.fromEntries(Object.entries(ML).map(([k,v])=>[k,remap(v)]));
// quy tắc mặc định, có dấu; gõ không dấu thì so bản bỏ dấu
const RULES={
 'Ăn uống':'nhà hàng,quán,ăn sáng,ăn trưa,ăn tối,ăn chiều,ăn đêm,ăn vặt,ăn,bún,phở,cơm,bánh mì,bánh,mì tôm,mì,cháo,lẩu,nướng,cafe,cà phê,cf,trà sữa,trà đá,nước,sinh tố,đồ ăn,đi chợ,siêu thị,trái cây,hoa quả,bia,nhậu,xôi,kem,bim bim,thịt,rau,happy friday,highlands,starbucks,circle k,winmart',
 'Di chuyển':'gửi xe,đổ xăng,xăng,grab,taxi,xe ôm,xe bus,xe buýt,vé xe,thay dầu,rửa xe,sửa xe,bơm xe,epass,phí đường,vé tàu,gojek,xanh sm,thuê xe,gửi ô tô',
 'Gia đình':'học phí con,mẹ,bố,bố mẹ,gia đình,con,tiền điện,tiền nhà,thuê nhà,ông bà,kitty',
 'Hoá đơn & Liên lạc':'điện,hoá đơn,hóa đơn,internet,wifi,tiền mạng,tiền nước,gas,netflix,spotify,icloud,google one,youtube premium',
 'Hoá đơn & Liên lạc ':'nạp thẻ,thẻ cào,vina,vinaphone,viettel,mobifone,vnm,cước điện thoại,sim,4g',
 'Thời trang':'áo,quần,giày,dép,tất,mũ,kính,nhẫn,túi,balo,dây lưng',
 'Phí & Phạt':'phạt,nộp phạt,phí,phạt đi muộn',
 'Mua sắm':'mua,shopee,lazada,tiki,túi,balo,kính,mũ,đồng hồ,bàn phím,chuột,tai nghe,ốp',
 'Giải trí & Thể thao':'game,phim,xem phim,karaoke,bida,bowling,poker,boardgame,cầu lông,concert,ulala',
 'Vợ / Người yêu':'vợ,người yêu,gấu,hẹn hò,valentine,kỷ niệm,quà vợ,hoa',
 'Bạn bè & Quan hệ':'bạn bè,bạn,party,sinh nhật bạn',
 'Bạn bè & Quan hệ ':'cơ quan,khao,đồng nghiệp,tân gia,đám cưới,cưới,chia tay,tiếp khách',
 'Quà tặng & Hiếu hỷ':'quà,lì xì,mừng,từ thiện,ủng hộ,phúng viếng,tip',
 'Sức khỏe':'thuốc,khám,bệnh viện,gym,bơi,yoga,xét nghiệm,nha khoa,răng,bảo hiểm,vitamin,khẩu trang,pt',
 'Chăm sóc cá nhân':'cắt tóc,gội đầu,massage,spa,dầu gội,sữa tắm,giặt,giặt là',
 'Học tập & Phát triển':'sách,khoá học,khóa học,học,học phí,thi,ielts,gmat,udemy,coursera,tarot,bút,vở',
 'Du lịch':'du lịch,khách sạn,homestay,vé máy bay,phòng,booking,resort',
 'Công việc':'công việc,văn phòng,in ấn,photocopy,ship hồ sơ',
 'Others':'others',};
const nfc=s=>s.toLowerCase().normalize('NFC').trim();
const BASE=[];const PRIK=new Set();
for(const[c,s]of Object.entries(RULES)){const oc=c.trim(),nc=remap(oc);for(const k of s.split(',')){const kk=nfc(k);BASE.push([kk,nc]);if(oc==='Vợ / Người yêu')PRIK.add(kk)}}
// từ chỉ vợ/người yêu và "trả nợ mình" thắng các từ khác trong câu (cafe với vợ -> Gia đình)
BASE.sort((a,b)=>(PRIK.has(b[0])-PRIK.has(a[0]))||b[0].length-a[0].length);
let RULEX=BASE.slice();
// luật riêng của anh (sheet Luat): [[từ khoá, nhóm]], ưu tiên hơn luật mặc định, cụm dài trước
function setCustomRules(list){const cu=(list||[]).map(([k,c])=>[nfc(String(k)),String(c).trim()]).filter(([k,c])=>k&&CAT[c]);cu.sort((a,b)=>b[0].length-a[0].length);RULEX=cu.concat(BASE)}
const has=(n,k)=>new RegExp('(^|[\\s,.])'+k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'($|[\\s,.])','u').test(n);
// bỏ dấu, giữ nguyên độ dài chuỗi để cắt ghi chú theo vị trí
function un(s){let o='';for(const ch of s.toLowerCase()){o+=ch==='đ'?'d':ch.normalize('NFD').replace(/[̀-ͯ]/g,'')[0]||ch}return o}
const DIG={khong:0,mot:1,mo:1,hai:2,ba:3,bon:4,tu:4,nam:5,lam:5,sau:6,bay:7,tam:8,chin:9};
// đổi số đọc bằng chữ thành chữ số: "nam muoi" -> 50, "hai tram" giữ "2 tram"
function words2num(u){
 return u.replace(/\b(muoi|mot|hai|ba|bon|nam|sau|bay|tam|chin)(\s+(muoi|mot|mo|hai|ba|bon|tu|nam|lam|sau|bay|tam|chin|le|linh))*(?=\s*(?:k|nghin|ngan|trieu|tram|cu|canh|dong|tr)(?![a-z]))/g,m=>{
  const w=m.split(/\s+/);let v=null,cur=0,ok=true;
  for(let i=0;i<w.length;i++){const t=w[i];
   if(t==='muoi'){ if(i===0)cur=10; else cur=(cur||1)*10; }
   else if(t==='le'||t==='linh'){}
   else if(t in DIG){ cur=(cur>=10&&cur%10===0)?cur+DIG[t]:(i===0?DIG[t]:cur*10+DIG[t]); }
   else ok=false;}
  v=cur;
  // "ba" "nam" đứng một mình dễ là từ thường; chỉ đổi khi theo sau là đơn vị tiền
  return ok?String(v).padEnd(m.length,' '):m;});
}
const UNIT='(k|nghin|ngan|ng|canh|cu|tr|trieu|tram|d|dong|vnd)';
function parseAmount(u){
 // trả {v, s, e} vị trí trong u
 let m;
 const R=[
  [/(\d+(?:[.,]\d+)?)\s*(?:tr|trieu|cu)\s*(\d{1,3})\s*(?:k|nghin|ngan)(?![a-z])/, x=>parseFloat(x[1].replace(',','.'))*1e6+ +x[2]*1000],
  [/(\d+(?:[.,]\d+)?)\s*(?:tr|trieu|cu)(?![a-z])\s*(?:(ruoi)|(\d{1,3})(?!\s*(?:k|nghin|ngan)(?![a-z])))?/, x=>{let b=parseFloat(x[1].replace(',','.'))*1e6;if(x[2])b+=5e5;if(x[3])b+=+x[3]*Math.pow(10,6-x[3].length);return b}],
  [/(\d+)\s*tram(?![a-z])\s*(?:(ruoi)|(\d{1,2}))?(?:\s*(?:k|nghin|ngan)(?![a-z]))?/, x=>+x[1]*1e5+(x[2]?5e4:0)+(x[3]?(x[3].length===1?+x[3]*1e4:+x[3]*1e3):0)],
  [/(\d+(?:[.,]\d+)?)\s*(?:k|nghin|ngan|ng|canh)(?![a-z])(\s*ruoi)?/, x=>parseFloat(x[1].replace(',','.'))*1000+(x[2]?500:0)],
  [/(\d{1,3}(?:[.,]\d{3})+|\d+)\s*(?:d|dong|vnd)(?![a-z])/, x=>+x[1].replace(/[.,]/g,'')],
  [/(?<![\d.,])(\d{1,3}(?:[.,]\d{3})+)(?![\d])/, x=>+x[1].replace(/[.,]/g,'')],
  [/(?<![\d.,\/])(\d+)(?![\d\/])/, x=>{const n=+x[1];return n<1000?n*1000:n}]];
 for(const[re,f]of R){ if(m=re.exec(u)) return {v:Math.round(f(m)),s:m.index,e:m.index+m[0].length} }
 return null;
}
function iso(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
const WD={'chu nhat':0,'thu hai':1,'thu ba':2,'thu tu':3,'thu nam':4,'thu sau':5,'thu bay':6,'thu 2':1,'thu 3':2,'thu 4':3,'thu 5':4,'thu 6':5,'thu 7':6,'cn':0};
function parseDate(u,now){
 let m,d=new Date(now);d.setHours(12,0,0,0);
 if(m=/\b(hom kia|hom qua|toi qua|sang qua|trua qua|chieu qua|dem qua|hom nay|sang nay|trua nay|chieu nay|toi nay)\b/.exec(u)){
  const k=m[1];d.setDate(d.getDate()-(k==='hom kia'?2:/qua$/.test(k)?1:0));return{d:iso(d),s:m.index,e:m.index+k.length}}
 if(m=/\b(\d{1,2})\s*ngay\s*truoc\b/.exec(u)){d.setDate(d.getDate()-+m[1]);return{d:iso(d),s:m.index,e:m.index+m[0].length}}
 if(m=/\b(?:ngay\s*)?(\d{1,2})\s*(?:\/|thang|-)\s*(\d{1,2})(?:\s*(?:\/|nam|-)\s*(\d{2,4}))?\b/.exec(u)){
  const dd=+m[1],mm=+m[2];if(dd>=1&&dd<=31&&mm>=1&&mm<=12){let y=m[3]?+m[3]:d.getFullYear();if(y<100)y+=2000;
   const t=new Date(y,mm-1,dd,12);if(!m[3]&&t>now)t.setFullYear(y-1);return{d:iso(t),s:m.index,e:m.index+m[0].length}}}
 if(m=/\bngay\s*(\d{1,2})\b/.exec(u)){const t=new Date(d);t.setDate(+m[1]);if(t>now)t.setMonth(t.getMonth()-1);return{d:iso(t),s:m.index,e:m.index+m[0].length}}
 if(m=/\b(thu (?:hai|ba|tu|nam|sau|bay|[2-7])|chu nhat)(\s*tuan truoc)?\b/.exec(u)){
  let back=(d.getDay()-WD[m[1]]+7)%7;if(m[2])back+=7;d.setDate(d.getDate()-back);return{d:iso(d),s:m.index,e:m.index+m[0].length}}
 return null;
}
const FILL=/^(?:\s|het|mat|ton|la|khoang|luc|vao|,|\.|-|:)+|(?:\s|het|mat|ton|la|tien|khoang|roi|vao|,|\.|-|:)+$/g;
function classify(note,learn){
 const n=nfc(note);if(!n)return '';
 const plain=!/[^\x00-\x7f]/.test(n);
 if(learn[n]&&remap(topc(learn[n]))){const t=remap(topc(learn[n]));
  // cùng một cụm có cả thu lẫn chi (vd poker): không có từ báo thu thì nghiêng về chi
  if(CAT[t]?.pos&&!/(thắng|được|nhận|thu|lương|thưởng|bán|trả mình|cho mình)/.test(n)){const e=Object.entries(learn[n]).filter(([c])=>CAT[c]&&!CAT[c].pos).sort((a,b)=>b[1]-a[1])[0];if(e)return e[0]}
  return t}
 for(const[k,c]of RULEX){ if(has(n,k)||(plain&&has(n,un(k)))) return c }
 const w=n.split(/\s+/).filter(Boolean),sc={};
 const grams=[...w,...w.slice(1).map((x,i)=>w[i]+' '+x)];
 for(const g of grams){const h=learn[g];if(h){const s=Object.values(h).reduce((a,b)=>a+b,0);for(const c in h)sc[c]=(sc[c]||0)+h[c]/s*(g.includes(' ')?2:1)}}
 const b=Object.entries(sc).sort((a,b)=>b[1]-a[1])[0];
 // không đoán được thì để trống: app hỏi anh chọn nhóm (Others là nhóm riêng, không dùng làm "khác")
 return b?remap(b[0]):'';
}
function topc(h){return Object.entries(h).sort((a,b)=>b[1]-a[1])[0][0]}
function parseOne(text,now,learn){
 let u=words2num(un(text));
 const dt=parseDate(u,now);let cut=[];
 if(dt){cut.push([dt.s,dt.e]);u=u.slice(0,dt.s)+' '.repeat(dt.e-dt.s)+u.slice(dt.e)}
 const am=parseAmount(u);if(!am)return null;
 cut.push([am.s,am.e]);
 let note='';for(let i=0;i<text.length;i++){if(!cut.some(([s,e])=>i>=s&&i<e))note+=text[i];else if(note.slice(-1)!==' ')note+=' '}
 note=note.replace(/\s+/g,' ').trim();
 // bỏ từ đệm ở hai đầu
 let nu=un(note);const st=nu.replace(FILL,'');const off=nu.indexOf(st);
 note=st?note.substr(off,st.length):'';nu=st;
 let c=classify(note,learn);
 const sign=-1; // chỉ quản lý chi
 return {a:sign*am.v,c,n:note?note[0].toUpperCase()+note.slice(1):'',d:dt?dt.d:iso(now)};
}
function parseText(text,now=new Date(),learn={}){
 // tách nhiều khoản; câu không có số tiền thì ghép vào khoản kề
 const parts=text.split(/\s*[,;\n]\s*|\s+(?:và|rồi|với lại|thêm)\s+/i).filter(p=>p.trim());
 const out=[];let carry='';
 for(const p of parts){const r=parseOne(carry?carry+' '+p:p,now,learn);if(r){out.push(r);carry=''}else if(out.length&&!parseDate(un(p),now)){out[out.length-1].n+=(out[out.length-1].n?' ':'')+p}else carry=carry?carry+' '+p:p}
 if(!out.length){const r=parseOne(text,now,learn);return r?[r]:[]}
 const whole=parseDate(un(text),now);
 if(whole)for(const r of out)if(r.d===iso(now))r.d=whole.d;
 return out;
}
function learnInto(L,note,c,w){w=w||1;const u=nfc(note||'');if(!u||!CAT[c])return L;const add=k=>{(L[k]=L[k]||{})[c]=(L[k][c]||0)+w};add(u);const ws=u.split(/\s+/);if(ws.length>1){ws.forEach(add);ws.slice(1).forEach((x,i)=>add(ws[i]+' '+x))}return L}
return {parseText,parseAmount,un,words2num,classify,learnInto,setCustomRules,MAP,REMAP,remap,nfc,CAT,CATS,iso};
})();
if(typeof module!=='undefined')module.exports=ViCore;
// ===== Sổ tay: bộ não chạy trên Google Apps Script, gắn với Google Sheet của anh =====
// Không gọi AI. Mọi khoá bí mật nằm trong Script Properties, không nằm trong code.

const TZ = 'Asia/Ho_Chi_Minh';
const SH = { GD: 'GiaoDich', TB: 'ThongBao', HOC: 'Hoc', LUAT: 'Luat', LOG: 'NhatKy' };
const HDR = {
  GiaoDich: ['id', 'ngay', 'sotien', 'nhom', 'ghichu', 'nguon', 'taoluc', 'ref', 'thongbao'],
  ThongBao: ['id', 'luc', 'app', 'tieude', 'noidung', 'sotien', 'taikhoan', 'trangthai', 'giaodich', 'msg', 'nhac'],
  Hoc: ['cum', 'nhom', 'diem'],
  Xoa: ['id', 'ngay', 'sotien', 'nhom', 'ghichu', 'nguon', 'taoluc', 'ref', 'thongbao', 'xoaluc'],
  LuuTru: ['id', 'ngay', 'sotien', 'nhom', 'ghichu', 'nguon', 'taoluc', 'ref', 'thongbao'],
  Luat: ['tukhoa', 'nhom'],
  NhatKy: ['luc', 'loai', 'chitiet']
};
const DEFAULT_BANK_APPS = 'com.vnpay.vpbankonline';
const PROPS = PropertiesService.getScriptProperties();
const prop = k => PROPS.getProperty(k) || '';

// ---------- tiện ích ----------
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function randKey(n) {
  const b = Utilities.getUuid() + Utilities.getUuid();
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, b + Date.now())).replace(/[^A-Za-z0-9]/g, '').slice(0, n || 32);
}
function nowIso() { return Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd'T'HH:mm:ss"); }
function dayOf(d) { return Utilities.formatDate(d, TZ, 'yyyy-MM-dd'); }
function fmt(v) { return Math.abs(Math.round(v)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + 'đ'; }
function safeEq(a, b) {
  a = String(a || ''); b = String(b || '');
  if (!a || a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
function esc(s) { return String(s == null ? '' : s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])); }
function log(type, detail) {
  try { sheet(SH.LOG).appendRow([nowIso(), type, String(detail).slice(0, 1000)]); } catch (e) { }
}
function withLock(fn) {
  const l = LockService.getScriptLock();
  l.waitLock(25000);
  try { return fn(); } finally { l.releaseLock(); }
}

// ---------- Sheet ----------
function ss() { return SpreadsheetApp.getActive(); }
function sheet(name) {
  let s = ss().getSheetByName(name);
  if (!s) { s = ss().insertSheet(name); s.appendRow(HDR[name]); s.setFrozenRows(1); }
  return s;
}
function readAll(name) {
  const s = sheet(name), n = s.getLastRow();
  if (n < 2) return [];
  const h = HDR[name];
  return s.getRange(2, 1, n - 1, h.length).getValues().map((r, i) => {
    const o = { _row: i + 2 }; h.forEach((k, j) => o[k] = r[j]); return o;
  });
}
function findRow(name, id) {
  const s = sheet(name), n = s.getLastRow();
  if (n < 2) return null;
  const ids = s.getRange(2, 1, n - 1, 1).getValues();
  for (let i = ids.length - 1; i >= 0; i--) if (String(ids[i][0]) === String(id)) {
    const h = HDR[name], v = s.getRange(i + 2, 1, 1, h.length).getValues()[0];
    const o = { _row: i + 2 }; h.forEach((k, j) => o[k] = v[j]); return o;
  }
  return null;
}
// chuỗi bắt đầu bằng = + - @ sẽ bị Sheets hiểu là công thức (vd tiêu đề VPBank "- 70,000 đ"): thêm dấu nháy
function txt(v) { return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v; }
function setCells(name, row, obj) {
  const s = sheet(name), h = HDR[name];
  for (const k in obj) { const j = h.indexOf(k); if (j >= 0) s.getRange(row, j + 1).setValue(txt(obj[k])); }
}
// Ô ngày giờ: Sheets tự đổi chuỗi "2026-12-12T12:54:02" thành kiểu ngày theo MÚI GIỜ CỦA SHEET (có thể khác giờ VN).
// Đọc lại phải định dạng theo đúng múi giờ đó mới ra lại đúng chữ đã ghi; String(Date) sẽ ra "Sun Dec 13" và lệch ngày.
let SSTZ_ = '';
function sheetTz() { if (!SSTZ_) { try { SSTZ_ = ss().getSpreadsheetTimeZone() || TZ; } catch (e) { SSTZ_ = TZ; } } return SSTZ_; }
function stamp(v) { return Object.prototype.toString.call(v) === '[object Date]' ? Utilities.formatDate(v, sheetTz(), "yyyy-MM-dd'T'HH:mm:ss") : String(v == null ? '' : v); }
function normDay(v) { return stamp(v).slice(0, 10); }
const isDay = s => /^\d{4}-\d\d-\d\d$/.test(s);
// Sửa một lần các khoản bị ghi ngày hỏng (vd "Sun Dec 13") khiến app không thấy: lấy ngày từ thông báo ngân hàng, không có thì ngày tạo
function repairDays() {
  if (prop('FIX_DAY')) return 0;
  let n = 0;
  readAll(SH.GD).forEach(r => {
    if (isDay(normDay(r.ngay))) return;
    const t = r.thongbao ? findRow(SH.TB, r.thongbao) : null, d = normDay(t ? t.luc : r.taoluc);
    if (!isDay(d)) return;
    setCells(SH.GD, r._row, { ngay: d }); sheet(SH.GD).getRange(r._row, 2).setNumberFormat('@'); n++;
  });
  if (n) log('sua-ngay', n + ' khoản');
  PROPS.setProperty('FIX_DAY', '1');
  return n;
}

// Luật riêng + bộ nhớ học, nạp vào lõi bóc tách
function loadBrain() {
  const rules = readAll(SH.LUAT).filter(r => r.tukhoa && r.nhom).map(r => [r.tukhoa, r.nhom]);
  ViCore.setCustomRules(rules);
  const L = {};
  for (const r of readAll(SH.HOC)) { if (!r.cum) continue; (L[r.cum] = L[r.cum] || {})[r.nhom] = +r.diem || 0; }
  return L;
}
function learn(note, cat) {
  if (!note || !ViCore.CAT[cat]) return;
  const add = ViCore.learnInto({}, note, cat, 1);
  const s = sheet(SH.HOC), rows = readAll(SH.HOC), idx = {};
  rows.forEach(r => idx[r.cum + '\u0001' + r.nhom] = r);
  const fresh = [];
  for (const k in add) for (const c in add[k]) {
    const r = idx[k + '\u0001' + c];
    if (r) s.getRange(r._row, 3).setValue((+r.diem || 0) + add[k][c] * 3); else fresh.push([k, c, add[k][c] * 3]);
  }
  if (fresh.length) s.getRange(s.getLastRow() + 1, 1, fresh.length, 3).setValues(fresh.map(r => [txt(r[0]), r[1], r[2]]));
}

// ---------- giao dịch ----------
function addTx(items, source, ref) {
  const s = sheet(SH.GD), out = [];
  const rows = items.map(t => {
    const r = { id: t.id || uid(), ngay: t.d, sotien: t.a, nhom: t.c, ghichu: t.n || '', nguon: source, taoluc: nowIso(), ref: ref || '', thongbao: t.tb || '' };
    out.push(r); return HDR.GiaoDich.map(k => txt(r[k]));
  });
  if (rows.length) {
    const start = s.getLastRow() + 1;
    s.getRange(start, 2, rows.length, 1).setNumberFormat('@'); // định dạng chữ TRƯỚC khi ghi, để ngày không bị đổi kiểu
    s.getRange(start, 1, rows.length, rows[0].length).setValues(rows);
  }
  return out;
}
// Sửa một lần các ô chữ đã bị Sheets hiểu nhầm là công thức (#ERROR!): lấy lại chữ gốc từ công thức
function repairFormulas() {
  if (prop('FIX_F1')) return;
  [[SH.TB, ['tieude', 'noidung', 'msg']], [SH.GD, ['ghichu']]].forEach(([name, cols]) => {
    const s = sheet(name), n = s.getLastRow(); if (n < 2) return;
    cols.forEach(k => {
      const j = HDR[name].indexOf(k) + 1, rg = s.getRange(2, j, n - 1, 1), f = rg.getFormulas();
      if (!f.some(r => r[0])) return;
      const v = rg.getValues().map((r, i) => [f[i][0] ? "'" + String(f[i][0]).replace(/^=/, '') : r[0]]);
      rg.setValues(v);
    });
  });
  // khoản 0đ sinh ra khi ghi thông báo không đọc được số tiền: dời sang Xoa, trả thông báo về hàng chờ để đọc lại
  readAll(SH.GD).filter(r => r.nguon === 'bank' && !+r.sotien).reverse().forEach(r => {
    if (r.thongbao) { const t = findRow(SH.TB, r.thongbao); if (t) setCells(SH.TB, t._row, { trangthai: 'khongdoc', giaodich: '' }); }
    sheet('Xoa').appendRow(HDR.Xoa.map(k => txt(k === 'xoaluc' ? nowIso() : k === 'ngay' ? normDay(r.ngay) : r[k])));
    sheet(SH.GD).deleteRow(r._row);
  });
  PROPS.setProperty('FIX_F1', '1');
}
// Chuyển dữ liệu cũ sang bộ 9 nhóm chi; khoản thu, vay/nợ dời sang tab LuuTru (không mất, không vào báo cáo). Chạy một lần.
function migrateSpend() {
  if (prop('MIG_SPEND')) return { ok: true, skip: true };
  const s = sheet(SH.GD), n = s.getLastRow();
  let moved = 0;
  if (n > 1) {
    const w = HDR.GiaoDich.length, vals = s.getRange(2, 1, n - 1, w).getValues(), ci = HDR.GiaoDich.indexOf('nhom');
    const keep = [], arch = [];
    vals.forEach(r => { const c = ViCore.remap(String(r[ci])); if (c) { r[ci] = c; keep.push(r); } else arch.push(r); });
    if (arch.length) {
      const a = sheet('LuuTru');
      a.getRange(a.getLastRow() + 1, 1, arch.length, w).setValues(arch);
    }
    s.getRange(2, 1, n - 1, w).clearContent();
    if (keep.length) { s.getRange(2, 1, keep.length, w).setValues(keep); s.getRange(2, 2, keep.length, 1).setNumberFormat('@'); }
    if (arch.length) s.deleteRows(keep.length + 2, arch.length);
    moved = arch.length;
  }
  const h = sheet(SH.HOC), m = h.getLastRow();
  if (m > 1) {
    const agg = {};
    h.getRange(2, 1, m - 1, 3).getValues().forEach(([k, c, x]) => { const nc = ViCore.remap(String(c)); if (!k || !nc) return; const key = k + '\u0001' + nc; agg[key] = (agg[key] || 0) + (+x || 1); });
    const rows = Object.keys(agg).map(key => { const [k, c] = key.split('\u0001'); return [k, c, agg[key]]; });
    h.getRange(2, 1, m - 1, 3).clearContent();
    if (rows.length) h.getRange(2, 1, rows.length, 3).setValues(rows);
    if (m - 1 > rows.length) h.deleteRows(rows.length + 2, m - 1 - rows.length);
  }
  PROPS.setProperty('MIG_SPEND', '1');
  return { ok: true, moved };
}
function catKind(c) { const x = ViCore.CAT[c]; return x ? x.i : 0; }

// ---------- web: điểm vào ----------
function apiId() { const m = /\/s\/([^/]+)\/exec/.exec(ScriptApp.getService().getUrl() || ''); return m ? m[1] : ''; }
// Địa chỉ web app (GitHub Pages của repo). Người tự triển khai đặt thuộc tính tập lệnh WEB_URL = https://<tên GitHub>.github.io/so-tay/
// Thiếu WEB_URL thì dùng địa chỉ mặc định bên dưới (web của repo gốc, vẫn dùng được vì dữ liệu đi theo ?a= về Apps Script của chính bạn).
const DEFAULT_WEB_URL = 'https://nguyenduclong93.github.io/so-tay/';
function webUrl() { return (prop('WEB_URL') || DEFAULT_WEB_URL) + '?a=' + apiId(); }
// Mã cấu hình cho APK: địa chỉ + khoá gửi thông báo + khoá đọc sổ
function appConfigCode() { return Utilities.base64EncodeWebSafe(JSON.stringify({ u: ScriptApp.getService().getUrl(), k: prop('APP_KEY'), w: prop('WEB_KEY') })); }

function doGet(e) {
  if (!prop('OWNER_SET')) return HtmlService.createHtmlOutput(SETUP_HTML).setTitle('Cài đặt Sổ tay').addMetaTag('viewport', 'width=device-width, initial-scale=1');
  return HtmlService.createHtmlOutput('<p style="font:16px sans-serif;padding:24px">Sổ tay đã cài đặt xong.</p>');
}

function doPost(e) {
  const body = (e && e.postData && e.postData.contents) || '';
  let b = {};
  try { b = JSON.parse(body); } catch (err) { return json({ ok: false }); }
  if (b.t === 'noti') {
    if (!prop('APP_KEY') || !safeEq(b.k, prop('APP_KEY'))) return json({ ok: false });
    try { return json(withLock(() => handleNoti(b))); } catch (err) { log('noti-loi', err.stack || err); return json({ ok: false }); }
  }
  return json(api(b));
}
function json(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

// ---------- trang cài đặt lần đầu: chỉ chạy được một lần ----------
const SETUP_HTML = `<!doctype html><meta charset="utf-8"><style>body{font:16px system-ui,sans-serif;max-width:520px;margin:24px auto;padding:0 16px;color:#222}button{font:inherit;padding:12px;width:100%;background:#1a7f5a;color:#fff;border:0;border-radius:8px}#out{margin-top:16px;line-height:1.5}#qr{margin:12px auto;width:260px}a{color:#1a7f5a}code{word-break:break-all;font-size:12px;background:#f2f2f2;padding:6px;display:block}</style>
<h2>Cài đặt Sổ tay</h2><p>Bấm nút dưới để tạo khoá. Chỉ làm được một lần, sau đó trang này tự khoá.</p>
<button id="b">Tạo khoá kết nối</button><div id="out"></div>
<script src="https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js"></script>
<script>document.getElementById('b').onclick=function(){var o=document.getElementById('out');this.disabled=true;o.textContent='Đang tạo...';google.script.run.withSuccessHandler(function(r){if(!r.ok){o.textContent=r.msg;return}
var link='sotay://connect?c='+r.code;var q='';try{var qr=qrcode(0,'M');qr.addData(link);qr.make();q=qr.createSvgTag({cellSize:5,margin:2})}catch(e){}
o.innerHTML='<b>1. Trên điện thoại:</b> dùng camera quét mã này, máy sẽ mở app Sổ tay và tự kết nối:<div id="qr">'+q+'</div>Không quét được thì sao chép mã dưới, mở app, bấm <i>Dán mã</i>:<code>'+r.code+'</code><p><b>2. Trên máy tính:</b> <a target="_blank" href="'+r.web+'">mở sổ trên trình duyệt</a>, rồi lưu vào dấu trang.</p><p>Đóng trang này khi xong. Mã chỉ hiện một lần.</p>'}).withFailureHandler(function(e){o.textContent='Lỗi: '+e.message}).setupApp()}</script>`;

function setupApp() {
  return withLock(() => {
    if (prop('OWNER_SET')) return { ok: false, msg: 'Đã cài rồi. Muốn tạo khoá mới thì xoá OWNER_SET trong Thuộc tính tập lệnh.' };
    PROPS.setProperties({ APP_KEY: randKey(40), WEB_KEY: randKey(40), OWNER_SET: '1' });
    if (!prop('BANK_APPS')) PROPS.setProperty('BANK_APPS', DEFAULT_BANK_APPS);
    if (!prop('ASK_AFTER_MIN')) PROPS.setProperty('ASK_AFTER_MIN', '30');
    Object.values(SH).forEach(sheet);
    migrateSpend();
    return { ok: true, code: appConfigCode(), web: webUrl() + '#k=' + prop('WEB_KEY') };
  });
}
// ===== Thông báo ngân hàng: lưới an toàn, không tự ghi =====
// APK gửi nguyên văn thông báo (đã lọc OTP trên máy). Ở đây: bóc số tiền, lọc tài khoản,
// khớp với khoản anh đã nhập tay; khoản nào không khớp thì sau ASK_AFTER_MIN phút app trên điện thoại nhắc.

const OTP_RE = /\b(otp|smart\s?otp|passcode|verification)\b|m[aã]\s*x[aá]c\s*(th[uự]c|nh[aậ]n)|m[aậ]t\s*kh[aẩ]u|kh[oô]ng\s*(chia\s*s[eẻ]|cung\s*c[aấ]p)/i;

function digits(s) { return String(s || '').replace(/\D/g, ''); }
function acctList(k) { return prop(k).split(/[,\s]+/).map(digits).filter(x => x.length >= 2); } // VPBank NEO chỉ hiện 2 số cuối
function acctMatch(acct, list) {
  const a = digits(acct); if (!a) return false;
  return list.some(x => a.endsWith(x.slice(-4)) || x.endsWith(a.slice(-4)));
}

// Bóc một thông báo biến động số dư (viết chung cho nhiều mẫu; thêm mẫu riêng khi có ảnh thật)
function parseBank(title, text) {
  // chuẩn hoá: các kiểu dấu trừ, khoảng trắng đặc biệt, ký hiệu ₫ (VPBank NEO để số tiền ở tiêu đề: "- 70,000 đ")
  const s = (String(title || '') + '\n' + String(text || '')).replace(/[\u00a0\u2007\u2009\u202f]/g, ' ').replace(/[\u2012\u2013\u2014\u2212\ufe63\uff0d]/g, '-').replace(/₫/g, 'đ');
  const u = ViCore.un(s);
  let amt = null, m;
  const NUM = '(\\d{1,3}(?:[.,]\\d{3})+|\\d{4,})(?:[.,]\\d{1,2})?';
  // 0) cả tiêu đề chỉ là số tiền có dấu: lấy luôn, kể cả dưới 1.000 đ, không dò tiếp trong thân (thân có thể chứa số tài khoản)
  if ((m = /^\s*([+-])\s*(\d{1,3}(?:[.,]\d{3})+|\d+)(?:[.,]\d{1,2})?\s*(?:vnd|d|đ)\s*(?:\n|$)/i.exec(u))) amt = (m[1] === '-' ? -1 : 1) * +m[2].replace(/[.,]/g, '');
  // 1) có dấu +/- ngay trước số tiền
  if (amt === null && (m = new RegExp('([+-])\\s?' + NUM + '\\s*(?:vnd|d\\b|đ)', 'i').exec(u))) amt = (m[1] === '-' ? -1 : 1) * +m[2].replace(/[.,]/g, '');
  // 2) có chữ chỉ chiều tiền
  if (amt === null && (m = new RegExp('(ghi no|tru|giam|chi|thanh toan|chuyen di|debit|ghi co|cong|tang|nhan|credit)[^\\d\\n]{0,25}' + NUM, 'i').exec(u))) {
    const out = /ghi no|tru|giam|chi|thanh toan|chuyen di|debit/.test(m[1]);
    amt = (out ? -1 : 1) * +m[2].replace(/[.,]/g, '');
  }
  if (amt === null) return null;
  const acct = (/(?:tk|tai khoan|account|the|card)\s*(?:so)?\s*[:.]?\s*([\dxX*.]{4,})/i.exec(u) || [])[1] || '';
  // nội dung giao dịch: phần sau ND / Noi dung
  let nd = '';
  if ((m = /(?:^|\s)(?:nd|noi dung|nội dung|content|desc)\s*[:.]\s*/i.exec(s))) nd = s.slice(m.index + m[0].length).split(/\n|\s(?:sd|so du|số dư)\b/i)[0].trim();
  // không có nhãn ND (kiểu VPBank NEO): lấy dòng cuối không phải số tiền / tài khoản / số dư
  if (!nd) {
    const lines = String(text || '').split(/\n/).map(x => x.trim()).filter(x => x && !/^[+\-\u2212\u2013]?\s*[\d.,]+\s*(vnd|đ|₫|d)?$/i.test(x) && !/^(tai khoan|tài khoản|tk|so du|số dư|sd|account|balance)\b/i.test(x));
    nd = lines.length ? lines[lines.length - 1] : '';
  }
  return { amt: amt, acct: acct.replace(/[^\dxX*]/g, ''), nd: nd.slice(0, 200) };
}

// trạng thái ban đầu của một thông báo theo kết quả đọc
function notiStatus(p) {
  if (!p) return 'khongdoc';
  const work = acctList('WORK_ACCT'), mine = acctList('PERSONAL_ACCT');
  if (work.length && acctMatch(p.acct, work)) return 'congviec';
  if (mine.length && p.acct && !acctMatch(p.acct, mine)) return 'congviec';
  if (p.amt > 0) return 'tienvao'; // chỉ quản lý chi: tiền vào bỏ qua
  return 'moi';
}
// đọc lại các thông báo trước đây không đọc được (sau khi bộ đọc được sửa)
function reparseNoti() {
  repairFormulas();
  readAll(SH.TB).filter(t => t.trangthai === 'khongdoc').forEach(t => {
    const p = parseBank(t.tieude, t.noidung); if (!p) return;
    const st = notiStatus(p);
    setCells(SH.TB, t._row, { sotien: p.amt, taikhoan: p.acct, trangthai: st });
    if (st === 'moi') { t.sotien = p.amt; t.trangthai = st; matchNotiToTx(t); }
  });
  fbFlush();
}

function handleNoti(b) {
  const apps = (prop('BANK_APPS') || DEFAULT_BANK_APPS).split(/[,\s]+/);
  if (apps.indexOf(String(b.app)) < 0) return { ok: true, skip: 'app' };
  const title = String(b.title || '').slice(0, 300), text = String(b.text || '').slice(0, 1500);
  if (OTP_RE.test(title + ' ' + text)) return { ok: true, skip: 'otp' };   // lớp chặn thứ hai, phòng khi APK sót
  // chống trùng: cùng app + cùng nội dung trong 10 phút
  const sig = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, b.app + '|' + title + '|' + text));
  const cache = CacheService.getScriptCache();
  if (cache.get('n' + sig)) return { ok: true, skip: 'dup' };
  cache.put('n' + sig, '1', 600);

  const p = parseBank(title, text);
  const when = b.ts ? new Date(+b.ts) : new Date();
  const row = { id: uid(), luc: Utilities.formatDate(when, TZ, "yyyy-MM-dd'T'HH:mm:ss"), app: b.app, tieude: title, noidung: text, sotien: p ? p.amt : '', taikhoan: p ? p.acct : '', trangthai: 'moi', giaodich: '', msg: '' };
  row.trangthai = notiStatus(p);
  sheet(SH.TB).appendRow(HDR.ThongBao.map(k => txt(row[k])));
  row._row = sheet(SH.TB).getLastRow();
  if (row.trangthai === 'moi') matchNotiToTx(row);
  if (row.trangthai === 'congviec') fbFlush();
  return { ok: true, status: row.trangthai };
}

// khoản nhập tay cùng số tiền, cùng ngày (±1), chưa gắn thông báo nào
// Gộp khoản nói/gõ với thông báo ngân hàng: cùng số tiền, cùng chiều, ngày lệch tối đa 1;
// nhiều ứng viên thì chọn khoản gần giờ nhất (giờ nhập tay so với giờ thông báo). Gộp sai thì xoá/sửa khoản là tách ra.
function gapMs(tx, tb) {
  const tn = Date.parse(stamp(tb.luc)), te = Date.parse(stamp(tx.taoluc));
  const sameDay = normDay(tx.ngay) === normDay(tb.luc);
  if (!isNaN(tn) && !isNaN(te) && sameDay) return Math.abs(te - tn);
  return 864e5 + Math.abs(Date.parse(normDay(tx.ngay)) - Date.parse(normDay(tb.luc)));
}
function nearest(arr, f) { return arr.reduce((a, b) => (f(b) < f(a) ? b : a)); }
function matchNotiToTx(tb) {
  const day = normDay(tb.luc), amt = +tb.sotien;
  const cands = readAll(SH.GD).filter(r => !r.thongbao && (r.nguon === 'tele' || r.nguon === 'web') && Math.abs(+r.sotien) === Math.abs(amt) && Math.sign(+r.sotien) === Math.sign(amt) && Math.abs(new Date(normDay(r.ngay)) - new Date(day)) <= 864e5);
  if (!cands.length) return false;
  const r = nearest(cands, x => gapMs(x, tb));
  setCells(SH.GD, r._row, { thongbao: tb.id });
  setCells(SH.TB, tb._row, { trangthai: 'khop', giaodich: r.id });
  return true;
}
function matchTxToNoti(tx) {
  const amt = +tx.sotien;
  const cands = readAll(SH.TB).filter(t => /^(moi|dahoi|treo)$/.test(t.trangthai) && +t.sotien === amt && Math.abs(new Date(normDay(t.luc)) - new Date(normDay(tx.ngay))) <= 864e5);
  if (!cands.length) return false;
  const t = nearest(cands, x => gapMs(tx, x));
  setCells(SH.TB, t._row, { trangthai: 'khop', giaodich: tx.id });
  const g = findRow(SH.GD, tx.id); if (g) setCells(SH.GD, g._row, { thongbao: t.id });
  tx.thongbao = t.id;
  return true;
}
function unlinkNoti(tx) {
  if (!tx.thongbao) return;
  const t = findRow(SH.TB, tx.thongbao);
  if (t) setCells(SH.TB, t._row, { trangthai: 'moi', giaodich: '', msg: '' });
}

function notiToTx(tb, cat, note, amtHint) {
  const p = parseBank(tb.tieude, tb.noidung) || {};
  // số tiền: từ thông báo; thông báo không đọc được thì lấy số anh nói; không có thì không ghi (tránh khoản 0đ)
  const amt = -Math.abs(+tb.sotien || +p.amt || +amtHint || 0);
  if (!amt) return null;
  const r = addTx([{ d: normDay(tb.luc), a: amt, c: cat, n: note || p.nd || '', tb: tb.id }], 'bank', tb.id)[0];
  setCells(SH.TB, tb._row, { trangthai: 'khop', giaodich: r.id });
  if (note || p.nd) learn(note || p.nd, cat); // nhớ cả tên cửa hàng trong nội dung chuyển khoản
  return r;
}
// gán khoản ngân hàng theo một câu nói; dùng chung cho bot và app
function notiFromText(tb, text) {
  const L = loadBrain();
  const parsed = ViCore.parseText(text, new Date(), L)[0];
  let cat, note, a;
  if (parsed) { cat = parsed.c; note = parsed.n; a = parsed.a; }
  else { cat = ViCore.parseText('1k ' + text, new Date(), L)[0].c; note = text.charAt(0).toUpperCase() + text.slice(1); }
  if (!cat) return { err: 'cat' }; // không đoán được nhóm: hỏi lại anh
  return notiToTx(tb, cat, note, a) || { err: 'amt' };
}

// ===== Tài khoản công việc: chuyển riêng sang máy chủ FarmBlock =====
// Chỉ gửi thông báo khớp ĐÚNG số trong WORK_ACCT (cả tiền vào lẫn tiền ra). Không gửi thông báo của tài khoản cá nhân,
// của tài khoản lạ, hay thông báo không đọc được tài khoản. Bật khi có đủ hai thuộc tính FB_URL và FB_KEY
// (anh tự dán trong Cài đặt dự án › Thuộc tính tập lệnh); thiếu một trong hai thì không gửi gì.
// Gửi xong ghi "fb:ok <giờ>" vào cột msg; lỗi thì để nguyên, lần nhận thông báo sau hoặc lần mở app sau gửi lại.
// Máy chủ nhận theo id nên gửi lại không bị ghi đôi.
function fbOn() { return !!(prop('FB_URL') && prop('FB_KEY') && acctList('WORK_ACCT').length); }
function fbIsWork(t) { return t.trangthai === 'congviec' && acctMatch(t.taikhoan, acctList('WORK_ACCT')); }
function fbFlush() {
  if (!fbOn()) return 0;
  try {
    const rows = readAll(SH.TB).filter(t => fbIsWork(t) && !/^fb:ok/.test(String(t.msg || ''))).slice(0, 50);
    if (!rows.length) return 0;
    const items = rows.map(t => ({ id: String(t.id), luc: stamp(t.luc), app: String(t.app), tieude: String(t.tieude), noidung: String(t.noidung), sotien: +t.sotien || 0, taikhoan: String(t.taikhoan) }));
    const res = UrlFetchApp.fetch(prop('FB_URL'), { method: 'post', contentType: 'application/json', payload: JSON.stringify({ k: prop('FB_KEY'), rows: items }), muteHttpExceptions: true, followRedirects: true });
    let ok = false;
    try { ok = res.getResponseCode() < 300 && JSON.parse(res.getContentText()).ok === true; } catch (e) { }
    if (!ok) { log('fb-loi', 'Máy chủ FarmBlock trả ' + res.getResponseCode()); return 0; }
    const mark = 'fb:ok ' + nowIso();
    rows.forEach(t => setCells(SH.TB, t._row, { msg: mark }));
    return rows.length;
  } catch (e) { log('fb-loi', e.stack || e); return 0; }
}
// ===== API cho web app / Telegram mini app =====
// Xác thực bằng WEB_KEY (app Android đưa vào, hoặc link mở trên máy tính).

function authed(b) {
  if (b.key && prop('WEB_KEY') && safeEq(b.key, prop('WEB_KEY'))) return true;
  return false;
}

// ngày hỏng thì lấy ngày tạo, để khoản không bao giờ biến khỏi app
function pub(r) { const d = normDay(r.ngay); return { id: r.id, d: isDay(d) ? d : normDay(r.taoluc), a: +r.sotien, c: ViCore.remap(String(r.nhom)), n: r.ghichu, s: r.nguon, b: r.thongbao ? 1 : 0 }; }

function api(b) {
  if (!authed(b)) {
    // chậm lại một chút để đoán khoá vô ích
    Utilities.sleep(800);
    return { ok: false, err: 'auth' };
  }
  const act = b.act || b.api;
  if (!prop('FIX_DAY')) try { withLock(repairDays); } catch (e) { log('sua-ngay-loi', e.stack || e); }
  try {
    // một lượt cho lần mở app: meta + list + pending (Apps Script khởi động nguội chậm, gọi gộp nhanh hơn 3 lượt)
    if (act === 'boot') {
      const sub = a => api(Object.assign({}, b, { act: a }));
      const m = sub('meta'), l = sub('list'), p = sub('pending'), no = sub('debts');
      return { ok: m.ok && l.ok && p.ok, meta: m, list: l, pending: p, no: no.ok ? no : null };
    }
    const dr = debtApi(act, b); if (dr) return dr;
    if (act === 'meta') return { ok: true, cats: ViCore.CATS, personal: prop('PERSONAL_ACCT'), work: prop('WORK_ACCT'), askAfter: prop('ASK_AFTER_MIN') };
    if (act === 'list') {
      const from = String(b.from || '0000'), to = String(b.to || '9999');
      return { ok: true, rows: readAll(SH.GD).map(pub).filter(r => r.c && r.d >= from && r.d <= to) };
    }
    if (act === 'parse') { const L = loadBrain(); return { ok: true, items: ViCore.parseText(String(b.text || ''), new Date(), L) }; }
    if (act === 'add') return withLock(() => {
      // khoản chưa có nhóm: trả lại để app hỏi anh chọn, không ghi bừa vào Others
      const need = (b.items || []).map((t, i) => (t && !t.c && isFinite(+t.a) ? i : -1)).filter(i => i >= 0);
      if (need.length) return { ok: false, err: 'cat', need };
      // web có thể tự tạo id (để hoàn tác ngay); gửi lại cùng id thì không ghi đôi
      const have = {}; readAll(SH.GD).forEach(r => have[r.id] = r);
      const dup = [], items = [];
      (b.items || []).filter(t => t && ViCore.CAT[t.c] && /^\d{4}-\d\d-\d\d$/.test(t.d) && isFinite(+t.a)).forEach(t => {
        const id = /^[A-Za-z0-9_-]{6,40}$/.test(String(t.id || '')) ? String(t.id) : '';
        if (id && have[id]) { dup.push(have[id]); return; }
        items.push({ id: id, d: t.d, a: Math.round(+t.a), c: t.c, n: String(t.n || '').slice(0, 300) });
      });
      const rows = addTx(items, 'web', '').concat(dup);
      rows.forEach(r => matchTxToNoti(r));
      return { ok: true, rows: rows.map(pub) };
    });
    if (act === 'update') return withLock(() => {
      const r = findRow(SH.GD, b.id); if (!r) return { ok: false, err: 'notfound' };
      const f = {};
      if (b.c && ViCore.CAT[b.c]) { f.nhom = b.c; if (b.c !== r.nhom) learn(b.n != null ? b.n : r.ghichu, b.c); }
      if (b.n != null) f.ghichu = String(b.n).slice(0, 300);
      if (b.d && /^\d{4}-\d\d-\d\d$/.test(b.d)) f.ngay = b.d;
      if (b.a != null && isFinite(+b.a)) f.sotien = Math.round(+b.a);
      const cat = f.nhom || r.nhom, k = catKind(cat), v = Math.abs(f.sotien != null ? f.sotien : +r.sotien);
      f.sotien = (k === 1 || k === 3) ? v : -v;
      setCells(SH.GD, r._row, f);
      return { ok: true };
    });
    if (act === 'delete') return withLock(() => {
      const r = findRow(SH.GD, b.id); if (!r) return { ok: false, err: 'notfound' };
      // không xoá hẳn: dời sang tab Xoa để còn hoàn tác (act restore)
      unlinkNoti(r);
      sheet('Xoa').appendRow(HDR.Xoa.map(k => txt(k === 'xoaluc' ? nowIso() : k === 'ngay' ? normDay(r.ngay) : r[k])));
      sheet(SH.GD).deleteRow(r._row); return { ok: true };
    });
    if (act === 'restore') return withLock(() => {
      const x = findRow('Xoa', b.id); if (!x) return { ok: false, err: 'notfound' };
      if (findRow(SH.GD, b.id)) { sheet('Xoa').deleteRow(x._row); return { ok: true, row: pub(findRow(SH.GD, b.id)) }; }
      const r = addTx([{ id: x.id, d: normDay(x.ngay), a: +x.sotien, c: x.nhom, n: x.ghichu }], x.nguon || 'web', x.ref)[0];
      sheet('Xoa').deleteRow(x._row);
      matchTxToNoti(r);
      return { ok: true, row: pub(r) };
    });
    if (act === 'rules') return { ok: true, rules: readAll(SH.LUAT).map(r => [r.tukhoa, r.nhom]) };
    if (act === 'setRules') return withLock(() => {
      const list = (b.rules || []).filter(x => x && x[0] && ViCore.CAT[x[1]]).map(x => [String(x[0]).slice(0, 60), x[1]]);
      const s = sheet(SH.LUAT); if (s.getLastRow() > 1) s.getRange(2, 1, s.getLastRow() - 1, 2).clearContent();
      if (list.length) s.getRange(2, 1, list.length, 2).setValues(list);
      return { ok: true };
    });
    if (act === 'pending') {
      withLock(reparseNoti);
      const L = loadBrain();
      // g = nhóm đoán từ nội dung chuyển khoản, để nút "Ghi <nhóm>" trên thông báo
      // khoản anh treo lại (kèm việc cần nhắc) chỉ trả cho web (held), APK không nhắc lại
      const open = b.held ? /^(moi|dahoi|khongdoc|treo)$/ : /^(moi|dahoi|khongdoc)$/;
      return { ok: true, rows: readAll(SH.TB).filter(t => open.test(t.trangthai)).map(t => { const nd = (parseBank(t.tieude, t.noidung) || {}).nd || String(t.noidung).slice(0, 120); const o = { id: t.id, luc: stamp(t.luc), a: +t.sotien || 0, st: t.trangthai, nd, g: ViCore.classify(nd, L) }; if (t.trangthai === 'treo') o.nh = String(t.nhac || ''); return o; }), askAfter: +prop('ASK_AFTER_MIN') || 30, no: b.no ? dueDebts() : undefined, today: dayOf(new Date()) };
    }
    // treo khoản lại, chưa ghi, kèm một việc cần nhắc; off = bỏ treo
    if (act === 'hold') return withLock(() => {
      const t = findRow(SH.TB, b.id); if (!t || !/^(moi|dahoi|khongdoc|treo)$/.test(t.trangthai)) return { ok: false, err: 'done' };
      const s = sheet(SH.TB), col = HDR.ThongBao.indexOf('nhac') + 1;
      if (s.getRange(1, col).getValues()[0][0] !== 'nhac') s.getRange(1, col).setValue('nhac'); // Sheet cũ chưa có cột
      setCells(SH.TB, t._row, b.off ? { trangthai: 'dahoi', nhac: '' } : { trangthai: 'treo', nhac: String(b.n || '').slice(0, 200) });
      return { ok: true };
    });
    if (act === 'resolve') return withLock(() => {
      const t = findRow(SH.TB, b.id); if (!t) return { ok: false };
      if (!/^(moi|dahoi|khongdoc|treo)$/.test(t.trangthai)) return { ok: false, err: 'done' };
      if (b.skip) { setCells(SH.TB, t._row, { trangthai: b.skip === 'x' ? 'khongtinh' : 'boqua' }); return { ok: true }; }
      if (!ViCore.CAT[b.c]) return { ok: false };
      const r = notiToTx(t, b.c, String(b.n || ''));
      if (!r) return { ok: false, err: 'amt' }; // thông báo không có số tiền: cần nói kèm số tiền
      return { ok: true, row: pub(r) };
    });
    if (act === 'resolveText') return withLock(() => {
      const t = findRow(SH.TB, b.id); if (!t || !/^(moi|dahoi|khongdoc|treo)$/.test(t.trangthai)) return { ok: false, err: 'done' };
      const r = notiFromText(t, String(b.text || '').slice(0, 300));
      if (r.err) return { ok: false, err: r.err };
      return { ok: true, row: pub(r) };
    });
    if (act === 'config') {
      const f = {};
      if (b.personal != null) f.PERSONAL_ACCT = String(b.personal).replace(/[^\d,\s]/g, '').slice(0, 100);
      if (b.work != null) f.WORK_ACCT = String(b.work).replace(/[^\d,\s]/g, '').slice(0, 100);
      if (b.askAfter != null) f.ASK_AFTER_MIN = String(Math.max(5, Math.min(1440, +b.askAfter || 30)));
      PROPS.setProperties(f); return { ok: true };
    }
    return { ok: false, err: 'act' };
  } catch (e) { log('api-loi', e.stack || e); return { ok: false, err: 'server' }; }
}
// ===== Sổ nợ: ai nợ anh, anh nợ ai; nhắc khi đến hạn =====
// Tách khỏi chi tiêu: khoản nợ không vào GiaoDich, không vào báo cáo chi.
// Mỗi dòng là một khoản nợ. chieu: 'cho' = người ta nợ anh (anh cho vay), 'no' = anh nợ người ta.
// han: ngày đến hạn (trống = không hạn, không nhắc). nhac: hoãn nhắc tới ngày này. xong: ngày trả đủ.
// lichsu: các lần trả, dạng "2026-12-20 500000; ..." (chỉ để anh xem lại).

HDR.SoNo = ['id', 'chieu', 'ten', 'sotien', 'datra', 'han', 'ghichu', 'taoluc', 'xong', 'nhac', 'thongbao', 'lichsu'];
const NO_DAYS = ['han', 'xong', 'nhac'];
const NO_EVERY = 3; // quá hạn thì cứ 3 ngày nhắc lại

function pubDebt(r) {
  const d = k => { const v = normDay(r[k]); return isDay(v) ? v : ''; };
  return { id: String(r.id), k: r.chieu === 'no' ? 'no' : 'cho', t: String(r.ten || ''), a: Math.abs(+r.sotien || 0), p: Math.abs(+r.datra || 0), h: d('han'), n: String(r.ghichu || ''), c: stamp(r.taoluc), x: d('xong'), r: d('nhac'), tb: String(r.thongbao || ''), l: String(r.lichsu || '') };
}
// Ngày nhắc kế tiếp: hạn, hoặc ngày hoãn nếu anh bấm "Nhắc sau"
function debtNext(o) { return o.x || !o.h ? '' : (o.r && o.r > o.h ? o.r : o.h); }
function addDays(day, n) { const t = new Date(day + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }

function debtRow(o) {
  return { id: o.id, chieu: o.k, ten: o.t, sotien: o.a, datra: o.p, han: o.h, ghichu: o.n, taoluc: o.c || nowIso(), xong: o.x, nhac: o.r, thongbao: o.tb, lichsu: o.l };
}
// ghi đè cả dòng (web gửi nguyên bản ghi, nên gửi lại bao nhiêu lần cũng ra cùng kết quả)
function putDebt(o) {
  const s = sheet('SoNo'), cur = findRow('SoNo', o.id), row = cur ? cur._row : s.getLastRow() + 1;
  NO_DAYS.forEach(k => s.getRange(row, HDR.SoNo.indexOf(k) + 1).setNumberFormat('@')); // để Sheets không đổi ngày thành kiểu Date
  const r = debtRow(o);
  s.getRange(row, 1, 1, HDR.SoNo.length).setValues([HDR.SoNo.map(k => txt(r[k] == null ? '' : r[k]))]);
}
function cleanDebt(d) {
  if (!d || !/^[A-Za-z0-9_-]{6,40}$/.test(String(d.id || ''))) return null;
  const a = Math.round(Math.abs(+d.a)), p = Math.round(Math.abs(+d.p || 0));
  if (!isFinite(a) || !a || !isFinite(p)) return null;
  const day = v => isDay(String(v || '')) ? String(v) : '';
  return { id: String(d.id), k: d.k === 'no' ? 'no' : 'cho', t: String(d.t || '').trim().slice(0, 60) || 'Không tên', a, p: Math.min(p, a), h: day(d.h), n: String(d.n || '').slice(0, 300), c: /^\d{4}-\d\d-\d\dT/.test(String(d.c || '')) ? String(d.c) : '', x: day(d.x), r: day(d.r), tb: String(d.tb || '').slice(0, 40), l: String(d.l || '').slice(0, 1000) };
}
// mở lại khoản ngân hàng (hoàn tác "Ghi nợ")
function reopenNoti(id) { const t = id && findRow(SH.TB, id); if (t && t.trangthai === 'sono') setCells(SH.TB, t._row, { trangthai: 'dahoi', giaodich: '' }); }

function debtApi(act, b) {
  if (act === 'debts') return { ok: true, rows: readAll('SoNo').filter(r => r.id).map(pubDebt), today: dayOf(new Date()) };
  if (act === 'debtSave') return withLock(() => {
    const o = cleanDebt(b.d); if (!o) return { ok: false, err: 'bad' };
    // ghi nợ từ khoản ngân hàng đang chờ: khoản đó thôi chờ, không thành khoản chi
    if (b.tb) {
      const t = findRow(SH.TB, b.tb);
      if (!t || !/^(moi|dahoi|khongdoc|treo)$/.test(t.trangthai)) return { ok: false, err: 'done' };
      setCells(SH.TB, t._row, { trangthai: 'sono', giaodich: o.id });
    }
    if (b.untb) reopenNoti(b.untb);
    putDebt(o);
    return { ok: true, row: pubDebt(debtRow(o)) };
  });
  if (act === 'debtDel') return withLock(() => {
    const r = findRow('SoNo', b.id); if (!r) return { ok: true };
    log('xoa-no', JSON.stringify(pubDebt(r)));
    if (b.untb) reopenNoti(b.untb);
    sheet('SoNo').deleteRow(r._row); return { ok: true };
  });
  // nút trên thông báo nhắc nợ (APK): đã trả đủ / nhắc sau 3 ngày
  if (act === 'debtAct') return withLock(() => {
    const r = findRow('SoNo', b.id); if (!r) return { ok: false, err: 'notfound' };
    const o = pubDebt(r), today = dayOf(new Date());
    if (b.op === 'paid') { if (o.p < o.a) o.l = (o.l ? o.l + '; ' : '') + today + ' ' + (o.a - o.p); o.p = o.a; o.x = today; }
    else if (b.op === 'snooze') o.r = addDays(today, NO_EVERY);
    else return { ok: false, err: 'op' };
    putDebt(o); return { ok: true, row: o };
  });
  return null;
}
// Khoản đang mở có hạn, để app Android tự tính lúc nào nhắc (gửi kèm lượt hỏi khoản chờ 15 phút một lần)
function dueDebts() {
  return readAll('SoNo').filter(r => r.id).map(pubDebt).filter(o => !o.x && o.h && o.p < o.a).map(o => ({ id: o.id, k: o.k, t: o.t, a: o.a - o.p, h: o.h, nx: debtNext(o) }));
}
