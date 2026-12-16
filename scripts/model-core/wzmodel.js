const WzModel=(()=>{
/* Wezzet Model Studio core: scene graph -> solids (WzSolids = @jscad/modeling, MIT) -> triangles, measurements,
   software renders (PNG) and mesh export/import. Runs the same in browsers and in the site worker. */
const J=WzSolids,zero=[0,0,0],toRad=d=>d*Math.PI/180;
function check(x,msg){if(!x)throw Error(msg)}
const number=(n,lo=-100000,hi=100000)=>{check(Number.isFinite(n)&&n>=lo&&n<=hi,'Number out of bounds');return n};
const vector=(v,n=3,lo)=>{check(Array.isArray(v)&&v.length===n,'Expected '+n+' coordinates');return v.map(x=>number(x,lo))};
const sub=(a,b)=>a.map((x,i)=>x-b[i]),add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,k)=>a.map(x=>x*k),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
const unit=a=>a.map(x=>x/(Math.hypot(...a)||1));
const valid=s=>typeof s==='string'&&/^[a-zA-Z][a-zA-Z0-9_-]{0,47}$/.test(s);
const hex=c=>c.slice(1).match(/../g).map(x=>parseInt(x,16));
const LIMITS={nodes:128,roots:64,booleans:16,operand:3000,polygons:40000,triangles:12000,parts:128};
const sample={nodes:[
 {id:'slab',type:'box',size:[76,42,8]},
 {id:'bore',type:'cylinder',radius:9,height:12,segments:32},
 {id:'base',type:'subtract',children:['slab','bore'],color:'#c6383f'},
 {id:'pin',type:'cylinder',radius:4,height:16,position:[0,0,12],color:'#93adba'},
 {id:'left',type:'instance',of:'pin',position:[-27,0,0]},
 {id:'right',type:'instance',of:'pin',position:[27,0,0]},
 {id:'assembly',type:'group',children:['base','left','right']}
],roots:['assembly']};
const examples={
 bracket:sample,
 gears:{nodes:[
  {id:'big',type:'gear',teeth:24,module:2,thickness:6,bore:4,color:'#c6383f',metallic:.6,roughness:.35},
  {id:'small',type:'gear',teeth:12,module:2,thickness:6,bore:3,position:[36,0,0],rotation:[0,0,15],color:'#93adba',metallic:.6,roughness:.35},
  {id:'axle',type:'cylinder',radius:3.6,height:20,color:'#444444'},
  {id:'plate',type:'box',size:[90,50,3],round:2,position:[18,0,-5],color:'#e7e2d8',pattern:'grid',color2:'#c9c1b3',patternScale:10}
 ],roots:['big','small','axle','plate']},
 vase:{nodes:[
  {id:'body',type:'lathe',points:[[0,0],[22,0],[30,30],[18,62],[14,80],[17,90],[15,90],[12,80],[16,62],[28,30],[20,2],[0,2]],segments:40,color:'#2f6f8f',pattern:'marble',color2:'#e9eef2',patternScale:18,roughness:.2},
  {id:'stand',type:'torus',radius:22,tube:2.2,position:[0,0,1],color:'#b08d57',metallic:.8,roughness:.3}
 ],roots:['body','stand']},
 spring:{nodes:[
  {id:'coil',type:'spring',radius:12,wire:1.6,pitch:6,turns:6,segments:20,color:'#93adba',metallic:.9,roughness:.25},
  {id:'cap',type:'cylinder',radius:15,height:3,position:[0,0,-2],color:'#c6383f'},
  {id:'top',type:'instance',of:'cap',position:[0,0,38]}
 ],roots:['coil','cap','top']},
 terrain:{nodes:[
  {id:'land',type:'terrain',size:[120,90],seed:7,relief:22,detail:36,base:4,color:'#5d8a4a',pattern:'noise',color2:'#8a7a52',patternScale:14},
  {id:'water',type:'box',size:[120,90,8],position:[0,0,4],color:'#3b7fc4',opacity:.55,roughness:.1},
  {id:'label',type:'text',text:'WEZZET',size:9,depth:2,position:[0,-52,0],color:'#c6383f'}
 ],roots:['land','water','label']}
};
const TYPES='box sphere ellipsoid cylinder cone torus capsule tube pyramid wedge mesh text extrude lathe sweep loft spring gear terrain instance group union subtract intersect hull chain smooth array polar mirror cut'.split(' ');

/* ---------- edit commands ---------- */
function edit(scene,commands){
 const s=JSON.parse(JSON.stringify(scene));
 if(typeof commands==='string')commands=commands.trim().split('\n').filter(l=>l.trim()).map(line=>{
  const [,op,id,body]=line.trim().match(/^(add|set|remove|roots|copy|show|hide|unset)\s+([\w-]+)(?:\s+(.+))?$/)||[];
  check(op,'Use add ID JSON, set ID JSON, remove ID, roots ID ID, copy ID NEW JSON?, show ID, hide ID or unset ID key key');
  if(op==='roots')return {op,ids:[id,...(body?body.split(/\s+/):[])]};
  if(op==='unset')return {op,id,keys:(body||'').split(/\s+/).filter(Boolean)};
  if(op==='copy'){const [,to,rest]=(body||'').match(/^([\w-]+)(?:\s+(.+))?$/)||[];return {op,id,to,value:rest?JSON.parse(rest):{}}}
  return {op,id,value:body?JSON.parse(body):{}};
 });
 check(Array.isArray(commands)&&commands.length&&commands.length<=100,'Provide 1–100 commands');
 for(const c of commands){
  check(c&&typeof c==='object','Each command must be an object');
  if(c.op==='roots'){check(Array.isArray(c.ids)&&c.ids.every(valid),'roots needs node ids');s.roots=c.ids;continue}
  check(valid(c.id),'Invalid node id');
  const i=s.nodes.findIndex(n=>n.id===c.id);
  const value=c.value===undefined?{}:c.value;
  if(['add','set','copy'].includes(c.op))check(value&&typeof value==='object'&&!Array.isArray(value),'Value must be a JSON object');
  if(c.op==='add'){check(i<0,'Duplicate id '+c.id);s.nodes.push({...value,id:c.id})}
  else if(c.op==='set'){check(i>=0,'Unknown id '+c.id);s.nodes[i]={...s.nodes[i],...value,id:c.id}}
  else if(c.op==='remove'){check(i>=0,'Unknown id '+c.id);s.nodes.splice(i,1);s.roots=s.roots.filter(x=>x!==c.id)}
  else if(c.op==='copy'){check(i>=0,'Unknown id '+c.id);check(valid(c.to)&&!s.nodes.some(n=>n.id===c.to),'copy needs a new unused id');s.nodes.push({...JSON.parse(JSON.stringify(s.nodes[i])),...value,id:c.to})}
  else if(c.op==='show'){check(i>=0,'Unknown id '+c.id);if(!s.roots.includes(c.id))s.roots.push(c.id)}
  else if(c.op==='hide'){s.roots=s.roots.filter(x=>x!==c.id)}
  else if(c.op==='unset'){check(i>=0,'Unknown id '+c.id);check(Array.isArray(c.keys),'unset needs keys');const n={...s.nodes[i]};for(const k of c.keys)if(k!=='id'&&k!=='type')delete n[k];s.nodes[i]=n}
  else throw Error('Unknown command '+c.op);
 }
 return s;
}

/* ---------- geometry helpers ---------- */
function polys(g){return J.toPolygons(g)}
function bounds(list){
 const min=[Infinity,Infinity,Infinity],max=min.map(x=>-x);
 for(const g of list)for(const p of polys(g))for(const v of p.vertices)for(let i=0;i<3;i++){if(v[i]<min[i])min[i]=v[i];if(v[i]>max[i])max[i]=v[i]}
 return {min,max};
}
function profile(points,min=3,max=200){
 check(Array.isArray(points)&&points.length>=min&&points.length<=max,'Use '+min+'–'+max+' XY points');
 const p=points.map(q=>vector(q,2));
 const signed=p.reduce((a,[x,y],i)=>{const [u,v]=p[(i+1)%p.length];return a+x*v-y*u},0);
 check(Math.abs(signed)>1e-8,'Zero profile area');
 return signed<0?p.reverse():p;
}
function shape2(n,max=200){
 // 2D profile with optional holes (holes may be listed in any winding).
 const outer=profile(n.points,3,max);
 if(n.holes===undefined)return J.polygon({points:outer});
 check(Array.isArray(n.holes)&&n.holes.length<=16,'Use up to 16 holes');
 return J.polygon({points:[outer,...n.holes.map(h=>profile(h).reverse())]});
}
function circlePoints(r,segments){const out=[];for(let i=0;i<segments;i++){const a=i/segments*Math.PI*2;out.push([r*Math.cos(a),r*Math.sin(a)])}return out}
const M4=J.mat4;
function frameMatrix(N,B,T,P){
 // columns: profile X -> N, profile Y -> B, Z -> T, origin -> P (column-major like jscad mat4)
 return [N[0],N[1],N[2],0,B[0],B[1],B[2],0,T[0],T[1],T[2],0,P[0],P[1],P[2],1];
}
function sweepAlong(path,base2,{closed=false,twist=0,scaleEnd=1}={}){
 check(Array.isArray(path)&&path.length>=2&&path.length<=400,'Use 2–400 path points');
 const P=path.map(p=>vector(p,3));
 const n=P.length;
 const T=P.map((p,i)=>{
  const a=closed?P[(i-1+n)%n]:P[Math.max(0,i-1)],b=closed?P[(i+1)%n]:P[Math.min(n-1,i+1)];
  const t=sub(b,a);check(Math.hypot(...t)>1e-9,'Repeated path points');return unit(t);
 });
 let N=Math.abs(T[0][2])<.9?unit(cross(T[0],[0,0,1])):unit(cross(T[0],[1,0,0]));
 const frames=[N];
 for(let i=1;i<n;i++){
  // parallel transport: rotate N by the rotation taking T[i-1] to T[i]
  const v=cross(T[i-1],T[i]),s=Math.hypot(...v),c=dot(T[i-1],T[i]);
  if(s>1e-9){const k=unit(v),ang=Math.atan2(s,c);N=add(add(mul(N,Math.cos(ang)),mul(cross(k,N),Math.sin(ang))),mul(k,dot(k,N)*(1-Math.cos(ang))))}
  N=unit(sub(N,mul(T[i],dot(N,T[i]))));frames.push(N);
 }
 let fix=0;
 if(closed){
  // distribute the leftover twist so the ring closes smoothly
  const N0=frames[0],Nl=frames[n-1],T0=T[0];
  const v=cross(T[n-1],T0),s=Math.hypot(...v),c=dot(T[n-1],T0);
  let Nt=Nl;if(s>1e-9){const k=unit(v),ang=Math.atan2(s,c);Nt=add(add(mul(Nl,Math.cos(ang)),mul(cross(k,Nl),Math.sin(ang))),mul(k,dot(k,Nl)*(1-Math.cos(ang))))}
  fix=Math.atan2(dot(cross(Nt,N0),T0),dot(Nt,N0));
 }
 const base=J.slice.fromSides(J.geom2.toSides(base2));
 const last=closed?n:n-1;
 return J.extrudeFromSlices({numberOfSlices:n,capStart:!closed,capEnd:!closed,close:closed,callback:(progress,i)=>{
  const t=i/(last||1),ang=toRad(twist)*t+(closed?fix*i/n:0);
  const B0=cross(T[i],frames[i]);
  const Ni=add(mul(frames[i],Math.cos(ang)),mul(B0,Math.sin(ang))),Bi=cross(T[i],Ni);
  const k=1+(scaleEnd-1)*t;
  return J.slice.transform(frameMatrix(mul(Ni,k),mul(Bi,k),T[i],P[i]),base);
 }},base2);
}
function slicesFromPoints(sections){
 check(Array.isArray(sections)&&sections.length>=2&&sections.length<=32,'Use 2–32 sections');
 let count;
 const S=sections.map(sec=>{
  check(sec&&typeof sec==='object','Each section needs points and z');
  const pts=profile(sec.points,3,96),z=number(sec.z??0),k=number(sec.scale??1,0.001),off=vector(sec.offset??[0,0],2),rot=toRad(number(sec.rotate??0));
  if(count===undefined)count=pts.length;check(pts.length===count,'All sections need the same number of points');
  return pts.map(([x,y])=>[off[0]+k*(x*Math.cos(rot)-y*Math.sin(rot)),off[1]+k*(x*Math.sin(rot)+y*Math.cos(rot)),z]);
 });
 for(let i=1;i<S.length;i++)check(S[i][0][2]>S[i-1][0][2],'Section z must increase');
 return J.extrudeFromSlices({numberOfSlices:S.length,callback:(p,i)=>J.slice.fromPoints(S[i])},J.polygon({points:S[0].map(p=>[p[0],p[1]])}));
}
function gearOutline(teeth,module,pressure){
 const rp=module*teeth/2,ra=rp+module,rf=Math.max(.5,rp-1.25*module),rb=rp*Math.cos(toRad(pressure));
 const inv=a=>Math.tan(a)-a,steps=5,pts=[];
 const rStart=Math.max(rb,rf);
 const tAt=r=>Math.sqrt(Math.max(0,(r/rb)**2-1));
 const half=Math.PI/(2*teeth)+inv(toRad(pressure)); // half tooth angle at base circle
 for(let k=0;k<teeth;k++){
  const c=k*2*Math.PI/teeth,flank=[];
  for(let j=0;j<=steps;j++){const r=rStart+(ra-rStart)*j/steps,a=inv(Math.acos(Math.min(1,rb/r)));flank.push([r,a])}
  const left=flank.map(([r,a])=>[r,c-half+a]),right=flank.map(([r,a])=>[r,c+half-a]).reverse();
  if(rf<rStart)pts.push([rf*Math.cos(c-half),rf*Math.sin(c-half)]);
  for(const [r,a] of left)pts.push([r*Math.cos(a),r*Math.sin(a)]);
  for(const [r,a] of right)pts.push([r*Math.cos(a),r*Math.sin(a)]);
  if(rf<rStart)pts.push([rf*Math.cos(c+half),rf*Math.sin(c+half)]);
  const next=c+2*Math.PI/teeth,mid=(c+half+next-half)/2;
  pts.push([rf*Math.cos(mid),rf*Math.sin(mid)]);
 }
 void tAt;return pts;
}
function rng(seed){let a=seed>>>0||1;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function noise2(seed){
 const r=rng(seed),perm=new Uint8Array(512),val=new Float64Array(256);
 for(let i=0;i<256;i++){perm[i]=i;val[i]=r()}
 for(let i=255;i>0;i--){const j=Math.floor(r()*(i+1));[perm[i],perm[j]]=[perm[j],perm[i]]}
 for(let i=0;i<256;i++)perm[i+256]=perm[i];
 const sm=t=>t*t*(3-2*t);
 const n=(x,y)=>{const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,X=xi&255,Y=yi&255;
  const v=(a,b)=>val[perm[perm[(X+a)&255]+((Y+b)&255)]];
  const u=sm(xf),w=sm(yf);return (v(0,0)*(1-u)+v(1,0)*u)*(1-w)+(v(0,1)*(1-u)+v(1,1)*u)*w};
 return (x,y)=>{let s=0,amp=1,f=1,norm=0;for(let o=0;o<4;o++){s+=amp*n(x*f,y*f);norm+=amp;amp*=.5;f*=2}return s/norm};
}
function terrain(n){
 const [sx,sy]=vector(n.size??[100,100],2,0.01),base=number(n.base??2,0.01);
 let grid;
 if(n.heights!==undefined){
  check(Array.isArray(n.heights)&&n.heights.length>=2&&n.heights.length<=64&&n.heights.every(r=>Array.isArray(r)&&r.length===n.heights[0].length&&r.length>=2&&r.length<=64),'heights must be 2–64 rows of equal length 2–64');
  grid=n.heights.map(r=>r.map(x=>number(x,-10000,10000)));
 }else{
  const d=number(n.detail??24,4,48)|0,relief=number(n.relief??10,0,10000),f=noise2(number(n.seed??1,0,1e9)|0),freq=number(n.roughness??3,0.1,20);
  grid=[];for(let j=0;j<=d;j++){const row=[];for(let i=0;i<=d;i++)row.push(relief*f(i/d*freq,j/d*freq));grid.push(row)}
 }
 const ny=grid.length,nx=grid[0].length,pts=[],faces=[];
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)pts.push([(i/(nx-1)-.5)*sx,(j/(ny-1)-.5)*sy,Math.max(grid[j][i],-base+0.01)]);
 const id=(i,j)=>j*nx+i;
 for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){faces.push([id(i,j),id(i+1,j),id(i+1,j+1)]);faces.push([id(i,j),id(i+1,j+1),id(i,j+1)])}
 // ring of boundary vertices (counter-clockwise seen from above) and matching bottom ring
 const ring=[];for(let i=0;i<nx-1;i++)ring.push(id(i,0));for(let j=0;j<ny-1;j++)ring.push(id(nx-1,j));for(let i=nx-1;i>0;i--)ring.push(id(i,ny-1));for(let j=ny-1;j>0;j--)ring.push(id(0,j));
 const b0=pts.length;for(const r of ring){const p=pts[r];pts.push([p[0],p[1],-base])}
 const m=ring.length;
 for(let k=0;k<m;k++){const a=ring[k],b=ring[(k+1)%m],c=b0+(k+1)%m,d=b0+k;faces.push([a,d,c,b])}
 faces.push(ring.map((_,k)=>b0+k).reverse());
 return J.polyhedron({points:pts,faces,orientation:'outward'});
}
function meshGeom(n){
 let V=n.vertices,F=n.faces;
 check(Array.isArray(V)&&Array.isArray(F),'mesh needs vertices and faces');
 if(V.length&&typeof V[0]==='number'){check(V.length%3===0,'Flat vertices need x,y,z triples');const v=[];for(let i=0;i<V.length;i+=3)v.push([V[i],V[i+1],V[i+2]]);V=v}
 if(F.length&&typeof F[0]==='number'){check(F.length%3===0,'Flat faces need triangle triples');const f=[];for(let i=0;i<F.length;i+=3)f.push([F[i],F[i+1],F[i+2]]);F=f}
 check(V.length>=4&&V.length<=6000&&F.length>=4&&F.length<=8000,'mesh: 4–6000 vertices and 4–8000 faces');
 V=V.map(p=>vector(p,3));
 for(const f of F)check(Array.isArray(f)&&f.length>=3&&f.length<=64&&f.every(i=>Number.isInteger(i)&&i>=0&&i<V.length),'Bad face index');
 return J.polyhedron({points:V,faces:F,orientation:'outward'});
}
function textGeom(n){
 check(typeof n.text==='string'&&n.text.length>0&&n.text.length<=64&&/^[\x20-\x7e]+$/.test(n.text),'text: 1–64 plain ASCII characters');
 const size=number(n.size??10,0.1),depth=number(n.depth??2,0.01),weight=number(n.weight??size*.13,0.01);
 const lines=J.vectorText({height:size,lineSpacing:1.4,align:n.align==='left'||n.align==='right'?n.align:'center'},n.text);
 check(lines.length&&lines.length<=400,'Text too long');
 const strokes=[];
 for(const seg of lines){
  if(seg.length<2)continue;
  strokes.push(J.expand({delta:weight/2,corners:'round',segments:8},J.path2.fromPoints({},seg)));
 }
 check(strokes.length,'Text has no strokes');
 let g2=strokes.length>1?J.union(...strokes):strokes[0];
 const g=J.extrudeLinear({height:depth},g2);
 // center horizontally/vertically on the origin, base at z=0
 const {min,max}=bounds([g]);return J.translate([-(min[0]+max[0])/2,-(min[1]+max[1])/2,0],g);
}
/* Loop subdivision on a triangulated solid (smooths and rounds). */
function loopSubdivide(g,levels){
 let tris=[];
 for(const p of polys(J.generalize({triangulate:true},g)))tris.push(p.vertices.map(v=>v.slice()));
 for(let L=0;L<levels;L++){
  check(tris.length*4<=LIMITS.triangles*1.5,'smooth: too many triangles, lower levels or segments');
  const key=v=>v.map(x=>Math.round(x*1e5)).join(','),vid=new Map(),V=[],T=[];
  const id=v=>{const k=key(v);let i=vid.get(k);if(i===undefined){i=V.length;vid.set(k,i);V.push(v)}return i};
  for(const t of tris)T.push(t.map(id));
  const edges=new Map(),nb=V.map(()=>new Set());
  const ek=(a,b)=>a<b?a+'_'+b:b+'_'+a;
  T.forEach((t,ti)=>{for(let k=0;k<3;k++){const a=t[k],b=t[(k+1)%3],c=t[(k+2)%3];const e=ek(a,b);if(!edges.has(e))edges.set(e,{a,b,opp:[]});edges.get(e).opp.push(c);nb[a].add(b);nb[b].add(a)}});
  const boundary=new Set();for(const e of edges.values())if(e.opp.length!==2){boundary.add(e.a);boundary.add(e.b)}
  const ev=new Map();
  for(const [k,e] of edges){
   const A=V[e.a],B=V[e.b];
   ev.set(k,e.opp.length===2?A.map((x,i)=>.375*(x+B[i])+.125*(V[e.opp[0]][i]+V[e.opp[1]][i])):A.map((x,i)=>(x+B[i])/2));
  }
  const NV=V.map((v,i)=>{
   if(boundary.has(i))return v;
   const n=nb[i].size,beta=n===3?3/16:3/(8*n),s=[0,0,0];
   for(const j of nb[i])for(let d=0;d<3;d++)s[d]+=V[j][d];
   return v.map((x,d)=>x*(1-n*beta)+beta*s[d]);
  });
  const out=[];
  for(const [a,b,c] of T){
   const ab=ev.get(ek(a,b)),bc=ev.get(ek(b,c)),ca=ev.get(ek(c,a));
   out.push([NV[a],ab,ca],[ab,NV[b],bc],[ca,bc,NV[c]],[ab,bc,ca]);
  }
  tris=out;
 }
 return J.geom3.fromPoints(tris);
}

