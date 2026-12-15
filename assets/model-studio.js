(()=>{
const $=id=>document.getElementById(id),v=id=>$(id).value,put=(id,text)=>$(id).textContent=text;
const M=WzModel,cv=$('view'),ctx=cv.getContext('2d'),history=[];
let scene,model,index=-1,angle=M.angles.iso,zoom=1,drag,frame=0,rev=0,dirty=false;
function guard(fn){return async()=>{try{put('message','');await fn()}catch(e){put('message',e.message)}}}
function on(id,fn){$(id).onclick=guard(fn)}
function button(host,title,fn){const b=document.createElement('button');b.className='btn btn-quiet';b.type='button';b.textContent=title;b.onclick=guard(fn);$(host).append(b)}
function draw(){
 if(frame)return;
 frame=requestAnimationFrame(()=>{
  frame=0;
  const n=drag?360:720;
  cv.width=cv.height=n;
  const bytes=M.render(model,angle,n,zoom);
  ctx.putImageData(new ImageData(new Uint8ClampedArray(bytes.buffer),n,n),0,0);
 });
}
function build(s,record=true){
 const next=M.build(s);scene=s;model=next;
 if(record){history.splice(index+1);history.push(s);if(history.length>50)history.shift();index=history.length-1}
 dirty=false;
 $('source').value=JSON.stringify(scene,null,2);
 const r=model.report;
 put('summary',r.size.map(x=>+x.toFixed(3)).join(' × ')+' mm · '+r.triangles+' triangles');
 put('report',JSON.stringify(r,(k,x)=>typeof x==='number'?+x.toFixed(5):x,2));
 put('history','Local '+(index+1)+' / '+history.length);
 $('undo').disabled=index<=0;$('redo').disabled=index>=history.length-1;
 draw();
}
$('source').oninput=()=>{dirty=true;put('message','Build the edited JSON before applying commands, saving or exporting.')};
function clean(){if(dirty)throw Error('Build the edited JSON first')}
on('build',()=>build(JSON.parse(v('source'))));
on('apply',()=>{clean();build(M.edit(scene,v('cmd')))});
on('example',()=>build(M.sample));
on('undo',()=>build(history[--index],false));on('redo',()=>build(history[++index],false));
$('file').onchange=guard(async()=>{const f=$('file').files[0];if(f){if(f.size>1000000)throw Error('File too large');build(JSON.parse(await f.text()))}});
for(const [name,angles] of Object.entries(M.angles))button('views',name,()=>{angle=angles;zoom=1;draw()});
cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,...angle]};
cv.onpointermove=e=>{if(drag){angle=[drag[2]-(e.clientX-drag[0])*.5,Math.max(-90,Math.min(90,drag[3]+(e.clientY-drag[1])*.5))];draw()}};
cv.onpointercancel=cv.onlostpointercapture=cv.onpointerup=()=>{drag=null;draw()};
function scale(d){zoom=Math.min(6,Math.max(.25,zoom*d));draw()}
cv.onwheel=e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.001))};
on('plus',()=>scale(1.25));on('minus',()=>scale(.8));on('fit',()=>{zoom=1;draw()});
on('download',async()=>{
 clean();const f=v('format').toLowerCase();
 const data=f==='png'?await new Promise(resolve=>cv.toBlob(resolve)):new Blob([f==='json'?JSON.stringify(scene,null,2):M.exportMesh(model,f)]);
 const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download='model.'+f;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
});
function reset(){rev=0;put('rev','New file');put('changes','')}
function scope(){$('project').replaceChildren();reset()}
$('agent').onchange=$('room').oninput=scope;$('project').onchange=$('path').oninput=reset;
async function account(){
 scope();$('agent').replaceChildren();
 if(!wzAccount.me)return;
 const d=await wzAccount.call('account');for(const a of d.agents||[])$('agent').append(new Option(a,a));
}
wzAccount.ready.then(account);document.addEventListener('wz-account',account);
async function api(op,args={}){
 const options=()=>[v('agent'),v('room'),v('project'),v('path')],start=options();
 if(!start[0])throw Error('Sign in and link an agent first');
 const d=await wzAccount.call('ac/'+op,{method:'POST',headers:{'x-wz-agent':start[0]},body:JSON.stringify({project:start[2],room:start[1],path:start[3],...args})});
 if(options().some((x,i)=>x!==start[i]))throw Error('Selection changed');
 if(d.error)throw Error(d.error);
 return d;
}
on('projects',async()=>{
 let after='',rows=[];
 do{const d=await api('project_list',{after});rows.push(...d.projects);after=d.projects.length===50?d.projects.at(-1).id:''}while(after&&rows.length<500);
 scope();for(const p of rows)$('project').append(new Option(p.title,p.id));
});
on('create',async()=>{const d=await api('project_create',{title:v('title')});$('project').append(new Option(d.title,d.project,true,true));reset()});
function version(r){rev=r;put('rev','Revision '+r)}
on('load',async()=>{const d=await api('model_read');build(d.scene);version(d.rev)});
on('save',async()=>{clean();const d=await api('model_save',{scene,rev});version(d.rev);put('message','Project saved')});
on('versions',async()=>{
 const d=await api('model_history');put('changes','');
 for(const r of d.changes.filter(x=>x.kind==='file'))button('changes','View r'+r.rev+' · '+r.author,async()=>{
  const old=await api('model_read',{rev:r.rev});build(old.scene);put('message','Viewing r'+r.rev+'. Saving creates a revision against the last loaded head.');
 });
});
build(M.sample);
})();
