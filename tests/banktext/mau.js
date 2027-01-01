// Xuất mẫu thông báo (dữ liệu giả) kèm kết quả đọc của máy chủ để Thu.kt so
const { G, props } = require('../run.js'); const fs = require('fs'), path = require('path');
props.PERSONAL_ACCT = '42'; props.WORK_ACCT = '31';
const nb = '\u00a0';
const mau = [
  ['- 70,000 đ', 'Tài khoản: ***42\nSố dư: 1,000,000 đ\nCA PHE GIA'],
  ['\u2212' + nb + '70,000' + nb + '₫', 'Tài khoản: ***42\nSố dư: 1,000,000 ₫\nNGUYEN VAN GIA chuyen khoan tien an'],
  ['- 1,250,000 đ', 'Tài khoản: ***31\nSố dư: 9,000,000 đ\nMUA HANG'],
  ['+ 500,000 đ', 'Tài khoản: ***42\nSố dư: 1,500,000 đ\nHOAN TIEN'],
  ['VPBank', 'TK 123456742 -64,000 VND. ND: THANH TOAN QR QUAN GIA'],
  ['VPBank', 'TK 123456742 -64.000 VND luc 10:20. SD 1.000.000 VND. ND: GRAB GIA SD 5'],
  ['VPBank', 'TK 0099 -20,000VND ND: LA'],
  ['Biến động số dư', 'Ghi nợ 35,000 VND tài khoản 1242. Nội dung: GUI XE'],
  ['Biến động số dư', 'Ghi có 35,000 VND tài khoản 1242. Nội dung: HOAN'],
  ['Khuyến mãi', 'Ưu đãi cuối tuần cho anh'],
  ['- 2,500 đ', 'Phi dich vu'],
  ['+ 321 đ', 'Tài khoản: ***31\nSố dư: 1,000,321 đ\nNhan lai tu tai khoan 31413131-20260131'],
  ['- 500 ₫', 'Tài khoản: ***42\nSố dư: 999,500 ₫\nThanh toan phi 12345678'],
  ['Tin 24 d', 'Tài khoản: ***42\nGhi nợ 35,000 VND'],
];
const ket = mau.map(([title, text]) => { const p = G('parseBank')(title, text);
  return { title, text, want: p ? [p.amt, p.acct, p.nd, G('notiStatus')(p) !== 'congviec'].join('|') : 'null' }; });
fs.mkdirSync(path.join(__dirname, 'build'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'build/mau.json'), JSON.stringify(ket));
