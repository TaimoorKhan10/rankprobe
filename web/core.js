'use strict';
const Engine=(()=>{
  function parse(text, judgments=false) {
    const data=new Map(); let tag;
    for(const [i,line] of text.split(/\r?\n/).entries()){
      if(!line.trim()) continue;
      const fields=line.trim().split(/\s+/),[q,,d,n,s,t]=fields;
      const fail=reason=>{throw new Error('Line '+(i+1)+' — '+reason)};
      if(fields.length!==(judgments?4:6))fail(judgments?'expected four qrels fields':'expected six run fields');
      if(!/^[+-]?\d+$/.test(n)||!Number.isSafeInteger(+n))fail('invalid judgment or rank');
      if(judgments && +n<0)continue;
      if(!judgments){
        if(+n<1||!Number.isFinite(+s)||!/^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?$/.test(s))fail('invalid rank or score');
        if(tag!==undefined&&t!==tag)fail('multiple run tags');
        tag=t;
      }
      if(!data.has(q))data.set(q,new Map());
      if(data.get(q).has(d))fail('duplicate topic and document');
      data.get(q).set(d,judgments?+n:+s);
    }
    if(judgments&&!data.size)throw Error('No judged topics');
    return data;
  }
  function demo(sample,mode){
    const qrels=new Map(), a=new Map(),b=new Map();
    for(const [q,item] of Object.entries(sample)){
      const labels=new Map(),scores=new Map();let group=0,hits=0;
      [...item.grades].forEach((grade,i)=>{
        const id='rank-'+(1000-i);
        if(grade!=='?')labels.set(id,Number(grade==='+'));
        if(grade==='+')hits++;
        if(!item.tie.includes(i))group++;
        scores.set(id,-group);
      });
      for(let i=hits;i<item.positive;i++)labels.set('outside-'+i,1);
      qrels.set(q,labels);a.set(q,scores);
      if(mode==='drop'&&q==='303')continue;
      b.set(q,new Map([...scores].map(([d,v])=>[d,mode==='tie'?Math.ceil(v/10):v])));
    }
    return [qrels,a,b];
  }
  const sum=arr=>arr.reduce((a,b)=>a+b,0);
  function measure(labels,docs,k){
    const order=[...docs].sort(([a,x],[b,y])=>y-x||(a<b?1:a>b?-1:0));
    const positive=[...labels.values()].filter(x=>x>0).length;
    const w=Array.from({length:k},(_,i)=>1/Math.log2(i+2));
    const ideal=sum(w.slice(0,positive))||1;
    const cells=order.slice(0,k).map(([doc,score],i)=>({doc,score,i,grade:labels.has(doc)?+(labels.get(doc)>0):-1}));
    let low=0,high=0,ties=0;
    for(let i=0;i<Math.min(order.length,k);){
      let j=i,hits=0;
      while(j<order.length&&order[j][1]===order[i][1]){
        if(labels.get(order[j][0])>0)hits++;
        j++;
      }
      if(j>i+1)ties++;
      low+=sum(w.slice(j-hits,j));high+=sum(w.slice(i,i+hits));i=j;
    }
    const relevant=cells.filter(c=>c.grade===1);
    return {ndcg:sum(relevant.map(c=>w[c.i]))/ideal,low:low/ideal,high:high/ideal,ties,
      recall:relevant.length/(positive||1),precision:relevant.length/k,rr:relevant.length?1/(1+relevant[0].i):0,
      unjudged:cells.filter(c=>c.grade===-1).length,returned:cells.length,hits:relevant.length,cells};
  }
  function compare(qrels,baseline,candidate,k){
    const topics=[...qrels.keys()].sort().map(topic=>{
      const row={topic};
      for(const [name,run] of Object.entries({baseline,candidate}))row[name]=measure(qrels.get(topic),run.get(topic)||new Map(),k);
      return {...row,delta:row.candidate.ndcg-row.baseline.ndcg};
    });
    const report={k,topics};
    for(const [name,run] of Object.entries({baseline,candidate})){
      const seen=topics.filter(t=>t[name].returned),m=report[name]={
        missing:topics.filter(t=>!t[name].returned).map(t=>t.topic),
        extra:[...run.keys()].filter(q=>!qrels.has(q)).sort(),
        present_only:seen.length?sum(seen.map(t=>t[name].ndcg))/seen.length:null
      };
      for(const key of ['ndcg','low','high','precision','recall','rr'])m[key]=sum(topics.map(t=>t[name][key]))/topics.length;
    }
    report.delta=report.candidate.ndcg-report.baseline.ndcg;
    return report;
  }
  return {parse,demo,compare};
})();
if(typeof module!=='undefined')module.exports=Engine;
