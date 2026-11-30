import test from 'node:test';
import assert from 'node:assert/strict';
import { previewMeshes, springStep } from '../dist/three.js';

function topArea(mesh) {
  const p = mesh.position, n = mesh.normal, index = mesh.index ?? Array.from({length:p.length / 3}, (_,i)=>i);
  let area = 0;
  for(let i=0;i<index.length;i+=3) {
    const [a,b,c] = [index[i],index[i+1],index[i+2]];
    if([a,b,c].some(x=>n[3*x+2]<.99)) continue;
    area += Math.abs((p[3*b]-p[3*a])*(p[3*c+1]-p[3*a+1])-(p[3*b+1]-p[3*a+1])*(p[3*c]-p[3*a]))/2;
  }
  return area;
}
test('SVGLoader works without a browser and preserves cut holes and engraved counters', () => {
  const path='M0 0H20V10H0Z M8 3V7H12V3Z';
  const meshes=previewMeshes({path,thickness:3,engraving:['M1 1H6V6H1Z M2 2V5H5V2Z']});
  assert.equal(meshes.length,2);
  assert.equal(topArea(meshes[0]),184);
  assert.equal(topArea(meshes[1]),16);
  assert.equal(meshes[1].engraved,true);
  for(const mesh of meshes) {
    assert(mesh.position.every(Number.isFinite));
    for(let i=0;i<mesh.position.length/3;i++) {
      assert.equal(mesh.uv[2*i],mesh.position[3*i]);
      assert.equal(mesh.uv[2*i+1],Math.abs(mesh.normal[3*i+2])<.5?mesh.position[3*i+2]:mesh.position[3*i+1]);
    }
  }
});
test('preview accepts only path data, never HTML, external images or invalid thickness', () => {
  for(const path of ['', 'M0 0NaN', '\"/><image href=\"https://example.org\"/>']) assert.throws(()=>previewMeshes({path,thickness:3}));
  for(const thickness of [NaN,Infinity,0,-1]) assert.throws(()=>previewMeshes({path:'M0 0H10V10Z',thickness}));
});
test('consumers can reduce display tessellation while preserving holes, bounds and the historical default',()=>{
 const outline={path:'M10 0A10 10 0 1 1 9.999 0Z M10 4A6 6 0 1 0 10.001 4Z',thickness:3};
 const original=previewMeshes(outline)[0],fast=previewMeshes({...outline,curveSegments:24})[0];
 assert(fast.position.length<original.position.length/2);
 assert(Math.abs(topArea(fast)-Math.PI*(100-36))<1);
 for(const mesh of [original,fast]){const x=[],y=[];for(let i=0;i<mesh.position.length;i+=3){x.push(mesh.position[i]);y.push(mesh.position[i+1]);}assert(Math.abs(Math.min(...x))<.01);assert(Math.abs(Math.max(...x)-20)<.01);assert(Math.abs(Math.min(...y))<.01);assert(Math.abs(Math.max(...y)-20)<.01);}
 for(const curveSegments of [0,3,97,NaN,24.5])assert.throws(()=>previewMeshes({...outline,curveSegments}));
});
test('the display spring overshoots once and settles without depending on frame rate', () => {
  const run=step=>{let value=.1,velocity=0,min=0;for(let time=0;time<.8;time+=step){({value,velocity}=springStep(value,velocity,0,step));min=Math.min(min,value);}return {value,velocity,min};};
  for(const result of [run(1/60),run(1/120)]) {
    assert(result.min<0,'one small overshoot'); assert(Math.abs(result.value)<.001); assert(Math.abs(result.velocity)<.005);
  }
});

test('world assemblies fit all bounding corners in wide and narrow viewports',async()=>{
 const {assemblyFrame}=await import('../dist/three.js');const {Box3,Vector3,PerspectiveCamera}=await import('three');
 for(const aspect of [.5,1,2.5])for(const bounds of [new Box3(new Vector3(-120,-90,-35),new Vector3(120,90,35)),new Box3(new Vector3(0,0,0),new Vector3(300,200,260))]){
  const up=new Vector3(0,0,1),f=assemblyFrame(bounds,aspect,35,up,new Vector3(.7,-1,1.1));
  const camera=new PerspectiveCamera(35,aspect,.01,f.distance*40);camera.up.copy(up);camera.position.copy(f.center).addScaledVector(f.direction,f.distance);camera.lookAt(f.center);camera.updateMatrixWorld();
  for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){const p=new Vector3(x,y,z).project(camera);assert(Math.abs(p.x)<1&&Math.abs(p.y)<1&&p.z<1);}
 }
 assert.throws(()=>assemblyFrame(new Box3(),1,35,new Vector3(0,0,1),new Vector3(0,0,1)));
});
test('owned preview geometry retains holes, indices, groups and physical millimetre coordinates',async()=>{
 const {geometryFromPreview}=await import('../dist/three.js');const data=previewMeshes({path:'M0 0H20V10H0Z M8 3V7H12V3Z',thickness:3})[0],geometry=geometryFromPreview(data);
 assert.deepEqual(geometry.groups,data.groups);assert.deepEqual(geometry.getAttribute('position').array,data.position);geometry.computeBoundingBox();assert.deepEqual(geometry.boundingBox.min.toArray(),[0,0,-1.5]);assert.deepEqual(geometry.boundingBox.max.toArray(),[20,10,1.5]);geometry.dispose();
});

