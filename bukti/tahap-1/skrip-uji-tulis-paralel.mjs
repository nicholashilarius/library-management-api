import {spawn} from 'node:child_process';
const p=spawn(process.execPath,['src/server.js'],{cwd:process.cwd()+'/kandidat/library-management-api',env:{...process.env,PORT:'3103'}});
const b='http://localhost:3103/api/v1';const f=(m,u,d)=>fetch(b+u,{method:m,signal:AbortSignal.timeout(4000),headers:{'content-type':'application/json'},body:d&&JSON.stringify(d)});
for(let i=0;i<30;i++){try{await f('GET','/health');break}catch{await new Promise(r=>setTimeout(r,100))}}
const rs=await Promise.all(Array.from({length:10},(_,i)=>f('POST','/books',{title:'B'+i,author:'A',isbn:'100000000'+i,category:'C',totalCopies:1})));
console.log('10 POST /books paralel, status:',rs.map(r=>r.status).join(','));
console.log('buku tersimpan:',(await (await f('GET','/books')).json()).data.pagination.total);
const m=await f('POST','/members',{name:'N',email:'  a@b.co ',phone:'1',membershipType:'student'});console.log('email berspasi:',m.status,await m.text());
p.kill();process.exit(0)
