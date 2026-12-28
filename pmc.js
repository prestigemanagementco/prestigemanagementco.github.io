(function(){
'use strict';
var $=function(i){return document.getElementById(i)},Q=function(s){return Array.from(document.querySelectorAll(s))},L=localStorage,S=sessionStorage,TZ='America/Chicago';
var DEPTS=['Executive Office','Operations','Membership & Records','Web & Media','Events & Communications'];
var page=document.body.dataset.page;
function read(k,d){try{var v=JSON.parse(L.getItem(k));return v==null?(d||[]):v}catch(e){return d||[]}}
function save(k,v){L.setItem(k,JSON.stringify(v))}
function users(){return read('pmc_users',[{id:'PMC-001',name:'Joshua Samuel',title:'Owner',dept:'Executive Office',pw:null,owner:true}])}
function user(id){return users().find(function(u){return u.id===id})}
var me=user(S.getItem('pmc_uid'))||null;
function fmt(t,o){return new Date(t).toLocaleString('en-US',Object.assign({timeZone:TZ},o))}
var TM={hour:'numeric',minute:'2-digit'},DT={weekday:'short',month:'short',day:'numeric',year:'numeric'};
function day(t){return new Date(t).toLocaleDateString('en-CA',{timeZone:TZ})}
function dayName(d){return new Date(d+'T12:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric'})}
function dur(ms){var m=Math.floor(ms/60000);return Math.floor(m/60)+'h '+('0'+m%60).slice(-2)+'m'}
function el(tag,text,cls){var e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e}
function add(p){for(var i=1;i<arguments.length;i++)p.appendChild(arguments[i]);return p}
function fill(node,items){node.replaceChildren.apply(node,items)}
function btn(text,fn,cls){var b=el('button',text,cls||'btn');b.type='button';b.onclick=fn;return b}
function options(sel,list){fill(sel,list.map(function(o){var x=el('option',o[1]);x.value=o[0];return x}))}
function people(){return users().map(function(u){return[u.id,u.name+' ('+u.id+')']})}
async function hash(v){var b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('pmc:'+v));return Array.from(new Uint8Array(b)).map(function(x){return x.toString(16).padStart(2,'0')}).join('')}
function hm(v){var p=v.split(':'),h=+p[0];return (h%12||12)+':'+p[1]+(h<12?' AM':' PM')}
function shiftOf(u){return hm(u.start||'10:30')+' \u2013 '+hm(u.end||'21:00')}
function openShift(id){return read('pmc_shifts').find(function(s){return s.uid===id&&!s.out})}
function clockIn(id){if(openShift(id))return;var a=read('pmc_shifts');a.unshift({uid:id,in:Date.now()});save('pmc_shifts',a)}
function clockOut(id){var a=read('pmc_shifts');a.forEach(function(s){if(s.uid===id&&!s.out)s.out=Date.now()});save('pmc_shifts',a)}
function totals(id){
  var today=day(Date.now()),d=new Date(today+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);var mon=d.toISOString().slice(0,10),t=0,w=0;
  read('pmc_shifts').forEach(function(s){if(s.uid!==id)return;var n=(s.out||Date.now())-s.in,k=day(s.in);if(k===today)t+=n;if(k>=mon)w+=n});
  return 'Today: '+dur(t)+' \u00b7 This week: '+dur(w)}
function status(){
  if(!me)return;var s=openShift(me.id);
  Q('.sh').forEach(function(e){e.textContent='Your shift: '+shiftOf(me)+' Central'});
  Q('.shv').forEach(function(e){e.textContent=shiftOf(me)});
  Q('.st').forEach(function(e){e.textContent=s?'On the clock since '+fmt(s.in,TM)+', '+fmt(s.in,DT):'You are clocked out.'});
  Q('.el').forEach(function(e){e.textContent=s?dur(Date.now()-s.in):'Off the clock'});
  Q('.totals').forEach(function(e){e.textContent=totals(me.id)})}
function gate(ownerOnly){var ok=me&&(!ownerOnly||me.owner);$('locked').hidden=!!ok;$('in').hidden=!ok;return ok}
function printable(node){Q('.printme').forEach(function(e){e.classList.remove('printme')});node.classList.add('printme');window.print()}