test('display extensions release replaced tools, restore navigation and cannot dispose their successor', async () => {
  const {PreviewStage}=await import('../dist/three.js');
  const {Scene,PerspectiveCamera,Group,Vector3}=await import('three');
  const camera=new PerspectiveCamera(),target=new Vector3(),canvas={style:{}},calls=[];
  const stage=Object.assign(Object.create(PreviewStage.prototype),{
    disposed:false,active:true,navigationEnabled:true,motionEnabled:true, pointerUp(){}, reportZoom(){},
    scene:new Scene(),camera,rig:new Group(),renderer:{domElement:canvas,getPixelRatio:()=>2},
    controls:{target,enableDamping:true,enabled:true,update(){},disconnect(){calls.push('disconnect');},connect(){calls.push('connect');}},
    host:{getBoundingClientRect:()=>({width:320,height:200})},
  });
  let firstContext;
  const removeFirst=stage.installExtension(context=>{firstContext=context;return {resize:(...size)=>calls.push(size),dispose:()=>calls.push('first')};});
  assert.deepEqual(calls,[[320,200,2]]);
  firstContext.navigation.setEnabled(false);assert.equal(stage.controls.enabled,false);
  firstContext.navigation.setPanEnabled(false);firstContext.navigation.setMotionEnabled(false);
  const targetCopy=firstContext.navigation.target();targetCopy.set(9,9,9);assert.deepEqual(target.toArray(),[0,0,0]);
  camera.position.set(1,2,3);firstContext.navigation.focus(new Vector3(4,5,6));
  assert.deepEqual(camera.position.toArray(),[5,7,9]);assert.deepEqual(target.toArray(),[4,5,6]);
  const removeSecond=stage.installExtension(()=>({dispose:()=>calls.push('second')}));
  assert.equal(stage.controls.enabled,true);assert.equal(stage.controls.enablePan,true);assert.equal(stage.motionEnabled,true);
  removeFirst();assert.equal(calls.filter(x=>x==='first').length,1);assert(!calls.includes('second'));
  removeSecond();removeSecond();assert.equal(calls.filter(x=>x==='second').length,1);
  stage.disposed=true;assert.throws(()=>stage.installExtension(()=>({dispose(){}})),/disposed/);
});

test('photographic maps retain physical scale, separate colour/data spaces and release cached textures including failed loads', async () => {
 const {createServer}=await import('vite');
 const {Texture,SRGBColorSpace,NoColorSpace}=await import('three');
 const server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
 try {
  const {PreviewMaterialLibrary,plywoodEdgeTexture,materialSurfaces}=await import('../dist/three.js');
  assert.deepEqual(Object.keys(materialSurfaces),['pine','walnut']);
  const edge=plywoodEdgeTexture();
  assert.equal(edge.image.width,1);assert.equal(edge.image.height,8);assert.equal(edge.colorSpace,SRGBColorSpace);
  assert.notDeepEqual(Array.from(edge.image.data.slice(0,4)),Array.from(edge.image.data.slice(12,16)));edge.dispose();
  const requests=[],disposed=[];
  const loader={load(url,onLoad,_progress,onError){const texture=new Texture();texture.addEventListener('dispose',()=>disposed.push(texture));requests.push({url,onLoad,onError});return texture;}};
  const library=new PreviewMaterialLibrary(16,loader),pine=library.get('pine');
  assert.equal(library.get('pine'),pine);assert.equal(requests.length,3);
  assert.equal(pine.color.colorSpace,SRGBColorSpace);
  assert.equal(pine.normal.colorSpace,NoColorSpace);assert.equal(pine.roughness.colorSpace,NoColorSpace);
  for(const texture of [pine.color,pine.normal,pine.roughness]){
   assert.equal(texture.repeat.x,1/90);assert.equal(texture.repeat.y,1/90);
   assert.equal(texture.offset.x,.15);assert.equal(texture.offset.y,.2);assert.equal(texture.anisotropy,16);
  }
  requests.forEach(request=>request.onLoad());assert.equal(await pine.ready,true);
  const walnut=library.get('walnut');assert.notEqual(walnut,pine);assert.equal(requests.length,6);
  requests[3].onError();requests[4].onLoad();requests[5].onLoad();assert.equal(await walnut.ready,false);
  library.dispose();assert.equal(new Set(disposed).size,6);
  library.dispose();assert.equal(disposed.length,6);
 } finally {await server.close();}
});

