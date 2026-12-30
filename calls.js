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
async function rpc(op,a,fn){
  var t=await token();if(!t)throw Error('Log in again to use calls.');
  var r=await fetch(URL_+'/rest/v1/rpc/'+(fn||'pmc_call_staff'),{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+t,'Content-Type':'application/json'},body:JSON.stringify({op:op,a:a||{}})});
  var j=await r.json().catch(function(){return null});
  if(!r.ok)throw Error((j&&j.code==='P0001'&&j.message)||'Could not reach the call desk. Check your internet or log in again.');
  return j}
async function aiAsk(payload){
  var t=await token();if(!t)return null;
  var ac=new AbortController(),timer_=setTimeout(function(){ac.abort()},payload.mode==="call"?12000:26000);
  try{var r=await fetch(URL_+'/functions/v1/pmc-caller-ai',{method:'POST',signal:ac.signal,headers:{apikey:KEY,Authorization:'Bearer '+t,'Content-Type':'application/json'},body:JSON.stringify(payload)});
    return r.ok?await r.json():null}catch(e){return null}finally{clearTimeout(timer_)}}
var CLOSING=/\b(bye|goodbye|good bye|all set|that'?s (all|it)|that is (all|it)|have a (good|great|nice|blessed)|we'?re (done|good)|talk (to|with) you (later|soon))\b/i;
var AI_NOTE='This is AI. Do not share private info. Google may use and review what you say or type here.';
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
/* Scripted caller: stays on its one topic, answers questions, and only ends once the employee says they are done. */
function brain(s){
  var i=0,tries=0,wrap=false,n=0,f=s.facts||{},steps=s.steps;
  var ACK=['Got it. ','Okay, thank you. ','Alright. '];
  function ack(){return ACK[n++%ACK.length]}
  function current(){return wrap?'Is there anything else you need from me, or are we all set?':steps[i].ask}
  function topic(){return s.summary||s.open}
  function answerTo(t){
    if(/\bowner\b/.test(t))return 'I heard Joshua Samuel is the owner of PMC.';
    var k=/colou?r/.test(t)?'colors':/how much|price|cost|budget|pay/.test(t)?'cost':/how many|what size|sizes/.test(t)?'many':/(your|ur) name|who (are|is) (you|this|calling)|name (do|should|goes|on)|what name|what.*called/.test(t)?'name':/number|e-?mail|reach you|contact/.test(t)?'contact':/\bwhen\b|what (day|time|date)|how soon|deadline/.test(t)?'when':/\bwhere\b|address|location/.test(t)?'where':/\bwhy\b|what.*for\b/.test(t)?'why':/\b(what|how)\b/.test(t)?'what':'';
    return f[k]||topic()}
  function advance(lead){tries=0;i++;if(i<steps.length)return {say:lead+steps[i].ask};wrap=true;return {say:lead+'That covers what I called about. Is there anything else you need from me?'}}
  return function(text){
    var t=text.toLowerCase().replace(/[\u2019]/g,"'").trim();
    var idk=/\b(don'?t know|do not know|dont know|not sure|no idea|idk)\b/.test(t);
    var again=/^(what|huh|sorry|pardon)\W*$|repeat|say (that|it) again|come again|(didn'?t|did not) (hear|catch|understand)/.test(t);
    var specific=/colou?r|how much|price|cost|budget|how many|sizes?\b|(your|ur) name|who (are|is) (you|this|calling)|number|e-?mail|reach you|contact|\bwhen\b|what (day|time|date)|how soon|deadline|\bwhere\b|address|location|\bowner\b/.test(t);
    var offer=/\b(let me|i'?ll|i will|i can|we can|we will|we'?ll) (\w+ )?(tell|explain)/.test(t);
    var lost=!offer&&(/\bexplain\b|what('?s| is| was)? (happening|going on)|what are you (talking|calling) about|what happened|what promise|\b(confused|understand what)\b|more (info|information|details?)|start over|from the (beginning|top)/.test(t)
      ||(!specific&&/\btell me\b|\bwhat\b.*\b(about|problem|issue|wrong|for|need|want)\W*$|what (is|was) (this|that|it|the)\b|what('?s| is| was) (the )?(crest|headquarters|hq|call|problem|issue)\b|^why\b|why (are|did) you/.test(t)));
    var bye=/\b(bye|goodbye|good bye|all set|that'?s (all|it)|that is (all|it)|have a (good|great|nice|blessed))\b/.test(t);
    var asks=!idk&&!offer&&!/^(what|how) about \w/.test(t)&&(/\btell me\b/.test(t)||/\?\s*$/.test(t)||/^(what|who|when|where|why|how|which|can (you|i)|could you|do you|did you|is (it|there|this)|are you|may i|would you|what'?s|who'?s)\b/.test(t)||/\b(what|who|when|where|why|how) (do|does|is|are|would|did|can|should|name|colou?r|time|day|many|much|size)\b/.test(t));
    if(wrap){
      if(lost&&!bye){var w=f.why&&topic().indexOf(f.why)<0?' '+f.why:'';return {say:'Sure. '+topic()+w+' Anything else, or are we all set?'}}
      if(bye||/^(no+|nope|nah)\b|we('?re| are) (good|done)|you('?re| are) (good|all set)|^(all good|nothing|thank)/.test(t))return {say:s.bye,done:true};
      if(again)return {say:current()};
      if(asks)return {say:answerTo(t)+' Anything else, or are we all set?'};
      return {say:ack()+'Anything else, or are we all set?'}}
    if(bye)return {say:s.bye,done:true};
    if(lost){var why=f.why&&topic().indexOf(f.why)<0?' '+f.why:'';return {say:'Sure, let me explain. '+topic()+why+' '+(wrap?'Anything else, or are we all set?':'So, '+current().replace(/^(Great|And)[.,]? /,'').replace(/^(?!I\b)\w/,function(x){return x.toLowerCase()}))}}
    if(again)return {say:'Sure. '+(steps[i].again||current())};
    if(/\bhold\b|one (moment|second|sec|minute)|let me (check|look|see|ask|find)|give me a/.test(t))return {say:'Of course, take your time. I will hold.'};
    if(asks){var c=current().replace(/^(Great|And)[.,]? /,'');return {say:answerTo(t)+' So, '+c.charAt(0).toLowerCase()+c.slice(1)}}
    var st=steps[i];
    if(/\b(joshua|josh|owner|boss|manager)\b/.test(t)&&/\b(do|does|handle|handles|will|take|ask)\b/.test(t))return advance('Okay, please pass that along to them. ');
    if(idk)return advance('That is okay, you can find out and follow up. ');
    var no=/^(no+|nope|nah)\b|\bcan'?t\b|cannot|we (do not|don'?t)|not able/.test(t);
    if(no&&st.type!=='any')return advance(st.no+' ');
    var fits=st.type==='time'?/\d|today|tonight|tomorrow|morning|afternoon|evening|noon|night|day\b|week|month|hour|minute|soon|now|later|anytime|any time|o'?clock|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve/.test(t)
      :st.type==='price'?/\d|dollar|free|buck|hundred|thousand|fifty|twenty|thirty|nothing|no charge/.test(t)
      :st.type==='yes'?/\b(yes|yeah|ye|yea|yep|yup|sure|ok|okay|absolutely|of course|definitely|we can|i can|we will|i will|i'?ll|we'?ll|got you|bet)\b/.test(t)
      :st.type==='motto'?/plan|manage|execute/.test(t):true;
    if(!fits&&tries<1){tries++;return {say:(no?'I understand. ':'Sorry, I want to make sure I get this right. ')+st.again}}
    if(!fits)return advance(st.type==='motto'?st.no+' ':'Okay, we can sort that part out later. ');
    return advance(ack())}}
function voiceFor(name){var v=window.speechSynthesis?speechSynthesis.getVoices().filter(function(x){return /^en/i.test(x.lang)}):[],n=0;for(var i=0;i<name.length;i++)n+=name.charCodeAt(i);return v.length?v[n%v.length]:null}
async function take(c){
  if(live||busy)return;busy=true;ring(false);
  try{if(window.speechSynthesis)speechSynthesis.speak(new SpeechSynthesisUtterance(''));await rpc('ai_accept',{id:c.id})}catch(e){busy=false;say(e.message);return tick()}
  busy=false;live=c.id;ringArea.replaceChildren();
  var s=c.script,id=c.id,think=brain(s),line='',replies=[],history=[],thinking=false,over=false,SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  var chat=el('div',null,'chat'),status=el('p',null,'small'),input=el('textarea');
  input.rows=2;input.maxLength=600;input.placeholder=SR?'Talk, or type your reply':'Type your reply';input.setAttribute('aria-label','Your reply');
  function bubble(who,text){history.push({mine:who==='me',text:text});var p=el('p',text,who);chat.append(p);chat.scrollTop=chat.scrollHeight}
  function listen(){
    if(!SR||over||live!==id||rec)return;
    var r=rec=new SR(),wait=null,heard=input.value;r.lang='en-US';r.continuous=true;r.interimResults=true;
    r.onresult=function(e){var t='';for(var k=0;k<e.results.length;k++)t+=e.results[k][0].transcript;input.value=(heard+' '+t).trim().slice(0,600);clearTimeout(wait);wait=setTimeout(function(){if(rec===r)reply()},2500)};
    r.onerror=function(){status.textContent='I did not catch that. Tap Talk, or type your reply.'};
    r.onend=function(){clearTimeout(wait);rec=null;mic.textContent='Talk';if(input.value.trim()&&input.value!==heard)reply()};
    try{r.start();mic.textContent='Listening...';status.textContent='Your turn. Speak, then pause.'}catch(e){rec=null}}
  function speak(text){
    line=text;bubble('them',text);
    if(!window.speechSynthesis)return listen();
    speechSynthesis.cancel();var u=new SpeechSynthesisUtterance(text);u.lang='en-US';var v=voiceFor(c.caller);if(v)u.voice=v;
    u.onend=function(){if(line===text)listen()};speechSynthesis.speak(u)}
  async function finish(){
    if(over)return;over=true;stopRec();
    try{await rpc('ai_done',{id:id,replies:replies});end.textContent='Close';send.hidden=mic.hidden=input.hidden=true;status.textContent='Call ended. It was saved to the call log.';tick()}catch(e){over=false;status.textContent=e.message}}
  async function reply(){
    var t=input.value.trim();if(over||thinking||!t)return;thinking=true;quiet();mic.textContent='Talk';input.value='';bubble('me',t);replies.push({q:line,a:t});
    var next=think(t);status.textContent='Customer is answering...';
    var ai=await aiAsk({mode:'call',caller:c.caller,reason:c.reason,summary:s.summary||s.open,facts:s.facts||{},asks:(s.steps||[]).map(function(x){return x.ask}),history:history});
    thinking=false;if(over||live!==id)return;status.textContent='';
    var ok=ai&&ai.say,done=ok?CLOSING.test(t)&&(ai.done||/\bbye\b/i.test(t)):next.done;
    speak(ok?ai.say:next.say);if(done)finish()}
  var mic=btn('Talk',function(){if(rec){stopRec();mic.textContent='Talk';return}if(window.speechSynthesis)speechSynthesis.cancel();listen()});
  mic.hidden=!SR;
  var send=btn('Reply',reply);
  var end=btn('Hang up',async function(){
    if(over){hangLocal('Call ended.');return tick()}
    quiet();if(input.value.trim()||!replies.length)replies.push({q:line,a:input.value.trim()});await finish();if(over){hangLocal('Call ended.');tick()}},'btn decline');
  hang=function(){over=true;hangLocal('Call ended.')};
  liveArea.replaceChildren(el('h3','Customer'),el('p',c.caller+' \u00b7 '+c.reason,'small'),chat,el('p',AI_NOTE,'small ai-note'),input,mic,send,end,status);show();speak(s.open);tick()}
function incoming(list){
  list=list.filter(function(c){return !declined[c.id]});
  var key=list.map(function(c){return c.id}).join()+(live?'*':'');
  ring(!live&&!busy&&list.length>0);
  if(key===shown)return;shown=key;
  ringArea.replaceChildren.apply(ringArea,(live?[]:list.slice(0,1)).map(function(c){
    var d=el('div');d.append(el('h3','Customer'),el('p',c.caller+' is calling'),el('p',c.reason,'small'));
    d.append(btn('Accept',function(){take(c)},'btn accept'),btn('Decline',function(){declined[c.id]=1;shown=null;rpc('ai_decline',{id:c.id}).then(tick,function(){});incoming([])},'btn decline'));return d}));
  show()}
function badge(n,m){var x=[];if(n)x.push(n+' missed');if(m)x.push(m+' new');Array.prototype.forEach.call(document.querySelectorAll('a[href="calls.html"]'),function(a){a.textContent=x.length?'Calls ('+x.join(', ')+')':'Calls'})}
var mstamp=null,contacts=null,photo='',shownPeer='';
function msg(op,a){return rpc(op,a,'pmc_msg')}
async function loadContacts(){
  contacts=await msg('contacts');var sel=$('m-to'),keep=sel.value;
  sel.replaceChildren.apply(sel,[['Customers',contacts.callers],['Staff',contacts.staff]].map(function(g){var o=el('optgroup');o.label=g[0];g[1].forEach(function(p){var u=contacts.unread[p.id],x=el('option',p.name+(p.topic?' \u00b7 '+p.topic:'')+(u?' ('+u+' new)':''));x.value=p.id;o.append(x)});return o}));
  var first=Object.keys(contacts.unread)[0];sel.value=keep||first||contacts.callers[0].id}
async function loadThread(){
  var peer=$('m-to').value;if(!peer)return;
  var note=$('m-note');if(!note){note=el('p',AI_NOTE,'small ai-note');note.id='m-note';$('m-body').before(note)}
  note.hidden=!(contacts&&contacts.callers.some(function(p){return p.id===peer}));
  var rows=await msg('thread',{peer:peer});if($('m-to').value!==peer)return;
  var t=$('m-thread'),who=$('m-to').selectedOptions[0].textContent.split(' \u00b7 ')[0].replace(/ \(\d+ new\)$/,'');
  t.replaceChildren.apply(t,rows.length?rows.map(function(m){
    var d=el('div',null,m.mine?'me':'them');d.append(el('small',(m.mine?'You':who)+' \u00b7 '+when(m.created_at)));
    if(m.body)d.append(el('div',m.body));
    if(m.image){var im=el('img');im.alt=m.image==='crest'?'PMC crest':'Photo';im.src=m.image==='crest'?'crest.jpg':/^data:image\/jpeg;base64,/.test(m.image)?m.image:'';im.onload=function(){t.scrollTop=t.scrollHeight};d.append(im)}
    return d}):[el('p','No messages yet.')]);
  t.scrollTop=t.scrollHeight}
function shrink(file){return new Promise(function(done,fail){
  var u=URL.createObjectURL(file),im=new Image();
  im.onload=function(){var k=Math.min(1,1000/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);var g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);var q=.8,d=c.toDataURL('image/jpeg',q);while(d.length>580000&&q>.3){q-=.15;d=c.toDataURL('image/jpeg',q)}d.length>600000?fail(Error('That picture is too big.')):done(d)};
  im.onerror=function(){fail(Error('That file is not a picture this device can open.'))};im.src=u})}
async function sendMsg(image){
  var peer=$('m-to').value,body=$('m-body').value.trim(),btns=[$('m-send')];
  if(!body&&!image){$('m-status').textContent='Write a message or add a picture.';return}
  btns.forEach(function(b){b.disabled=true});
  try{var sent=null;
    if(contacts&&contacts.callers.some(function(p){return p.id===peer})){$('m-status').textContent='Sending...';sent=await aiAsk({mode:'message',peer:peer,body:body,image:image||''})}
    if(!(sent&&sent.sent))await msg('send',{peer:peer,body:body,image:image||''});$('m-body').value='';photo='';$('m-file').value='';$('m-status').textContent='Sent.';await loadThread()}catch(e){$('m-status').textContent=e.message}
  btns.forEach(function(b){b.disabled=false})}
function messageTo(name){$('m-to').value=name;photo='';loadThread();$('c-msgs').scrollIntoView({behavior:'smooth'})}
function when(t){return new Date(t).toLocaleString('en-US',{timeZone:'America/Chicago',weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}
function drawMissed(rows){
  var list=rows.filter(function(c){return (c.status==='missed'||c.status==='declined')&&!c.handled});
  $('c-mh').textContent=list.length?'Missed Calls ('+list.length+')':'Missed Calls';
  var items=list.map(function(c){
    var d=el('div',null,'task'),info=el('span');
    info.append(el('b',c.caller),el('br'),el('small',(c.status==='declined'?'Declined':'Missed')+' \u00b7 '+when(c.created_at)+(boss&&c.staff?' \u00b7 for '+c.staff:'')),el('br'),el('small',c.reason));
    d.append(info,btn('Message',function(){messageTo(c.caller)}),btn('Clear',async function(){try{await rpc('save',{id:c.id,handled:true});tick()}catch(e){say(e.message)}}));return d});
  $('c-missed').replaceChildren.apply($('c-missed'),items.length?items:[el('p','No missed calls.')])}
function drawLog(rows){
  drawMissed(rows);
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
    if(!session()){if(live&&hang)hang();incoming([]);badge(0,0)}
    else{
      var r=await rpc('ring',{call:live||'',desk:paused?'off':'on'});boss=r.boss;
      incoming(r.ringing);badge(r.missed,r.mail);
      if(page&&r.mstamp!==mstamp){await loadContacts();await loadThread();mstamp=r.mstamp}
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
  $('m-to').onchange=function(){photo='';$('m-file').value='';$('m-status').textContent='';loadThread().catch(function(e){$('m-status').textContent=e.message})};
  $('m-send').onclick=function(){sendMsg(photo)};
  $('m-file').onchange=async function(){photo='';if(!this.files[0])return;try{photo=await shrink(this.files[0]);$('m-status').textContent='Picture ready. Tap Send.'}catch(e){$('m-status').textContent=e.message}};
  $('c-auto').onchange=async function(){try{await rpc('auto',{minutes:+this.value});$('c-bs').textContent='Saved.'}catch(e){$('c-bs').textContent=e.message}};
}
window.addEventListener('beforeunload',function(e){if(live){e.preventDefault();e.returnValue=''}});
document.addEventListener('visibilitychange',function(){if(!document.hidden)tick()});
if(window.speechSynthesis)speechSynthesis.getVoices();
setTimeout(tick,800);
})();
