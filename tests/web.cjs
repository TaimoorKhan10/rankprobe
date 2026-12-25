const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const core=require('../web/core.js');
const sample=vm.runInNewContext(fs.readFileSync('web/sample.js','utf-8')+'\nsample');
const expected=require('../benchmark/measured.json');
function check(a,b){
  if(typeof b==='number')assert.ok(Number.isFinite(a)&&Math.abs(a-b)<1e-10,a+' != '+b);
  else if(b&&typeof b==='object'){
    if(Array.isArray(b))assert.equal(a.length,b.length);
    for(const [key,value] of Object.entries(b))check(a[key],value);
  }else assert.equal(a,b);
}
for(const [k,data] of Object.entries(expected)){
  check(core.compare(...core.demo(sample,'drop'),+k),data);
  assert.equal(core.compare(...core.demo(sample,'same'),+k).delta,0);
  const m=core.compare(...core.demo(sample,'tie'),+k).candidate;
  assert(m.low<=m.ndcg+1e-10&&m.ndcg<=m.high+1e-10);
}
const q=core.parse('q 0 y 1\nq 0 x 0',true), a=core.parse('q Q0 y 1 2 test\nq Q0 x 2 2 test');
const b=core.compare(q,a,new Map(),1);
assert.equal(b.baseline.high,1);assert.equal(b.baseline.low,0);assert.equal(b.candidate.present_only,null);
assert.throws(()=>core.parse('1 Q0 x 1 NaN t'));
assert.throws(()=>core.parse('x 0 x 1\nx 0 x 2',true));
console.log('Five Python comparison reports matched. Scenario and parser checks passed.');