/* ---------- materials ---------- */
const PATTERNS=['checker','stripes','grid','dots','noise','wood','marble'];
function material(n,p){
 const m={};
 for(const k of ['color','metallic','roughness','opacity','emissive','pattern','color2','patternScale'])m[k]=n[k]??p?.[k];
 m.color=m.color??'#ba3541';m.metallic=m.metallic??0;m.roughness=m.roughness??0.65;m.opacity=m.opacity??1;
 if(m.pattern){m.color2=m.color2??'#ffffff';m.patternScale=m.patternScale??10}
 return m;
}
function checkMaterial(n){
 for(const k of ['color','emissive','color2'])if(n[k]!==undefined)check(typeof n[k]==='string'&&/^#[0-9a-f]{6}$/i.test(n[k]),k+' must be #rrggbb');
 for(const k of ['roughness','metallic','opacity'])if(n[k]!==undefined)number(n[k],0,1);
 if(n.pattern!==undefined)check(PATTERNS.includes(n.pattern),'pattern: '+PATTERNS.join(', '));
 if(n.patternScale!==undefined)number(n.patternScale,0.01,100000);
}
let NZ;
function patternMix(m,p){
 // 0..1 mix toward color2 at world point p (mm)
 const s=m.patternScale,x=p[0]/s,y=p[1]/s,z=p[2]/s;
 switch(m.pattern){
  case 'checker':return (Math.floor(x)+Math.floor(y)+Math.floor(z))&1;
  case 'stripes':return (Math.floor(x+y)&1);
  case 'grid':{const f=t=>Math.abs(t-Math.round(t));return Math.min(f(x),f(y),f(z))<.06?1:0}
  case 'dots':{const f=t=>t-Math.round(t);return Math.hypot(f(x),f(y),f(z))<.3?1:0}
  case 'noise':NZ=NZ||noise2(11);return Math.max(0,Math.min(1,(NZ(x+z*.7,y-z*.3)-.3)*2));
  case 'wood':{NZ=NZ||noise2(11);const r=Math.hypot(x,y)*3+NZ(x*.5+z,y*.5)*2;return Math.pow(.5+.5*Math.sin(r*Math.PI),3)}
  case 'marble':{NZ=NZ||noise2(11);const t=x+y*.5+z*.8+NZ(x,y+z)*4;return Math.pow(.5+.5*Math.sin(t*Math.PI),6)}
 }
 return 0;
}
function surfaceColor(m,p,base,second){
 if(!m.pattern)return base;
 const k=patternMix(m,p);return base.map((c,i)=>c+(second[i]-c)*k);
}

/* ---------- build ---------- */
function build(s){
 check(s&&Array.isArray(s.nodes)&&s.nodes.length<=LIMITS.nodes&&Array.isArray(s.roots)&&s.roots.length&&s.roots.length<=LIMITS.roots,'Expected up to '+LIMITS.nodes+' nodes and 1–'+LIMITS.roots+' roots');
 const nodes=new Map(),cache=new Map(),busy=new Set();
 let cost=0,booleans=0;
 for(const n of s.nodes){check(n&&valid(n.id)&&!nodes.has(n.id),'Invalid or duplicate id '+(n&&n.id));nodes.set(n.id,n)}
 const one=(parts,why)=>{
  // turn a list of parts into a single solid (unions groups) for booleans, hulls and modifiers
  if(parts.length===1)return parts[0].g;
  check((booleans+=parts.length-1)<=LIMITS.booleans,'Too many boolean operations ('+why+')');
  check(parts.reduce((a,x)=>a+polys(x.g).length,0)<=LIMITS.operand*2,'Simplify '+why+' operands');
  return J.union(...parts.map(x=>x.g));
 };
 function solve(id){
  if(cache.has(id))return cache.get(id);
  check(nodes.has(id),'Missing node '+id);
  check(!busy.has(id)&&busy.size<24,'Cyclic or too deep reference '+id);
  busy.add(id);
  const n=nodes.get(id),segments=n.segments??20;
  check(TYPES.includes(n.type),'Unknown node type "'+n.type+'" for '+id+'. Types: '+TYPES.join(', '));
  check(Number.isInteger(segments)&&segments>=3&&segments<=96,'Use 3–96 segments');
  const pos=vector(n.position??zero),rot=vector(n.rotation??zero).map(toRad),scale=vector(n.scale??[1,1,1],3,0.0001);
  const length=x=>number(x,0.0001);
  checkMaterial(n);
  let g,parts;
  const ref=key=>{check(valid(n[key]),id+' needs '+key+' (a node id)');return solve(n[key])};
  switch(n.type){
   case 'box':{
    const size=vector(n.size??[10,10,10],3,0.0001);
    if(n.round){const r=Math.min(number(n.round,0),Math.min(...size)/2-1e-4);g=r>0?J.roundedCuboid({size,roundRadius:r,segments:Math.max(4,segments-segments%4)}):J.cuboid({size})}
    else g=J.cuboid({size});break;
   }
   case 'sphere':g=J.sphere({radius:length(n.radius??5),segments});break;
   case 'ellipsoid':g=J.ellipsoid({radius:vector(n.radius??[10,6,4],3,0.0001),segments});break;
   case 'cylinder':case 'cone':{
    const r=length(n.radius??5),h=length(n.height??10);
    const r2=n.type==='cone'?number(n.radius2??0,0):n.radius2===undefined?r:number(n.radius2,0);
    if(n.round&&r2===r){const rr=Math.min(number(n.round,0),r-1e-4,h/2-1e-4);g=rr>0?J.roundedCylinder({radius:r,height:h,roundRadius:rr,segments}):J.cylinder({radius:r,height:h,segments})}
    else if(r2===r)g=J.cylinder({radius:r,height:h,segments});
    else g=J.cylinderElliptic({height:h,startRadius:[r,r],endRadius:[r2,r2],segments});
    break;
   }
   case 'torus':{
    const R=length(n.radius??10),t=length(n.tube??2);check(t<R,'tube must be smaller than radius');
    g=J.torus({outerRadius:R,innerRadius:t,outerSegments:segments,innerSegments:Math.max(6,Math.round(segments/2)),outerRotation:toRad(number(n.angle??360,1,360))});break;
   }
   case 'capsule':{
    const r=length(n.radius??5),h=number(n.height??20,0.0001);check(h>2*r,'capsule height must exceed 2 × radius');
    g=J.roundedCylinder({radius:r,height:h,roundRadius:r*.999,segments});break;
   }
   case 'tube':{
    const r=length(n.radius??10),ri=length(n.inner??r/2),h=length(n.height??10);check(ri<r,'inner must be smaller than radius');
    g=J.translate([0,0,-h/2],J.extrudeLinear({height:h},J.polygon({points:[circlePoints(r,segments),circlePoints(ri,segments).reverse()]})));break;
   }
   case 'pyramid':{
    const sides=number(n.sides??4,3,64)|0,r=length(n.radius??10),h=length(n.height??10),off=Math.PI/sides;
    const pts=[];for(let i=0;i<sides;i++){const a=off+i/sides*Math.PI*2;pts.push([r*Math.cos(a),r*Math.sin(a),-h/2])}
    pts.push([0,0,h/2]);const faces=[pts.slice(0,sides).map((_,i)=>sides-1-i)];
    for(let i=0;i<sides;i++)faces.push([i,(i+1)%sides,sides]);
    g=J.polyhedron({points:pts,faces,orientation:'outward'});break;
   }
   case 'wedge':{
    const [x,y,z]=vector(n.size??[10,10,10],3,0.0001);
    g=J.translate([-x/2,y/2,-z/2],J.rotate([Math.PI/2,0,0],J.extrudeLinear({height:y},J.polygon({points:[[0,0],[x,0],[0,z]]}))));break;
   }
   case 'mesh':g=meshGeom(n);break;
   case 'text':g=textGeom(n);break;
   case 'extrude':{
    const h=length(n.height??10),twist=number(n.twist??0,-3600,3600),taper=n.taper===undefined?[1,1]:Array.isArray(n.taper)?vector(n.taper,2,0.001):[number(n.taper,0.001),number(n.taper,0.001)];
    const base=shape2(n);
    if(!twist&&taper[0]===1&&taper[1]===1)g=J.extrudeLinear({height:h},base);
    else{
     const steps=number(n.steps??Math.max(2,Math.ceil(Math.abs(twist)/10)),1,96)|0,sl=J.slice.fromSides(J.geom2.toSides(base));
     g=J.extrudeFromSlices({numberOfSlices:steps+1,callback:(p,i)=>{const t=i/steps,m=M4.create();M4.multiply(m,M4.fromTranslation(M4.create(),[0,0,h*t]),M4.multiply(M4.create(),M4.fromZRotation(M4.create(),toRad(twist)*t),M4.fromScaling(M4.create(),[1+(taper[0]-1)*t,1+(taper[1]-1)*t,1])));return J.slice.transform(m,sl)}},base);
    }
    break;
   }
   case 'lathe':{
    check(Array.isArray(n.points),'lathe needs points [[radius,z],...]');
    for(const p of n.points)check(Array.isArray(p)&&p[0]>=0,'lathe radius (first number) must be ≥ 0');
    const angle=number(n.angle??360,1,360);
    g=J.extrudeRotate({segments:Math.max(3,segments),angle:toRad(angle),startAngle:toRad(number(n.start??0,-360,360))},J.polygon({points:profile(n.points)}));break;
   }
   case 'sweep':{
    const base=n.points?shape2(n):J.polygon({points:circlePoints(length(n.radius??2),number(n.sides??12,3,48)|0)});
    g=sweepAlong(n.path,base,{closed:!!n.closed,twist:number(n.twist??0,-36000,36000),scaleEnd:number(n.scaleEnd??1,0.001)});break;
   }
   case 'loft':g=slicesFromPoints(n.sections);break;
   case 'spring':{
    const R=length(n.radius??10),w=length(n.wire??1),pitch=number(n.pitch??5,0),turns=number(n.turns??5,0.1,40);
    check(w<R,'wire must be smaller than radius');check(pitch===0||pitch>2*w*.999,'pitch must exceed 2 × wire');
    const per=Math.max(8,segments),count=Math.min(400,Math.ceil(turns*per)+1),path=[];
    for(let i=0;i<count;i++){const t=i/(count-1)*turns*Math.PI*2;path.push([R*Math.cos(t),R*Math.sin(t),pitch*t/(2*Math.PI)])}
    g=sweepAlong(path,J.polygon({points:circlePoints(w,number(n.sides??10,3,24)|0)}));break;
   }
   case 'gear':{
    const teeth=number(n.teeth??20,6,200)|0,mod=number(n.module??2,0.05,100),t=length(n.thickness??5),pressure=number(n.pressure??20,10,35);
    const outline={points:gearOutline(teeth,mod,pressure)};
    if(n.bore){const b=number(n.bore,0.01);check(b<mod*teeth/2-1.25*mod,'bore too large');outline.holes=[circlePoints(b,Math.max(12,segments))]}
    const base=shape2(outline,4000);
    g=J.translate([0,0,-t/2],n.helix?J.extrudeFromSlices({numberOfSlices:9,callback:(p,i)=>J.slice.transform(M4.multiply(M4.create(),M4.fromTranslation(M4.create(),[0,0,t*i/8]),M4.fromZRotation(M4.create(),toRad(number(n.helix,-90,90))*i/8)),J.slice.fromSides(J.geom2.toSides(base)))},base):J.extrudeLinear({height:t},base));break;
   }
   case 'terrain':g=terrain(n);break;
   case 'instance':parts=ref('of');break;
   case 'group':case 'union':case 'subtract':case 'intersect':case 'hull':case 'chain':{
    check(Array.isArray(n.children)&&n.children.length&&n.children.length<=32,'Expected 1–32 children');
    const children=n.children.map(solve);
    check(children.reduce((a,c)=>a+c.length,0)<=LIMITS.parts,'Too many parts');
    if(n.type==='group')parts=children.flat();
    else{
     check(children.length>=2||n.type==='hull','Needs at least two children');
     const operands=children.map(c=>one(c,n.type+' '+id));
     check(operands.reduce((a,x)=>a+polys(x).length,0)<=LIMITS.operand*2,'Simplify '+n.type+' operands of '+id+' (fewer segments)');
     if(n.type==='hull')g=J.hull(...operands);
     else if(n.type==='chain')g=J.hullChain(...operands);
     else{check((booleans+=operands.length-1)<=LIMITS.booleans,'Too many boolean operations (max '+LIMITS.booleans+')');g=J[n.type](...operands)}
     parts=[{...(children[0].length===1?children[0][0]:{}),g,name:id}];g=null;
    }
    break;
   }
   case 'smooth':{const src=ref('of');g=loopSubdivide(one(src,'smooth'),number(n.levels??1,1,3)|0);break}
   case 'array':{
    const src=ref('of'),cnt=Array.isArray(n.count)?vector(n.count,3,1).map(x=>x|0):[number(n.count??3,1,64)|0,1,1];
    const sp=vector(n.spacing??[10,10,10],3);check(cnt[0]*cnt[1]*cnt[2]*src.length<=LIMITS.parts,'array makes too many parts');
    parts=[];for(let k=0;k<cnt[2];k++)for(let j=0;j<cnt[1];j++)for(let i=0;i<cnt[0];i++){const d=[i*sp[0],j*sp[1],k*sp[2]];for(const p of src)parts.push({...p,g:J.translate(d,p.g),full:id+(src.length>1?'/'+p.name:'')+'['+i+(cnt[1]>1||cnt[2]>1?','+j:'')+(cnt[2]>1?','+k:'')+']'})}
    break;
   }
   case 'polar':{
    const src=ref('of'),c=number(n.count??6,1,64)|0,angle=number(n.angle??360,-360,360),r=number(n.radius??0,0);
    check(c*src.length<=LIMITS.parts,'polar makes too many parts');
    const step=Math.abs(angle)>=360?angle/c:angle/Math.max(1,c-1);
    parts=[];for(let i=0;i<c;i++)for(const p of src)parts.push({...p,g:J.rotate([0,0,toRad(step*i)],J.translate([r,0,0],p.g)),full:id+(src.length>1?'/'+p.name:'')+'['+i+']'});
    break;
   }
   case 'mirror':{
    const src=ref('of'),axis=n.axis??'x';check(['x','y','z'].includes(axis),'axis: x, y or z');
    const normal=[axis==='x'?1:0,axis==='y'?1:0,axis==='z'?1:0],origin=vector(n.origin??zero);
    parts=src.map(p=>({...p,g:J.mirror({origin,normal},p.g),full:id+(src.length>1||n.keep?'/'+p.name:'')+(n.keep?'~':'')}));
    if(n.keep)parts=src.map(p=>({...p,full:id+'/'+p.name})).concat(parts);
    break;
   }
   case 'cut':{
    const src=ref('of'),axis=n.axis??'z',at=number(n.at??0),keep=n.keep??'below';
    check(['x','y','z'].includes(axis)&&['below','above'].includes(keep),'cut: axis x/y/z, keep below/above');
    const {min,max}=bounds(src.map(p=>p.g)),i='xyz'.indexOf(axis),big=Math.max(...sub(max,min))*2+10;
    const lo=keep==='below'?min[i]-1:at,hi=keep==='below'?at:max[i]+1;
    check(hi>lo,'cut removes everything');
    const size=[big,big,big];size[i]=hi-lo;const c=[(min[0]+max[0])/2,(min[1]+max[1])/2,(min[2]+max[2])/2];c[i]=(lo+hi)/2;
    const box=J.cuboid({size,center:c});
    parts=[];for(const p of src){check(++booleans<=LIMITS.booleans,'Too many boolean operations');const q=J.intersect(p.g,box);if(polys(q).length)parts.push({...p,g:q,full:id+(src.length>1?'/'+p.name:'')})}
    check(parts.length,'cut removes everything');
    break;
   }
  }
  if(g)parts=[{g,name:id}];
  const T=(geom)=>J.rotate(rot,J.scale(scale,geom));
  let moved=parts.map(p=>({...p,g:T(p.g)}));
  if(n.anchor!==undefined){
   const names={center:[0,0,0],bottom:[0,0,-1],top:[0,0,1],min:[-1,-1,-1],max:[1,1,1]};
   const a=typeof n.anchor==='string'?(check(Object.hasOwn(names,n.anchor),'anchor: center, bottom, top, min, max or [x,y,z] in -1..1'),names[n.anchor]):vector(n.anchor,3).map(x=>number(x,-1,1));
   const {min,max}=bounds(moved.map(p=>p.g));
   const at=min.map((x,i)=>(x+max[i])/2+a[i]*(max[i]-x)/2);
   moved=moved.map(p=>({...p,g:J.translate(mul(at,-1),p.g)}));
  }
  const result=moved.map(p=>{
   const count=polys(p.g).length;
   check(count>0,'Empty solid '+id);
   check((cost+=count)<=LIMITS.polygons,'Scene too complex');
   return {g:J.translate(pos,p.g),name:p.full||(n.type==='group'||n.type==='instance'&&moved.length>1?id+'/'+p.name:id),mat:material(n,p.mat)};
  });
  busy.delete(id);cache.set(id,result);return result;
 }
 for(const id of nodes.keys())solve(id);
 const roots=s.roots.map(solve);
 check(roots.reduce((a,b)=>a+b.length,0)<=LIMITS.parts,'Too many visible parts');
 let total=0;
 const meshes=roots.flat().map(({g,name,mat})=>{
  const triangles=[];
  for(const poly of polys(J.generalize({triangulate:true},g))){
   const [a,b,c]=poly.vertices;
   for(const v of [a,b,c])for(const x of v)number(x,-1e8,1e8);
   const normal=cross(sub(b,a),sub(c,a));
   if(Math.hypot(...normal)<1e-12)continue;
   check(++total<=LIMITS.triangles,'Maximum '+LIMITS.triangles.toLocaleString('en-US')+' triangles; lower segments or smooth levels');
   triangles.push({a,b,c,n:unit(normal)});
  }
  check(triangles.length,'Degenerate geometry in '+name);
  return {name,...mat,triangles,g};
 });
 const report={units:'mm',...measure(meshes),parts:meshes.map(m=>({name:m.name,...measure([m])}))};
 return {meshes,report};
}
function measure(parts,density){
 const min=[Infinity,Infinity,Infinity],max=min.map(x=>-x),cm=[0,0,0];
 let area=0,volume=0,triangles=0;
 for(const m of parts)for(const {a,b,c} of m.triangles){
  triangles++;area+=Math.hypot(...cross(sub(b,a),sub(c,a)))/2;
  const v=dot(a,cross(b,c))/6;volume+=v;
  for(let i=0;i<3;i++)cm[i]+=v*(a[i]+b[i]+c[i])/4;
  for(const p of [a,b,c])for(let i=0;i<3;i++){if(p[i]<min[i])min[i]=p[i];if(p[i]>max[i])max[i]=p[i]}
 }
 const out={min,max,size:sub(max,min),center:min.map((x,i)=>(x+max[i])/2),area,volume:Math.abs(volume),triangles};
 if(Math.abs(volume)>1e-9)out.centerOfMass=cm.map(x=>x/volume);
 if(density)out.massGrams=Math.abs(volume)/1000*density;
 return out;
}
function findParts(model,name){
 const list=model.meshes.filter(m=>m.name===name||m.name.startsWith(name+'/')||m.name.startsWith(name+'['));
 check(list.length,'No visible part '+name+'. Parts: '+model.meshes.map(m=>m.name).slice(0,30).join(', '));
 return list;
}
function pointTri(p,a,b,c){
 // distance from point p to triangle abc (Ericson, Real-Time Collision Detection)
 const ab=sub(b,a),ac=sub(c,a),ap=sub(p,a),d1=dot(ab,ap),d2=dot(ac,ap);
 if(d1<=0&&d2<=0)return Math.hypot(...ap);
 const bp=sub(p,b),d3=dot(ab,bp),d4=dot(ac,bp);if(d3>=0&&d4<=d3)return Math.hypot(...bp);
 const vc=d1*d4-d3*d2;if(vc<=0&&d1>=0&&d3<=0){const v=d1/(d1-d3);return Math.hypot(...sub(p,add(a,mul(ab,v))))}
 const cp=sub(p,c),d5=dot(ab,cp),d6=dot(ac,cp);if(d6>=0&&d5<=d6)return Math.hypot(...cp);
 const vb=d5*d2-d1*d6;if(vb<=0&&d2>=0&&d6<=0){const w=d2/(d2-d6);return Math.hypot(...sub(p,add(a,mul(ac,w))))}
 const va=d3*d6-d5*d4;if(va<=0&&d4-d3>=0&&d5-d6>=0){const w=(d4-d3)/((d4-d3)+(d5-d6));return Math.hypot(...sub(p,add(b,mul(sub(c,b),w))))}
 const den=1/(va+vb+vc),v=vb*den,w=vc*den;return Math.hypot(...sub(p,add(a,add(mul(ab,v),mul(ac,w)))));
}
function overlapVolume(A,B){
 const ga=A.length===1?A[0].g:J.union(...A.map(x=>x.g)),gb=B.length===1?B[0].g:J.union(...B.map(x=>x.g));
 check(polys(ga).length+polys(gb).length<=LIMITS.operand*2,'Parts too detailed to test overlap');
 const q=J.intersect(ga,gb);
 return polys(q).length?Math.abs(J.measureVolume(q)):0;
}
function between(model,a,b){
 const A=findParts(model,a),B=findParts(model,b),ra=measure(A),rb=measure(B);
 const apart=[0,1,2].some(i=>ra.min[i]>rb.max[i]+1e-6||rb.min[i]>ra.max[i]+1e-6);
 const overlap=apart?0:overlapVolume(A,B);
 let gap=0;
 if(!overlap){
  const verts=m=>m.flatMap(x=>x.triangles.flatMap(t=>[t.a,t.b,t.c])),tris=m=>m.flatMap(x=>x.triangles);
  const va=verts(A),vb=verts(B),ta=tris(A),tb=tris(B);
  const stepA=Math.max(1,Math.ceil(va.length*tb.length/3e6)),stepB=Math.max(1,Math.ceil(vb.length*ta.length/3e6));
  gap=Infinity;
  for(let i=0;i<va.length;i+=stepA)for(const t of tb)gap=Math.min(gap,pointTri(va[i],t.a,t.b,t.c));
  for(let i=0;i<vb.length;i+=stepB)for(const t of ta)gap=Math.min(gap,pointTri(vb[i],t.a,t.b,t.c));
  if(stepA>1||stepB>1)gap={approx:gap};
 }
 const centers=sub(rb.center,ra.center);
 return {a,b,units:'mm',gap,overlapVolume:overlap,touching:!overlap&&(typeof gap==='number'?gap:gap.approx)<0.01,centerOffset:centers,centerDistance:Math.hypot(...centers),aBounds:{min:ra.min,max:ra.max},bBounds:{min:rb.min,max:rb.max}};
}
function overlaps(model){
 const M=model.meshes,out=[],R=M.map(m=>measure([m]));let tested=0;
 for(let i=0;i<M.length;i++)for(let j=i+1;j<M.length;j++){
  if([0,1,2].some(k=>R[i].min[k]>=R[j].max[k]-1e-6||R[j].min[k]>=R[i].max[k]-1e-6))continue;
  if(++tested>24){out.push({note:'Stopped after 24 candidate pairs'});return out}
  const v=overlapVolume([M[i]],[M[j]]);if(v>1e-3)out.push({a:M[i].name,b:M[j].name,overlapVolume:v});
 }
 return out;
}

/* ---------- software renderer (snapshots) ---------- */
const angles={iso:[35,30],front:[0,0],back:[180,0],left:[-90,0],right:[90,0],top:[0,90],bottom:[0,-90]};
function render(model,angle='iso',size=320,zoom=1,opts={}){
 const [az,el]=vector(typeof angle==='string'&&Object.hasOwn(angles,angle)?angles[angle]:angle,2).map(toRad);
 const X=[Math.cos(az),Math.sin(az),0],Z=[Math.sin(az)*Math.cos(el),-Math.cos(az)*Math.cos(el),Math.sin(el)],Y=cross(Z,X);
 let meshes=model.meshes;
 if(opts.isolate){meshes=findParts(model,opts.isolate)}
 const rep=opts.isolate?measure(meshes):model.report;
 const {center}=rep;
 // fit the view to the model's projected outline (keeps a steady scale while orbiting when opts.steady)
 let w=Math.hypot(...rep.size)||1,h=w,cx=0,cy=0;
 if(!opts.steady){
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
  for(const m of meshes)for(const t of m.triangles)for(const p of [t.a,t.b,t.c]){const v=sub(p,center),px=dot(v,X),py=dot(v,Y);if(px<x0)x0=px;if(px>x1)x1=px;if(py<y0)y0=py;if(py>y1)y1=py}
  w=Math.max(x1-x0,1e-6);h=Math.max(y1-y0,1e-6);cx=(x0+x1)/2;cy=(y0+y1)/2;
 }
 const factor=size*(opts.steady?.88:.84)*zoom/Math.max(w,h,Math.hypot(...rep.size)*.08);
 const project=p=>{const v=sub(p,center);return [size/2+(dot(v,X)-cx)*factor,size/2-(dot(v,Y)-cy)*factor,dot(v,Z)]};
 const N=size*size,rgb=new Uint8Array(N*4),depth=new Float32Array(N).fill(-Infinity),pid=new Int32Array(N).fill(-1),nz=new Float32Array(N);
 const dark=!!opts.dark,bg=dark?[24,26,30]:[244,246,248],bg2=dark?[38,41,47]:[226,230,235];
 for(let y=0;y<size;y++){const t=y/size;for(let x=0;x<size;x++){const i=4*(y*size+x);for(let j=0;j<3;j++)rgb[i+j]=Math.round(bg[j]+(bg2[j]-bg[j])*t);rgb[i+3]=255}}
 const light=unit([-.4,-.6,.85]),fill=unit([.6,.4,.3]);
 const hl=opts.highlight?new Set(findParts(model,opts.highlight).map(m=>m.name)):null;
 const order=[...meshes.keys()].sort((a,b)=>(meshes[a].opacity<1)-(meshes[b].opacity<1));
 let tri=0;
 for(const mi of order){
  const m=meshes[mi],base=hex(m.color),second=m.pattern?hex(m.color2):base,emi=m.emissive?hex(m.emissive):null;
  const faded=hl&&!hl.has(m.name),alpha=faded?1:m.opacity,blend=alpha<1,ghost=dark?[70,74,82]:[214,218,224];
  for(const t of m.triangles){
   tri++;
   const P=[t.a,t.b,t.c].map(project),[a,b,c]=P;
   const u=sub(b,a),v=sub(c,a),det=u[0]*v[1]-u[1]*v[0];
   if(Math.abs(det)<1e-9)continue;
   let nrm=t.n;if(dot(nrm,Z)<0)nrm=mul(nrm,-1);
   const view=Math.max(0,dot(nrm,Z));
   const diff=Math.max(0,dot(nrm,light))*.62+Math.max(0,dot(nrm,fill))*.18;
   const H=unit(add(light,Z)),spec=Math.pow(Math.max(0,dot(nrm,H)),8+72*(1-m.roughness))*(.15+.55*m.metallic);
   const gain=(.30+.18*(.5+.5*nrm[2])+diff)*(1-.35*m.metallic)+.12*view;
   const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),x1=Math.min(size-1,Math.ceil(Math.max(a[0],b[0],c[0])));
   const y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),y1=Math.min(size-1,Math.ceil(Math.max(a[1],b[1],c[1])));
   const flat=m.pattern?null:base.map(x=>x);
   for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const dx=x+.5-a[0],dy=y+.5-a[1],r=(dx*v[1]-dy*v[0])/det,s=(dy*u[0]-dx*u[1])/det;
    if(r< -1e-8||s< -1e-8||r+s>1.0000001)continue;
    const z=a[2]+r*u[2]+s*v[2],idx=y*size+x;
    if(z<=depth[idx])continue;
    let col=flat||surfaceColor(m,[t.a[0]+r*(t.b[0]-t.a[0])+s*(t.c[0]-t.a[0]),t.a[1]+r*(t.b[1]-t.a[1])+s*(t.c[1]-t.a[1]),t.a[2]+r*(t.b[2]-t.a[2])+s*(t.c[2]-t.a[2])],base,second);
    if(faded)col=ghost;
    const o=4*idx;
    for(let j=0;j<3;j++){
     let c2=faded?col[j]*(.8+.25*diff):gain*col[j]+255*spec+(emi?emi[j]:0);
     if(hl&&!faded)c2=c2*.85+40*(j===0?1:.2);
     c2=Math.min(255,c2);
     rgb[o+j]=blend?Math.round(rgb[o+j]*(1-alpha)+c2*alpha):Math.round(c2);
    }
    if(!blend){depth[idx]=z;pid[idx]=mi*65536+(tri&0xffff);nz[idx]=dot(t.n,[.31,.57,.76])}
   }
  }
 }
 if(opts.edges!==false){
  // outline silhouettes, part borders and creases (depth / part / normal discontinuities)
  const span=Math.hypot(...rep.size)||1,tol=span*.02,ink=dark?[235,238,242]:[30,32,36];
  const out=new Uint8Array(N);
  for(let y=1;y<size-1;y++)for(let x=1;x<size-1;x++){
   const i=y*size+x;if(pid[i]<0&&pid[i-1]<0&&pid[i+1]<0&&pid[i-size]<0&&pid[i+size]<0)continue;
   let e=0;
   for(const j of [i+1,i+size]){
    if((pid[i]<0)!==(pid[j]<0))e=1;
    else if(pid[i]>=0){if((pid[i]>>16)!==(pid[j]>>16)||Math.abs(depth[i]-depth[j])>tol)e=1;else if(Math.abs(nz[i]-nz[j])>.2)e=Math.max(e,.4)}
   }
   out[i]=e*255;
  }
  for(let i=0;i<N;i++)if(out[i]){const k=out[i]/255*.55;for(let j=0;j<3;j++)rgb[4*i+j]=Math.round(rgb[4*i+j]*(1-k)+ink[j]*k)}
 }
 if(opts.axes!==false&&size>=96){
  // little axis gizmo (X red, Y green, Z blue) in the bottom-left corner
  const L=size*.07,o=[size*.09,size*.91];
  [[1,0,0,[214,40,40]],[0,1,0,[40,160,60]],[0,0,1,[40,90,220]]].forEach(([ax,ay,az2,col])=>{
   const d=[ax,ay,az2],ex=o[0]+dot(d,X)*L,ey=o[1]-dot(d,Y)*L,steps=Math.ceil(L*1.5);
   for(let k=0;k<=steps;k++){const px=Math.round(o[0]+(ex-o[0])*k/steps),py=Math.round(o[1]+(ey-o[1])*k/steps);
    for(const [qx,qy] of [[px,py],[px+1,py],[px,py+1]])if(qx>=0&&qy>=0&&qx<size&&qy<size){const i=4*(qy*size+qx);rgb[i]=col[0];rgb[i+1]=col[1];rgb[i+2]=col[2]}}
  });
 }
 return rgb;
}
const SHEET=['iso','front','right','top'];
function renderSheet(model,size,opts){
 // 2×2 contact sheet: iso (top-left), front (top-right), right (bottom-left), top (bottom-right)
 const half=size>>1,out=new Uint8Array(size*size*4);
 SHEET.forEach((a,k)=>{
  const img=render(model,a,half,1,opts),ox=(k%2)*half,oy=(k>>1)*half;
  for(let y=0;y<half;y++)out.set(img.subarray(y*half*4,(y+1)*half*4),((oy+y)*size+ox)*4);
 });
 for(let i=0;i<size;i++)for(const [x,y] of [[half,i],[i,half]]){const o=4*(y*size+x);out[o]=out[o+1]=out[o+2]=opts.dark?70:200}
 return out;
}
const utf=s=>new TextEncoder().encode(s);
function join(...arrays){const out=new Uint8Array(arrays.reduce((n,a)=>n+a.length,0));let i=0;for(const a of arrays){out.set(a,i);i+=a.length}return out}
function int(v,little=false){const a=new Uint8Array(4);new DataView(a.buffer).setUint32(0,v,little);return a}
function base64(bytes){
 let str='';for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(str);
}
let CRC;
function crc32(bytes){
 if(!CRC){CRC=new Int32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;CRC[n]=c}}
 let c=-1;for(const b of bytes)c=CRC[(c^b)&255]^(c>>>8);return ~c>>>0;
}
async function png(model,angle='iso',opts={}){
 const size=Math.round(number(opts.size??320,64,1024));
 const data=angle==='sheet'?renderSheet(model,size,opts):render(model,angle,size,number(opts.zoom??1,0.1,10),opts),rows=new Uint8Array(size*(1+4*size));
 for(let i=0;i<size;i++)rows.set(data.subarray(i*4*size,(i+1)*4*size),i*(4*size+1)+1);
 const stream=new Blob([rows]).stream().pipeThrough(new CompressionStream('deflate'));
 const pixels=new Uint8Array(await new Response(stream).arrayBuffer());
 const chunk=(name,data)=>{const bytes=join(utf(name),data);return join(int(data.length),bytes,int(crc32(bytes)))};
 return join(new Uint8Array([137,80,78,71,13,10,26,10]),chunk('IHDR',join(int(size),int(size),new Uint8Array([8,6,0,0,0]))),chunk('IDAT',pixels),chunk('IEND',new Uint8Array()));
}

