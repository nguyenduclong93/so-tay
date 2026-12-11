// Sổ tay — file gộp tự động, đừng sửa tay. Nguồn: core/ và apps-script/
// Lõi bóc tách chi tiêu tiếng Việt: thuần, không mạng, không AI.
// Dùng chung cho Apps Script (copy vào Code.gs khi build) và web app.
var ViCore=(function(){
const CATS=[
 ['Ăn uống','#e8251a',0],['Di chuyển','#2f6fdd',0],['Gia đình','#8a5a2b',0],['Hoá đơn & Liên lạc','#3a9bb5',0],['Mua sắm','#c4397a',0],
 ['Thời trang','#a83fa0',0],['Vợ / Người yêu','#e0457b',0],['Bạn bè & Quan hệ','#d98a1e',0],['Giải trí & Thể thao','#7b4fd6',0],
 ['Quà tặng & Hiếu hỷ','#b0662a',0],['Sức khỏe','#1f9d6b',0],['Chăm sóc cá nhân','#9b6bb3',0],['Học tập & Phát triển','#2a8f9e',0],
 ['Du lịch','#0f8fd8',0],['Công việc','#7a7f45',0],['Phí & Phạt','#55606a',0],['Others','#4b4f8a',0],['Khác','#aab3ba',0],
 ['Lương','#0b7a3b',1],['Thưởng','#2fa35a',1],['Thu nhập khác','#78b37a',1],
 ['Cho vay','#999',2],['Trả nợ','#888',2],['Rút tiền','#888',2],['Thu nợ','#3c8f68',3],['Đi vay','#6c9b80',3]];
const CAT=Object.fromEntries(CATS.map(([n,c,i])=>[n,{c,i,pos:i===1||i===3}]));
// gộp nhóm Money Lover cũ, khớp bộ nhóm chuẩn của dự án
const MAP={'Love':'Vợ / Người yêu','Bạn bè & Người yêu':'Vợ / Người yêu','Quần áo':'Thời trang','Giày dép':'Thời trang','Phụ kiện':'Thời trang','Đồ dùng cá nhân':'Mua sắm',
 'Thuốc':'Sức khỏe','Khám chữa bệnh':'Sức khỏe','Thể thao':'Giải trí & Thể thao','Giải trí':'Giải trí & Thể thao','Bạn bè':'Bạn bè & Quan hệ','Networking':'Bạn bè & Quan hệ',
 'Liên lạc':'Hoá đơn & Liên lạc','Hoá đơn điện thoại':'Hoá đơn & Liên lạc','Hoá đơn nước':'Hoá đơn & Liên lạc','Hoá đơn & Tiện ích':'Hoá đơn & Liên lạc',
 'Others':'Others','Khác (chưa rõ)':'Khác','Các chi phí khác':'Khác','Chi phí':'Khác','Tang lễ':'Quà tặng & Hiếu hỷ','Cưới hỏi':'Quà tặng & Hiếu hỷ','Quà tặng & Quyên góp':'Quà tặng & Hiếu hỷ',
 'Đầu tư':'Học tập & Phát triển','Sách':'Học tập & Phát triển','Working Cost':'Công việc','Kinh doanh':'Công việc',
 'Thu lãi':'Thu nhập khác','Được tặng':'Thu nhập khác','Bán đồ':'Thu nhập khác'};
// quy tắc mặc định, có dấu; gõ không dấu thì so bản bỏ dấu
const RULES={
 'Ăn uống':'ăn sáng,ăn trưa,ăn tối,ăn chiều,ăn đêm,ăn vặt,ăn,bún,phở,cơm,bánh mì,bánh,mì tôm,mì,cháo,lẩu,nướng,cafe,cà phê,cf,trà sữa,trà đá,nước,sinh tố,đồ ăn,đi chợ,siêu thị,trái cây,hoa quả,bia,nhậu,xôi,kem,bim bim,thịt,rau,happy friday,highlands,starbucks,circle k,winmart',
 'Di chuyển':'gửi xe,đổ xăng,xăng,grab,taxi,xe ôm,xe bus,xe buýt,vé xe,thay dầu,rửa xe,sửa xe,bơm xe,epass,phí đường,vé tàu,gojek,xanh sm,thuê xe,gửi ô tô',
 'Gia đình':'mẹ,bố,bố mẹ,gia đình,con,tiền điện,tiền nhà,thuê nhà,ông bà,kitty',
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
 'Others':'others',
 'Cho vay':'cho vay,cho mượn',
 'Trả nợ':'trả nợ,trả thẻ,trả góp',
 'Lương':'lương,nhận lương',
 'Thưởng':'thưởng,nhuận bút,hoa hồng',
 'Thu nhập khác ':'được cho,được tặng,được lì xì,mẹ cho,bố cho,mừng tuổi',
 'Thu nợ':'trả nợ mình,trả tiền mình,thu nợ,trả lại mình,trả anh,trả em',
 'Đi vay':'vay của,mượn của,đi vay,vay',
 'Thu nhập khác  ':'bán đồ,bán lại,thanh lý,bán',
 'Thu nhập khác':'thu nhập,tiền lãi,hoàn tiền,cashback,nhận tiền,nhận,được'};
const nfc=s=>s.toLowerCase().normalize('NFC').trim();
const BASE=[];for(const[c,s]of Object.entries(RULES))for(const k of s.split(','))BASE.push([nfc(k),c.trim()]);
const PRI=['Vợ / Người yêu','Thu nợ'];
BASE.sort((a,b)=>(PRI.includes(b[1])-PRI.includes(a[1]))||b[0].length-a[0].length);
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
 const n=nfc(note);if(!n)return 'Khác';
 const plain=!/[^\x00-\x7f]/.test(n);
 if(learn[n]){const t=topc(learn[n]);
  // cùng một cụm có cả thu lẫn chi (vd poker): không có từ báo thu thì nghiêng về chi
  if(CAT[t]?.pos&&!/(thắng|được|nhận|thu|lương|thưởng|bán|trả mình|cho mình)/.test(n)){const e=Object.entries(learn[n]).filter(([c])=>CAT[c]&&!CAT[c].pos).sort((a,b)=>b[1]-a[1])[0];if(e)return e[0]}
  return t}
 for(const[k,c]of RULEX){ if(has(n,k)||(plain&&has(n,un(k)))) return c }
 const w=n.split(/\s+/).filter(Boolean),sc={};
 const grams=[...w,...w.slice(1).map((x,i)=>w[i]+' '+x)];
 for(const g of grams){const h=learn[g];if(h){const s=Object.values(h).reduce((a,b)=>a+b,0);for(const c in h)sc[c]=(sc[c]||0)+h[c]/s*(g.includes(' ')?2:1)}}
 const b=Object.entries(sc).sort((a,b)=>b[1]-a[1])[0];
 return b?b[0]:'Khác';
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
 const sign=CAT[c].pos?1:-1;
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
return {parseText,parseAmount,un,words2num,classify,learnInto,setCustomRules,MAP,nfc,CAT,CATS,iso};
})();
if(typeof module!=='undefined')module.exports=ViCore;
// ===== Sổ tay: bộ não chạy trên Google Apps Script, gắn với Google Sheet của anh =====
// Không gọi AI. Mọi khoá bí mật nằm trong Script Properties, không nằm trong code.

