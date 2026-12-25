// Menguji dugaan dari pembacaan kode. Data diarahkan ke folder sementara, jadi data/ dan src/ tidak tersentuh.
// Pakai: node bukti/tahap-4/cek-dugaan.mjs
import { app } from '../../src/app.js';
import { booksRepository, membersRepository, loansRepository } from '../../src/data/repositories.js';
import { mkdtemp, readdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os'; import { join } from 'node:path'; import http from 'node:http';
console.error=()=>{};
const dir=await mkdtemp(join(tmpdir(),'cek-'));
booksRepository.filePath=join(dir,'books.json');membersRepository.filePath=join(dir,'members.json');loansRepository.filePath=join(dir,'loans.json');
const s=app.listen(0);await new Promise(r=>s.once('listening',r));const b=`http://localhost:${s.address().port}/api/v1`;
const c=async(k,m,u,body,h={'content-type':'application/json'})=>{const r=await fetch(b+u,{method:m,headers:body===undefined?{}:h,body:body===undefined?undefined:typeof body==='string'?body:JSON.stringify(body),signal:AbortSignal.timeout(4000)});const t=await r.text();console.log(`${k} | ${m} ${u.replace(/[0-9a-f-]{36}/gi,x=>x===x.toUpperCase()?'<ID-BESAR>':'<id>')} -> ${r.status} ${r.headers.get('allow')?'allow='+r.headers.get('allow'):''} ${t.slice(0,420)}`);try{return JSON.parse(t).data}catch{}};
const B=(i,x={})=>({title:'T',author:'A',isbn:i,category:'C',totalCopies:3,...x});
const b1=await c('ISBN bertanda hubung','POST','/books',B('978-0000000001'));await c('ISBN sama tanpa tanda hubung','POST','/books',B('9780000000001'));await c('ISBN huruf','POST','/books',B('abcdefghij'));
const m=await c('anggota premium','POST','/members',{name:'N',email:'a@b.co',phone:'x',membershipType:'premium'});
await c('UUID huruf besar','GET','/books/'+b1.id.toUpperCase());await c('UUID huruf besar','POST','/loans',{bookId:b1.id.toUpperCase(),memberId:m.id});
for(let i=1;i<=4;i++)await c('premium pinjam ke-'+i,'POST','/loans',{bookId:i===4?(await c('  buku lain','POST','/books',B('1111111111'))).id:b1.id,memberId:m.id});
await c('urutan cek: body salah + id tidak ada','PATCH','/books/00000000-0000-4000-8000-000000000000',{});
await c('urutan cek: stok habis + batas pinjaman','POST','/loans',{bookId:b1.id,memberId:m.id});
await c('page kosong','GET','/books?page=');await c('limit heksadesimal','GET','/books?limit=0x10');await c('sortBy dua kali','GET','/books?sortBy=title&sortBy=isbn');await c('order huruf besar','GET','/books?order=DESC&limit=1');
await c('limit 0 di loans','GET','/loans?limit=0');await c('limit 0 di members','GET','/members?limit=0');await c('overdue=TRUE','GET','/loans?overdue=TRUE&limit=1');await c('overdue=false','GET','/loans?overdue=false&limit=1');await c('status dua kali','GET','/loans?status=active&status=returned');
await c('bukan JSON','POST','/books','halo',{'content-type':'text/plain'});await c('charset tidak didukung','POST','/books','{}',{'content-type':'application/json; charset=latin-9'});await c('array','POST','/books',[]);await c('primitif','POST','/books','123');
await c('OPTIONS','OPTIONS','/books');await c('huruf besar + garis miring','GET','/BOOKS/?limit=1');await c('HEAD','HEAD','/books');
const L=JSON.parse(await readFile(loansRepository.filePath));L[0].dueAt=new Date(Date.now()-0.5*864e5).toISOString();await writeFile(loansRepository.filePath,JSON.stringify(L));await c('terlambat setengah hari','POST',`/loans/${L[0].id}/return`);
await writeFile(booksRepository.filePath,'{rusak');await c('berkas data rusak','GET','/books');
console.log('isi folder sementara:',(await readdir(dir)).join(', '));console.log('data/ asli (tidak tersentuh):',(await Promise.all(['books','members','loans'].map(n=>readFile(new URL('../../data/'+n+'.json',import.meta.url),'utf8')))).map(x=>x.trim()).join(' '));
s.close();process.exit(0)