/* ---------- export ---------- */
function zip(files){
 // stored (uncompressed) zip, enough for 3MF packages
 const parts=[],central=[];let offset=0;
 for(const [name,data] of files){
  const n=utf(name),crc=crc32(data),h=new Uint8Array(30),d=new DataView(h.buffer);
  d.setUint32(0,0x04034b50,true);d.setUint16(4,20,true);d.setUint32(14,crc,true);d.setUint32(18,data.length,true);d.setUint32(22,data.length,true);d.setUint16(26,n.length,true);
  parts.push(h,n,data);
  const c=new Uint8Array(46),e=new DataView(c.buffer);
  e.setUint32(0,0x02014b50,true);e.setUint16(4,20,true);e.setUint16(6,20,true);e.setUint32(16,crc,true);e.setUint32(20,data.length,true);e.setUint32(24,data.length,true);e.setUint16(28,n.length,true);e.setUint32(42,offset,true);
  central.push(c,n);offset+=30+n.length+data.length;
 }
 const cd=join(...central),end=new Uint8Array(22),v=new DataView(end.buffer);
 v.setUint32(0,0x06054b50,true);v.setUint16(8,files.length,true);v.setUint16(10,files.length,true);v.setUint32(12,cd.length,true);v.setUint32(16,offset,true);
 return join(...parts,cd,end);
}
function indexed(m){
 // shared vertices per mesh (for PLY/3MF)
 const map=new Map(),V=[],F=[];
 const id=p=>{const k=p.map(x=>Math.round(x*1e4)).join(',');let i=map.get(k);if(i===undefined){i=V.length;map.set(k,i);V.push(p)}return i};
 for(const t of m.triangles){const f=[id(t.a),id(t.b),id(t.c)];if(f[0]!==f[1]&&f[1]!==f[2]&&f[0]!==f[2])F.push(f)}
 return {V,F};
}
const FORMATS=['glb','gltf','obj','stl','ply','3mf'];
function exportMesh(model,format){
 const {meshes,report}=model;
 if(format==='obj'){
  const lines=['# Wezzet Model Studio, millimeters, Z up','mtllib model.mtl'];let i=1;
  for(const m of meshes){
   lines.push('o '+m.name.replace(/[^\w.-]/g,'_'),'usemtl '+m.color.slice(1));
   for(const {a,b,c} of m.triangles){
    for(const v of [a,b,c])lines.push('v '+v.map(x=>+x.toFixed(5)).join(' '));
    lines.push('f '+i+' '+(i+1)+' '+(i+2));i+=3;
   }
  }
  return utf(lines.join('\n')+'\n');
 }
 if(format==='stl'){
  const bytes=new Uint8Array(84+50*report.triangles),view=new DataView(bytes.buffer);
  bytes.set(utf('Wezzet Model Studio binary STL, millimeters'));
  view.setUint32(80,report.triangles,true);let offset=84;
  for(const m of meshes)for(const {a,b,c,n} of m.triangles){
   for(const v of [n,a,b,c])for(const x of v){view.setFloat32(offset,x,true);offset+=4}
   offset+=2;
  }
  return bytes;
 }
 if(format==='ply'){
  const idx=meshes.map(indexed),nv=idx.reduce((a,x)=>a+x.V.length,0),nf=idx.reduce((a,x)=>a+x.F.length,0);
  const lines=['ply','format ascii 1.0','comment Wezzet Model Studio, millimeters, Z up','element vertex '+nv,'property float x','property float y','property float z','property uchar red','property uchar green','property uchar blue','element face '+nf,'property list uchar int vertex_indices','end_header'];
  let base=0;const faces=[];
  meshes.forEach((m,k)=>{
   const b=hex(m.color),s=m.pattern?hex(m.color2):b;
   for(const p of idx[k].V)lines.push(p.map(x=>+x.toFixed(5)).join(' ')+' '+surfaceColor(m,p,b,s).map(Math.round).join(' '));
   for(const f of idx[k].F)faces.push('3 '+f.map(x=>x+base).join(' '));
   base+=idx[k].V.length;
  });
  return utf(lines.concat(faces).join('\n')+'\n');
 }
 if(format==='3mf'){
  const esc=s=>s.replace(/[<>&"]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'})[c]);
  const mats=meshes.map(m=>'<base name="'+esc(m.name)+'" displaycolor="'+m.color.toUpperCase()+(m.opacity<1?Math.round(m.opacity*255).toString(16).padStart(2,'0').toUpperCase():'FF')+'"/>').join('');
  const objs=meshes.map((m,k)=>{const {V,F}=indexed(m);return '<object id="'+(k+2)+'" name="'+esc(m.name)+'" type="model" pid="1" pindex="'+k+'"><mesh><vertices>'+V.map(p=>'<vertex x="'+p[0].toFixed(4)+'" y="'+p[1].toFixed(4)+'" z="'+p[2].toFixed(4)+'"/>').join('')+'</vertices><triangles>'+F.map(f=>'<triangle v1="'+f[0]+'" v2="'+f[1]+'" v3="'+f[2]+'"/>').join('')+'</triangles></mesh></object>'}).join('');
  const model3d='<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><metadata name="Application">Wezzet Model Studio</metadata><resources><basematerials id="1">'+mats+'</basematerials>'+objs+'</resources><build>'+meshes.map((m,k)=>'<item objectid="'+(k+2)+'"/>').join('')+'</build></model>';
  return zip([
   ['[Content_Types].xml',utf('<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>')],
   ['_rels/.rels',utf('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>')],
   ['3D/3dmodel.model',utf(model3d)]
  ]);
 }
 check(format==='glb'||format==='gltf','Choose '+FORMATS.join(', '));
 const colored=meshes.map(m=>!!m.pattern),stride=meshes.map((m,k)=>colored[k]?3:2);
 const raw=new Uint8Array(meshes.reduce((a,m,k)=>a+m.triangles.length*3*4*(stride[k]===3?10:6),0)),view=new DataView(raw.buffer);
 const doc={asset:{version:'2.0',generator:'Wezzet Model Studio'},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],materials:[],accessors:[],bufferViews:[],buffers:[{byteLength:raw.length}]};
 let offset=0;
 const linear=x=>x<=.04045?x/12.92:Math.pow((x+.055)/1.055,2.4);
 meshes.forEach((m,i)=>{
  const count=m.triangles.length*3,attrs={};
  const kinds=colored[i]?['POSITION','NORMAL','COLOR_0']:['POSITION','NORMAL'];
  const b=hex(m.color),s=m.pattern?hex(m.color2):b;
  for(const kind of kinds){
   const min=[Infinity,Infinity,Infinity],max=min.map(x=>-x),width=kind==='COLOR_0'?4:3;
   doc.bufferViews.push({buffer:0,byteOffset:offset,byteLength:count*width*4,target:34962});
   for(const t of m.triangles)for(const p of [t.a,t.b,t.c]){
    if(kind==='COLOR_0'){const c=surfaceColor(m,p,b,s);for(const v of [...c.map(x=>linear(x/255)),1]){view.setFloat32(offset,v,true);offset+=4}continue}
    const [x,y,z]=kind==='NORMAL'?t.n:p;
    [x,z,-y].forEach((v,j)=>{
     const f=Math.fround(kind==='NORMAL'?v:v*.001);
     min[j]=Math.min(min[j],f);max[j]=Math.max(max[j],f);
     view.setFloat32(offset,f,true);offset+=4;
    });
   }
   doc.accessors.push({bufferView:doc.bufferViews.length-1,componentType:5126,count,type:width===4?'VEC4':'VEC3',...(kind==='POSITION'?{min,max}:{})});
   attrs[kind]=doc.accessors.length-1;
  }
  const mat={name:m.name,pbrMetallicRoughness:{baseColorFactor:[...(colored[i]?[1,1,1]:b.map(h=>linear(h/255))),m.opacity],metallicFactor:m.metallic,roughnessFactor:m.roughness}};
  if(m.opacity<1)mat.alphaMode='BLEND';
  if(m.emissive)mat.emissiveFactor=hex(m.emissive).map(h=>linear(h/255));
  doc.materials.push(mat);
  doc.meshes.push({primitives:[{attributes:attrs,material:i}]});
  doc.nodes.push({mesh:i,name:m.name});doc.scenes[0].nodes.push(i);
 });
 if(format==='gltf'){doc.buffers[0].uri='data:application/octet-stream;base64,'+base64(raw);return utf(JSON.stringify(doc))}
 const json=utf(JSON.stringify(doc)),padded=join(json,new Uint8Array((4-json.length%4)%4).fill(32));
 return join(utf('glTF'),int(2,true),int(28+padded.length+raw.length,true),int(padded.length,true),utf('JSON'),padded,int(raw.length,true),int(0x004e4942,true),raw);
}

/* ---------- import (STL, OBJ, PLY, glTF/GLB) -> mesh node ---------- */
function importMesh(bytes,format,opts={}){
 check(bytes&&bytes.length&&bytes.length<=8e6,'Import 1 byte to 8 MB');
 const text=()=>new TextDecoder().decode(bytes);
 format=String(format||'').toLowerCase().replace(/^\./,'');
 if(!format){const head=new TextDecoder().decode(bytes.subarray(0,5));format=head==='glTF'?'glb':head.startsWith('solid')?'stl':head.startsWith('ply')?'ply':head.trim().startsWith('{')?'gltf':bytes.length>=84&&new DataView(bytes.buffer,bytes.byteOffset).getUint32(80,true)*50+84===bytes.length?'stl':'obj'}
 let V=[],F=[];
 if(format==='stl'){
  const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const n=bytes.length>=84?dv.getUint32(80,true):0;
  if(bytes.length===84+50*n){for(let i=0;i<n;i++){const o=84+50*i+12,f=[];for(let k=0;k<3;k++){f.push(V.length);V.push([dv.getFloat32(o+12*k,true),dv.getFloat32(o+12*k+4,true),dv.getFloat32(o+12*k+8,true)])}F.push(f)}}
  else{const t=text(),re=/vertex\s+(\S+)\s+(\S+)\s+(\S+)/g;let m,f=[];while((m=re.exec(t))){f.push(V.length);V.push([+m[1],+m[2],+m[3]]);if(f.length===3){F.push(f);f=[]}}}
 }else if(format==='obj'){
  for(const line of text().split('\n')){
   const p=line.trim().split(/\s+/);
   if(p[0]==='v')V.push([+p[1],+p[2],+p[3]]);
   else if(p[0]==='f'){const idx=p.slice(1).map(x=>{const i=parseInt(x,10);return i<0?V.length+i:i-1});for(let k=1;k+1<idx.length;k++)F.push([idx[0],idx[k],idx[k+1]])}
  }
 }else if(format==='ply'){
  const t=text();check(/format ascii/.test(t),'Only ASCII PLY is supported');
  const nv=+(t.match(/element vertex (\d+)/)||[])[1],nf=+(t.match(/element face (\d+)/)||[])[1];
  const body=t.slice(t.indexOf('end_header')+10).trim().split('\n');
  for(let i=0;i<nv;i++){const p=body[i].trim().split(/\s+/).map(Number);V.push(p.slice(0,3))}
  for(let i=0;i<nf;i++){const p=body[nv+i].trim().split(/\s+/).map(Number);for(let k=2;k<p[0];k++)F.push([p[1],p[k],p[k+1]])}
 }else if(format==='glb'||format==='gltf'){
  let doc,bin=null;
  if(format==='glb'){
   const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);check(dv.getUint32(0,true)===0x46546c67,'Not a GLB file');
   let o=12;while(o<bytes.length){const len=dv.getUint32(o,true),type=dv.getUint32(o+4,true),chunk=bytes.subarray(o+8,o+8+len);if(type===0x4e4f534a)doc=JSON.parse(new TextDecoder().decode(chunk));else if(type===0x004e4942)bin=chunk;o+=8+len}
  }else doc=JSON.parse(text());
  const buffers=(doc.buffers||[]).map((b,i)=>{if(b.uri===undefined)return bin;check(/^data:/.test(b.uri),'glTF buffers must be embedded (data: URI or GLB)');const s=atob(b.uri.split(',')[1]);const a=new Uint8Array(s.length);for(let k=0;k<s.length;k++)a[k]=s.charCodeAt(k);return a});
  const read=(ai)=>{const a=doc.accessors[ai],bv=doc.bufferViews[a.bufferView],buf=buffers[bv.buffer],comps={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type],size={5126:4,5125:4,5123:2,5121:1}[a.componentType];
   const stride=bv.byteStride||comps*size,dv=new DataView(buf.buffer,buf.byteOffset+(bv.byteOffset||0)+(a.byteOffset||0)),out=[];
   for(let i=0;i<a.count;i++){const row=[];for(let c=0;c<comps;c++){const o=i*stride+c*size;row.push(a.componentType===5126?dv.getFloat32(o,true):a.componentType===5125?dv.getUint32(o,true):a.componentType===5123?dv.getUint16(o,true):dv.getUint8(o))}out.push(row)}return out};
  const matOf=nd=>{
   if(nd.matrix)return nd.matrix;
   const [tx,ty,tz]=nd.translation||[0,0,0],[qx,qy,qz,qw]=nd.rotation||[0,0,0,1],[sx,sy,sz]=nd.scale||[1,1,1];
   return [(1-2*(qy*qy+qz*qz))*sx,2*(qx*qy+qz*qw)*sx,2*(qx*qz-qy*qw)*sx,0,2*(qx*qy-qz*qw)*sy,(1-2*(qx*qx+qz*qz))*sy,2*(qy*qz+qx*qw)*sy,0,2*(qx*qz+qy*qw)*sz,2*(qy*qz-qx*qw)*sz,(1-2*(qx*qx+qy*qy))*sz,0,tx,ty,tz,1];
  };
  const mm=(a,b)=>{const o=new Array(16).fill(0);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o};
  const visit=(ni,parent)=>{
   const nd=doc.nodes[ni],m=mm(parent,matOf(nd));
   if(nd.mesh!==undefined)for(const pr of doc.meshes[nd.mesh].primitives){
    if(pr.mode!==undefined&&pr.mode!==4)continue;
    const pos=read(pr.attributes.POSITION),base=V.length;
    for(const [x,y,z] of pos)V.push([m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]]);
    const ind=pr.indices!==undefined?read(pr.indices).map(r=>r[0]):pos.map((_,i)=>i);
    for(let i=0;i+2<ind.length;i+=3)F.push([base+ind[i],base+ind[i+1],base+ind[i+2]]);
   }
   for(const c of nd.children||[])visit(c,m);
  };
  const roots=doc.scenes?doc.scenes[doc.scene||0].nodes:(doc.nodes||[]).map((_,i)=>i);
  for(const r of roots)visit(r,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
  V=V.map(([x,y,z])=>[x*1000,-z*1000,y*1000]); // glTF meters, Y up -> mm, Z up
 }else throw Error('Import stl, obj, ply, glb or gltf');
 check(V.length&&F.length,'No triangles found');
 for(const p of V)for(const x of p)check(Number.isFinite(x),'Bad coordinate');
 if(opts.yup)V=V.map(([x,y,z])=>[x,-z,y]);
 const k=number(opts.scale??1,1e-6,1e6);if(k!==1)V=V.map(p=>mul(p,k));
 const sourceFaces=F.length;
 const maxFaces=number(opts.maxFaces??1500,12,8000)|0;
 // weld + vertex-clustering decimation until the face budget fits
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(const p of V)for(let i=0;i<3;i++){if(p[i]<lo[i])lo[i]=p[i];if(p[i]>hi[i])hi[i]=p[i]}
 const diag=Math.hypot(...sub(hi,lo))||1;
 let cell=diag*1e-6,out;
 for(let it=0;it<40;it++){
  const map=new Map(),NV=[],sums=[],NF=[],seen=new Set();
  const id=p=>{const key=p.map((x,i)=>Math.floor((x-lo[i])/cell)).join(',');let i=map.get(key);if(i===undefined){i=NV.length;map.set(key,i);NV.push([0,0,0]);sums.push(0)}NV[i]=add(NV[i],p);sums[i]++;return i};
  const ids=V.map(id);
  for(const f of F){const a=ids[f[0]],b=ids[f[1]],c=ids[f[2]];if(a===b||b===c||a===c)continue;const key=[a,b,c].sort((x,y)=>x-y).join(',');if(seen.has(key))continue;seen.add(key);NF.push([a,b,c])}
  out={V:NV.map((p,i)=>p.map(x=>+(x/sums[i]).toFixed(3))),F:NF};
  if(NF.length<=maxFaces)break;
  cell=cell<diag*1e-3?diag/256:cell*1.35;
 }
 check(out.F.length>=4,'Model collapsed while simplifying; raise maxFaces');
 // drop unused vertices
 const used=new Map(),VV=[];for(const f of out.F)for(let j=0;j<3;j++){if(!used.has(f[j])){used.set(f[j],VV.length);VV.push(out.V[f[j]])}f[j]=used.get(f[j])}
 return {node:{type:'mesh',vertices:VV.flat(),faces:out.F.flat()},stats:{sourceFaces,faces:out.F.length,vertices:VV.length,simplified:out.F.length<sourceFaces}};
}
return {sample,examples,types:TYPES,patterns:PATTERNS,formats:FORMATS,limits:LIMITS,edit,build,render,renderSheet,png,angles,exportMesh,importMesh,measure,between,overlaps,findParts,base64};
})();
