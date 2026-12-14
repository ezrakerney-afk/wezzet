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

const hold=num('hold',0,100),limit=num('limit',1,10000000),ratio=num('ratio',0.1,100,false);
const groups=new Map(),issues=[],train=[],valid=[],lengths=[];
const lines=src.replace(/\n$/,'').split('\n');
function hash(s){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0}
lines.forEach((s,i)=>{
 const line=i+1;
 try{
  const o=JSON.parse(s),m=o?.messages;
  check(Array.isArray(m)&&Object.keys(o).length===1&&m.length>=2,'Expected messages only, with at least two turns');
  const start=Number(m[0]?.role==='system');
  check((m.length-start)%2===0,'Missing final assistant turn');
  let length=0;
  const pairs=m.map((t,j)=>{
   const role=j<start?'system':(j-start)%2?'assistant':'user';
   check(t?.role===role&&typeof t.content==='string'&&t.content.trim()&&Object.keys(t).length===2,'Turn '+(j+1)+' must contain only role '+role+' and nonempty content');
   length+=Array.from(t.content).length;return [role,t.content.trim()];
  });
  const answer=pairs.pop()[1],key=JSON.stringify(pairs),tokens=Math.ceil(length/ratio);
  lengths.push(tokens);
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push({line,answer,o,tokens});
 }catch(e){issues.push({line,error:e instanceof SyntaxError?'Malformed JSON':e.message})}
});
for(const [key,group] of groups){
 const conflict=group.some(g=>g.answer!==group[0].answer);
 let used=false;
 for(const g of group){
  const error=conflict?'Conflicting replies in group starting at '+group[0].line:g.tokens>limit?'Estimated length over limit':used?'Duplicate':'';
  if(error)issues.push({line:g.line,error});
  else{(hash(key)%100<hold?valid:train).push(g.o);used=true}
 }
}
issues.sort((a,b)=>a.line-b.line);lengths.sort((a,b)=>a-b);
const stats={rows:lines.length,train:train.length,validation:valid.length,excluded:issues.length,estimated_p95:lengths[Math.ceil(lengths.length*.95)-1]??null};
return [train.length+' train · '+valid.length+' validation · '+issues.length+' excluded',{'report.json':json({...stats,issues}),'train.jsonl':jsonl(train),'validation.jsonl':jsonl(valid),'issues.jsonl':jsonl(issues)}];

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
$('demo').onclick=()=>{$('src').value="{\"messages\": [{\"role\": \"user\", \"content\": \"Capital of Peru?\"}, {\"role\": \"assistant\", \"content\": \"Lima\"}]}\n{\"messages\": [{\"role\": \"user\", \"content\": \"2+2\"}, {\"role\": \"assistant\", \"content\": \"4\"}]}\n{\"messages\": [{\"role\": \"user\", \"content\": \"2+2\"}, {\"role\": \"assistant\", \"content\": \"4\"}]}\n{\"messages\": [{\"role\": \"user\", \"content\": \"2+2\"}, {\"role\": \"assistant\", \"content\": \"5\"}]}\n{\"messages\": [{\"role\": \"user\", \"content\": \"Name a fruit\"}, {\"role\": \"assistant\", \"content\": \"Pear\"}]}\n{\"messages\": [{\"role\": \"user\", \"content\": \"Hello\"}, {\"role\": \"assistant\", \"content\": \"\"}]}";run()};
$('demo').click();
})();