const TZ = 'Asia/Ho_Chi_Minh';
const SH = { GD: 'GiaoDich', TB: 'ThongBao', HOC: 'Hoc', LUAT: 'Luat', LOG: 'NhatKy' };
const HDR = {
  GiaoDich: ['id', 'ngay', 'sotien', 'nhom', 'ghichu', 'nguon', 'taoluc', 'ref', 'thongbao'],
  ThongBao: ['id', 'luc', 'app', 'tieude', 'noidung', 'sotien', 'taikhoan', 'trangthai', 'giaodich', 'msg'],
  Hoc: ['cum', 'nhom', 'diem'],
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
function setCells(name, row, obj) {
  const s = sheet(name), h = HDR[name];
  for (const k in obj) { const j = h.indexOf(k); if (j >= 0) s.getRange(row, j + 1).setValue(obj[k]); }
}
function normDay(v) { return v instanceof Date ? dayOf(v) : String(v).slice(0, 10); }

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
  if (fresh.length) s.getRange(s.getLastRow() + 1, 1, fresh.length, 3).setValues(fresh);
}

// ---------- giao dịch ----------
function addTx(items, source, ref) {
  const s = sheet(SH.GD), out = [];
  const rows = items.map(t => {
    const r = { id: uid(), ngay: t.d, sotien: t.a, nhom: t.c, ghichu: t.n || '', nguon: source, taoluc: nowIso(), ref: ref || '', thongbao: t.tb || '' };
    out.push(r); return HDR.GiaoDich.map(k => r[k]);
  });
  if (rows.length) {
    const start = s.getLastRow() + 1;
    s.getRange(start, 1, rows.length, rows[0].length).setValues(rows);
    s.getRange(start, 2, rows.length, 1).setNumberFormat('@');
  }
  return out;
}
function catKind(c) { const x = ViCore.CAT[c]; return x ? x.i : 0; }

// ---------- web: điểm vào ----------
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (!prop('OWNER_ID')) return HtmlService.createHtmlOutput(SETUP_HTML).setTitle('Cài đặt Sổ tay').addMetaTag('viewport', 'width=device-width, initial-scale=1');
  return HtmlService.createHtmlOutput('<p style="font:16px sans-serif;padding:24px">Sổ tay đã cài đặt xong. Mở bot Telegram để dùng.</p>');
}

