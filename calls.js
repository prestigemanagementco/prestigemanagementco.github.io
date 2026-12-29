(function(){
'use strict';
var URL_='https://benigopjnwlmhibudjgk.supabase.co',KEY='sb_publishable_vhUkZKmzQkcjrj7nxT6EaA_ARNbWvyj',STORE='sb-benigopjnwlmhibudjgk-auth-token';
var $=function(i){return document.getElementById(i)},paused=sessionStorage.getItem('pmc_calls_paused')==='1',live=null,stamp=null,ctx=null,ringer=null,rec=null,shown='',timer=null,busy=false,boss=false,setupDone=false,declined={},title=document.title,page=!!$('c-state'),hang=null;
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
function say(t){if($('c-state'))$('c-state').textContent=t}
var box=el('div',null,'callbox'),ringArea=el('div'),liveArea=el('div');
box.hidden=true;box.setAttribute('role','dialog');box.setAttribute('aria-label','PMC call');box.append(ringArea,liveArea);document.body.append(box);
function show(){box.hidden=!(ringArea.childNodes.length||liveArea.childNodes.length)}
document.addEventListener('pointerdown',function(){try{ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();ctx.resume()}catch(e){}},true);
function beep(){if(navigator.vibrate&&navigator.userActivation&&navigator.userActivation.hasBeenActive)navigator.vibrate([300,150,300]);if(!ctx)return;[0,.45].forEach(function(d){var o=ctx.createOscillator(),g=ctx.createGain(),s=ctx.currentTime+d;o.frequency.value=d?660:880;g.gain.setValueAtTime(.25,s);g.gain.exponentialRampToValueAtTime(.001,s+.4);o.connect(g);g.connect(ctx.destination);o.start(s);o.stop(s+.4)})}
function ring(yes){
  if(yes&&!ringer){beep();ringer=setInterval(beep,2000);document.title='\u260E Customer calling | PMC'}
  if(!yes&&ringer){clearInterval(ringer);ringer=null;document.title=title}}
function stopRec(){if(rec){var r=rec;rec=null;r.onresult=r.onend=r.onerror=null;try{r.abort()}catch(e){}}}
function quiet(){stopRec();if(window.speechSynthesis)speechSynthesis.cancel()}
function hangLocal(text){quiet();live=null;hang=null;liveArea.replaceChildren();show();if(text)say(text)}
/* Scripted caller: reacts to what the employee says, then moves to its next line. */
function reaction(text,step){
  var t=text.toLowerCase();
  if(!t)return 'Hello? Are you still there?';
  if(/\b(don'?t know|not sure|no idea|idk)\b/.test(t))return 'Okay. Can you find out and let me know? ';
  if(/\bhold\b|one (moment|second|minute)|let me (check|look|see)/.test(t))return 'Sure, I can hold while you check. ';
  if(/sorry|apolog/.test(t))return 'I appreciate the apology. ';
  if(/\$|dollar|price|cost|free|\bfee\b|quote/.test(t))return 'Okay, I understand the pricing part. ';
  if(/e-?mail|text me|phone number|your number|call you back|call me back/.test(t))return 'Sure, you can reach me that way. ';
  if(/today|tonight|tomorrow|monday|tuesday|wednesday|thursday|friday|week|hour|minute|o'?clock|\b(am|pm)\b/.test(t))return 'Alright, I will hold you to that timing. ';
  if(/^(no|nope|nah)\b|can'?t|cannot|not able|unavailable|not (here|in|available)/.test(t))return 'Oh. That is not what I hoped to hear. ';
  if(/^(yes|yeah|yep|sure|absolutely|of course|definitely)\b|we can|i can|we do|we will|i will|i'?ll/.test(t))return 'Great, I am glad to hear that. ';
  return step.react+' '}
function voiceFor(name){var v=window.speechSynthesis?speechSynthesis.getVoices().filter(function(x){return /^en/i.test(x.lang)}):[],n=0;for(var i=0;i<name.length;i++)n+=name.charCodeAt(i);return v.length?v[n%v.length]:null}
async function take(c){
  if(live||busy)return;busy=true;ring(false);
  try{if(window.speechSynthesis)speechSynthesis.speak(new SpeechSynthesisUtterance(''));await rpc('ai_accept',{id:c.id})}catch(e){busy=false;say(e.message);return tick()}
  busy=false;live=c.id;ringArea.replaceChildren();
  var s=c.script,id=c.id,i=-1,line='',replies=[],over=false,SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  var chat=el('div',null,'chat'),status=el('p',null,'small'),input=el('textarea');
  input.rows=2;input.maxLength=600;input.placeholder=SR?'Talk, or type your reply':'Type your reply';input.setAttribute('aria-label','Your reply');
  function bubble(who,text){var p=el('p',text,who);chat.append(p);chat.scrollTop=chat.scrollHeight}
  function listen(){
    if(!SR||over||live!==id||rec)return;
    var r=rec=new SR();r.lang='en-US';
    r.onresult=function(e){input.value=e.results[0][0].transcript.slice(0,600);rec=null;reply()};
    r.onerror=function(){status.textContent='I did not catch that. Tap Talk, or type your reply.'};
    r.onend=function(){rec=null;mic.textContent='Talk'};
    try{r.start();mic.textContent='Listening...';status.textContent='Your turn. Speak now.'}catch(e){rec=null}}
  function speak(text){
    line=text;bubble('them',text);
    if(!window.speechSynthesis)return listen();
    speechSynthesis.cancel();var u=new SpeechSynthesisUtterance(text);u.lang='en-US';var v=voiceFor(c.caller);if(v)u.voice=v;
    u.onend=function(){if(line===text)listen()};speechSynthesis.speak(u)}
  async function finish(){
    if(over)return;over=true;stopRec();
    try{await rpc('ai_done',{id:id,replies:replies});end.textContent='Close';send.hidden=mic.hidden=input.hidden=true;status.textContent='Call ended. It was saved to the call log.';tick()}catch(e){over=false;status.textContent=e.message}}
  function reply(){
    var t=input.value.trim();if(over||!t)return;quiet();input.value='';bubble('me',t);replies.push({q:line,a:t});
    if(/repeat|say (that|it) again|pardon|come again|^what\??$|^huh/i.test(t))return speak(i<0?s.open:'I said: '+s.steps[i].ask);
    var lead=i<0?'':reaction(t,s.steps[i]);i++;
    if(i<s.steps.length)return speak(lead+s.steps[i].ask);
    speak(lead+s.bye);finish()}
  var mic=btn('Talk',function(){if(rec){stopRec();mic.textContent='Talk';return}if(window.speechSynthesis){line='';speechSynthesis.cancel()}listen()});
  mic.hidden=!SR;
  var send=btn('Reply',reply);
  var end=btn('Hang up',async function(){
    if(over){hangLocal('Call ended.');return tick()}
    quiet();if(input.value.trim()||!replies.length)replies.push({q:line,a:input.value.trim()});await finish();if(over){hangLocal('Call ended.');tick()}},'btn decline');
  hang=function(){over=true;hangLocal('Call ended.')};
  liveArea.replaceChildren(el('h3','Customer'),el('p',c.caller+' \u00b7 '+c.reason,'small'),chat,input,mic,send,end,status);show();speak(s.open);tick()}
function incoming(list){
  list=list.filter(function(c){return !declined[c.id]});
  var key=list.map(function(c){return c.id}).join()+(live?'*':'');
  ring(!live&&!busy&&list.length>0);
  if(key===shown)return;shown=key;
  ringArea.replaceChildren.apply(ringArea,(live?[]:list.slice(0,1)).map(function(c){
    var d=el('div');d.append(el('h3','Customer'),el('p',c.caller+' is calling'),el('p',c.reason,'small'));
    d.append(btn('Accept',function(){take(c)},'btn accept'),btn('Decline',function(){declined[c.id]=1;shown=null;rpc('ai_decline',{id:c.id}).then(tick,function(){});incoming([])},'btn decline'));return d}));
  show()}
function drawLog(rows){
  if($('c-log').contains(document.activeElement)&&document.activeElement.tagName==='TEXTAREA'){stamp=null;return}
  var cards=rows.filter(function(c){return c.status!=='ringing'&&c.status!=='active'}).map(function(c){
    var d=el('div',null,'card news');
    var label=c.status==='missed'?'Missed':c.status==='declined'?'Declined':'Answered';
    d.append(el('h3',c.caller),el('div',label+' \u00b7 '+new Date(c.created_at).toLocaleString('en-US',{timeZone:'America/Chicago',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})+(c.staff?' \u00b7 '+c.staff:''),'small'),el('p',c.reason));
    (c.replies||[]).forEach(function(r){if(r)d.append(el('p',r.q,'small'),el('p',r.a||'(no answer)'))});
    var n=el('textarea');n.rows=2;n.maxLength=2000;n.value=c.notes;n.placeholder='Call notes';n.setAttribute('aria-label','Notes for '+c.caller);
    var save=btn('Save notes',async function(){try{await rpc('save',{id:c.id,notes:n.value});save.textContent='Saved';save.blur()}catch(e){say(e.message)}});
    d.append(n,save);
    if(boss)d.append(btn('Delete',async function(){if(confirm('Delete this call record?'))try{await rpc('remove',{id:c.id});tick()}catch(e){say(e.message)}}));
    return d});
  if(!cards.length)cards=[el('div','No calls yet.','card')];
  $('c-log').replaceChildren.apply($('c-log'),cards)}
async function setup(){
  var s=await rpc('setup');setupDone=true;$('c-boss').hidden=false;
  $('c-who').replaceChildren.apply($('c-who'),s.staff.map(function(p){var o=el('option',p.name+' ('+p.id+')');o.value=p.id;return o}));if(s.staff[1])$('c-who').value=s.staff[1].id;
  $('c-auto').value=String(s.auto)}
var running=false,again=false;
async function tick(){
  if(running){again=true;return}running=true;clearTimeout(timer);
  try{
    if(!session()){if(live&&hang)hang();incoming([])}
    else{
      var r=await rpc('ring',{call:live||'',desk:paused?'off':'on'});boss=r.boss;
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
  var label=function(){$('c-on').textContent=paused?'Turn calls on':'Pause my calls';say(paused?'Your calls are paused.':'You are available. Customers can call on any PMC page while you stay logged in.')};
  label();
  $('c-on').onclick=function(){paused=!paused;sessionStorage.setItem('pmc_calls_paused',paused?'1':'');label();shown='';tick()};
  $('c-send').onclick=async function(){try{await rpc('ai_send',{person:$('c-who').value});$('c-bs').textContent='Calling now. It rings if they are logged in to PMC.';tick()}catch(e){$('c-bs').textContent=e.message}};
  $('c-auto').onchange=async function(){try{await rpc('auto',{minutes:+this.value});$('c-bs').textContent='Saved.'}catch(e){$('c-bs').textContent=e.message}};
}
window.addEventListener('beforeunload',function(e){if(live){e.preventDefault();e.returnValue=''}});
document.addEventListener('visibilitychange',function(){if(!document.hidden)tick()});
if(window.speechSynthesis)speechSynthesis.getVoices();
setTimeout(tick,800);
})();
