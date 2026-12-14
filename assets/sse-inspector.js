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

const events=[],warnings=[],texts=new Map(),calls=new Map(),usage=[],finishes=[];
let done=false;
function add(key,s){if(typeof s==='string')texts.set(key,(texts.get(key)||'')+s)}
function call(key,name,part,id){
 const c=calls.get(key)||{key,name:'',raw:''};
 if(name)c.name=name;if(id)c.id=id;
 if(typeof part==='string')c.raw+=part;
 calls.set(key,c);return c;
}
const sse=val('kind')==='SSE';
if(sse&&!/\n\n+$/.test(src))warnings.push('Final SSE block lacks a blank terminator.');
const blocks=src.split(sse?/\n\n+/:/\n/);
blocks.forEach((block,i)=>{
 if(!block.trim())return;
 const n=i+1,lines=block.split('\n');
 let event='',data=block;
 if(sse){
  const parts=[];
  for(const line of lines){
   if(line==='data'||line.startsWith('data:'))parts.push(line.slice(5).replace(/^ /,''));
   if(line.startsWith('event:'))event=line.slice(6).trim();
  }
  if(!parts.length){if(lines.some(l=>l&&!/^(?:[#: ]|id:|retry:)/.test(l)))warnings.push('No data field at block '+n);return}
  data=parts.join('\n');
 }
 if(data.trim()==='[DONE]'){done=true;events.push({n,event,data});return}
 let d;try{d=JSON.parse(data)}catch{warnings.push('Invalid JSON at block '+n);events.push({n,event,data});return}
 const t=d?.type||event;
 events.push({n,event:t,data:d});
 if(!d)return;
 if(d.error||t==='error'||t==='response.failed')warnings.push('Error event at block '+n);
 if(t==='message_stop'||t==='response.completed')done=true;
 const u=d.usage||d.response?.usage||d.message?.usage;if(u)usage.push({n,usage:u});
 if(Array.isArray(d.choices))d.choices.forEach((c,j)=>{
  const key='choice '+(c?.index??j),delta=c?.delta;
  add(key,delta?.content);
  if(c?.finish_reason)finishes.push({key,reason:c.finish_reason});
  if(Array.isArray(delta?.tool_calls))delta.tool_calls.forEach((x,k)=>call(key+' tool '+(x?.index??k),x?.function?.name,x?.function?.arguments,x?.id));
 });
 const key='block '+(d.index??0),r='output '+(d.output_index??0);
 if(t==='content_block_start'&&d.content_block?.type==='tool_use')call(key,d.content_block.name,'',d.content_block.id).initial=d.content_block.input;
 if(t==='content_block_delta'){add(key,d.delta?.text);if(d.delta?.partial_json!==undefined)call(key,null,d.delta.partial_json)}
 if(t==='response.output_text.delta')add(r+' part '+(d.content_index??0),d.delta);
 if(t==='response.output_item.added'&&d.item?.type==='function_call')call(r,d.item.name,'',d.item.call_id);
 if(t==='response.function_call_arguments.delta')call(r,null,d.delta);
});
if(!done)warnings.push('No [DONE], message_stop or response.completed marker.');
for(const c of calls.values()){
 try{c.arguments=JSON.parse(c.raw||JSON.stringify(c.initial))}catch{warnings.push('Missing or malformed arguments for '+c.key)}
}
const text=Object.fromEntries(texts),tools=[...calls.values()];
return [events.length+' events · '+tools.length+' calls · '+warnings.length+' warnings',{'reconstructed.json':json({text,tools,done,finishes,warnings,usage}),'timeline.jsonl':jsonl(events),'tools.json':json(tools),'text.txt':[...texts.values()].join('\n')}];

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
$('demo').onclick=()=>{$('src').value="data: {\"choices\":[{\"index\":0,\"delta\":{\"content\":\"Checking…\"}}]}\n\ndata: {\"choices\":[{\"index\":0,\"delta\":{\"tool_calls\":[{\"index\":0,\"function\":{\"name\":\"lookup\",\"arguments\":\"{\\\"id\\\":\"}}]}}]}\n\ndata: {\"choices\":[{\"index\":0,\"delta\":{\"tool_calls\":[{\"index\":0,\"function\":{\"arguments\":\"42}\"}}]},\"finish_reason\":\"tool_calls\"}]}\n\ndata: [DONE]\n\n";run()};
$('demo').click();
})();