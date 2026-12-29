import * as T from './three.min.js';
import models from './models.js';

const rad = Math.PI / 180;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));
const vec = (a) => new T.Vector3(...a);
const views = {
  // Camera azimuth, elevation, and initial joint position (degrees or mm).
  128: [ 40, 24, 40], 225: [-22, 17, 24], 269: [24, 43, 28],
  294: [ 27, 19, 10], 391: [ 23, 25, 14], 130: [22, 32, 30]
};

// Merge fixed geometry by material within each link, leaving only articulated
// parts to transform on each frame. The source coordinate system is Z-up.
function buildPart(part, materials) {
  const node = new T.Group(), batches = new Map();
  for (const [hex, size, center, quat] of part.shapes) {
    let geo;
    if (size.length === 3) {
      const [x, y, z] = size.map(n => 2*n);
      const bevel = Math.min(.0014, .18*Math.min(x, y, z));
      geo = new T.RoundedBoxGeometry(x, y, z, 1, bevel);
    } else {
      const [r, h] = size;
      const cyl = new T.CylinderGeometry(r, r, 2*h, r > .01 ? 64 : 24);
      geo = cyl.rotateX(Math.PI/2).toNonIndexed();
      cyl.dispose();
    }
    if (quat) geo.applyQuaternion(new T.Quaternion(quat[1], quat[2], quat[3], quat[0]));
    geo.translate(...center);
    if (!batches.has(hex)) batches.set(hex, []);
    batches.get(hex).push(geo);
  }
  for (const [hex, geos] of batches) {
    if (!materials.has(hex)) {
      const metal = ['cdd3d6', '8696a3', 'd3a768'].includes(hex);
      materials.set(hex, new T.MeshStandardMaterial({
        color: '#' + hex, metalness: metal ? .26 : .06, roughness: metal ? .42 : .60
      }));
    }
    const mesh = new T.Mesh(T.mergeGeometries(geos), materials.get(hex));
    geos.forEach(g => g.dispose());
    mesh.castShadow = mesh.receiveShadow = true;
    node.add(mesh);
  }
  const joint = part.pivot && {axis:vec(part.axis), origin:vec(part.pivot)};
  function pose(q) {
    if (!joint) return;
    const distance = q * (part.ratio ?? 1);
    node.position.copy(joint.origin);
    if (part.rotate) node.quaternion.setFromAxisAngle(joint.axis, distance);
    else node.position.addScaledVector(joint.axis, distance);
  }
  return {node, pose};
}

// Frame the entire stroke, keeping the camera fixed as the joint moves.
function silhouette(model, links) {
  const points = [], path = [];
  for (const [j, part] of model.parts.entries()) {
    const corners = [];
    for (const [,size,ctr,quat] of part.shapes) {
      const rot = quat && new T.Quaternion(quat[1], quat[2], quat[3], quat[0]);
      const off = vec(ctr);
      for (const z of [-1, 1]) {
        for (let i=0; i < (size.length === 3 ? 4 : 10); i++) {
          const a = i*Math.PI/5;
          const v = size.length === 3
            ? new T.Vector3((i&1?1:-1)*size[0], (i&2?1:-1)*size[1], z*size[2])
            : new T.Vector3(Math.cos(a)*size[0], Math.sin(a)*size[0], z*size[1]);
          if (rot) v.applyQuaternion(rot);
          corners.push(v.add(off));
        }
      }
    }
    const samples = !j ? 0 : !part.rotate ? 1 : model.range[1] > 3 ? 16 : 5;
    const {node,pose} = links[j];
    for (let i=0; i<=samples; i++) {
      pose(model.range[0]+(model.range[1]-model.range[0])*i/(samples||1));
      node.updateMatrix();
      for (const pt of corners) points.push(pt.clone().applyMatrix4(node.matrix));
    }
  }
  for (let i=0;i<=144;i++) {
    links[1].pose(model.range[0]+(model.range[1]-model.range[0])*i/144);
    links[1].node.updateMatrix();
    path.push(vec(model.handle).applyMatrix4(links[1].node.matrix));
  }
  return {points,path};
}

