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

const k=num('k',1,100),rows=src.trim().split('\n').map((s,i)=>{
 let r;try{r=JSON.parse(s)}catch{throw Error('Invalid JSON on row '+(i+1))}
 const ids=a=>Array.isArray(a)&&a.every(x=>typeof x==='string'&&x.trim());
 check(typeof r?.query==='string'&&r.query.trim()&&ids(r.relevant)&&r.relevant.length&&ids(r.a)&&(r.b===undefined||ids(r.b)),'Check query and ID arrays on row '+(i+1));
 return r;
});
const dual=!!rows[0].b;
check(rows.every(r=>!!r.b===dual),'Supply b for all queries or none.');
check(rows.length*k<=1500000,'Reduce K or split the batch.');
const names=dual?['a','b']:['a'],metrics=['precision','recall','hit','mrr','ndcg'],curve=Array.from({length:k},(_,i)=>({k:i+1}));
const details=rows.map(r=>{
 const truth=new Set(r.relevant),out={query:r.query};
 for(const name of names){
  const seen=new Set(),list=r[name].slice(0,k);
  let hits=0,rr=0,dcg=0,ideal=0;
  for(let i=1;i<=k;i++){
   const id=list[i-1],weight=1/Math.log2(i+1);
   if(i<=truth.size)ideal+=weight;
   if(truth.has(id)&&!seen.has(id)){hits++;dcg+=weight;if(!rr)rr=1/i}
   seen.add(id);
   const scores={precision:hits/i,recall:hits/truth.size,hit:Number(hits>0),mrr:rr,ndcg:dcg/ideal};
   const bucket=curve[i-1][name]??={};
   for(const m of metrics)bucket[m]=(bucket[m]||0)+scores[m]/rows.length;
   if(i===k)out[name]={...scores,list,missed:[...truth].filter(id=>!seen.has(id))};
  }
 }
 if(dual)out.delta=out.b.ndcg-out.a.ndcg;
 return out;
});
if(dual)details.sort((a,b)=>a.delta-b.delta);
const last=curve[k-1],loss=details.filter(r=>r.delta<0);
return [rows.length+' queries · nDCG@'+k+' '+names.map(n=>last[n].ndcg.toFixed(4)).join(' → '),{'summary.json':json(last),'per-query.jsonl':jsonl(details),'curve.json':json(curve),...(dual?{'regressions.jsonl':jsonl(loss)}:{})}];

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
$('demo').onclick=()=>{$('src').value="{\"query\":\"reset key\",\"relevant\":[\"docs\",\"faq\"],\"a\":[\"old\",\"docs\",\"faq\"],\"b\":[\"docs\",\"faq\"]}\n{\"query\":\"export logs\",\"relevant\":[\"logs\"],\"a\":[\"logs\"],\"b\":[\"guide\",\"logs\"]}\n{\"query\":\"limits\",\"relevant\":[\"quota\"],\"a\":[\"plans\"],\"b\":[\"quota\"]}";run()};
$('demo').click();
})();