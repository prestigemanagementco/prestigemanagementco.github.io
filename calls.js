(function(){
'use strict';
var URL_='https://benigopjnwlmhibudjgk.supabase.co',KEY='sb_publishable_vhUkZKmzQkcjrj7nxT6EaA_ARNbWvyj',STORE='sb-benigopjnwlmhibudjgk-auth-token';
var $=function(i){return document.getElementById(i)},paused=sessionStorage.getItem('pmc_calls_paused')==='1',pc=null,mic=null,live=null,kind=null,stamp=null,ctx=null,ringer=null,rec=null,shown='',timer=null,busy=false,boss=false,setupDone=false,declined={},title=document.title,page=!!$('c-state');
function el(tag,text,cls){var e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e}
function btn(text,fn,cls){var b=el('button',text,cls||'btn');b.type='button';b.onclick=fn;return b}
function session(){try{return JSON.parse(sessionStorage.getItem(STORE))}catch(e){return null}}
async function token(){
  var s=session();if(!s)return null;
  if(s.expires_at*1000-Date.now()>60000)return s.access_token;
  var r=await fetch(URL_+'/auth/v1/token?grant_type=refresh_token',{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify({refresh_token:s.refresh_token})});
  if(!r.ok)return (session()||s).access_token;
  var n=await r.json();n.expires_at=n.expires_at||Math.floor(Date.now()/1000)+n.expires_in;
  if(session())sessionStorage.setItem(STORE,JSON.stringify(n));return n.access_token}
async function rpc(op,a){
  var t=await token();if(!t)throw Error('Log in again to use calls.');
  var r=await fetch(URL_+'/rest/v1/rpc/pmc_call_staff',{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+t,'Content-Type':'application/json'},body:JSON.stringify({op:op,a:a||{}})});
  var j=await r.json().catch(function(){return null});
  if(!r.ok)throw Error((j&&j.code==='P0001'&&j.message)||'Could not reach the call desk. Check your internet or log in again.');
  return j}
function say(t){if($('c-state'))$('c-state').textContent=t;if(live)status.textContent=t}
var box=el('div',null,'callbox'),status=el('p'),ringArea=el('div'),liveArea=el('div'),audio=el('audio');
box.hidden=true;audio.autoplay=true;box.setAttribute('role','dialog');box.setAttribute('aria-label','PMC call');box.append(ringArea,liveArea,audio);document.body.append(box);
function show(){box.hidden=!(ringArea.childNodes.length||liveArea.childNodes.length)}
document.addEventListener('pointerdown',function(){try{ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();ctx.resume()}catch(e){}},true);
function beep(){if(navigator.vibrate&&navigator.userActivation&&navigator.userActivation.hasBeenActive)navigator.vibrate([300,150,300]);if(!ctx)return;[0,.45].forEach(function(d){var o=ctx.createOscillator(),g=ctx.createGain(),s=ctx.currentTime+d;o.frequency.value=d?660:880;g.gain.setValueAtTime(.25,s);g.gain.exponentialRampToValueAtTime(.001,s+.4);o.connect(g);g.connect(ctx.destination);o.start(s);o.stop(s+.4)})}
function ring(yes){
  if(yes&&!ringer){beep();ringer=setInterval(beep,2000);document.title='\u260E Incoming call | PMC'}
  if(!yes&&ringer){clearInterval(ringer);ringer=null;document.title=title}}
function quiet(){if(window.speechSynthesis)speechSynthesis.cancel();if(rec){try{rec.abort()}catch(e){}rec=null}}
function hangLocal(text){
  quiet();if(pc){pc.close();pc=null}if(mic){mic.getTracks().forEach(function(t){t.stop()});mic=null}
  live=null;kind=null;liveArea.replaceChildren();show();if(text)say(text)}
function gathered(p){return new Promise(function(done){if(p.iceGatheringState==='complete')return done();var t=setTimeout(done,4000);p.addEventListener('icegatheringstatechange',function(){if(p.iceGatheringState==='complete'){clearTimeout(t);done()}})})}
async function answer(c){
  if(live||busy)return;busy=true;ring(false);say('Answering...');
  try{
    mic=await navigator.mediaDevices.getUserMedia({audio:true}).catch(function(){throw Error('Allow the microphone to answer calls.')});
    pc=new RTCPeerConnection({iceServers:[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']}]});
    var p=pc;
    p.ontrack=function(e){audio.srcObject=e.streams[0];audio.play().catch(function(){})};
    p.onconnectionstatechange=function(){
      if(pc!==p)return;
      if(p.connectionState==='connected')say('Connected with '+c.caller+'.');
      if(p.connectionState==='failed'){var id=live;hangLocal('The call could not connect on this network. Try Wi-Fi.');if(id)rpc('end',{id:id}).catch(function(){})}};
    await p.setRemoteDescription({type:'offer',sdp:c.offer});
    mic.getTracks().forEach(function(t){p.addTrack(t,mic)});
    await p.setLocalDescription(await p.createAnswer());await gathered(p);
    await rpc('answer',{id:c.id,answer:p.localDescription.sdp});
    live=c.id;kind='web';status=el('p','Connecting...');
    var mute=btn('Mute',function(){var t=mic&&mic.getAudioTracks()[0];if(!t)return;t.enabled=!t.enabled;mute.textContent=t.enabled?'Mute':'Unmute'});
    liveArea.replaceChildren(el('h3','On a call with '+c.caller),status,mute,btn('Hang up',function(){var id=live;hangLocal('Call ended.');rpc('end',{id:id}).then(tick,function(){})},'btn solid'));show();
  }catch(e){hangLocal(e.message||'Could not answer.')}
  busy=false;tick()}
function voice(text){if(!window.speechSynthesis)return;speechSynthesis.cancel();var u=new SpeechSynthesisUtterance(text);u.lang='en-US';speechSynthesis.speak(u)}
async function takeAI(c){
  if(live||busy)return;busy=true;ring(false);
  try{ if(window.speechSynthesis)speechSynthesis.speak(new SpeechSynthesisUtterance(''));await rpc('ai_accept',{id:c.id})}catch(e){busy=false;say(e.message);return tick()}
  busy=false;live=c.id;kind='ai';
  var qs=c.questions||[],i=0,replies=[],id=c.id;
  var q=el('p'),count=el('p',null,'small'),box2=el('textarea'),SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  status=el('p',null,'small');box2.rows=3;box2.maxLength=600;box2.placeholder=SR?'Tap Speak answer, or type here':'Type your answer';box2.setAttribute('aria-label','Your answer');
  var speak=SR&&btn('Speak answer',function(){
    if(rec){rec.stop();return}
    speechSynthesis&&speechSynthesis.cancel();rec=new SR();rec.lang='en-US';rec.continuous=false;
    rec.onresult=function(e){box2.value=(box2.value+' '+e.results[0][0].transcript).trim().slice(0,600)};
    rec.onerror=function(){status.textContent='Could not hear you. Type your answer instead.'};
    rec.onend=function(){rec=null;speak.textContent='Speak answer'};
    speak.textContent='Listening... tap to stop';rec.start()});
  var next=btn('Next',function(){step(false)},'btn solid');
  function ask(){q.textContent=qs[i];count.textContent='Question '+(i+1)+' of '+qs.length;box2.value='';next.textContent=i===qs.length-1?'Finish call':'Next';voice(qs[i])}
  async function step(quit){
    quiet();replies[i]={q:qs[i],a:box2.value.trim()};
    if(!quit&&i<qs.length-1){i++;return ask()}
    next.disabled=true;
    try{await rpc('ai_done',{id:id,replies:replies});hangLocal('Call finished. Your answers were saved.');tick()}catch(e){next.disabled=false;status.textContent=e.message}}
  liveArea.replaceChildren.apply(liveArea,[el('h3','PMC AI Assistant'),count,q,box2,speak,btn('Repeat question',function(){voice(qs[i])}),next,btn('Hang up',function(){step(true)}),status].filter(Boolean));show();ask();tick()}
function incoming(list){
  list=list.filter(function(c){return !declined[c.id]});
  var key=list.map(function(c){return c.id}).join()+(live?'*':'');
  ring(!live&&!busy&&list.length>0);
  if(key===shown)return;shown=key;
  ringArea.replaceChildren.apply(ringArea,(live?[]:list).map(function(c){
    var d=el('div');d.append(el('h3','Incoming call'),el('p',c.kind==='ai'?'PMC AI Assistant (automated check-in)':c.caller));if(c.reason&&c.kind!=='ai')d.append(el('p',c.reason,'small'));
    d.append(btn('Answer',function(){(c.kind==='ai'?takeAI:answer)(c)},'btn solid'),btn('Decline',function(){declined[c.id]=1;shown='';if(c.kind==='ai')rpc('ai_decline',{id:c.id}).catch(function(){});incoming(list);tick()}));return d}));
  show()}
var KIND={web:'Web call',message:'Callback message',phone:'Phone call',ai:'AI check-in call'};
function contactLink(v){
  var a=el('a',v,'btn');
  if(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v))a.href='mailto:'+v;
  else if(/^\+?[\d\s().-]{7,}$/.test(v))a.href='tel:'+v.replace(/[^\d+]/g,'');
  else return el('p',v);
  return a}
function drawLog(rows){
  if($('c-log').contains(document.activeElement)&&document.activeElement.tagName==='TEXTAREA'){stamp=null;return}
  var cards=rows.map(function(c){
    var d=el('div',null,'card news'),need=(c.status==='missed')&&c.kind!=='ai'&&!c.handled;
    var label=c.kind==='message'?KIND.message:c.kind==='ai'?KIND.ai+(c.status==='missed'?' (missed)':c.status==='declined'?' (declined)':''):c.status==='missed'?'Missed call':KIND[c.kind];
    d.append(el('h3',c.caller),el('div',label+' \u00b7 '+new Date(c.created_at).toLocaleString('en-US',{timeZone:'America/Chicago',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})+(c.staff?' \u00b7 '+c.staff:'')+(need?' \u00b7 NEEDS CALLBACK':c.handled?' \u00b7 Done':''),'small'));
    if(c.reason)d.append(el('p',c.reason));
    if(c.contact)d.append(contactLink(c.contact));
    (c.replies||[]).forEach(function(r){if(r)d.append(el('p',r.q,'small'),el('p',r.a||'(no answer)'))});
    var n=el('textarea');n.rows=2;n.maxLength=2000;n.value=c.notes;n.placeholder='Call notes';n.setAttribute('aria-label','Notes for '+c.caller);
    var save=btn('Save notes',async function(){try{await rpc('save',{id:c.id,notes:n.value});save.textContent='Saved';save.blur()}catch(e){say(e.message)}});
    d.append(n,save);
    if(c.status==='missed'&&c.kind!=='ai')d.append(btn(c.handled?'Reopen':'Mark done',async function(){try{await rpc('save',{id:c.id,handled:!c.handled});tick()}catch(e){say(e.message)}}));
    if(boss)d.append(btn('Delete',async function(){if(confirm('Delete this call record?'))try{await rpc('remove',{id:c.id});tick()}catch(e){say(e.message)}}));
    return d});
  if(!cards.length)cards=[el('div','No calls yet.','card')];
  $('c-log').replaceChildren.apply($('c-log'),cards)}
async function setup(){
  var s=await rpc('setup');setupDone=true;$('c-boss').hidden=false;
  var keep=$('c-who').value;$('c-who').replaceChildren.apply($('c-who'),s.staff.map(function(p){var o=el('option',p.name+' ('+p.id+')');o.value=p.id;return o}));if(keep)$('c-who').value=keep;else if(s.staff[1])$('c-who').value=s.staff[1].id;
  $('c-auto').value=String(s.auto);
  $('c-qs').replaceChildren.apply($('c-qs'),s.questions.map(function(q){var r=el('div',null,'task'),x=btn('\u00d7',async function(){try{await rpc('q_remove',{id:q.id});setup()}catch(e){$('c-bs').textContent=e.message}},'x');x.setAttribute('aria-label','Remove question: '+q.body);r.append(el('span',q.body),x);return r}))}
var running=false,again=false;
async function tick(){
  if(running){again=true;return}running=true;clearTimeout(timer);
  try{
    if(!session()){if(live)hangLocal();incoming([])}
    else{
      var r=await rpc('ring',{call:live||'',desk:paused?'off':'on'});boss=r.boss;
      if(live&&r.mine!=='active'&&r.mine!==null&&!busy)hangLocal('Call ended.');
      incoming(r.ringing);
      if(page){
        $('c-desk').textContent=r.desk.length?'Available for calls: '+r.desk.join(', '):'No one is available for calls right now.';
        if(boss&&!setupDone)await setup();
        if(r.stamp!==stamp){var rows=await rpc('log');stamp=r.stamp;drawLog(rows)}
      }
    }
  }catch(e){if(page&&!$('in').hidden)say(e.message)}
  running=false;timer=setTimeout(tick,again?0:4000);again=false}
if(page){
  var label=function(){$('c-on').textContent=paused?'Turn calls on':'Pause my calls';say(paused?'Your calls are paused.':'You are available. Calls ring on any PMC page while you stay logged in.')};
  label();
  $('c-on').onclick=async function(){
    paused=!paused;sessionStorage.setItem('pmc_calls_paused',paused?'1':'');label();shown='';
    if(!paused){try{var m=await navigator.mediaDevices.getUserMedia({audio:true});m.getTracks().forEach(function(t){t.stop()})}catch(e){say('Allow the microphone in your browser so you can answer customer calls.')}}
    tick()};
  $('c-copy').onclick=function(){var b=this,u=new URL('call.html',location.href).href;navigator.clipboard.writeText(u).then(function(){b.textContent='Copied'},function(){say(u)})};
  $('c-add').onsubmit=async function(e){e.preventDefault();var f=this;try{await rpc('add',{name:$('c-n').value,contact:$('c-c').value,reason:$('c-r').value});f.reset();$('c-ok').textContent='Added to the call log.';tick()}catch(x){$('c-ok').textContent=x.message}};
  $('c-send').onclick=async function(){try{await rpc('ai_send',{person:$('c-who').value});$('c-bs').textContent='Calling now. It rings if they are logged in to PMC.';tick()}catch(e){$('c-bs').textContent=e.message}};
  $('c-auto').onchange=async function(){try{await rpc('auto',{minutes:+this.value});$('c-bs').textContent='Saved.'}catch(e){$('c-bs').textContent=e.message}};
  $('c-qf').onsubmit=async function(e){e.preventDefault();try{await rpc('q_add',{body:$('c-q').value});$('c-q').value='';setup()}catch(x){$('c-bs').textContent=x.message}};
}
window.addEventListener('beforeunload',function(e){if(live){e.preventDefault();e.returnValue=''}});
document.addEventListener('visibilitychange',function(){if(!document.hidden)tick()});
setTimeout(tick,800);
})();