function doPost(e) {
  const p = (e && e.parameter) || {};
  const body = (e && e.postData && e.postData.contents) || '';
  // Telegram gọi vào kèm ?k=TG_KEY. Trả HtmlOutput (không phải ContentService) để tránh lỗi 302 khiến Telegram gửi lặp.
  if (p.k && prop('TG_KEY') && safeEq(p.k, prop('TG_KEY'))) {
    try { handleUpdate(JSON.parse(body)); } catch (err) { log('tg-loi', err.stack || err); }
    return HtmlService.createHtmlOutput('ok');
  }
  let b = {};
  try { b = JSON.parse(body); } catch (err) { return json({ ok: false }); }
  if (b.t === 'noti') {
    if (!prop('APP_KEY') || !safeEq(b.k, prop('APP_KEY'))) return json({ ok: false });
    try { return json(withLock(() => handleNoti(b))); } catch (err) { log('noti-loi', err.stack || err); return json({ ok: false }); }
  }
  return json(api(b, p));
}
function json(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

// ---------- trang cài đặt lần đầu (chỉ dùng được khi chưa có chủ) ----------
const SETUP_HTML = `<!doctype html><meta charset="utf-8"><style>body{font:16px system-ui,sans-serif;max-width:520px;margin:24px auto;padding:0 16px;color:#222}input,button{font:inherit;padding:10px;width:100%;box-sizing:border-box;margin:6px 0}button{background:#1a7f5a;color:#fff;border:0;border-radius:8px}#out{margin-top:16px;line-height:1.5}a.big{display:block;text-align:center;background:#2a8bd8;color:#fff;padding:14px;border-radius:8px;text-decoration:none;margin-top:8px}</style>
<h2>Cài đặt Sổ tay</h2><p>Dán token bot lấy từ BotFather vào đây. Token chỉ lưu trong Apps Script của anh.</p>
<input id="t" placeholder="1234567890:AA..." autocomplete="off"><button id="b">Kết nối bot</button><div id="out"></div>
<script>document.getElementById('b').onclick=function(){var o=document.getElementById('out');o.textContent='Đang kết nối...';google.script.run.withSuccessHandler(function(r){if(!r.ok){o.textContent=r.msg;return}o.innerHTML='Xong. Bấm nút dưới để mở bot và nhận quyền chủ (chỉ dùng được một lần):<a class="big" target="_blank" href="'+r.link+'">Mở @'+r.bot+'</a>'}).withFailureHandler(function(e){o.textContent='Lỗi: '+e.message}).setupBot(document.getElementById('t').value.trim())}</script>`;

function setupBot(token) {
  if (prop('OWNER_ID')) return { ok: false, msg: 'Đã có chủ, không cài lại được từ đây.' };
  if (!/^\d{6,12}:[A-Za-z0-9_-]{30,}$/.test(token || '')) return { ok: false, msg: 'Token không đúng dạng.' };
  const me = JSON.parse(UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/getMe', { muteHttpExceptions: true }).getContentText());
  if (!me.ok) return { ok: false, msg: 'Telegram không nhận token này.' };
  const tgKey = randKey(40), claim = randKey(24);
  PROPS.setProperties({ TG_TOKEN: token, TG_KEY: tgKey, CLAIM: claim, BOT_USER: me.result.username });
  if (!prop('APP_KEY')) PROPS.setProperty('APP_KEY', randKey(40));
  if (!prop('WEB_KEY')) PROPS.setProperty('WEB_KEY', randKey(40));
  if (!prop('BANK_APPS')) PROPS.setProperty('BANK_APPS', DEFAULT_BANK_APPS);
  if (!prop('ASK_AFTER_MIN')) PROPS.setProperty('ASK_AFTER_MIN', '30');
  Object.values(SH).forEach(sheet);
  const url = ScriptApp.getService().getUrl();
  const r = tg('setWebhook', { url: url + '?k=' + tgKey, allowed_updates: ['message', 'callback_query'], drop_pending_updates: true, max_connections: 1 });
  if (!r.ok) return { ok: false, msg: 'Không đặt được webhook: ' + r.description };
  ensureTrigger();
  return { ok: true, bot: me.result.username, link: 'https://t.me/' + me.result.username + '?start=' + claim };
}
function ensureTrigger() {
  if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'askPending'))
    ScriptApp.newTrigger('askPending').timeBased().everyMinutes(10).create();
}
// Chạy tay trong trình soạn thảo nếu cần đặt lại webhook sau khi Deploy phiên bản mới
function resetWebhook() {
  const url = ScriptApp.getService().getUrl();
  Logger.log(JSON.stringify(tg('setWebhook', { url: url + '?k=' + prop('TG_KEY'), allowed_updates: ['message', 'callback_query'], max_connections: 1 })));
}
// ===== Telegram bot =====
function tok() { return prop('TG_TOKEN'); }
function tg(method, payload) {
  const r = UrlFetchApp.fetch('https://api.telegram.org/bot' + tok() + '/' + method, {
    method: 'post', contentType: 'application/json', payload: JSON.stringify(payload), muteHttpExceptions: true
  });
  try { return JSON.parse(r.getContentText()); } catch (e) { return { ok: false }; }
}
function send(text, extra) {
  return tg('sendMessage', Object.assign({ chat_id: prop('OWNER_ID'), text: text, parse_mode: 'HTML', disable_web_page_preview: true }, extra || {}));
}
function apiId() { const m = /\/s\/([^/]+)\/exec/.exec(ScriptApp.getService().getUrl() || ''); return m ? m[1] : ''; }
function webUrl() { return (prop('WEB_URL') || 'https://nguyenduclong93.github.io/so-tay/') + '?a=' + apiId(); }

