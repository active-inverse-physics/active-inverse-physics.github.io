// Two synchronized orthographic views share one GPU context, light rig and
// contact pass. Fit the whole stroke, not just the pose under the pointer.
import * as T from './three.min.js?v=2';
import {studio,buildPart,materials} from './studio.js';
import {contactPass} from './contact.js';
import {appliance} from './study-appliances.js';
import {fixture} from './study-fixtures.js';
import {machine} from './study-machines.js';
import devices from './study-devices.js';
import gallery from './models.js?v=2';

const rad=Math.PI/180;
function geometry(id,version) {
  if (['fridge','dishwasher','window'].includes(id)) return fixture(id,version);
  if (['drawer','microwave','toaster','oven'].includes(id)) return appliance(id,version);
  if (id==='bolt') return {...gallery[391],view:[-26,24]};
  return devices[id] || machine(id);
}

function cables(parts,material) {
  // Test object 241 has equal pulleys. Both ends of each cable move with
  // their attachment, unlike the static visualization geoms in the XML.
  return [[-.081,1,.00702],[.1026,2,.01944]].map(([x,link,dy])=>{
    const node=new T.Mesh(new T.CylinderGeometry(.00135,.00135,1,12).rotateX(Math.PI/2),material('24282d'));
    node.position.set(x,.02592,0);
    return {node,pose(){
      const z=parts[link].node.position.z+dy;
      node.position.z=(.1944+z)*.5;
      node.scale.z=.1944-z;
    }};
  });
}

function drawing(spec,material) {
  const {id,version,values,unit}=spec;
  const model=geometry(id,version), root=new T.Group();
  const parts=model.parts.map(p=>buildPart(p,material));
  if(id==='lift')parts.push(...cables(parts,material));
  parts.forEach(p=>root.add(p.node));
  const q=values.map(x=>x*(unit==='°'?rad:.001));
  // Reproduce incorrect predicted motion as well as successful fits. At R0
  // the handle is predicted to translate, though the real joint rotates.
  function set(v) {
    const slide=unit!=='°' && model.parts[1].rotate;
    if(id==='lift'&&version==='early')v=-v;
    parts.forEach((p,i)=>p.pose(slide?0:(model.parts[i]?.map?.(v)??v)));
    if(slide)parts[1].node.position.x+=v;
  }
  const path=q.map(v=>{
    set(v);
    const node=parts[1].node;
    node.updateMatrix();
    return new T.Vector3(...model.handle).applyMatrix4(node.matrix);
  });
  const max=Math.max(...q), bounds=new T.Box3(), cloud=[];
  // Sample the skin, including extreme vertices, once per moving link.
  const surfaces=[];
  for(const {node} of parts) {
    const points=[];
    node.traverse(mesh=>{
      if(!mesh.isMesh)return;
      const pos=mesh.geometry.attributes.position;
      const low=[Infinity,Infinity,Infinity],high=low.map(x=>-x),ends=[];
      for(let i=0;i<pos.count;i+=Math.max(1,Math.floor(pos.count/1200))) {
        for(let k=0;k<3;k++) {
          const v=pos.getComponent(i,k);
          if(v<low[k]){low[k]=v;ends[k]=i}
          if(v>high[k]){high[k]=v;ends[k+3]=i}
        }
      }
      for(let i=0;i<pos.count;i+=Math.ceil(pos.count/80))ends.push(i);
      for(const i of ends)points.push(new T.Vector3().fromBufferAttribute(pos,i));
    });
    surfaces.push(points);
  }
  for(let n=0;n<=8;n++) {
    set(max*n/8);
    root.updateMatrixWorld(true);
    parts.forEach(({node},i)=>{
      if(n&&!i)return;
      for(const point of surfaces[i]){
        const p=point.clone().applyMatrix4(node.matrixWorld);
        bounds.expandByPoint(p);cloud.push(p);
      }
    });
  }
  const body=new T.Box3().setFromObject(parts[0].node);
  return {root,bounds,body,cloud,path,note:model.note,view:model.view,pose:i=>set(q[i])};
}

