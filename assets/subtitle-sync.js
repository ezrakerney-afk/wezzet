(()=>{
'use strict';
const $=id=>document.getElementById(id), video=document.querySelector('video'), root=document.documentElement;
let cues=[], rows=[], page=0, original='', anchors=new Map(), filename='subtitles';
const pad=n=>String(n).padStart(2,'0');
function stamp(t){
 return [Math.floor(t/3600000),Math.floor(t/60000)%60,Math.floor(t/1000)%60].map(pad).join(':')+'.'+String(t%1000).padStart(3,'0');
}
function time(s){
 const m=s.trim().match(/^(?:(\d{1,5}):)?([0-5]\d):([0-5]\d)(?:[.,](\d{1,3}))?$/);
 if(!m)throw Error('Use HH:MM:SS.mmm for times.');
 return (+m[1]||0)*3600000+m[2]*60000+m[3]*1000+Number((m[4]||'').padEnd(3,'0'));
}
function parse(){
 cues=[];anchors.clear();page=0;$('shift').value=0;$('query').value='';$('issues').checked=false;
 const blocks=$('source').value.replace(/\r\n?/g,'\n').trim().split(/\n(?:[ \t]*\n)+/);
 if(!blocks[0])return refresh();
 original=/^WEBVTT(?:[ \t].*)?$/.test(blocks[0])?'VTT':'SRT';
 $('format').value=original;
 if(original==='VTT')blocks.shift();
 try{
 if(!blocks.length)throw Error('No lines found.');
 cues=blocks.map((block,i)=>{
 const parts=block.split('\n'),id=parts[0].includes('-->')?'':parts.shift();
 const m=(parts.shift()||'').match(/^\s*(\S+)\s+-->\s+(\S+)(.*)$/);
 const text=parts.join('\n');
 if(!m||!text.trim()||text.includes('-->')||/<\d+:\d+/.test(text)||/^(NOTE|STYLE|REGION)(\s|$)/.test(id))throw Error('Check block '+(i+1)+'. Use plain cues separated by blank lines.');
 const a=time(m[1]),b=time(m[2]);
 if(b<=a)throw Error('End must follow start on line '+(i+1));
 return {a,b,id,text,settings:m[3],n:i+1};
 });
 refresh();
 }catch(e){refresh();$('status').textContent=e.message}
}
function button(label,fn){
 const b=document.createElement('button');b.textContent=label;b.onclick=fn;return b;
}
function refresh(){
 rows=[];$('save').disabled=true;
 const points=[...anchors.values()].sort((x,y)=>x.a-y.a);
 $('points').replaceChildren();
 for(const p of points){
 const div=document.createElement('div');div.className='rowline';
 div.append('#'+p.n+' · '+stamp(p.a)+' → '+stamp(p.t),button('Remove',()=>{anchors.delete(p.a);refresh()}));
 $('points').append(div);
 }
 try{
 if(!cues.length)throw Error('Load subtitles or try the example.');
 const offset=Math.round($('shift').valueAsNumber*1000);
 if(!Number.isFinite(offset)||Math.abs(offset)>359999999999)throw Error('Check the shift value.');
 if(points.some((p,i)=>i&&points[i-1].t>=p.t))throw Error('Target times must increase. Remove or replace the conflicting point.');
 function adjust(t){
 let l=0,h=points.length;
 while(l<h){const mid=(l+h)>>1;if(points[mid].a<=t)l=mid+1;else h=mid}
 const p=points[l-1],q=points[l],near=p||q;
 return offset+Math.round(p&&q?p.t+(t-p.a)*(q.t-p.t)/(q.a-p.a):near?t+near.t-near.a:t);
 }
 let end=0;
 rows=cues.map(c=>{
 const start=adjust(c.a),a=Math.max(start,0),b=adjust(c.b);
 if(b>359999999999)throw Error('Output time is too large.');
 const flags=[];
 if(b<=a)flags.push('Dropped');
 else{
 if(start<0)flags.push('Trimmed');
 if(a<end)flags.push('Overlap or out of order');
 end=Math.max(end,b);
 }
 return {...c,start:a,end:b,flag:flags.join(', ')};
 });
 const count=rows.filter(r=>r.end>r.start).length;
 $('status').textContent=count+' of '+rows.length+' lines to export · '+rows.filter(r=>r.flag).length+' flagged';
 $('save').disabled=!count;
 }catch(e){$('status').textContent=e.message}
 render();preview();
}
function render(){
 const q=$('query').value.toLowerCase();
 const matches=rows.filter(r=>(!$('issues').checked||r.flag)&&r.text.toLowerCase().includes(q));
 page=Math.max(0,Math.min(page,Math.ceil(matches.length/10)-1));
 $('prev').disabled=!page;$('next').disabled=(page+1)*10>=matches.length;
 $('range').textContent=matches.length?(page*10+1)+'–'+Math.min(matches.length,page*10+10)+' of '+matches.length:'No matches';
 $('list').replaceChildren();
 for(const r of matches.slice(page*10,page*10+10)){
 const el=document.createElement('article'),label=document.createElement('strong'),bar=document.createElement('div');
 label.textContent='#'+r.n+'  '+r.flag;bar.className='rowline';
 el.append(label,'\n'+stamp(r.a)+' → '+stamp(r.b)+'\n'+(r.end>r.start?'New  '+stamp(r.start)+' → '+stamp(r.end):'Excluded')+'\n'+r.text);
 bar.append(button('Match line',()=>{$('line').value=r.n;$('target').value=stamp(r.start);$('target').focus();$('target').select()}));
 if(video.readyState)bar.append(button('Seek',()=>{video.currentTime=r.start/1000;video.scrollIntoView({block:'center'})}));
 el.append(bar);$('list').append(el);
 }
}
function preview(){
 if(!video.readyState)return;
 const t=video.currentTime*1000;
 $('caption').textContent=rows.filter(r=>r.start<=t&&r.end>t).map(r=>r.text).join('\n')||'—';
}
video.ontimeupdate=preview;
video.onloadedmetadata=()=>{$('now').disabled=false;render();preview()};
video.onerror=()=>{$('caption').textContent='Video unavailable. Try a browser-compatible MP4.'};
$('media').onchange=()=>{
 const f=$('media').files[0];if(!f)return;
 if(video.src)URL.revokeObjectURL(video.src);
 $('now').disabled=true;$('player').hidden=false;video.src=URL.createObjectURL(f);
};
$('now').onclick=()=>$('target').value=stamp(Math.round(video.currentTime*1000));
$('add').onclick=()=>{
 try{
 const c=cues[$('line').valueAsNumber-1];if(!c)throw Error('Choose a valid line number.');
 anchors.set(c.a,{a:c.a,n:c.n,t:time($('target').value)});refresh();
 }catch(e){$('status').textContent=e.message}
};
$('reset').onclick=()=>{anchors.clear();$('shift').value=0;refresh()};
$('shift').oninput=refresh;
for(const [id,d] of [['early',-100],['late',100]])$(id).onclick=()=>{$('shift').value=(Math.round(Number($('shift').value)*1000)+d)/1000;refresh()};
$('prev').onclick=()=>{page--;render()};$('next').onclick=()=>{page++;render()};
$('issues').onchange=$('query').oninput=()=>{page=0;render()};
$('source').oninput=parse;
$('file').onchange=async()=>{
 const f=$('file').files[0];if(!f)return;
 try{
 $('source').value=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
 filename=f.name.replace(/\.[^.]+$/,'');parse();
 }catch{$('source').value='';parse();$('status').textContent='Cannot read file. Use UTF-8.'}
 $('file').value='';
};
$('sample').onclick=()=>{
 filename='example';
 $('source').value='1\n00:00:02,000 --> 00:00:04,000\nThe train is here.\n\n2\n00:00:07,000 --> 00:00:09,000\nWhich platform?\n\n3\n00:00:12,000 --> 00:00:14,000\nNumber four.';
 parse();
};
$('save').onclick=()=>{
 const vtt=$('format').value==='VTT',same=$('format').value===original;
 const fmt=t=>vtt?stamp(t):stamp(t).replace('.',',');
 const output=(vtt?'WEBVTT\n\n':'')+rows.filter(r=>r.end>r.start).map((r,i)=>{
 const id=vtt?(same&&r.id?r.id+'\n':''):(i+1)+'\n';
 return id+fmt(r.start)+' --> '+fmt(r.end)+(same?r.settings:'')+'\n'+r.text;
 }).join('\n\n')+'\n';
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([output],{type:vtt?'text/vtt':'text/plain'}));
 a.download=filename+'-synced.'+(vtt?'vtt':'srt');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
};
parse();
})();