test('content replacement rebases zoom and clipping while preserving even an out-of-range camera pose',async()=>{
 const {PreviewStage}=await import('../dist/three.js');
 const {PerspectiveCamera,Group,Vector3,MeshPhysicalMaterial}=await import('three');
 const camera=new PerspectiveCamera(35,1,.01,10000);camera.position.set(30,20,200);
 const target=new Vector3(3,4,5),limits=[];
 const stage=Object.assign(Object.create(PreviewStage.prototype),{
  camera,face:new MeshPhysicalMaterial(),edge:new MeshPhysicalMaterial(),controls:{target,minDistance:1,maxDistance:9999},content:new Group(),overlay:new Group(),
  ready:true,viewport:'600:600',rebuilds:0,framingCenter:new Vector3(),options:{},lastPercent:0,
  clear(){this.content.clear();},invalidate(){},reportZoom(){},publishDiagnostics(){},onZoom(){},onLimits:x=>limits.push(x),
 });
 const pose=camera.position.clone(),pan=target.clone();
 stage.setContent([],{width:40,height:50,thickness:3});const first=stage.fitDistance,far=camera.far;
 stage.setContent([],{width:160,height:200,thickness:3});
 assert(stage.fitDistance>first*3.9);assert(camera.far>far*3.9);
 assert(camera.position.equals(pose));assert(target.equals(pan));assert(limits.length===2);
 // Tiny replacement must not make OrbitControls clamp the existing camera on its next update.
 stage.setContent([],{width:2,height:3,thickness:1});
 const distance=camera.position.distanceTo(target);
 assert(stage.controls.minDistance<=distance&&stage.controls.maxDistance>=distance);
 assert(camera.far>camera.position.length());assert(camera.position.equals(pose));assert(target.equals(pan));
 const expanded=stage.controls.maxDistance;stage.updateBounds();assert(stage.controls.maxDistance<expanded);
});

test('acrylic uses physical optics, no wood maps, and restores wood/solid without stale maps',async()=>{
 const THREE=await import('three'),{PreviewStage}=await import('../dist/three.js');let finishWood,loads=0,frames=0;
 const woodMap=new THREE.Texture(),environment=new THREE.Texture(),stage={disposed:false,appearanceRevision:0,dimensions:{thickness:4},environment:{texture:environment},face:new THREE.MeshPhysicalMaterial(),edge:new THREE.MeshPhysicalMaterial(),edgeTexture:new THREE.Texture(),materialLibrary:{get(){loads++;return{ready:new Promise(r=>finishWood=r),color:woodMap,normal:new THREE.Texture(),roughness:new THREE.Texture()};}},invalidate(){frames++;}};
 const set=value=>PreviewStage.prototype.setAppearance.call(stage,{material:value,color:'#224466'});
 set('pine');set('acrylic');finishWood(true);await Promise.resolve();
 assert.equal(loads,1);assert.equal(stage.face.transmission,.86);assert.equal(stage.face.ior,1.49);assert.equal(stage.face.thickness,4);assert.equal(stage.face.map,null);assert.equal(stage.face.normalMap,null);assert.equal(stage.edge.map,null);assert.equal(stage.face.clearcoat,1);
 set('pine');set('gold-mirror-acrylic');finishWood(true);await Promise.resolve();
 assert.equal(stage.face.metalness,1);assert.equal(stage.face.transmission,0);assert.equal(stage.face.color.getHexString(),'efc664');assert(stage.face.roughness<.12);assert.equal(stage.face.map,null);assert.equal(stage.edge.map,null);
 assert.equal(stage.face.envMap,environment);assert(stage.face.envMapIntensity>1);
 assert.equal(stage.edge.metalness,0);assert(stage.edge.transmission>0);assert.equal(stage.edge.thickness,4);
 set('acrylic');assert.equal(stage.face.metalness,0);assert.equal(stage.face.envMap,null);assert.equal(stage.face.transmission,.86);assert.equal(stage.edge.transmission,.86);
 set('solid');assert.equal(stage.face.transmission,0);assert.equal(stage.face.clearcoat,0);assert.equal(stage.face.thickness,0);assert.equal(stage.face.color.getHexString(),'224466');assert.equal(stage.face.roughness,.45);
 set('pine');finishWood(true);await Promise.resolve();assert.equal(stage.face.transmission,0);assert.equal(stage.face.map,woodMap);assert.equal(stage.edge.map,stage.edgeTexture);assert(frames>0);
 for(const resource of [stage.face,stage.edge,stage.edgeTexture,woodMap,environment])resource.dispose();
});

