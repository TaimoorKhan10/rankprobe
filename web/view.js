'use strict';
const $=id=>document.getElementById(id), put=(id,value)=>$(id).textContent=value;
const fmt=n=>n==null?'—':n.toFixed(3);
let local,report,page=0;
function append(parent,tag,text,cls){
  const e=document.createElement(tag);
  if(text!=null)e.textContent=text;
  if(cls)e.className=cls;
  parent.append(e);
  return e;
}
function draw(){
  const k=report.k,rows=report.topics,map=$('map'),small=innerWidth<=620;
  map.replaceChildren();

  const header=append(map,'div',null,'line');
  append(header,'span','Topic');append(header,'span','Run');
  const axis=append(header,'div',null,'strip');
  for(let i=1;i<=k;i++)append(axis,'span',i===1||i%Math.max(1,Math.floor(k/(small?5:10)))===0&&i<k?i:'');
  append(header,'span','nDCG');
  for(const row of rows.slice(page*10,page*10+10)){
    for(const side of ['baseline','candidate']){
      const line=append(map,'div',null,'line'),a=side==='baseline',m=row[side];
      append(line,'span',a?row.topic:'','topic').title=row.topic;
      append(line,'span',small?(a?'A':'B'):(a?'Baseline':'Candidate'));
      const strip=append(line,'div',null,'strip');
      for(let i=0;i<k;i++){
        const c=m.cells[i],state=!c?'Missing':c.grade===1?'Relevant':c.grade===0?'Other':'Unjudged';
        const cell=append(strip,'button',null,'cell '+(!c?'absent':c.grade===1?'hit':c.grade===-1?'unknown':''));
        const detail=[row.topic,side,'#'+(i+1),state,c&&$('mode').value==='local'?c.doc:''].filter(Boolean).join(' · ');
        cell.setAttribute('aria-label',detail);cell.tabIndex=i===0?0:-1;
        cell.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();(e.key==='ArrowLeft'?cell.previousElementSibling:cell.nextElementSibling)?.focus()}};
        cell.onfocus=cell.onmouseenter=cell.onclick=()=>put('info',detail);
      }
      append(line,'span',fmt(m.ndcg));
    }
  }
  put('page',(page+1)+' / '+Math.ceil(rows.length/10));$('prev').disabled=!page;$('next').disabled=(page+1)*10>=rows.length;
  put('info',small?'A baseline · B candidate · Tap a rank':'Select a rank or use the arrow keys to inspect a result.');
}
function render(){
  const mode=$('mode').value,k=+$('k').value;
  report=Engine.compare(...(mode==='local'?local:Engine.demo(sample,mode)),k);
  report.topics.sort((a,b)=>a.delta-b.delta);
  page=0;
  const a=report.baseline,b=report.candidate,count=report.topics.length,miss=b.missing.length;
  put('base',fmt(a.ndcg));put('seen',fmt(b.present_only));put('all',fmt(b.ndcg));
  $('all').parentNode.classList.toggle('down',report.delta < -1e-12);
  const change=report.delta>1e-12?'rose':report.delta< -1e-12?'fell':'held steady';
  put('headline',miss?(miss===1?'One topic missing.':miss+' topics missing.'):mode==='tie'?'Tied scores.':mode==='same'?'Identical rankings.':'All topics present.');
  const intro=mode==='drop'?'We removed topic 303 from the NIST test run. ':mode==='tie'?'We grouped adjacent scores to simulate rounding. ':'';
  put('story',intro+'Across '+count+' judged topics, nDCG@'+k+' '+change+(Math.abs(report.delta)>1e-12?' by '+fmt(Math.abs(report.delta)):'')+'. '+(miss?'The middle score skips missing topics. The last counts each as zero.':'The tie range shows how much ordering equal scores can matter.'));
  $('stats').replaceChildren();
  for(const [label,m] of [['Baseline',a],['Candidate',b]]){
    const tr=append($('stats'),'tr');
    for(const value of [label,(count-m.missing.length)+'/'+count,fmt(m.ndcg),fmt(m.low)+' – '+fmt(m.high),fmt(m.recall),fmt(m.precision),fmt(m.rr)])append(tr,'td',value);
  }
  put('note','Cutoff '+k+' · '+a.extra.length+' baseline and '+b.extra.length+' candidate topics outside judgments excluded. Largest losses first.');
  draw();
}
$('mode').onchange=$('k').onchange=render;
$('prev').onclick=()=>{page--;draw()};$('next').onclick=()=>{page++;draw()};
$('method').onclick=()=>$('guide').showModal();$('upload').onclick=()=>$('files').showModal();
for(const b of document.querySelectorAll('.close'))b.onclick=()=>b.closest('dialog').close();
$('load').onclick=async()=>{
  try{
    const files=['q','a','b'].map(id=>$(id).files[0]);
    if(files.some(f=>!f||f.size>5242880))throw Error('Select three files, each up to 5 MiB.');
    const parsed=await Promise.all(files.map(async(f,i)=>{
      try{return Engine.parse(new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()),!i)}
      catch(e){throw Error(f.name+' — '+e.message)}
    }));
    if(parsed[0].size>3000)throw Error('Use the Python CLI for more than 3,000 topics.');
    local=parsed;$('mode').lastElementChild.hidden=false;$('mode').value='local';render();$('files').close();put('error','');
  }catch(e){put('error',e.message)}
};
$('export').onclick=()=>{
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([JSON.stringify({scenario:$('mode').value,...report},(key,v)=>key==='cells'?undefined:v,2)],{type:'application/json'}));
  link.download='rankprobe-'+report.k+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000);
};
let mobile=innerWidth<=620;window.onresize=()=>{if(mobile!==(innerWidth<=620)){mobile=!mobile;draw()}};
render();
