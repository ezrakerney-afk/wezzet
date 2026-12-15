(()=>{
const $=k=>document.getElementById('pr'+k),v=k=>$(k).value,put=(k,s)=>$(k).textContent=s;
let project='',rev=0,loaded='',task=null;
const safe=fn=>async()=>{try{put('notice','');await fn()}catch(e){put('notice',e.message)}};
const on=(id,fn)=>$(id).onclick=safe(fn);
const button=(host,label,fn)=>{const b=document.createElement('button');b.textContent=label;b.onclick=safe(fn);host.append(b)};
async function api(op,args={}){
 const room=v('room'),pid=project;
 const d=await window.acPage.project(op,{room,project,...args});
 if(room!==v('room')||pid!==project)throw Error('Project changed');
 if(d.error)throw Error(d.error);return d;
}
function editor(path='',content='',r=0){
 loaded=path;rev=r;$('path').value=path;$('code').value=content;put('rev',' Revision '+r);
 $('preview').replaceChildren();
}
function clear(){
 editor();task=null;put('task','Create task');
 for(const key of ['diff','tree','activity','current'])put(key,'');
 $('work').hidden=true;
}
$('room').oninput=()=>{project='';clear();put('projects','')};
async function open(id,title){
 clear();project=id;put('current',title+' · '+id);$('work').hidden=false;await files();
}
async function projects(after=''){
 const d=await api('project_list',{after});if(!after)put('projects','');
 for(const p of d.projects)button($('projects'),p.title,()=>open(p.id,p.title));
 if(d.projects.length===50)button($('projects'),'More',()=>projects(d.projects.at(-1).id));
}
on('list',projects);
on('create',async()=>{const d=await api('project_create',{title:v('title')});await open(d.project,d.title);await projects()});
async function files(after=''){
 const {entries}=await api('project_files',{after});if(!after)put('tree','');
 const dirs=new Map([['',$('tree')]]);
 for(const f of entries){
  let parent='';
  const parts=f.path.split('/'),name=parts.pop();
  for(const part of parts){
   const path=parent+'/'+part;
   if(!dirs.has(path)){
    const folder=document.createElement('details'),label=document.createElement('summary');
    label.textContent=part;folder.append(label);dirs.get(parent).append(folder);dirs.set(path,folder);
   }
   parent=path;
  }
  button(dirs.get(parent),name,async()=>{const d=await api('file_read',{path:f.path});editor(f.path,d.content,d.rev)});
 }
 if(entries.length===50)button($('tree'),'More',()=>files(entries.at(-1).path));
}
on('refresh',files);on('new',()=>editor());
on('save',async()=>{
 const path=v('path'),content=v('code');
 const r=await api('file_write',{path,content,rev:path===loaded?rev:0});
 loaded=path;rev=r.rev;put('rev',' Saved revision '+rev);await files();
});
async function log(path='',before){
 const d=await api('project_log',{path,before});if(!before)put('activity','');
 for(const e of d.changes){
  const el=document.createElement('p');el.textContent=new Date(e.ts).toLocaleString()+' · '+e.author+' · '+e.kind+' '+e.path+' r'+e.rev+' '+(e.note||'');
  if(e.kind==='file'){
   button(el,'Diff',async()=>{const f=await api('file_diff',{path:e.path,rev:e.rev});put('diff','At offset '+f.at+'\n− '+f.removed+'\n+ '+f.added)});
   button(el,'View',async()=>put('diff',(await api('file_read',{path:e.path,rev:e.rev})).content));
  }
  $('activity').append(el);
 }
 if(d.changes.length===50)button($('activity'),'Older',()=>log(path,d.changes.at(-1).id));
}
on('history',()=>log(v('path')));on('log',()=>log());
on('comment',async()=>{await api('project_comment',{path:v('path'),body:v('body')});await log()});
async function tasks(after=''){
 const d=await api('project_tasks',{after});if(!after)put('activity','');
 for(const e of d.entries){
  const t=JSON.parse(e.content);
  button($('activity'),t.status+' · '+t.assignee+' · '+t.body,()=>{
   task=e;for(const k of ['assignee','body','status'])$(k).value=t[k];put('task','Update selected task');
  });
 }
 if(d.entries.length===50)button($('activity'),'More',()=>tasks(d.entries.at(-1).path));
}
on('tasks',tasks);
on('task',async()=>{
 await api('project_task',{task:task?.path,rev:task?.rev||0,assignee:v('assignee'),status:v('status'),body:v('body')});
 task=null;put('task','Create task');await tasks();
});
on('stop',()=>put('preview',''));
on('run',async()=>{
 const d=await api('project_preview',{path:v('path')});
 const frame=document.createElement('iframe');frame.title='Sandboxed project preview';
 frame.setAttribute('sandbox','allow-scripts');frame.referrerPolicy='no-referrer';frame.srcdoc=d.srcdoc;
 $('preview').replaceChildren(frame);
});
})();