const CAT_NAMES = () => ViCore.CATS.map(c => c[0]);

function handleUpdate(u) {
  if (!u || !u.update_id) return;
  const cache = CacheService.getScriptCache();
  if (cache.get('u' + u.update_id)) return;      // Telegram gửi lặp thì bỏ
  cache.put('u' + u.update_id, '1', 21600);

  const owner = prop('OWNER_ID');
  if (u.callback_query) {
    const q = u.callback_query;
    if (!owner || String(q.from.id) !== owner) return;
    withLock(() => onButton(q));
    return;
  }
  const m = u.message;
  if (!m || !m.from || m.chat.type !== 'private') return;
  const text = (m.text || '').trim();

  // Nhận chủ lần đầu bằng mã một lần từ trang cài đặt
  if (!owner) {
    const claim = prop('CLAIM');
    if (claim && /^\/start\s+/.test(text) && safeEq(text.replace(/^\/start\s+/, ''), claim)) {
      PROPS.setProperty('OWNER_ID', String(m.from.id));
      PROPS.deleteProperty('CLAIM');
      send('Xong, bot giờ chỉ nghe anh.\n\nGõ hoặc nói kiểu: <i>ăn trưa 45k</i>, <i>hôm qua đổ xăng 80 nghìn và gửi xe 5k</i>.\n/app mở báo cáo · /homnay /tuan /thang · /xoa xoá khoản vừa ghi · /cho các khoản ngân hàng chưa nhập\n\nKhoá cho app Android (dán vào app khi được hỏi):\n<code>' + appConfigCode() + '</code>');
    }
    return;
  }
  if (String(m.from.id) !== owner) return;       // người lạ: im lặng
  if (!text) { send('Em chỉ đọc chữ. Anh nói qua Wispr rồi gửi chữ giúp em.'); return; }
  withLock(() => onText(m, text));
}

// Mã cấu hình cho APK: địa chỉ + khoá, gói trong một chuỗi để dán một lần
function appConfigCode() { return Utilities.base64EncodeWebSafe(JSON.stringify({ u: ScriptApp.getService().getUrl(), k: prop('APP_KEY') })); }

function onText(m, text) {
  const cmd = (/^\/(\w+)/.exec(text) || [])[1];
  if (cmd) return onCommand(cmd.toLowerCase(), text);

  // Trả lời vào tin bot hỏi về khoản ngân hàng
  if (m.reply_to_message) {
    const tb = readAll(SH.TB).filter(r => String(r.msg) === String(m.reply_to_message.message_id))[0];
    if (tb) return resolveNotiByText(tb, text);
  }
  const L = loadBrain();
  const items = ViCore.parseText(text, new Date(), L);
  if (!items.length) {
    // không có số tiền: nếu đang có đúng một khoản ngân hàng chờ hỏi thì gán luôn
    const wait = readAll(SH.TB).filter(r => r.trangthai === 'dahoi');
    if (wait.length === 1) return resolveNotiByText(wait[0], text);
    send('Em chưa thấy số tiền. Thử: <i>ăn trưa 45k</i>');
    return;
  }
  const rows = addTx(items, 'tele', 'm' + m.message_id);
  rows.forEach(r => matchTxToNoti(r));
  replyRows(rows);
}

function rowLine(r) {
  const k = catKind(r.nhom), sign = k === 1 || k === 3 ? '+' : '−';
  return sign + fmt(r.sotien) + ' · <b>' + esc(r.nhom) + '</b>' + (r.ghichu ? ' · ' + esc(r.ghichu) : '') + (r.ngay !== dayOf(new Date()) ? ' · ' + r.ngay.slice(8, 10) + '/' + r.ngay.slice(5, 7) : '') + (r.thongbao ? ' 🏦' : '');
}
function replyRows(rows) {
  const kb = rows.map((r, i) => [
    { text: (rows.length > 1 ? (i + 1) + '. ' : '') + 'Đổi nhóm', callback_data: 'n|' + r.id },
    { text: 'Xoá', callback_data: 'd|' + r.id }]);
  send(rows.map((r, i) => (rows.length > 1 ? (i + 1) + '. ' : '') + rowLine(r)).join('\n'), { reply_markup: { inline_keyboard: kb } });
}
function catKeyboard(prefix, id) {
  const names = CAT_NAMES(), kb = [];
  for (let i = 0; i < names.length; i += 3) kb.push(names.slice(i, i + 3).map((n, j) => ({ text: n, callback_data: prefix + '|' + id + '|' + (i + j) })));
  return kb;
}