function certEl(a){
  var c=el('div',null,'cert'),img=el('img');img.src='crest.jpg';img.alt='PMC crest';
  return add(c,img,el('h2',a.kind==='Promotion'?'Certificate of Promotion':a.kind==='Award'?'Award':'Certificate of Achievement'),el('p','Presented to'),el('div',a.name,'who'),el('p',a.kind==='Promotion'?'in recognition of promotion to '+a.title:'for '+a.title),el('p',fmt(a.t,{month:'long',day:'numeric',year:'numeric'})),el('p','Joshua Samuel, Owner \u00b7 Prestige Management Co','small'),btn('Print certificate',function(){printable(c)}))}
function mine(a){return !!me&&a.uid===me.id&&a.name===me.name}
function markSeen(t){var a=read('pmc_awards');a.forEach(function(x){if(x.t===t&&mine(x))x.seen=true});save('pmc_awards',a)}
function popup(){
  var old=document.querySelector('.pop');if(old)old.remove();
  if(!me||me.owner)return;
  var x=read('pmc_awards').filter(function(a){return mine(a)&&!a.seen})[0];if(!x)return;
  var o=el('div',null,'pop'),c=certEl(x),box=el('div',null,'center');
  o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');o.setAttribute('aria-label','New certificate');
  var link=el('a','Open my inbox','btn');link.href='inbox.html';link.onclick=function(){markSeen(x.t)};
  add(box,el('h3','You got a new '+x.kind.toLowerCase()+'!'),c,btn('Close',function(){markSeen(x.t);popup()},'btn solid'));
  if(page!=='inbox')box.appendChild(link);
  o.appendChild(box);document.body.appendChild(o)}

function picker(sel){
  var keep=sel.value,all=users();
  options(sel,[['','Choose who it\u2019s for']].concat(all.filter(function(u){return !u.owner}).concat(all.filter(function(u){return u.owner})).map(function(u){return[u.id,u.owner?'Me ('+u.name+')':u.name+' ('+u.id+')']})));
  sel.required=true;sel.value=keep}
function whoami(){
  var w=$('whoami');if(!w){w=el('p',null,'small center');w.id='whoami';document.querySelector('section').prepend(w)}
  w.hidden=!me;if(me){var a=el('a',me.owner?'Log out':'Not you? Log out');a.href='portal.html';a.onclick=function(){S.removeItem('pmc_uid')};fill(w,[document.createTextNode('Logged in as '+me.name+' ('+me.id+') \u00b7 '),a])}}
$('mb').onclick=function(){var o=$('nav').classList.toggle('open');this.setAttribute('aria-expanded',o)};

if($('news')){
  var owner=me&&me.owner;
  var news=function(){
    var a=read('pmc_news',[{t:Date.parse('2026-12-28T20:00:00Z'),title:'Headquarters is open',body:'The Prestige Management Co headquarters site is live. Plan. Manage. Execute.'}]);
    var lim=+$('news').dataset.limit||a.length;
    fill($('news'),a.slice(0,lim).map(function(n,i){var c=add(el('div',null,'card news'),el('h3',n.title),el('div',fmt(n.t,DT),'small'),el('p',n.body));
      if(owner&&page==='announcements')c.appendChild(btn('Delete',function(){a.splice(i,1);save('pmc_news',a);news()}));return c}));
    if(!a.length)fill($('news'),[el('div','No announcements yet.','card')])};
  news();
  if($('postb')&&owner){$('postb').hidden=false;$('nf').onsubmit=function(e){e.preventDefault();var a=read('pmc_news',[{t:Date.parse('2026-12-28T20:00:00Z'),title:'Headquarters is open',body:'The Prestige Management Co headquarters site is live. Plan. Manage. Execute.'}]);a.unshift({t:Date.now(),title:$('nt').value,body:$('nb').value});save('pmc_news',a);e.target.reset();news()}}
}

