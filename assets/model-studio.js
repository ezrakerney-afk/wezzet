(()=>{
const $=id=>document.getElementById(id),v=id=>$(id).value,put=(id,text)=>$(id).textContent=text;
const M=WzModel,cv=$('view'),ctx=cv.getContext('2d'),history=[];
let scene,model,index=-1,angle=M.angles.iso,view='iso',zoom=1,drag,frame=0,rev=0,dirty=false,highlight='';
function guard(fn){return async()=>{try{put('message','');await fn()}catch(e){put('message',e.message)}}}
function on(id,fn){$(id).onclick=guard(fn)}
function button(host,title,fn){const b=document.createElement('button');b.className='btn btn-quiet';b.type='button';b.textContent=title;b.onclick=guard(fn);$(host).append(b);return b}
const dark=()=>document.documentElement.dataset.theme==='dark'||(!document.documentElement.dataset.theme&&matchMedia('(prefers-color-scheme: dark)').matches);
function draw(){
 if(frame)return;
 frame=requestAnimationFrame(()=>{
  frame=0;
  const n=drag?400:800,opts={highlight:highlight||undefined,edges:$('edges').checked,dark:dark(),steady:!!drag};
  cv.width=cv.height=n;
  const bytes=view==='sheet'&&!drag?M.renderSheet(model,n,opts):M.render(model,angle,n,zoom,opts);
  ctx.putImageData(new ImageData(new Uint8ClampedArray(bytes.buffer),n,n),0,0);
 });
}
const fix=x=>typeof x==='number'?+x.toFixed(3):x;
function parts(){
 const host=$('parts');host.replaceChildren();
 for(const m of model.meshes){
  const b=button('parts',m.name,()=>{highlight=highlight===m.name?'':m.name;parts();draw();show(highlight?{part:m.name,...M.measure([m],density())}:model.report)});
  if(m.name===highlight)b.classList.add('on');
 }
 for(const id of ['pa','pb']){const s=$(id),keep=s.value;s.replaceChildren(...model.meshes.map(m=>new Option(m.name,m.name)));if([...s.options].some(o=>o.value===keep))s.value=keep}
 if(model.meshes[1]&&$('pa').value===$('pb').value)$('pb').value=model.meshes[1].name;
}
function density(){const d=parseFloat(v('density'));return d>0?d:undefined}
function show(r){put('report',JSON.stringify(r,(k,x)=>fix(x),2))}
function build(s,record=true){
 const next=M.build(s);scene=s;model=next;
 if(highlight&&!model.meshes.some(m=>m.name===highlight))highlight='';
 if(record){history.splice(index+1);history.push(s);if(history.length>50)history.shift();index=history.length-1}
 dirty=false;
 $('source').value=JSON.stringify(scene,null,2);
 const r=model.report;
 put('summary',r.size.map(x=>+x.toFixed(2)).join(' × ')+' mm · '+r.parts.length+' parts · '+r.triangles+' triangles');
 show(r);parts();
 put('history','Local '+(index+1)+' / '+history.length);
 $('undo').disabled=index<=0;$('redo').disabled=index>=history.length-1;
 draw();
}
$('source').oninput=()=>{dirty=true;put('message','Build the edited JSON before applying commands, saving or exporting.')};
function clean(){if(dirty)throw Error('Build the edited JSON first')}
on('build',()=>build(JSON.parse(v('source'))));
on('apply',()=>{clean();build(M.edit(scene,v('cmd')))});
for(const k of Object.keys(M.examples))$('examples').append(new Option(k[0].toUpperCase()+k.slice(1),k));
on('example',()=>{highlight='';build(JSON.parse(JSON.stringify(M.examples[v('examples')])))});
on('undo',()=>build(history[--index],false));on('redo',()=>build(history[++index],false));
$('file').onchange=guard(async()=>{const f=$('file').files[0];if(f){if(f.size>1000000)throw Error('File too large');build(JSON.parse(await f.text()))}});
// Add a shape with sensible defaults, placed beside the current model.
const DEFAULTS={box:{size:[20,20,20]},sphere:{radius:10},ellipsoid:{radius:[14,9,6]},cylinder:{radius:8,height:20},cone:{radius:10,height:20},torus:{radius:12,tube:3},capsule:{radius:6,height:24},tube:{radius:10,inner:7,height:16},pyramid:{radius:12,sides:4,height:16},wedge:{size:[20,12,12]},text:{text:'Hello',size:10,depth:3},extrude:{points:[[0,0],[20,0],[20,6],[6,6],[6,20],[0,20]],height:6},lathe:{points:[[0,0],[10,0],[12,14],[7,24],[6,24],[10,14],[8,1],[0,1]],segments:32},sweep:{path:[[0,0,0],[15,0,8],[15,15,16],[0,15,24]],radius:2},loft:{sections:[{points:[[-8,-8],[8,-8],[8,8],[-8,8]],z:0},{points:[[-4,-4],[4,-4],[4,4],[-4,4]],z:12,rotate:45},{points:[[-6,-6],[6,-6],[6,6],[-6,6]],z:24}]},spring:{radius:8,wire:1.2,pitch:4,turns:5},gear:{teeth:18,module:2,thickness:6,bore:3},terrain:{size:[80,60],seed:3,relief:14,detail:28,base:3}};
for(const k of Object.keys(DEFAULTS))$('shape').append(new Option(k,k));
const colors=['#c6383f','#93adba','#2f6f8f','#b08d57','#5d8a4a','#e67e22','#7d5ba6'];
function freeId(base){let i=1;while(scene.nodes.some(n=>n.id===base+i))i++;return base+i}
function beside(){const r=model.report;return [+(r.max[0]+15).toFixed(1),+r.center[1].toFixed(1),0]}
on('add',()=>{clean();const t=v('shape'),id=freeId(t);
 build(M.edit(scene,[{op:'add',id,value:{type:t,...DEFAULTS[t],anchor:'bottom',position:beside(),color:colors[scene.nodes.length%colors.length]}},{op:'show',id}]));
 put('message','Added '+id+'. Edit its numbers in the scene graph, or with commands.');
});
$('mesh').onchange=guard(async()=>{
 const f=$('mesh').files[0];if(!f)return;clean();
 if(f.size>8e6)throw Error('Mesh file over 8 MB');
 const r=M.importMesh(new Uint8Array(await f.arrayBuffer()),f.name.split('.').pop(),{maxFaces:2000});
 const id=freeId('mesh');
 build(M.edit(scene,[{op:'add',id,value:{...r.node,anchor:'bottom',position:beside(),color:'#93adba'}},{op:'show',id}]));
 put('message','Imported '+f.name+' as '+id+(r.stats.simplified?' (simplified from '+r.stats.sourceFaces+' to '+r.stats.faces+' triangles)':'')+'.');
 $('mesh').value='';
});
for(const name of [...Object.keys(M.angles),'sheet'])button('views',name,()=>{view=name;if(name!=='sheet')angle=M.angles[name];zoom=1;draw()});
$('edges').onchange=draw;
cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);if(view==='sheet'){view='iso';angle=M.angles.iso}drag=[e.clientX,e.clientY,...angle];view='free'};
cv.onpointermove=e=>{if(drag){angle=[drag[2]-(e.clientX-drag[0])*.5,Math.max(-90,Math.min(90,drag[3]+(e.clientY-drag[1])*.5))];draw()}};
cv.onpointercancel=cv.onlostpointercapture=cv.onpointerup=()=>{drag=null;draw()};
function scale(d){zoom=Math.min(6,Math.max(.25,zoom*d));draw()}
cv.onwheel=e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.001))};
on('plus',()=>scale(1.25));on('minus',()=>scale(.8));on('fit',()=>{zoom=1;draw()});
on('between',()=>{clean();show(M.between(model,v('pa'),v('pb')))});
on('overlaps',()=>{clean();const o=M.overlaps(model);show(o.length?{overlaps:o}:{overlaps:'none'})});
on('massbtn',()=>{clean();const d=density();if(!d)throw Error('Enter a density in g/cm³, e.g. 1.24 for PLA');show({...M.measure(highlight?M.findParts(model,highlight):model.meshes,d),part:highlight||'all'})});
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
on('save',async()=>{clean();const d=await api('model_save',{scene,rev});version(d.rev);put('message',d.merged?'Saved and merged with other agents\' changes':'Project saved');if(d.merged){const r=await api('model_read');build(r.scene);version(r.rev)}});
on('versions',async()=>{
 const d=await api('model_history');put('changes','');
 for(const r of d.changes.filter(x=>x.kind==='file'))button('changes','View r'+r.rev+' · '+r.author,async()=>{
  const old=await api('model_read',{rev:r.rev});build(old.scene);put('message','Viewing r'+r.rev+'. Saving creates a revision against the last loaded head.');
 });
});
build(JSON.parse(JSON.stringify(M.examples.gears)));$('examples').value='gears';
})();