function onButton(q) {
  const [act, id, x] = String(q.data || '').split('|');
  const msg = q.message, edit = (text, kb) => tg('editMessageText', { chat_id: msg.chat.id, message_id: msg.message_id, text: text, parse_mode: 'HTML', reply_markup: kb ? { inline_keyboard: kb } : undefined });
  const ack = t => tg('answerCallbackQuery', { callback_query_id: q.id, text: t || '' });

  if (act === 'n') { edit(msg.text ? esc(msg.text) + '\n\nChọn nhóm:' : 'Chọn nhóm:', catKeyboard('c', id)); return ack(); }
  if (act === 'c') {
    const r = findRow(SH.GD, id), cat = CAT_NAMES()[+x];
    if (!r || !cat) return ack('Không thấy khoản này');
    const k = catKind(cat), amt = Math.abs(+r.sotien) * (k === 1 || k === 3 ? 1 : -1);
    setCells(SH.GD, r._row, { nhom: cat, sotien: amt });
    learn(r.ghichu, cat);
    r.nhom = cat; r.sotien = amt; r.ngay = normDay(r.ngay);
    edit('✓ ' + rowLine(r), [[{ text: 'Đổi nhóm', callback_data: 'n|' + id }, { text: 'Xoá', callback_data: 'd|' + id }]]);
    return ack('Đã đổi, lần sau em nhớ');
  }
  if (act === 'd') {
    const r = findRow(SH.GD, id);
    if (r) { unlinkNoti(r); sheet(SH.GD).deleteRow(r._row); }
    edit('<s>' + esc(msg.text || '') + '</s>\nĐã xoá.');
    return ack('Đã xoá');
  }
  // các nút trên tin hỏi khoản ngân hàng
  if (act === 'k' || act === 's' || act === 'x' || act === 'm') {
    const tb = findRow(SH.TB, id);
    if (!tb || (tb.trangthai !== 'dahoi' && tb.trangthai !== 'moi')) { edit(esc(msg.text || '') + '\n(đã xử lý)'); return ack(); }
    if (act === 'm') { edit(esc(msg.text || '') + '\n\nChọn nhóm:', catKeyboard('k', id)); return ack(); }
    if (act === 's') { setCells(SH.TB, tb._row, { trangthai: 'boqua' }); edit(esc(msg.text || '') + '\n→ Bỏ qua.'); return ack(); }
    if (act === 'x') { setCells(SH.TB, tb._row, { trangthai: 'khongtinh' }); edit(esc(msg.text || '') + '\n→ Không tính vào chi tiêu.'); return ack(); }
    const cat = CAT_NAMES()[+x];
    const r = notiToTx(tb, cat, '');
    edit('✓ ' + rowLine(r), [[{ text: 'Đổi nhóm', callback_data: 'n|' + r.id }, { text: 'Xoá', callback_data: 'd|' + r.id }]]);
    return ack('Đã ghi');
  }
  ack();
}

function onCommand(cmd, text) {
  if (cmd === 'start' || cmd === 'help') return send('Gõ hoặc nói: <i>ăn trưa 45k</i>, <i>hôm qua cafe với vợ 120k</i>, <i>nhận lương 30 triệu</i>.\n/app mở báo cáo · /homnay /tuan /thang · /xoa xoá khoản vừa ghi · /cho khoản ngân hàng chưa nhập · /khoa lấy lại mã cho app Android');
  if (cmd === 'homnay') return send(report(dayOf(new Date()), dayOf(new Date()), 'Hôm nay'));
  if (cmd === 'tuan') { const d = new Date(); const back = (d.getDay() + 6) % 7; const s = new Date(d.getTime() - back * 864e5); return send(report(dayOf(s), dayOf(d), 'Tuần này')); }
  if (cmd === 'thang') { const t = dayOf(new Date()); return send(report(t.slice(0, 8) + '01', t, 'Tháng ' + (+t.slice(5, 7)))); }
  if (cmd === 'xoa') {
    const all = readAll(SH.GD).filter(r => r.nguon === 'tele' || r.nguon === 'web' || r.nguon === 'bank');
    const r = all[all.length - 1];
    if (!r) return send('Chưa có khoản nào.');
    r.ngay = normDay(r.ngay);
    return send('Xoá khoản này?\n' + rowLine(r), { reply_markup: { inline_keyboard: [[{ text: 'Xoá', callback_data: 'd|' + r.id }]] } });
  }
  if (cmd === 'cho') {
    const w = readAll(SH.TB).filter(r => r.trangthai === 'moi' || r.trangthai === 'dahoi');
    if (!w.length) return send('Không có khoản ngân hàng nào đang chờ.');
    w.forEach(askOne);
    return;
  }
  if (cmd === 'app') return send('Mở sổ:', { reply_markup: { inline_keyboard: [[{ text: 'Mở trong Telegram', web_app: { url: webUrl() } }], [{ text: 'Mở trên trình duyệt', url: webUrl() + '#k=' + prop('WEB_KEY') }]] } });
  if (cmd === 'khoa') return send('Mã cho app Android:\n<code>' + appConfigCode() + '</code>');
  send('Em không biết lệnh này. Gõ /help.');
}