export function makeScene(canvas) {
  const renderer = new T.WebGLRenderer({canvas, alpha:true, antialias:true});
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(), camera = new T.OrthographicCamera(-1,1,1,-1,.05,4);
  camera.up.set(0,0,1);
  const sky = new T.HemisphereLight(0xf3f8ff, 0xe2e7f1, 1.78);
  sky.position.set(0,0,1);
  scene.add(sky);
  function lamp(rgb, level, x,y,z) {
    const light = new T.DirectionalLight(rgb,level);
    light.position.set(x,y,z);
    scene.add(light);
    return light;
  }
  const key = lamp(0xfff6ed, 2.15, -.58,-.72,1.4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera, {left:-.26,right:.26,top:.30,bottom:-.24,near:.6,far:2.5});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias = -.00012;
  key.shadow.normalBias = .00032;
  key.shadow.radius = 2;
  lamp(0xc4e0ff, 1.2, .64, .4, .52);
  lamp(0xfff8ec, .48, .8,-.6,.24);
  const ground = new T.Mesh(new T.PlaneGeometry(2,2),
    new T.ShadowMaterial({opacity:.105,color:0x13324c,depthWrite:false}));
  ground.position.z = -.0003;
  ground.receiveShadow = true;
  scene.add(ground);
  const sheet = document.createElement('canvas');
  sheet.width=sheet.height=128;
  const ctx=sheet.getContext('2d');
  const grad=ctx.createRadialGradient(64,64,0,64,64,64);
  grad.addColorStop(0,'rgba(12,35,55,.24)');
  grad.addColorStop(.62,'rgba(12,35,55,.13)');
  grad.addColorStop(1,'rgba(12,35,55,0)');
  ctx.fillStyle=grad;
  ctx.fillRect(0,0,128,128);
  const shade = new T.Mesh(new T.PlaneGeometry(1,1),
    new T.MeshBasicMaterial({map:new T.CanvasTexture(sheet),transparent:true,depthWrite:false}));
  shade.position.z=-.00015;
  scene.add(shade);
  const materials = new Map();
  let links=[], points, path, yaw, pitch, width, height, id, unit;
  function load(key) {
    id=key;
    for (const {node} of links) {
      node.children.forEach(m=>m.geometry.dispose());
      scene.remove(node);
    }
    const model=models[id];
    links=model.parts.map(part=>buildPart(part,materials));
    links.forEach(({node})=>scene.add(node));
    ({points,path}=silhouette(model,links));
    const [sx,sy]=({128:[.33,.245],225:[.38,.105],269:[.305,.305],
      294:[.35,.21],391:[.38,.12],130:[.36,.135]})[id];
    shade.scale.set(sx,sy,1);
    unit=model.parts[1].rotate ? rad : .001;
    [yaw,pitch]=views[id];
    return {min:model.range[0]/unit,max:model.range[1]/unit,
      start:views[id][2],rotation:model.parts[1].rotate};
  }
  function frame(w,h,dpr=window.devicePixelRatio) {
    if (width!==w || height!==h || renderer.getPixelRatio()!==Math.min(dpr,2)) {
      width=w; height=h;
      renderer.setPixelRatio(Math.min(dpr,2));
      renderer.setSize(w,h,false);
    }
    const a=yaw*rad, b=pitch*rad;
    const eye=new T.Vector3(Math.sin(a)*Math.cos(b),-Math.cos(a)*Math.cos(b),Math.sin(b));
    const right=new T.Vector3(Math.cos(a),Math.sin(a),0);
    const up=new T.Vector3().crossVectors(eye,right);
    let L=Infinity,R=-L,B=L,U=-L;
    for (const p of points) {
      const x=p.dot(right),y=p.dot(up);
      L=Math.min(x,L); R=Math.max(x,R); B=Math.min(y,B); U=Math.max(y,U);
    }
    const span=Math.max((R-L)*h/w, U-B)/.86;
    const at=right.multiplyScalar((L+R)/2).addScaledVector(up,(B+U)/2);
    camera.position.copy(eye).add(at);
    camera.lookAt(at);
    camera.left=-span*w/(2*h); camera.right=-camera.left;
    camera.top=span/2; camera.bottom=-span/2;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    return path.map(pt=>{
      const v=pt.clone().project(camera);
      return [(v.x+1)*w/2,(1-v.y)*h/2];
    });
  }
  function draw(value) {
    for (const link of links) link.pose(value*unit);
    renderer.render(scene,camera);
  }
  function orbit(dx,dy) {yaw-=dx*.5; pitch=clamp(pitch+dy*.42,8,82)}
  function reset() {[yaw,pitch]=views[id]}
  return {load,frame,draw,orbit,reset};
}