test('flat SVG artwork preserves counters, physical strokes and filled transforms without adding relief',async()=>{
 const{previewSvgArtwork}=await import('../dist/three.js');
 const make=content=>previewSvgArtwork('<svg xmlns="http://www.w3.org/2000/svg">'+content+'</svg>',{curveSegments:16});
 const counter=make('<path d="M0 0H10V10H0Z M2 2V6H6V2Z" fill="black"/>');
 assert.equal(topArea(counter),84);assert(counter.position.every(Number.isFinite));
 assert([...counter.position].filter((_,i)=>i%3===2).every(v=>v===0),'engraving is flat');
 const filled=make('<g transform="translate(10 20) scale(2)"><path d="M0 0H5V3H0Z" fill="black"/></g>');
 assert.equal(topArea(filled),60);assert.equal(Math.min(...filled.position.filter((_,i)=>i%3===0)),10);
 const stroke=make('<g transform="translate(10 20) scale(2)"><path d="M0 0H5" fill="none" stroke="black" stroke-width="0.2"/></g>');
 const ys=stroke.position.filter((_,i)=>i%3===1);assert(Math.abs(Math.min(...ys)-19.8)<1e-5);assert(Math.abs(Math.max(...ys)-20.2)<1e-5);
 assert.equal(make(''),null);assert.equal(make('<path d="M0 0H1V1Z" fill="none"/>'),null);
 for(const attribute of ['opacity="0"','opacity="0.5"','visibility="hidden"','visibility="collapse"','display="none"','style="opacity:0"','fill-opacity="0"']){assert.throws(()=>make('<path d="M0 0H10V10H0Z" '+attribute+'/>'),/opaque and visible/);assert.throws(()=>make('<g '+attribute+'><path d="M0 0H10V10H0Z"/></g>'),/opaque and visible/);}
 assert.throws(()=>previewSvgArtwork('<!DOCTYPE svg [<!ENTITY x "abc">]><svg/>'),/Invalid/);
 assert.throws(()=>make('<image href="https://example.test/ignored.png"/>'),/paths only/);
 assert.throws(()=>previewSvgArtwork('<svg/>',{curveSegments:1}),/curve segments/);
});

test('self-crossing Montserrat Light contours preserve SVG nonzero fill before triangulation',async()=>{
 const{readFileSync}=await import('node:fs');const{SVGLoader}=await import('three/addons/loaders/SVGLoader.js');const{previewSvgArtwork}=await import('../dist/three.js');
 const svg=readFileSync(new URL('./fixtures/montserrat-light-B.svg',import.meta.url),'utf8'),contours=new SVGLoader().parse(svg).paths[0].subPaths.map(path=>path.getPoints(16)),mesh=previewSvgArtwork(svg,{curveSegments:16});
 const cross=(a,b,p)=>(b.x-a.x)*(p.y-a.y)-(p.x-a.x)*(b.y-a.y);
 function insideSvg(p){let winding=0;for(const points of contours)for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];if(a.y<=p.y){if(b.y>p.y&&cross(a,b,p)>0)winding++;}else if(b.y<=p.y&&cross(a,b,p)<0)winding--;}return winding!==0;}
 function insideMesh(p){const a=mesh.position;for(let i=0;i<a.length;i+=9){const x={x:a[i],y:a[i+1]},y={x:a[i+3],y:a[i+4]},z={x:a[i+6],y:a[i+7]},s=[cross(x,y,p),cross(y,z,p),cross(z,x,p)];if(s.every(v=>v>=-1e-8)||s.every(v=>v<=1e-8))return true;}return false;}
 let holes=0,filled=0;for(let row=0;row<45;row++)for(let col=0;col<45;col++){const p={x:4.97+(col+.371)*4.58/45,y:4.39+(row+.619)*5.62/45},expected=insideSvg(p);assert.equal(insideMesh(p),expected,JSON.stringify(p));if(expected)filled++;else holes++;}assert(filled>100&&holes>100);
 assert(topArea(mesh)>7.9&&topArea(mesh)<7.91,'normalize actual nonzero region, not the signed contour-area sum');
});