if(page==='leadership'){fill($('leads'),users().filter(function(u){return !u.owner&&/manager|director|lead|chief|head|supervisor|president|ceo|coo/i.test(u.title)}).map(function(u){return add(el('div',null,'card'),el('h3',u.name),el('p',u.title+', '+u.dept))}))}
if(page==='departments'){Q('[data-dept]').forEach(function(e){var n=users().filter(function(u){return u.dept===e.dataset.dept}).map(function(u){return u.name});e.textContent=n.length?'Staff: '+n.join(', '):'No staff assigned yet'})}

if(page==='portal'){
  var mode=function(){var u=user($('who').value),first=u.owner&&!u.pw;$('lt').textContent=first?'Owner setup: create your password':'Log in to clock in';$('p2').hidden=!first;$('p2').required=first;$('hint').textContent=first?'First time on this device. Pick a password and you are clocked in.':''};
  var draw=function(){
    $('login').hidden=!!me;$('desk').hidden=!me;whoami();
    if(!me){options($('who'),users().map(function(u){return[u.id,u.name+' ('+u.id+')']}));mode();return}
    $('hi').textContent='Welcome, '+me.name+' \u00b7 '+me.title;status();
    $('owner').hidden=!me.owner;
    if(me.owner){
      var all=users(),on=all.filter(function(u){return openShift(u.id)}).length,tasks=read('pmc_tasks'),today=day(Date.now());
      var due=tasks.filter(function(t){return t.date===today}),done=due.filter(function(t){return t.done}).length;
      fill($('stats'),[['Employees',all.length],['On the clock',on],["Today's tasks done",done+' / '+due.length],['Inbox messages',read('pmc_inbox').length]].map(function(x){return add(el('div',null,'card'),el('div',String(x[1]),'num'),el('p',x[0]))}));
      options($('ad'),DEPTS.map(function(d){return[d,d]}));options($('su'),people());pick()}};
  var pick=function(){var u=user($('su').value);$('ss').value=u.start||'10:30';$('se').value=u.end||'21:00'};
  $('su').onchange=function(){$('sm').textContent='';pick()};
  $('sf').onsubmit=function(ev){ev.preventDefault();if(!me||!me.owner)return;var a=users(),u=a.find(function(x){return x.id===$('su').value});u.start=$('ss').value;u.end=$('se').value;save('pmc_users',a);if(u.id===me.id){me=u;status()}$('sm').textContent=u.name+': '+shiftOf(u)+' saved.'};
  $('who').onchange=mode;
  $('lf').onsubmit=async function(ev){
    ev.preventDefault();$('e').textContent='';var a=users(),u=a.find(function(x){return x.id===$('who').value}),v=$('p').value;
    if(u.owner&&!u.pw){if(v.length<4){$('e').textContent='Use at least 4 characters.';return}if(v!==$('p2').value){$('e').textContent='The passwords do not match.';return}u.pw=await hash(v);save('pmc_users',a)}
    else if(await hash(v)!==u.pw){$('e').textContent='Wrong password.';return}
    S.setItem('pmc_uid',u.id);me=u;clockIn(u.id);ev.target.reset();draw();popup()};
  $('af').onsubmit=async function(ev){
    ev.preventDefault();if(!me||!me.owner)return;var pw=await hash($('ap').value),a=users();
    var n=a.reduce(function(m,u){return Math.max(m,+u.id.slice(4))},0)+1,id='PMC-'+('00'+n).slice(-3);
    a.push({id:id,name:$('an').value.trim(),title:$('at').value.trim(),dept:$('ad').value,pw:pw,start:$('as').value,end:$('ae').value});save('pmc_users',a);ev.target.reset();$('am').textContent='Added with ID '+id+'. They can log in on this device.';draw()};
  $('lo').onclick=function(){S.removeItem('pmc_uid');me=null;draw()};
  draw();
}

if(page==='clock'&&gate()){
  var cd=function(){$('hi').textContent=me.name+' ('+me.id+')';$('tog').textContent=openShift(me.id)?'Clock out':'Clock in';status()};
  $('tog').onclick=function(){openShift(me.id)?clockOut(me.id):clockIn(me.id);cd()};cd();
}