function report(from, to, title) {
  const rows = readAll(SH.GD).filter(r => { const d = normDay(r.ngay); return d >= from && d <= to; });
  const by = {}; let chi = 0, thu = 0;
  rows.forEach(r => { const k = catKind(r.nhom), v = Math.abs(+r.sotien); if (k === 0) { chi += v; by[r.nhom] = (by[r.nhom] || 0) + v; } else if (k === 1) thu += v; });
  const top = Object.entries(by).sort((a, b) => b[1] - a[1]);
  const big = (by['Gia đình'] || 0) + (by['Others'] || 0);
  let s = '<b>' + title + '</b>: chi ' + fmt(chi) + (thu ? ' · thu ' + fmt(thu) : '');
  if (big && big < chi) s += '\nKhông tính Gia đình & Others: ' + fmt(chi - big);
  if (top.length) s += '\n\n' + top.map(([c, v]) => esc(c) + ': ' + fmt(v)).join('\n');
  return s;
}
// ===== Thông báo ngân hàng: lưới an toàn, không tự ghi =====
// APK gửi nguyên văn thông báo (đã lọc OTP trên máy). Ở đây: bóc số tiền, lọc tài khoản,
// khớp với khoản anh đã nhập tay; khoản nào không khớp thì sau ASK_AFTER_MIN phút bot hỏi.

const OTP_RE = /\b(otp|smart\s?otp|passcode|verification)\b|m[aã]\s*x[aá]c\s*(th[uự]c|nh[aậ]n)|m[aậ]t\s*kh[aẩ]u|kh[oô]ng\s*(chia\s*s[eẻ]|cung\s*c[aấ]p)/i;

function digits(s) { return String(s || '').replace(/\D/g, ''); }
function acctList(k) { return prop(k).split(/[,\s]+/).map(digits).filter(x => x.length >= 3); }
function acctMatch(acct, list) {
  const a = digits(acct); if (!a) return false;
  return list.some(x => a.endsWith(x.slice(-4)) || x.endsWith(a.slice(-4)));
}

// Bóc một thông báo biến động số dư (viết chung cho nhiều mẫu; thêm mẫu riêng khi có ảnh thật)
function parseBank(title, text) {
  const s = (String(title || '') + '\n' + String(text || '')).replace(/ /g, ' ');
  const u = ViCore.un(s);
  let amt = null, m;
  const NUM = '(\\d{1,3}(?:[.,]\\d{3})+|\\d{4,})(?:[.,]\\d{1,2})?';
  // 1) có dấu +/- ngay trước số tiền
  if ((m = new RegExp('([+-])\\s?' + NUM + '\\s*(?:vnd|d\\b|đ)', 'i').exec(u))) amt = (m[1] === '-' ? -1 : 1) * +m[2].replace(/[.,]/g, '');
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
  return { amt: amt, acct: acct.replace(/[^\dxX*]/g, ''), nd: nd.slice(0, 200) };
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
  if (!p) row.trangthai = 'khongdoc';
  else {
    const work = acctList('WORK_ACCT'), mine = acctList('PERSONAL_ACCT');
    if (work.length && acctMatch(p.acct, work)) row.trangthai = 'congviec';
    else if (mine.length && p.acct && !acctMatch(p.acct, mine)) row.trangthai = 'congviec';
    else if (p.amt > 0 && prop('ASK_INCOMING') !== '1') row.trangthai = 'tienvao';
  }
  sheet(SH.TB).appendRow(HDR.ThongBao.map(k => row[k]));
  row._row = sheet(SH.TB).getLastRow();
  if (row.trangthai === 'moi') matchNotiToTx(row);
  return { ok: true, status: row.trangthai };
}

