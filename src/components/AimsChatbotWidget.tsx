import { useEffect, useRef, useState } from 'react';
import type { AppTabId } from '../App';
import { contactEmail, contactPhone, prefillAndScrollToContact } from './ReviewContact';

type Turn={role:'visitor'|'concierge';text:string};
const welcome:Turn={role:'concierge',text:'Hi, I’m AIMS Concierge, your virtual front desk. I can explain how AIMS works or help you reach Jasmel Acosta. What would you like to improve at your practice?'};
export function AimsChatbotWidget({onNavigateSection,tuningOpen}:{onNavigateSection:(tab:AppTabId,sectionId?:string)=>void;tuningOpen:boolean}){
 const [open,setOpen]=useState(false),[chat,setChat]=useState(false),[voice,setVoice]=useState(false),[confirm,setConfirm]=useState(false);
 const [turns,setTurns]=useState<Turn[]>([welcome]),[input,setInput]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const history=useRef<Turn[]>([]),session=useRef(''),epoch=useRef(0),call=useRef(false),log=useRef<HTMLDivElement>(null);
 const stream=useRef<MediaStream|null>(null),ctx=useRef<AudioContext|null>(null),rec=useRef<MediaRecorder|null>(null),timer=useRef(0),pending=useRef<AbortController|null>(null);
 const supported=!!navigator.mediaDevices?.getUserMedia&&typeof MediaRecorder!=='undefined'&&!!window.speechSynthesis&&!!window.AudioContext;
 useEffect(()=>{if(log.current)log.current.scrollTop=log.current.scrollHeight},[turns,busy,confirm,chat]);
 useEffect(()=>{
  function hidden(){if(document.hidden&&call.current)end('Voice ended when you left the page.')}
  document.addEventListener('visibilitychange',hidden);
  return ()=>{document.removeEventListener('visibilitychange',hidden);end('')};
 },[]);
 function end(message='Microphone off.'){
  epoch.current++;call.current=false;clearInterval(timer.current);
  pending.current?.abort();pending.current=null;
  if(rec.current){rec.current.onstop=null;if(rec.current.state==='recording')rec.current.stop();rec.current=null}
  stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;
  void ctx.current?.close().catch(()=>{});ctx.current=null;
  window.speechSynthesis?.cancel();setVoice(false);setBusy(false);setConfirm(false);setNotice(message)
 }
 function close(){end('');setOpen(false);setChat(false);setInput('');session.current='';history.current=[];setTurns([welcome])}
 function follow(){
  const ref=session.current;
  const questions=history.current.filter(t=>t.role==='visitor').map(t=>t.text);
  const selected=[...new Set([...questions.slice(0,1),...questions.slice(-3)])];
  const message=selected.length
   ? 'Jasmel, please follow up about these questions:\n'+selected.map(q=>'• '+(q.length>220?q.slice(0,217)+'…':q)).join('\n')+'\nConcierge reference: '+ref
   : 'Jasmel, I’d like to discuss AIMS for my practice.';
  close();onNavigateSection('platform','section-contact');
  window.setTimeout(()=>prefillAndScrollToContact(message),300)
 }
 function speak(text:string,token:number){
  stream.current?.getAudioTracks().forEach(track=>{track.enabled=false});
  const utter=new SpeechSynthesisUtterance(text);
  utter.lang=/[¿¡]|\b(puede|para|una|consulta|cita|precio|información)\b/i.test(text)?'es-US':/\b(mwen|oswa|randevou|pasyan|kijan)\b/i.test(text)?'ht-HT':'en-US';
  const natural=speechSynthesis.getVoices().find(v=>v.lang===utter.lang&&/natural|premium|samantha|google/i.test(v.name));
  if(natural)utter.voice=natural;
  setNotice('Speaking · microphone paused');
  utter.onend=()=>{if(epoch.current===token&&call.current)listen(token)};
  utter.onerror=()=>{if(epoch.current===token)end('Audio playback unavailable. Continue by text.')};
  speechSynthesis.speak(utter)
 }
 async function send(question:string,blob?:Blob){
  if(pending.current||(!question.trim()&&!blob))return;
  const token=epoch.current,controller=new AbortController();pending.current=controller;
  const timeout=setTimeout(()=>controller.abort(),32000);
  setBusy(true);setNotice(blob?'Processing your recording…':'Saving your question…');
  try{
   let payload:Record<string,string>={question:question.trim()};
   if(blob){
    if(blob.size>1100000)throw Error('Recording too large. Please try a shorter question.');
    const audio=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=()=>reject(Error('Recording unavailable.'));reader.readAsDataURL(blob)});
    payload={audio,mimeType:blob.type.split(';')[0]};
   }
   if(!session.current)session.current=crypto.randomUUID();
   const r=await fetch('https://aiscribers.com/api/concierge',{method:'POST',headers:{'Content-Type':'application/json'},signal:controller.signal,
    body:JSON.stringify({...payload,session:session.current,consent:blob?'voice-v1':'chat-v1',history:history.current.slice(-8).map(t=>t.text)})});
   const result=await r.json();
   if(token!==epoch.current)return;
   if(!r.ok||!result.saved||!result.reply)throw Error(result.error||'Could not confirm saving. Please try again.');
   history.current.push({role:'visitor',text:result.text},{role:'concierge',text:result.reply});
   setTurns([welcome,...history.current]);if(!blob)setInput('');setNotice('Saved · Ref '+session.current.slice(0,8));
   if(blob&&call.current)speak(result.reply,token)
  }catch(e){if(token===epoch.current)end(e instanceof Error&&e.name==='Error'?e.message:'Could not confirm saving. Please retry or call Jasmel.')}
  finally{clearTimeout(timeout);if(pending.current===controller){pending.current=null;setBusy(false)}}
 }
 function listen(token:number){
  if(!stream.current||!ctx.current||!call.current)return;
  try{
   const mic=stream.current,context=ctx.current;
   mic.getAudioTracks().forEach(track=>{track.enabled=true});
   const source=context.createMediaStreamSource(mic),analyser=context.createAnalyser();source.connect(analyser);
   const samples=new Uint8Array(analyser.fftSize);
   const mimeType=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(m=>MediaRecorder.isTypeSupported(m));
   const recorder=new MediaRecorder(mic,{...(mimeType?{mimeType}:{}),audioBitsPerSecond:32000});
   rec.current=recorder;const chunks:Blob[]=[];let heard=0;
   recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
   recorder.onerror=()=>{if(token===epoch.current)end('Microphone interrupted. Please try again.')};
   recorder.onstop=()=>{source.disconnect();if(token!==epoch.current)return;
    mic.getAudioTracks().forEach(track=>{track.enabled=false});
    if(!heard||!chunks.length)return end('No speech detected. Start voice to try again.');
    void send('',new Blob(chunks,{type:recorder.mimeType}))
   };
   recorder.start();setNotice('Recording · pause to send, up to 25 seconds per turn.');
   const start=Date.now();
   timer.current=window.setInterval(()=>{
    analyser.getByteTimeDomainData(samples);const now=Date.now();
    if(samples.some(n=>Math.abs(n-128)>6))heard=now;
    if((heard&&now-heard>1250)||now-start>(heard?25000:12000)){
     clearInterval(timer.current);if(recorder.state==='recording')recorder.stop()
    }
   },100);
  }catch{end('Voice unavailable. Please use chat.')}
 }
 async function start(){
  const token=++epoch.current;call.current=true;setVoice(true);setConfirm(false);setChat(true);setNotice('Waiting for microphone permission…');
  try{
   ctx.current=new AudioContext();await ctx.current.resume();
   if(token!==epoch.current)return;
   const mic=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});
   if(token!==epoch.current){mic.getTracks().forEach(t=>t.stop());return}
   stream.current=mic;mic.getAudioTracks()[0].onended=()=>{if(token===epoch.current)end('Microphone disconnected.')};
   speak('Hi, I’m the AIMS virtual front desk. I can answer questions or help you reach Jasmel. How can I help?',token)
  }catch{if(token===epoch.current)end('Microphone unavailable. Check permission or use chat.')}
 }
 return <aside className={'fixed bottom-4 z-[9993] flex flex-col items-end gap-2 '+(tuningOpen?'right-4 sm:right-[372px]':'right-4')}>
 {open&&<section className="concierge-panel" style={{maxHeight:"min(590px,calc(100dvh - 6rem))"}} aria-label="AIMS Concierge" onKeyDown={e=>{if(e.key==='Escape')close()}}>
 <header><strong>AIMS Concierge</strong><button aria-label="Close concierge" onClick={close}>×</button></header>
 <div className="concierge-log" ref={log} role="log" aria-live="polite">
 {turns.map((t,i)=><p key={i} className={t.role}>{t.text}</p>)}
 {(!chat||confirm)&&<><small>Business inquiries only. Please leave out patient information. AIMS privately saves messages and replies for follow-up. Voice mode also saves your audio and transcripts. Service providers process conversations. Call, text or email Jasmel directly, or choose Contact Us to send a request online.</small>
 {confirm?<><strong>Only continue if everyone present agrees to recording.</strong><button onClick={start}>Agree and start recorded voice</button><button onClick={()=>setConfirm(false)}>Cancel</button></>:<button onClick={()=>setChat(true)}>Agree and start chat</button>}</>}
 {chat&&!confirm&&!voice&&!busy&&turns.length===1&&['How does intake work?','How does the scribe work?','How do I get a quote?'].map(q=><button key={q} onClick={()=>void send(q)}>{q}</button>)}
 </div>
 <small role="status">{notice}</small>
 {voice?<button style={{background:'#982f32',color:'white',padding:12}} onClick={()=>end()}>End voice</button>:!confirm&&supported&&<button disabled={busy} onClick={()=>setConfirm(true)}>Start voice</button>}
 {chat&&!confirm&&!voice&&<form onSubmit={e=>{e.preventDefault();void send(input)}}>
 <input style={{minWidth:0}} aria-label="Your website question" placeholder="Ask about AIMS…" disabled={busy} maxLength={800} value={input} onChange={e=>setInput(e.target.value)}/>
 <button disabled={busy||!input.trim()}>Send</button></form>}
 <div className="concierge-actions" style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',textAlign:'center',borderTop:'1px solid #88909955'}}>
 <a href={'tel:'+contactPhone} onClick={()=>end('Use your phone to call Jasmel.')}>Call Jasmel</a>
 <a href={'sms:'+contactPhone} onClick={()=>end('Send from your messaging app or text (786) 643-2099.')}>Text Jasmel</a>
 <a href={'mailto:'+contactEmail} onClick={()=>end('Send from your email app or email '+contactEmail+'.')}>Email Jasmel</a>
 <button style={{background:'#255575',color:'white',borderRadius:9,padding:'8px 10px'}} onClick={follow}>Contact Us</button>
 </div>
 </section>}
 <button type="button" aria-expanded={open} onClick={()=>open?close():setOpen(true)} className="concierge-launch"><span aria-hidden="true"/>Ask AIMS Concierge</button>
 </aside>
}