if(page==='attendance'&&gate()){
  var att=function(){
    var all=read('pmc_shifts'),rows=all.filter(function(s){return me.owner||s.uid===me.id}).map(function(s){
      var u=user(s.uid),tr=el('tr');[u?u.name:s.uid,fmt(s.in,DT),fmt(s.in,TM),s.out?fmt(s.out,TM):'-',s.out?dur(s.out-s.in):'on now'].forEach(function(c){tr.appendChild(el('td',c))});
      var td=el('td');if(me.owner)td.appendChild(btn('\u00d7',function(){if(confirm('Delete this record?')){save('pmc_shifts',all.filter(function(x){return x!==s}));att()}},'x'));return add(tr,td)});
    if(!rows.length){var tr=el('tr'),td=el('td','No records yet.');td.colSpan=6;tr.appendChild(td);rows=[tr]}fill($('log'),rows)};
  att();
}

if(page==='assignments'&&gate()){
  status();
  $('assignbox').hidden=!me.owner;$('mybox').hidden=!!me.owner;if(!me.owner){$('ah').textContent='My Assignments';$('md').value=day(Date.now())}picker($('tu'));$('td').value=day(Date.now());
  if(me.owner){$('ah').textContent='Assign Work';if(users().length<2)$('tm').textContent='No employees are saved on this device yet. Add them in the Employee Portal first.'}
  var tl=function(){
    var all=read('pmc_tasks'),mine=all.filter(function(t){return me.owner||t.uid===me.id}).sort(function(a,b){return b.date.localeCompare(a.date)});
    var done=mine.filter(function(t){return t.done}).length,p=mine.length?Math.round(done/mine.length*100):0;
    $('bar').style.width=p+'%';$('pct').textContent=mine.length?done+' of '+mine.length+' complete ('+p+'%)':'No assignments yet.';
    var row=function(t){
      var r=el('div',null,'task'+(t.done?' done':'')),c=el('input');c.type='checkbox';c.checked=!!t.done;c.setAttribute('aria-label','Done');
      c.onchange=function(){t.done=c.checked;save('pmc_tasks',all);tl()};
      var can=me.owner||(t.self&&t.uid===me.id),due=el('small','Due on: ');
      if(can){var d=el('input');d.type='date';d.value=t.date;d.setAttribute('aria-label','Change due date');d.onchange=function(){if(d.value>='2000'){t.date=d.value;save('pmc_tasks',all)}};due.appendChild(d)}else due.textContent+=dayName(t.date);
      add(r,c,add(el('span',t.text+(t.self?' (added by '+(t.uid===me.id?'you':'them')+')':'')),el('br'),due));
      if(can)r.appendChild(btn('\u00d7',function(){save('pmc_tasks',all.filter(function(x){return x!==t}));tl()},'x'));return r};
    var out=[];
    if(me.owner){
      var all_u=users();all_u.filter(function(u){return !u.owner}).concat(all_u.filter(function(u){return u.owner})).forEach(function(u){
        var l=mine.filter(function(t){return t.uid===u.id});if(!l.length)return;
        out.push(el('h3',u.owner?'My own tasks':u.name+'\u2019s assignments'));l.forEach(function(t){out.push(row(t))})})}
    else out=mine.map(row);
    fill($('tasks'),out)};
  $('tf').onsubmit=function(e){e.preventDefault();if(!me.owner||!$('tu').value)return;var a=read('pmc_tasks');a.push({uid:$('tu').value,date:$('td').value,text:$('tt').value,done:false});save('pmc_tasks',a);$('tt').value='';$('tm').textContent='Assigned to '+user($('tu').value).name+', due '+dayName($('td').value)+'.';tl()};
  $('mf2').onsubmit=function(e){e.preventDefault();var v=$('mt').value.trim();if(!v)return;var a=read('pmc_tasks');a.push({uid:me.id,date:$('md').value,text:v,done:false,self:true});save('pmc_tasks',a);$('mt').value='';tl()};
  tl();
}

