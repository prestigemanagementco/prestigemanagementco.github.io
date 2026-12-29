(function(){
'use strict';
var URL_='https://benigopjnwlmhibudjgk.supabase.co',KEY='sb_publishable_vhUkZKmzQkcjrj7nxT6EaA_ARNbWvyj';
var $=function(i){return document.getElementById(i)},pc=null,mic=null,call=null,timer=null,started=0,busy=false;
$('mb').onclick=function(){this.setAttribute('aria-expanded',String($('nav').classList.toggle('open')))};
async function rpc(op,a){
  var r=await fetch(URL_+'/rest/v1/rpc/pmc_call_public',{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify({op:op,a:a||{}})});
  var j=await r.json().catch(function(){return null});
  if(!r.ok)throw Error((j&&j.code==='P0001'&&j.message)||'Could not reach PMC. Check your internet and try again.');
  return j}
function say(t){$('state').textContent=t}
function details(){return{name:$('cn').value.trim(),contact:$('cc').value.trim(),reason:$('cr').value.trim()}}
function reset(text){
  clearTimeout(timer);if(pc){pc.close();pc=null}if(mic){mic.getTracks().forEach(function(t){t.stop()});mic=null}
  call=null;started=0;busy=false;$('go').hidden=false;$('hang').hidden=true;$('mute').hidden=true;$('mute').textContent='Mute';say(text)}
function gathered(p){return new Promise(function(done){if(p.iceGatheringState==='complete')return done();var t=setTimeout(done,4000);p.addEventListener('icegatheringstatechange',function(){if(p.iceGatheringState==='complete'){clearTimeout(t);done()}})})}
async function poll(){
  var mine=call;if(!mine)return;
  try{
    var s=await rpc('poll',mine);if(call!==mine)return;
    if(s.status==='active'&&s.answer&&!pc.currentRemoteDescription){await pc.setRemoteDescription({type:'answer',sdp:s.answer});say('Connecting...')}
    else if(s.status==='missed')return reset('No one picked up. Leave a callback message below and we will reach you.');
    else if(s.status==='ended')return reset('Call ended.');
  }catch(e){}
  if(call!==mine)return;
  if(!started&&mine.at&&Date.now()-mine.at>60000){rpc('end',mine).catch(function(){});return reset('No one picked up. Leave a callback message below and we will reach you.')}
  timer=setTimeout(poll,2000)}
$('go').onclick=async function(){
  if(busy)return;var d=details();if(!d.name){say('Enter your name first.');$('cn').focus();return}
  busy=true;$('go').hidden=true;say('Allow the microphone to start your call.');
  try{mic=await navigator.mediaDevices.getUserMedia({audio:true})}catch(e){return reset('We could not use your microphone. Allow it in your browser, or leave a callback message below.')}
  try{
    pc=new RTCPeerConnection({iceServers:[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']}]});
    mic.getTracks().forEach(function(t){pc.addTrack(t,mic)});
    pc.ontrack=function(e){$('audio').srcObject=e.streams[0];$('audio').play().catch(function(){})};
    pc.onconnectionstatechange=function(){
      if(!pc)return;
      if(pc.connectionState==='connected'){started=Date.now();say('Connected. You are talking with PMC.')}
      if(pc.connectionState==='failed'){if(call)rpc('end',call).catch(function(){});reset('The call could not connect on this network. Try Wi-Fi, or leave a callback message below.')}};
    await pc.setLocalDescription(await pc.createOffer());await gathered(pc);
    d.offer=pc.localDescription.sdp;
    call=await rpc('start',d);call.at=Date.now();
    $('hang').hidden=false;$('mute').hidden=false;say('Ringing PMC...');poll();
  }catch(e){reset(e.message||'The call could not start.')}};
$('hang').onclick=function(){if(call)rpc('end',call).catch(function(){});reset('Call ended.')};
$('mute').onclick=function(){var t=mic&&mic.getAudioTracks()[0];if(!t)return;t.enabled=!t.enabled;this.textContent=t.enabled?'Mute':'Unmute'};
$('msg').onclick=async function(){
  var d=details(),b=this;if(!d.name||!d.contact){$('ok').textContent='Enter your name and a phone number or email.';return}
  b.disabled=true;$('ok').textContent='Sending...';
  try{await rpc('message',d);$('cr').value='';$('ok').textContent='Sent. A PMC team member will get back to you.'}catch(e){$('ok').textContent=e.message}
  b.disabled=false};
window.addEventListener('pagehide',function(){if(call)fetch(URL_+'/rest/v1/rpc/pmc_call_public',{method:'POST',keepalive:true,headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify({op:'end',a:call})})});
rpc('open').then(function(o){if(!call&&!busy)say(o.open?'A team member is available now.':'No one is at the call desk right now. You can still try, or leave a callback message.')}).catch(function(){});
})();