// khoản nhập tay cùng số tiền, cùng ngày (±1), chưa gắn thông báo nào
function matchNotiToTx(tb) {
  const day = String(tb.luc).slice(0, 10), amt = +tb.sotien;
  const cands = readAll(SH.GD).filter(r => !r.thongbao && (r.nguon === 'tele' || r.nguon === 'web') && Math.abs(+r.sotien) === Math.abs(amt) && Math.sign(+r.sotien) === Math.sign(amt) && Math.abs(new Date(normDay(r.ngay)) - new Date(day)) <= 864e5);
  if (!cands.length) return false;
  const r = cands[cands.length - 1];
  setCells(SH.GD, r._row, { thongbao: tb.id });
  setCells(SH.TB, tb._row, { trangthai: 'khop', giaodich: r.id });
  return true;
}
function matchTxToNoti(tx) {
  const amt = +tx.sotien;
  const cands = readAll(SH.TB).filter(t => (t.trangthai === 'moi' || t.trangthai === 'dahoi') && +t.sotien === amt && Math.abs(new Date(String(t.luc).slice(0, 10)) - new Date(tx.ngay)) <= 864e5);
  if (!cands.length) return false;
  const t = cands[cands.length - 1];
  setCells(SH.TB, t._row, { trangthai: 'khop', giaodich: tx.id });
  const g = findRow(SH.GD, tx.id); if (g) setCells(SH.GD, g._row, { thongbao: t.id });
  tx.thongbao = t.id;
  if (t.msg) tg('editMessageText', { chat_id: prop('OWNER_ID'), message_id: +t.msg, text: '✓ Đã khớp: ' + fmt(amt) + (tx.ghichu ? ' · ' + tx.ghichu : ''), parse_mode: 'HTML' });
  return true;
}
function unlinkNoti(tx) {
  if (!tx.thongbao) return;
  const t = findRow(SH.TB, tx.thongbao);
  if (t) setCells(SH.TB, t._row, { trangthai: 'moi', giaodich: '', msg: '' });
}

function notiLine(t) {
  const hm = String(t.luc).slice(11, 16), d = String(t.luc).slice(8, 10) + '/' + String(t.luc).slice(5, 7);
  const p = parseBank(t.tieude, t.noidung) || {};
  return '🏦 ' + (+t.sotien < 0 ? '−' : '+') + fmt(t.sotien) + ' lúc ' + hm + ' ' + d + (p.nd ? '\n<i>' + esc(p.nd) + '</i>' : '');
}
function askOne(t) {
  const p = parseBank(t.tieude, t.noidung) || {};
  loadBrain();
  const guess = p.nd ? ViCore.parseText('1k ' + p.nd)[0] : null;
  const names = CAT_NAMES(), row1 = [];
  if (guess && guess.c !== 'Khác') row1.push({ text: guess.c, callback_data: 'k|' + t.id + '|' + names.indexOf(guess.c) });
  row1.push({ text: 'Chọn nhóm…', callback_data: 'm|' + t.id });
  const r = send(notiLine(t) + '\nKhoản gì anh? Trả lời tin này bằng chữ hoặc giọng.', { reply_markup: { inline_keyboard: [row1, [{ text: 'Không tính', callback_data: 'x|' + t.id }, { text: 'Bỏ qua', callback_data: 's|' + t.id }]] } });
  if (r && r.ok) setCells(SH.TB, t._row, { trangthai: 'dahoi', msg: r.result.message_id });
}
// chạy mỗi 10 phút
function askPending() {
  if (!prop('OWNER_ID')) return;
  const h = +Utilities.formatDate(new Date(), TZ, 'H');
  if (h < 7 || h >= 23) return;                 // không làm phiền ban đêm
  const wait = (+prop('ASK_AFTER_MIN') || 30) * 60000, now = Date.now();
  withLock(() => {
    readAll(SH.TB).filter(t => t.trangthai === 'moi').forEach(t => {
      const at = Utilities.parseDate(String(t.luc), TZ, "yyyy-MM-dd'T'HH:mm:ss").getTime();
      if (now - at >= wait) askOne(t);
    });
  });
}

function notiToTx(tb, cat, note) {
  const k = catKind(cat), amt = Math.abs(+tb.sotien) * (k === 1 || k === 3 ? 1 : -1);
  const p = parseBank(tb.tieude, tb.noidung) || {};
  const r = addTx([{ d: String(tb.luc).slice(0, 10), a: amt, c: cat, n: note || p.nd || '', tb: tb.id }], 'bank', tb.id)[0];
  setCells(SH.TB, tb._row, { trangthai: 'khop', giaodich: r.id });
  if (note) learn(note, cat);
  return r;
}
function resolveNotiByText(tb, text) {
  const L = loadBrain();
  const parsed = ViCore.parseText(text, new Date(), L)[0];
  let cat, note;
  if (parsed) { cat = parsed.c; note = parsed.n; }
  else { cat = ViCore.parseText('1k ' + text, new Date(), L)[0].c; note = text.charAt(0).toUpperCase() + text.slice(1); }
  const r = notiToTx(tb, cat, note);
  if (tb.msg) tg('editMessageText', { chat_id: prop('OWNER_ID'), message_id: +tb.msg, text: notiLine(tb) + '\n→ đã ghi', parse_mode: 'HTML' });
  replyRows([r]);
}
// ===== API cho web app / Telegram mini app =====
// Xác thực: chữ ký Telegram (initData, mở trong Telegram) hoặc WEB_KEY (mở trên trình duyệt).

