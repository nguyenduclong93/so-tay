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
