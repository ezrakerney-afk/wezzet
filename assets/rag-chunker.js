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

const size=num('size',2,1000000), overlap=num('overlap',0,size-1),ratio=num('ratio',0.1,100,false),price=num('price',0,100000,false);
const chars=Array.from(src),n=chars.length;
function split(mode){
 let start=0,tokens=0,total=0,count=0;const chunks=[];
 while(start<n){
  check(++count<=50000&&total+size<=24000000,'Too many overlapping chunks. Increase size or reduce overlap.');
  let end=Math.min(n,start+size);
  if(end<n&&mode!=='Fixed'){
   const min=start+Math.max(overlap+1,Math.ceil(size/2));
   for(let j=end;j>=min;j--){
    if(mode==='Paragraph'?chars[j-1]==='\n'&&chars[j-2]==='\n':/[.!?。！？]/u.test(chars[j-1])&&/\s/u.test(chars[j])){end=j;break}
   }
  }
  const estimate=Math.ceil((end-start)/ratio);
  tokens+=estimate;total+=end-start;
  if(mode===val('mode'))chunks.push({id:count,start,end,estimated_tokens:estimate,text:chars.slice(start,end).join('')});
  if(end===n)break;
  start=end-overlap;
 }
 return [{mode,count,repeated_characters:total-n,estimated_tokens:tokens,estimated_usd:price*tokens/1e6},chunks];
}
const runs=['Paragraph','Sentence','Fixed'].map(split),[stats,chunks]=runs.find(([r])=>r.mode===val('mode'));
return [stats.count+' chunks · ~'+stats.estimated_tokens+' tokens · '+stats.repeated_characters+' repeated characters',{'chunks.jsonl':jsonl(chunks),'comparison.json':json(runs.map(r=>r[0])),'boundaries.txt':chunks.map(c=>'#'+c.id+' ['+c.start+', '+c.end+')\n'+c.text).join('\n\n')}];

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
$('demo').onclick=()=>{$('src').value="Deployment checklist\n\nCreate a staging index. Embed the release notes and record the model version. Verify that the document identifiers are unique.\n\nQuality gate\n\nRun the retrieval suite. Compare hit rates with the current index before routing production traffic.\n\nRollback\n\nKeep the old index available until the release is approved.\nDeployment checklist\n\nCreate a staging index. Embed the release notes and record the model version. Verify that the document identifiers are unique.\n\nQuality gate\n\nRun the retrieval suite. Compare hit rates with the current index before routing production traffic.\n\nRollback\n\nKeep the old index available until the release is approved.\nDeployment checklist\n\nCreate a staging index. Embed the release notes and record the model version. Verify that the document identifiers are unique.\n\nQuality gate\n\nRun the retrieval suite. Compare hit rates with the current index before routing production traffic.\n\nRollback\n\nKeep the old index available until the release is approved.\n";run()};
$('demo').click();
})();