export function makeStudyView(redraw,onLoss) {
  const gpu=document.createElement('canvas');
  gpu.addEventListener('webglcontextlost',onLoss);
  const renderer=new T.WebGLRenderer({canvas:gpu,alpha:true,premultipliedAlpha:false});
  const scene=new T.Scene(), room=studio(scene,renderer), render=contactPass(renderer);
  const camera=new T.OrthographicCamera(-1,1,1,-1,.02,40);
  camera.up.set(0,0,1);
  const material=materials(redraw);
  let views=[],yaw=0,pitch=0,width,height,paths,ratio,fit;
  function load(specs,keepView=false) {
    const previous=views;
    views=specs.map(spec=>{
      const key=spec.id+'-'+spec.version;
      const saved=previous.find(v=>v.key===key && v.values===spec.values);
      return saved||{...drawing(spec,material),key,values:spec.values};
    });
    for(const v of previous)if(!views.includes(v))v.root.traverse(m=>m.geometry?.dispose());
    if(!keepView)reset();
    fit=false;
  }
  function orbit(dx,dy) {
    yaw-=dx*.5;
    pitch=Math.min(80,Math.max(8,pitch+dy*.4));
    fit=false;
  }
  function reset(){[yaw,pitch]=views[0].view;fit=false}
  function frame(w,h,dpr) {
    if(fit && w===width && h===height && dpr===ratio)return;
    width=w;height=h;ratio=dpr;
    const a=yaw*rad,b=pitch*rad;
    const eye=new T.Vector3(Math.sin(a)*Math.cos(b),-Math.cos(a)*Math.cos(b),Math.sin(b));
    const right=new T.Vector3(Math.cos(a),Math.sin(a),0);
    const up=new T.Vector3().crossVectors(eye,right);
    let left=Infinity,rightEdge=-Infinity,bottom=Infinity,top=-Infinity;
    // Both images use exactly the same metres per pixel, even in Scale.
    for(const v of views)for(const p of v.cloud) {
      const x=p.dot(right), y=p.dot(up);
      left=Math.min(left,x);rightEdge=Math.max(rightEdge,x);
      bottom=Math.min(bottom,y);top=Math.max(top,y);
    }
    const span=Math.max((rightEdge-left)*h/w,top-bottom)/.85;
    const at=right.multiplyScalar((left+rightEdge)/2).addScaledVector(up,(bottom+top)/2);
    camera.position.copy(eye).multiplyScalar(5).add(at);
    camera.lookAt(at);
    camera.left=-span*w/(2*h);camera.right=-camera.left;
    camera.top=span/2;camera.bottom=-span/2;
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    const pixelRatio=Math.min(2,dpr,Math.sqrt(650000/(w*h)));
    if(renderer.getPixelRatio()!==pixelRatio)renderer.setPixelRatio(pixelRatio);
    renderer.setSize(w,h,false);
    paths=views.map(v=>v.path.map(point=>{
      const p=point.clone().project(camera);
      return [(p.x+1)*w/2,(1-p.y)*h/2];
    }));
    fit=true;
  }
  function draw(targets,index,w,h,dpr=window.devicePixelRatio) {
    frame(w,h,dpr);
    views.forEach((v,i)=>{
      v.pose(index);
      scene.add(v.root);
      room.frame(v.bounds,v.body);
      render(scene,camera);
      scene.remove(v.root);
      const dest=targets[i];
      if(dest.width!==gpu.width||dest.height!==gpu.height){dest.width=gpu.width;dest.height=gpu.height}
      const ctx=dest.getContext('2d');
      ctx.globalCompositeOperation='copy';
      ctx.drawImage(gpu,0,0);
    });
    return paths;
  }
  return {load,draw,orbit,reset,note:()=>views[1]?.note};
}
