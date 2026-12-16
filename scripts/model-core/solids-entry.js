// Entry for the WzSolids bundle (@jscad/modeling 2.12.6, MIT). Built by scripts/build-model-core.mjs.
const m=require('@jscad/modeling');
const {primitives:p,booleans:b,extrusions:x,hulls:h,transforms:t,modifiers:mo,geometries:g,expansions:ex,text:tx,maths,measurements:me}=m;
module.exports={
 cuboid:p.cuboid,roundedCuboid:p.roundedCuboid,sphere:p.sphere,geodesicSphere:p.geodesicSphere,ellipsoid:p.ellipsoid,
 cylinder:p.cylinder,cylinderElliptic:p.cylinderElliptic,roundedCylinder:p.roundedCylinder,torus:p.torus,polyhedron:p.polyhedron,
 polygon:p.polygon,circle:p.circle,rectangle:p.rectangle,
 union:b.union,subtract:b.subtract,intersect:b.intersect,
 extrudeLinear:x.extrudeLinear,extrudeRotate:x.extrudeRotate,extrudeFromSlices:x.extrudeFromSlices,slice:x.slice,
 hull:h.hull,hullChain:h.hullChain,
 translate:t.translate,rotate:t.rotate,scale:t.scale,mirror:t.mirror,transform:t.transform,
 generalize:mo.generalize,retessellate:mo.retessellate,
 geom2:g.geom2,geom3:g.geom3,poly3:g.poly3,path2:g.path2,
 expand:ex.expand,offset:ex.offset,
 vectorText:tx.vectorText,mat4:maths.mat4,
 toPolygons:g.geom3.toPolygons,
 measureBoundingBox:me.measureBoundingBox,measureVolume:me.measureVolume
};