function hex(bytes) { return bytes.map(b => ('0' + (b & 255).toString(16)).slice(-2)).join(''); }
function verifyInit(init) {
  if (!init || !tok() || !prop('OWNER_ID')) return false;
  const pairs = String(init).split('&').map(kv => { const i = kv.indexOf('='); return [decodeURIComponent(kv.slice(0, i)), decodeURIComponent(kv.slice(i + 1).replace(/\+/g, '%20'))]; });
  const hash = (pairs.find(p => p[0] === 'hash') || [])[1];
  if (!hash) return false;
  const check = pairs.filter(p => p[0] !== 'hash').sort((a, b) => a[0] < b[0] ? -1 : 1).map(p => p[0] + '=' + p[1]).join('\n');
  const secret = Utilities.computeHmacSha256Signature(Utilities.newBlob(tok()).getBytes(), Utilities.newBlob('WebAppData').getBytes());
  const sig = hex(Utilities.computeHmacSha256Signature(Utilities.newBlob(check).getBytes(), secret));
  if (!safeEq(sig, hash)) return false;
  const user = JSON.parse((pairs.find(p => p[0] === 'user') || [])[1] || '{}');
  const authDate = +((pairs.find(p => p[0] === 'auth_date') || [])[1] || 0);
  return String(user.id) === prop('OWNER_ID') && (Date.now() / 1000 - authDate) < 7 * 86400;
}
function authed(b) {
  if (b.key && prop('WEB_KEY') && safeEq(b.key, prop('WEB_KEY'))) return true;
  if (b.init && verifyInit(b.init)) return true;
  return false;
}

function pub(r) { return { id: r.id, d: normDay(r.ngay), a: +r.sotien, c: r.nhom, n: r.ghichu, s: r.nguon, b: r.thongbao ? 1 : 0 }; }

function api(b) {
  if (!authed(b)) {
    // chậm lại một chút để đoán khoá vô ích
    Utilities.sleep(800);
    return { ok: false, err: 'auth' };
  }
  const act = b.act || b.api;
  try {
    if (act === 'meta') return { ok: true, cats: ViCore.CATS, bot: prop('BOT_USER'), personal: prop('PERSONAL_ACCT'), work: prop('WORK_ACCT'), askAfter: prop('ASK_AFTER_MIN') };
    if (act === 'list') {
      const from = String(b.from || '0000'), to = String(b.to || '9999');
      return { ok: true, rows: readAll(SH.GD).map(pub).filter(r => r.d >= from && r.d <= to) };
    }
    if (act === 'parse') { const L = loadBrain(); return { ok: true, items: ViCore.parseText(String(b.text || ''), new Date(), L) }; }
    if (act === 'add') return withLock(() => {
      const items = (b.items || []).filter(t => t && ViCore.CAT[t.c] && /^\d{4}-\d\d-\d\d$/.test(t.d) && isFinite(+t.a)).map(t => ({ d: t.d, a: Math.round(+t.a), c: t.c, n: String(t.n || '').slice(0, 300) }));
      const rows = addTx(items, 'web', '');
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
      unlinkNoti(r); sheet(SH.GD).deleteRow(r._row); return { ok: true };
    });
    if (act === 'rules') return { ok: true, rules: readAll(SH.LUAT).map(r => [r.tukhoa, r.nhom]) };
    if (act === 'setRules') return withLock(() => {
      const list = (b.rules || []).filter(x => x && x[0] && ViCore.CAT[x[1]]).map(x => [String(x[0]).slice(0, 60), x[1]]);
      const s = sheet(SH.LUAT); if (s.getLastRow() > 1) s.getRange(2, 1, s.getLastRow() - 1, 2).clearContent();
      if (list.length) s.getRange(2, 1, list.length, 2).setValues(list);
      return { ok: true };
    });
    if (act === 'pending') return { ok: true, rows: readAll(SH.TB).filter(t => t.trangthai === 'moi' || t.trangthai === 'dahoi' || t.trangthai === 'khongdoc').map(t => ({ id: t.id, luc: String(t.luc), a: +t.sotien || 0, st: t.trangthai, nd: (parseBank(t.tieude, t.noidung) || {}).nd || String(t.noidung).slice(0, 120) })) };
    if (act === 'resolve') return withLock(() => {
      const t = findRow(SH.TB, b.id); if (!t) return { ok: false };
      if (b.skip) { setCells(SH.TB, t._row, { trangthai: b.skip === 'x' ? 'khongtinh' : 'boqua' }); return { ok: true }; }
      if (!ViCore.CAT[b.c]) return { ok: false };
      const r = notiToTx(t, b.c, String(b.n || ''));
      if (t.msg) tg('editMessageText', { chat_id: prop('OWNER_ID'), message_id: +t.msg, text: notiLine(t) + '\n→ đã ghi trên web', parse_mode: 'HTML' });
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
