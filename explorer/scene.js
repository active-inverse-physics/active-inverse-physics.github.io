import * as T from './three.min.js?v=2';
import mechanisms from './models.js?v=2';
import household from './additions.js';
import motion from './motion.js?v=3';
import {studio,materials,buildPart} from './studio.js';
import {contactPass} from './contact.js';
import {loadArm,mountHeight} from './arm/arm.js';

const models={...household,...mechanisms};
const rad=Math.PI/180, clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));
// Object azimuth and elevation, initial joint position, then arm view.
const views={
  drawer:[31,22,235,42,15], tilt:[29,27,35,42,15],
  microwave:[24,19,34,21,17], oven:[25,24,39,36,19],
  toaster:[35,32,17,33,21], fryer:[31,22,69,36,19],
  128:[40,24,40,35,20], 225:[-22,17,25,-47,19],
  269:[24,43,28,34,27], 294:[27,19,10,36,18],
  391:[23,25,14,26,17], 130:[22,32,30,21,17]
};

export function makeScene(canvas) {
  const renderer=new T.WebGLRenderer({canvas,alpha:true,premultipliedAlpha:false});
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,-1,.02,12);
  camera.up.set(0,0,1);
  const room=studio(scene,renderer), render=contactPass(renderer);
  // All object geometry, pivots, cables and prismatic movement share one
  // uniform display scale. The Pro-m6-696 remains in the URDF's metre frame.
  const set=new T.Group(), object=new T.Group();
  set.add(object);
  scene.add(set);
  let unit,id,robot,pending,withArm=false,parts=[],support,model,profile;
  let current,yaw,pitch,width,height,points,path,detail;
  const getMaterial=materials(()=>{if(width)draw(current)});
  const artistView=()=>withArm?views[id].slice(3):views[id];
  function reset(){[yaw,pitch]=artistView()}
  async function prepareArm() {
    if(!pending)pending=loadArm();
    if(!robot)robot=await pending;
  }
  function clear(node) {
    if(!node)return;
    node.removeFromParent();
    node.traverse(m=>m.geometry?.dispose());
  }
  function mount() {
    const {base,yaw}=profile;
    robot.root.position.fromArray(base);
    robot.root.rotation.z=yaw;
    set.add(robot.root);
    const h=base[2]-mountHeight;
    if(h<.0001)return;
    const {node}=buildPart({shapes:[
      ['23313e',[.084,.0045],[0,0,.0045]],
      ['8696a3',[.081,.005],[0,0,.014]],
      ['f3f0e9',[.074,(h-.027)*.5],[0,0,(h+.011)*.5]],
      ['8696a3',[.076,.004],[0,0,h-.004]]
    ]},getMaterial);
    support=node;
    support.position.set(base[0],base[1],0);
    set.add(node);
  }
  // Follow the platform and its geared counterweight. The upper ends stay
  // tangent to the drums, so neither cable sticks out below its attachment.
  function cable({top:[x,y,z],link,offset,radius}) {
    const anchor=parts[link].node;
    const geometry=new T.CylinderGeometry(radius,radius,1,12).rotateX(Math.PI/2);
    const node=new T.Mesh(geometry,getMaterial('24282d'));
    node.position.set(x,y,z);
    return {node,pose() {
      const end=anchor.position.z+offset;
      node.position.z=(z+end)/2;
      node.scale.z=z-end;
    }};
  }
  function pose(q) {
    for(const part of parts)part.pose(q);
    if(!withArm)return;
    const {poses,width}=profile;
    const t=clamp((q-model.range[0])/(model.range[1]-model.range[0]),0,1)*(poses.length-1);
    const i=Math.min(Math.floor(t),poses.length-2);
    robot.setPose(poses[i].map((v,k)=>v+(poses[i+1][k]-v)*(t-i)),width);
  }
  // Fit the camera once to a swept envelope. Orbit and resize reproject the
  // same points without a second solve or a camera jump midway through a pull.
  function measure() {
    points=[];path=[];detail=[];
    const [lo,hi]=model.range;
    const grip=new T.Vector3(...model.handle), matrix=parts[1].node;
    for(let i=0;i<=144;i++){
      parts[1].pose(lo+(hi-lo)*i/144);
      matrix.updateMatrix();
      path.push(grip.clone().applyMatrix4(matrix.matrix).multiplyScalar(object.scale.x));
    }
    const n=withArm||hi-lo>3?16:5;
    const sample=[];
    set.traverse(mesh=>{
      if(!mesh.isMesh)return;
      const position=mesh.geometry.attributes.position;
      const pts=[];
      // Mesh extrema are tighter than rotated bounding boxes for the long links.
      const stride=Math.max(1,Math.floor(position.count/400));
      const spans=[Infinity,-Infinity,Infinity,-Infinity,Infinity,-Infinity], indices=[];
      for(let i=0;i<position.count;i+=stride)for(let k=0;k<3;k++){
        const v=position.getComponent(i,k);
        if(v<spans[k*2]){spans[k*2]=v;indices[k*2]=i}
        if(v>spans[k*2+1]){spans[k*2+1]=v;indices[k*2+1]=i}
      }
      for(const i of indices)pts.push(new T.Vector3().fromBufferAttribute(position,i));
      for(let i=0;i<position.count;i+=Math.ceil(position.count/34))
        pts.push(new T.Vector3().fromBufferAttribute(position,i));
      sample.push({mesh,pts});
    });
    const bounds=new T.Box3();
    for(let i=0;i<=n;i++){
      pose(lo+(hi-lo)*i/n);
      set.updateMatrixWorld(true);
      for(const {mesh,pts} of sample){
        if(i&&mesh.parent===parts[0].node)continue;
        for(const v of pts){
          const p=v.clone().applyMatrix4(mesh.matrixWorld);
          points.push(p); bounds.expandByPoint(p);
          if(parts.some(link=>mesh.parent===link.node))detail.push(p);
        }
      }
    }
    room.frame(bounds,new T.Box3().setFromObject(parts[0].node),withArm ? profile.base : null);
  }
  function load(key,includeArm=false) {
    if(key!==id) {
      parts.forEach(p=>clear(p.node));
      id=key;model=models[id];profile=motion[id];
      parts=model.parts.map(part=>buildPart(part,getMaterial));
      for(const line of model.cables||[])parts.push(cable(line));
      object.scale.setScalar(profile.scale ?? 1);
      parts.forEach(({node})=>object.add(node));
    }
    robot?.root.removeFromParent();
    clear(support); support=null;
    withArm=includeArm&&!!robot&&!!profile;
    if(withArm)mount();
    const rotation=model.parts[1].rotate;
    unit=rotation ? rad : .001/object.scale.x;
    current=views[id][2]*(rotation ? 1 : object.scale.x);
    measure();
    reset();
    return {min:model.range[0]/unit,max:model.range[1]/unit,start:current,rotation};
  }
  function frame(w,h,dpr=window.devicePixelRatio,focus=false) {
    const ratio=Math.min(dpr,2,Math.sqrt(1250000/(w*h)));
    if(width!==w||height!==h||renderer.getPixelRatio()!==ratio){
      width=w;height=h;
      renderer.setPixelRatio(ratio);
      renderer.setSize(w,h,false);
    }
    const a=yaw*rad,b=pitch*rad;
    const eye=new T.Vector3(Math.sin(a)*Math.cos(b),-Math.cos(a)*Math.cos(b),Math.sin(b));
    const right=new T.Vector3(Math.cos(a),Math.sin(a),0);
    const up=new T.Vector3().crossVectors(eye,right);
    function projected(cloud) {
      let left=Infinity,rightEdge=-Infinity,bottom=Infinity,top=-Infinity;
      for(const p of cloud) {
        const x=p.dot(right),y=p.dot(up);
        left=Math.min(x,left);rightEdge=Math.max(x,rightEdge);bottom=Math.min(y,bottom);top=Math.max(y,top);
      }
      return {x:(left+rightEdge)/2,y:(bottom+top)/2,span:Math.max((rightEdge-left)*h/w,top-bottom)};
    }
    const full=projected(points);
    const bench=['294','225','391','130'].includes(id);
    const cabinet=id==='drawer'||id==='tilt';
    const fill=bench ? .922 : cabinet ? .815 : .88;
    let {x,y}=full,span=full.span/(withArm ? fill : .84);
    if(focus && withArm){
      // A large cabinet fills most of the frame even with the arm visible.
      // In close-up prioritize the grasp and keep the complete trace in view.
      const asset=projected(detail), stroke=projected(path);
      span=Math.max(stroke.span/.74,Math.min(span/1.65,asset.span/.74));
      const space=(span-stroke.span)*.34;
      x=clamp(asset.x,stroke.x-space*w/h,stroke.x+space*w/h);
      y=clamp(asset.y,stroke.y-space,stroke.y+space);
    }
    const at=right.multiplyScalar(x).addScaledVector(up,y);
    camera.position.copy(eye).multiplyScalar(4).add(at);
    camera.lookAt(at);
    camera.left=-span*w/(2*h); camera.right=-camera.left;
    camera.top=span/2;camera.bottom=-span/2;
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    return path.map(pt=>{
      const v=pt.clone().project(camera);
      return [(v.x+1)*w/2,(1-v.y)*h/2];
    });
  }
  function draw(value) {
    current=value;pose(value*unit);
    render(scene,camera);
  }
  function orbit(dx,dy){yaw-=dx*.5;pitch=clamp(pitch+dy*.42,7,82)}
  // Orthographic projection keeps this reference valid at every depth.
  function pixelsPerMetre() { return height/(camera.top-camera.bottom); }
  return {load,frame,draw,orbit,reset,prepareArm,pixelsPerMetre};
}
