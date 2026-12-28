(function(){
var $=function(i){return document.getElementById(i)},L=localStorage,S=sessionStorage,Z={timeZone:'America/Chicago'};
function read(k){try{return JSON.parse(L.getItem(k)||'[]')}catch(e){return[]}}
function save(k,v){L.setItem(k,JSON.stringify(v))}
function fmt(t,o){return new Date(t).toLocaleString('en-US',Object.assign({},Z,o))}
var TM={hour:'numeric',minute:'2-digit'},DT={weekday:'short',month:'short',day:'numeric'};
function dur(ms){var m=Math.floor(ms/60000);return Math.floor(m/60)+'h '+('0'+m%60).slice(-2)+'m'}
function el(tag,text,cls){var e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e}
async function hash(v){var b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('pmc:'+v));return Array.from(new Uint8Array(b)).map(function(x){return x.toString(16).padStart(2,'0')}).join('')}
function open_(){var a=read('pmc_shifts');return a[0]&&!a[0].out?a[0]:null}
function clockIn(){if(open_())return;var a=read('pmc_shifts');a.unshift({in:Date.now()});save('pmc_shifts',a)}
function clockOut(){var a=read('pmc_shifts');if(a[0]&&!a[0].out){a[0].out=Date.now();save('pmc_shifts',a)}}

if($('lf')){
  var first=!L.getItem('pmc_pw');
  if(first){$('lt').textContent='Create your password';$('p2').hidden=false;$('p2').required=true;$('p').autocomplete='new-password';$('hint').textContent='First time on this device: pick a password, then you are clocked in.'}
  var draw=function(){
    var on=S.getItem('pmc_in')==='1';$('login').hidden=on;$('desk').hidden=!on;if(!on)return;
    var s=open_();
    $('st').textContent=s?'On the clock since '+fmt(s.in,TM)+', '+fmt(s.in,DT):'You are clocked out.';
    $('el').textContent=s?dur(Date.now()-s.in):'OFF THE CLOCK';
    $('tog').textContent=s?'Clock out':'Clock in';
    var rows=read('pmc_shifts').slice(0,30).map(function(r){var tr=el('tr');[fmt(r.in,DT),fmt(r.in,TM),r.out?fmt(r.out,TM):'-',r.out?dur(r.out-r.in):'on now'].forEach(function(c){tr.appendChild(el('td',c))});return tr});
    $('log').replaceChildren.apply($('log'),rows);
  };
  $('lf').onsubmit=async function(ev){
    ev.preventDefault();$('e').textContent='';var v=$('p').value;
    if(first){if(v.length<4){$('e').textContent='Use at least 4 characters.';return}if(v!==$('p2').value){$('e').textContent='The passwords do not match.';return}L.setItem('pmc_pw',await hash(v));first=false;$('lt').textContent='Log in to clock in';$('p2').hidden=true;$('p2').required=false;$('hint').textContent=''}
    else if(await hash(v)!==L.getItem('pmc_pw')){$('e').textContent='Wrong password.';return}
    S.setItem('pmc_in','1');clockIn();$('lf').reset();draw();
  };
  $('tog').onclick=function(){open_()?clockOut():clockIn();draw()};
  $('lo').onclick=function(){S.removeItem('pmc_in');draw()};
  draw();setInterval(draw,30000);
}
if($('list')){
  var on=S.getItem('pmc_in')==='1';$('locked').hidden=on;$('box').hidden=!on;
  var render=function(){
    var a=read('pmc_inbox'),items=a.map(function(m,i){
      var d=el('div',null,'card msg');d.appendChild(el('h3',m.s));d.appendChild(el('div','From '+m.n+' \u00b7 '+fmt(m.t,DT)+' '+fmt(m.t,TM),'small'));d.appendChild(el('p',m.b));
      var b=el('button','Delete','btn');b.onclick=function(){a.splice(i,1);save('pmc_inbox',a);render()};d.appendChild(b);return d});
    if(!items.length)items=[el('div','No messages yet.','card')];
    $('list').replaceChildren.apply($('list'),items);
  };
  if(on)render();
}
})();
