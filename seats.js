(function(){
'use strict';
var URL_='https://benigopjnwlmhibudjgk.supabase.co',KEY='sb_publishable_vhUkZKmzQkcjrj7nxT6EaA_ARNbWvyj';
var owner=document.getElementById('owner'),last='';
if(!owner)return;
function el(t,x,c){var e=document.createElement(t);if(x!=null)e.textContent=x;if(c)e.className=c;return e}
var card=el('div',null,'card flag'),line=el('p'),list=el('p',null,'small');
card.style.marginBottom='24px';card.append(el('h3','PMC Team: 25 Seats'),line,list);card.hidden=true;
owner.insertBefore(card,document.getElementById('af').closest('.card'));
async function draw(){
  if(owner.hidden){card.hidden=true;return}
  try{
    var s=JSON.parse(sessionStorage.getItem('sb-benigopjnwlmhibudjgk-auth-token'));
    var r=await fetch(URL_+'/rest/v1/pmc_people?select=id,name&active=eq.true&id=neq.PMC-001&order=id',{headers:{apikey:KEY,Authorization:'Bearer '+s.access_token}});
    if(!r.ok)return;
    var p=await r.json(),sig=JSON.stringify(p);card.hidden=false;if(sig===last)return;last=sig;
    line.textContent=p.length+' of 25 filled, '+Math.max(0,25-p.length)+' open. Fill a seat with Add an Employee below.';
    var rows=[];for(var i=0;i<Math.max(25,p.length);i++)rows.push('Seat '+(i+1)+': '+(p[i]?p[i].name:'Open'));
    list.style.whiteSpace='pre-line';list.textContent=rows.join('\n');
  }catch(e){}}
new MutationObserver(draw).observe(owner,{attributes:true,attributeFilter:['hidden']});
setInterval(draw,15000);draw();
})();