if(page==='directory'){
  var card=function(u,quiet){
    var c=el('div',null,'idc'),img=el('img');img.src='crest.jpg';img.alt='PMC crest';
    add(c,img,el('h3',u.name),el('p',u.title),el('p',u.dept),el('p','ID '+u.id,'num'),el('div','Prestige Management Co','small'),btn('Print ID card',function(){printable(c)}));
    fill($('idwrap'),[c]);if(!quiet)c.scrollIntoView({behavior:'smooth',block:'center'})};
  fill($('people'),users().map(function(u){
    var d=add(el('div',null,'card'),el('div',u.name.split(/\s+/).map(function(w){return w[0]}).join('').slice(0,2).toUpperCase(),'av'),el('h3',u.name),el('p',u.title+' \u00b7 '+u.dept),el('p',u.id,'small'));
    if(me&&(me.owner||me.id===u.id))d.appendChild(btn('View ID card',function(){card(u)}));
    if(me&&me.owner&&!u.owner)d.appendChild(btn('Remove',function(){if(confirm('Remove '+u.name+'?')){save('pmc_users',users().filter(function(x){return x.id!==u.id}));location.reload()}}));
    return d}));
  if(me&&(!me.owner||location.hash==='#me'))card(me,true);
}

if(page==='awards'){
  var cert=function(a){var c=certEl(a);fill($('certwrap'),[c]);c.scrollIntoView({behavior:'smooth'})};
  var aw=function(){
    var a=read('pmc_awards');
    fill($('awards'),a.map(function(x){return add(el('div',null,'card'),el('h3',x.kind+': '+x.title),el('p',x.name+' \u00b7 '+fmt(x.t,DT)),btn('View certificate',function(){cert(x)}))}));
    if(!a.length)fill($('awards'),[el('div','No promotions or awards yet. The first one is waiting to be earned.','card')])};
  if(me&&me.owner){$('giveb').hidden=false;picker($('gu'));
    $('gf').onsubmit=function(e){e.preventDefault();var list=users(),u=list.find(function(x){return x.id===$('gu').value}),k=$('gk').value,t=$('gt').value.trim();
      var a=read('pmc_awards'),rec={uid:u.id,name:u.name,kind:k,title:t,t:Date.now()};a.unshift(rec);save('pmc_awards',a);
      if(k==='Promotion'&&!u.owner){u.title=t;save('pmc_users',list)}e.target.reset();aw();cert(rec);$('gm').textContent=u.owner?'Saved to your inbox.':'Sent to '+u.name+'\u2019s inbox. It pops up when they log in on this device.'}}
  aw();
}

if($('mf'))$('mf').onsubmit=function(e){e.preventDefault();try{var a=read('pmc_inbox');a.unshift({n:$('n').value,s:$('su').value,b:$('b').value,t:Date.now()});save('pmc_inbox',a);e.target.reset();$('ok').textContent='Saved to the PMC inbox on this device.'}catch(x){$('ok').textContent='This browser could not save the message.'}};

if(page==='inbox'&&gate()){
  var ib=function(){
    var msgs=me.owner?read('pmc_inbox'):[];
    var items=msgs.map(function(m,i){return{t:m.t,node:add(el('div',null,'card news'),el('h3',m.s),el('div','From '+m.n+' \u00b7 '+fmt(m.t,DT)+' '+fmt(m.t,TM),'small'),el('p',m.b),btn('Delete',function(){msgs.splice(i,1);save('pmc_inbox',msgs);ib()}))}});
    read('pmc_awards').filter(mine).forEach(function(x){
      items.push({t:x.t,node:add(el('div',null,'card news'),el('h3',x.kind+': '+x.title),el('div','From Joshua Samuel \u00b7 '+fmt(x.t,DT)+' '+fmt(x.t,TM),'small'),btn('View certificate',function(){var c=certEl(x);fill($('certwrap'),[c]);c.scrollIntoView({behavior:'smooth'})}))})});
    items.sort(function(a,b){return b.t-a.t});
    fill($('list'),items.map(function(i){return i.node}));
    if(!items.length)fill($('list'),[el('div','No messages yet.','card')])};
  ib();
}
Q('input[type=date]').forEach(function(i){i.addEventListener('click',function(){try{i.showPicker()}catch(x){}})});
whoami();popup();
window.addEventListener('storage',function(e){if(e.key==='pmc_awards')popup()});
setInterval(status,30000);
})();
