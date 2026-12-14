(()=>{
'use strict';
const $=id=>document.getElementById(id), val=id=>$(id).value;
const json=x=>JSON.stringify(x,null,2), jsonl=a=>a.map(x=>JSON.stringify(x)).join('\n');
function check(ok,msg){if(!ok)throw Error(msg)}
function num(id,min,max,integer=true){
 const x=$(id).valueAsNumber;
 check(Number.isFinite(x)&&x>=min&&x<=max&&(!integer||Number.isInteger(x)),id+' must be '+(integer?'an integer ':'')+'between '+min+' and '+max+'.');
 return x;
}
function process(src){

const runs=num('runs',1,1e9),hit=num('hit',0,100,false)/100,wait=num('backoff',0,600000),jitter=num('jitter',0,100,false)/100;
let seed=num('seed',0,4294967295);
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const stages=JSON.parse(src);
check(Array.isArray(stages)&&stages.length&&stages.length<=100,'Supply 1–100 stages.');
let work=0;
const report=stages.map((s,i)=>{
 check(typeof s?.name==='string'&&s.name.trim(),'Missing name for stage '+(i+1));
 for(const key of ['parallel','input','output','cached','inputRate','cacheRate','outputRate','ttftMs','tokensPerSec','failurePct','retries']){
  const x=s[key],min=key==='parallel'?1:key==='tokensPerSec'?0.001:0,max=key==='failurePct'?100:key==='retries'?8:key==='cached'?s.input:1e9;
  check(Number.isFinite(x)&&x>=min&&x<=max&&(!['parallel','input','output','cached','retries'].includes(key)||Number.isInteger(x)),s.name+' has invalid '+key);
 }
 work+=s.parallel*(1+s.retries);
 return {name:s.name,entered:0,attempts:0,failed:0,total_ms:0,total_usd:0};
});
check(work<=1000,'Reduce fan-out or retries to at most 1,000 attempts per run.');
const samples=[],N=5000;let cost=0,base=0,failed=0;
for(let i=0;i<N;i++){
 let ms=0,usd=0,ok=true;
 for(const [j,s] of stages.entries()){
  const r=report[j];r.entered++;let longest=0;
  for(let lane=0;lane<s.parallel;lane++){
   let duration=0;
   for(let a=0;a<=s.retries;a++){
    r.attempts++;
    const full=(s.input*s.inputRate+s.output*s.outputRate)/1e6;
    const bill=full-(random()<hit?s.cached*(s.inputRate-s.cacheRate)/1e6:0);
    cost+=bill;base+=full;usd+=bill;r.total_usd+=bill;
    duration+=(s.ttftMs+1000*s.output/s.tokensPerSec)*(1+jitter*(2*random()-1));
    if(random()>=s.failurePct/100)break;
    if(a===s.retries)ok=false;else duration+=wait*2**a;
   }
   longest=Math.max(longest,duration);
  }
  ms+=longest;r.total_ms+=longest;
  if(!ok){r.failed++;break}
 }
 if(!ok)failed++;samples.push({run:i+1,ok,usd,ms});
}
function pct(key){
 const sorted=samples.map(s=>s[key]).sort((a,b)=>a-b);
 return Object.fromEntries([50,95,99].map(p=>['p'+p,sorted[N*p/100-1]]));
}
const summary={monthly_usd:cost/N*runs,uncached_monthly_usd:base/N*runs,monthly_savings:(base-cost)/N*runs,failure_percent:failed/N*100,latency_ms:pct('ms'),run_usd:pct('usd'),mean_usd:cost/N};
return ['$'+summary.monthly_usd.toFixed(2)+' / month · p95 '+(summary.latency_ms.p95/1000).toFixed(2)+' s · '+summary.failure_percent.toFixed(2)+'% failed',{'forecast.json':json(summary),'stages.json':json(report.map(r=>({...r,monthly_usd:r.total_usd/N*runs,mean_ms_when_entered:r.entered?r.total_ms/r.entered:null}))),'samples.jsonl':jsonl(samples),'stages-input.json':json(stages)}];

}
let files={}, summary='';
function show(){
 const text=files[val('view')]??'';
 $('out').value=text.slice(0,150000);
 $('status').textContent=summary+(text.length>150000?' · Preview truncated. Download for full results.':'');
}
function reset(msg=''){
 files={}; summary=msg; $('view').replaceChildren();show();
 $('copy').disabled=$('save').disabled=true;
}
function run(){
 reset();
 try{
 const src=val('src').replace(/\r\n?/g,'\n');
 check(src.trim(),'Paste input or load the example.');
 check(src.length<=8000000,'Split the input into parts under 8 million characters.');
 [summary,files]=process(src);
 for(const key of Object.keys(files))$('view').append(new Option(key,key));
 $('copy').disabled=$('save').disabled=false;show();
 }catch(e){reset(e.message)}
}
$('view').onchange=show;
$('run').onclick=run;
$('clear').onclick=()=>{$('src').value='';reset()};
for(const el of document.querySelectorAll('#lab input[type=number],#lab select:not(#view),#src'))el.oninput=()=>reset('Run again to update results.');
$('file').onchange=async()=>{
 const f=$('file').files[0];if(!f)return;
 try{
 check(f.size<16000000,'File exceeds 16 MB.');
 $('src').value=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());run();
 }catch(e){reset(e.message)}
 $('file').value='';
};
$('copy').onclick=async()=>{
 try{await navigator.clipboard.writeText(files[val('view')]);$('status').textContent='Copied. '+summary}
 catch{$('out').select();$('status').textContent='Clipboard unavailable. Copy the selection or download the full file.'}
};
$('save').onclick=()=>{
 const a=document.createElement('a');a.download=val('view');
 a.href=URL.createObjectURL(new Blob([files[a.download]],{type:'text/plain;charset=utf-8'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
};
$('demo').onclick=()=>{$('src').value="[\n  {\n    \"name\": \"Planner\",\n    \"parallel\": 1,\n    \"input\": 2400,\n    \"output\": 300,\n    \"cached\": 1800,\n    \"inputRate\": 2,\n    \"cacheRate\": 0.5,\n    \"outputRate\": 8,\n    \"ttftMs\": 420,\n    \"tokensPerSec\": 80,\n    \"failurePct\": 2,\n    \"retries\": 1\n  },\n  {\n    \"name\": \"Workers\",\n    \"parallel\": 4,\n    \"input\": 5500,\n    \"output\": 850,\n    \"cached\": 3200,\n    \"inputRate\": 0.8,\n    \"cacheRate\": 0.2,\n    \"outputRate\": 4,\n    \"ttftMs\": 230,\n    \"tokensPerSec\": 100,\n    \"failurePct\": 6,\n    \"retries\": 2\n  }\n]";run()};
$('demo').click();
})();