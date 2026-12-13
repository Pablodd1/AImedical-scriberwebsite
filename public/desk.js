'use strict';
if(location.origin!=='https://aiscribers.com'){location.replace('https://aiscribers.com/desk.html');throw Error('Production only')}
const el=id=>document.getElementById(id);
let secret='',rows=[],active,timer,dirty=false;
const stages=['New','Contacted','Demo planned','Proposal','Won','Closed'];
for(const stage of stages)for(const id of ['stage','filter'])el(id).add(new Option(stage,stage));
const date=x=>new Date(x).toLocaleString('en-US',{dateStyle:'medium',timeStyle:'short',timeZone:'America/New_York'})+' ET';
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York'}).format(new Date());
const due=r=>r.work.due&&r.work.due<=today()&&!['Closed','Won'].includes(r.work.status);
function lock(){secret='';el('key').value='';location.replace('/desk.html')}
function touch(){clearTimeout(timer);if(secret)timer=setTimeout(lock,900000)}
for(const e of ['pointerdown','keydown','scroll'])window.addEventListener(e,touch,true);
window.addEventListener('pageshow',e=>{if(e.persisted)lock()});
el('lock').onclick=lock;
async function request(body){
 const response=await fetch('/api/desk',{method:'POST',cache:'no-store',headers:{Authorization:'Bearer '+secret,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(25000)});
 if(response.status===401&&!el('desk').hidden)return lock();
 if(response.status===401)throw Error('Owner key not accepted.');
 if(!response.ok)throw Error('Request failed. Please retry.');
 return response.json();
}
const notice=text=>{el('notice').textContent=text};
const safe=fn=>async e=>{e.preventDefault();notice('');const btn=e.currentTarget.querySelector('button')||e.currentTarget;btn.disabled=true;try{await fn()}catch(err){notice(err.message)}finally{btn.disabled=false}};
const leave=()=>!dirty||confirm('Discard unsaved changes?');
function render(){
 const f=el('filter').value,q=el('query').value.toLowerCase();
 el('stats').textContent=rows.length+' total · '+rows.filter(r=>r.work.status==='New').length+' new · '+rows.filter(due).length+' due · '+rows.filter(r=>!r.delivery?.ownerNotified).length+' notifications unconfirmed';
 const queue=el('queue');queue.replaceChildren();
 for(const r of rows){
   if(![r.name,r.practice,r.email,r.phone,r.reference,r.message].join(' ').toLowerCase().includes(q))continue;
   if(!(f==='All inquiries'||f===r.work.status||(f==='Due today or overdue'&&due(r))||(f==='Notification unconfirmed'&&!r.delivery?.ownerNotified)))continue;
   const b=document.createElement('button');b.textContent=r.practice;
   const info=document.createElement('small');info.textContent=r.name+' · '+r.work.status+(due(r)?' · Due':'')+'\n'+date(r.receivedAt);
   b.append(info);b.setAttribute('aria-current',String(r===active));b.onclick=()=>{if(leave())show(r)};queue.append(b);
 }
 if(!queue.children.length)queue.textContent='No matching inquiries.';
}
function show(r){
 active=r;dirty=false;render();el('detail').hidden=false;el('empty').hidden=true;
 for(const [id,value] of Object.entries({stamp:date(r.receivedAt)+' · '+r.reference,practice:r.practice,person:r.name+' · '+(r.preferredTime||'No time specified'),message:r.message,delivery:r.delivery?.ownerNotified?'Owner notification accepted by mail server':r.delivery?.issue||'Email notification unconfirmed',messages:'',saved:''}))el(id).textContent=value;
 el('links').replaceChildren();
 function link(label,url){const a=document.createElement('a');a.textContent=label;a.href=url;el('links').append(a)}
 link(r.email,'mailto:'+encodeURIComponent(r.email).replace('%40','@'));
 const phone=r.phone?.replace(/[^+0-9]/g,'');
 if(/^\+?\d{7,15}$/.test(phone)){link('Call '+phone,'tel:'+phone);link('Text','sms:'+phone)}
 const id=r.message.match(/Concierge reference: ([a-f0-9-]{36})/i)?.[1];
 el('history').hidden=!id;
 el('history').onclick=safe(async()=>{
   const result=await request({action:'history',id});if(active!==r)return;
   el('messages').textContent=result.messages.length?'':'No transcript found.';
   for(const m of result.messages){const p=document.createElement('p');p.textContent=m.who+' · '+date(m.at)+'\n'+m.body;el('messages').append(p)}
   if(result.partial)el('messages').append('Showing the first 100 stored items.');
 });
 el('stage').value=r.work.status;
 for(const name of ['due','next','notes'])el(name).value=r.work[name]||'';
}
async function load(){
 if(!leave())return;
 notice('Loading private records…');
 const records=[];let cursor;
 do{const page=await request({action:'list',cursor});records.push(...page.rows);cursor=page.cursor}while(cursor);
 rows=records.sort((a,b)=>b.receivedAt.localeCompare(a.receivedAt));
 el('access').hidden=true;el('desk').hidden=false;el('lock').hidden=false;notice('');
 const selected=rows.find(r=>r.reference===active?.reference)||rows[0];
 if(selected)show(selected);else render();
}
el('login').onsubmit=safe(async()=>{secret=el('key').value.trim();el('key').value='';touch();await load()});
el('refresh').onclick=safe(load);
el('mail').onclick=safe(async()=>{notice('Checking connection…');notice((await request({action:'mail'})).message)});
el('query').oninput=el('filter').onchange=render;
el('edit').oninput=()=>{dirty=true;el('saved').textContent='Unsaved changes'};
el('edit').onsubmit=safe(async()=>{
 const row=active;const data={action:'update',id:row.reference,status:el('stage').value};
 for(const name of ['due','next','notes'])data[name]=el(name).value;
 const result=await request(data);row.work=result.work;render();
 if(active===row&&data.status===el('stage').value&&['due','next','notes'].every(k=>el(k).value===data[k])){dirty=false;el('saved').textContent='Saved '+date(row.work.updated)}
});
