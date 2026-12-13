import {list,get,put} from '@vercel/blob';
import {timingSafeEqual,createHash} from 'node:crypto';
import {mailer,reason} from '../lib/desk-mail.mjs';

const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const digest=s=>createHash('sha256').update(s).digest();
const statuses=['New','Contacted','Demo planned','Proposal','Won','Closed'];
async function read(path){
 const file=await get(path,{access:'private',useCache:false});
 return file ? new Response(file.stream).json() : null;
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store');
 res.setHeader('X-Robots-Tag','noindex, nofollow');
 const fail=(n,error)=>res.status(n).json({error});
 if(req.method!=='POST'||req.headers.origin!=='https://aiscribers.com')return fail(403,'Access denied');
 const key=process.env.AIMS_DESK_KEY?.trim();
 if(!key||key.length<32||!timingSafeEqual(digest(req.headers.authorization||''),digest('Bearer '+key)))return fail(401,'Owner key required');
 const {action,id,cursor,status,next,due,notes}=req.body||{};
 try{
   if(action==='mail'){
     try{await mailer().verify();return res.json({message:'Gmail accepted the connection and credentials. No message was sent.'})}
     catch(e){return res.json({message:reason(e)+'. Check Gmail settings in Vercel.'})}
   }
   if(action==='list'){
     if(cursor!=null&&(typeof cursor!=='string'||cursor.length>2000))return fail(400,'Invalid page');
     const page=await list({prefix:'inquiries/',limit:20,cursor:cursor||undefined});
     const rows=await Promise.all(page.blobs.filter(f=>uuid.test(f.pathname.slice(10,-5))).map(async f=>{
       const ref=f.pathname.slice(10,-5);
       const [lead,work,delivery]=await Promise.all([read(f.pathname),read('sales/'+ref+'.json'),read('delivery/'+ref+'.json')]);
       if(!lead)throw Error('missing');
       return {...lead,reference:ref,work:work||{status:'New'},delivery};
     }));
     return res.json({rows,cursor:page.hasMore?page.cursor:null});
   }
   if(typeof id!=='string'||!uuid.test(id))return fail(400,'Invalid reference');
   if(action==='history'){
     const result=await list({prefix:'concierge/'+id+'/',limit:100});
     const messages=await Promise.all(result.blobs.filter(f=>f.pathname.endsWith('.json')).map(async f=>{
       const item=await read(f.pathname);
       return {at:item.receivedAt||item.answeredAt,who:item.channel||'AIMS',body:item.question||item.reply||'No transcript available'};
     }));
     return res.json({messages:messages.sort((a,b)=>a.at.localeCompare(b.at)),partial:result.hasMore});
   }
   if(action!=='update'||!statuses.includes(status)||typeof next!=='string'||next.length>240||typeof notes!=='string'||notes.length>3000||typeof due!=='string'||(due&&!/^\d{4}-\d{2}-\d{2}$/.test(due)))return fail(400,'Check the sales details');
   if(!await read('inquiries/'+id+'.json'))return fail(404,'Inquiry not found');
   const work={status,next,due,notes,updated:new Date().toISOString()};
   await put('sales/'+id+'.json',JSON.stringify(work),{access:'private',contentType:'application/json',allowOverwrite:true,addRandomSuffix:false});
   return res.json({work});
 }catch{return fail(503,'Private records unavailable. Please retry.')}
}
