import * as T from './three.min.js?v=2';

// A light tent in linear radiance. Bright strips and dark flags stay fixed in
// the room as the viewer orbits, so the metal has something real to reflect.
function lightTent() {
  const w=512, h=w/2, data=new Float32Array(w*h*4);
  const lights=[
    [[-.6,-.75,.86], .74,.47, 6.0,[1,.94,.87]],
    [[.24,.72,.5], .8,.29, 4.2,[.82,.9,1]],
    [[.86,-.22,.21], .115,.71, 4.9,[.94,.97,1]],
    [[-.84,.29,.3], .07,.65, 5.4,[.93,.97,1]],
    [[0,0,1], .46,.49, 1.9,[1,1,1]]
  ].map(([dir,width,height,gain,rgb])=>{
    const forward=new T.Vector3(...dir).normalize();
    const side=new T.Vector3(forward.y,-forward.x,0);
    if (!side.length()) side.set(1,0,0);
    side.normalize();
    return {forward,side,up:side.clone().cross(forward),width,height,gain,rgb};
  });
  const direction=new T.Vector3();
  for(let j=0;j<h;j++) {
    const a=((j+.5)/h-.5)*Math.PI, c=Math.cos(a), z=Math.sin(a);
    for(let i=0;i<w;i++) {
      const b=((i+.5)/w-.5)*2*Math.PI;
      const x=Math.cos(b)*c, y=Math.sin(b)*c;
      direction.set(x,y,z);
      const idx=4*(j*w+i);
      const floor=z<0 ? .41 : .24;
      const base=.035 + floor*Math.min(1,Math.abs(z)*3.4);
      data[idx]=base; data[idx+1]=base; data[idx+2]=base; data[idx+3]=1;
      for(const l of lights) {
        const d=l.forward.dot(direction);
        if(d<=0)continue;
        const f=Math.max(Math.abs(l.side.dot(direction))/(d*l.width),Math.abs(l.up.dot(direction))/(d*l.height));
        const v=l.gain*Math.min(1,Math.max(0,(1.03-f)*18));
        for(let k=0;k<3;k++)data[idx+k]+=v*l.rgb[k];
      }
    }
  }
  const map=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType);
  map.mapping=T.EquirectangularReflectionMapping;
  map.needsUpdate=true;
  return map;
}

export function studio(scene,renderer) {
  const sky=lightTent(), gen=new T.PMREMGenerator(renderer);
  const hdri=gen.fromEquirectangular(sky);
  sky.dispose(); gen.dispose();
  scene.environment=hdri.texture;
  scene.environmentIntensity=.72;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  const lamp=(color,intensity,x,y,z)=>{
    const light=new T.DirectionalLight(color,intensity);
    light.position.set(x,y,z);
    scene.add(light,light.target);
    return light;
  };
  const key=lamp(0xfff6e9,1.38,-1.8,-2.1,3.7);
  lamp(0xe0eeff,.43,1.1,2,1.35);
  lamp(0xfbf8f2,.18,.9,-1,.43);
  key.castShadow=true;
  key.shadow.mapSize.set(1024,1024);
  key.shadow.radius=3.5;
  const floor=new T.Mesh(new T.PlaneGeometry(60,60),
    new T.ShadowMaterial({opacity:.077,color:0x4f443e,depthWrite:true}));
  floor.position.z=-.0004;
  floor.receiveShadow=true;
  const boxOrigin={value:new T.Vector2()}, boxSpan={value:new T.Vector2()};
  const pedestal={value:new T.Vector2()};
  floor.renderOrder=-2;
  floor.material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{boxOrigin,boxSpan,pedestal});
    shader.vertexShader='varying vec2 onFloor;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nonFloor=position.xy;');
    shader.fragmentShader='varying vec2 onFloor; uniform vec2 boxOrigin,boxSpan,pedestal;\n'+
      shader.fragmentShader.replace('#include <tonemapping_fragment>',`
        vec2 xy=abs(onFloor-boxOrigin)/boxSpan;
        float base=length(onFloor-pedestal);
        float occlusion=.18*exp(-1.15*dot(xy,xy))+.23*exp(-90.*base*base);
        gl_FragColor.a+=occlusion;
        #include <tonemapping_fragment>
      `);
  };
  scene.add(floor);
  function frame(bounds,body,base) {
    const p=body.getCenter(new T.Vector3()), size=body.getSize(new T.Vector3());
    boxOrigin.value.set(p.x,p.y);
    boxSpan.value.set(size.x*.62,size.y*.62);
    pedestal.value.set(...(base||[55,55]));
    const center=bounds.getCenter(new T.Vector3()), radius=bounds.getSize(new T.Vector3()).length()*.57;
    key.target.position.copy(center);
    key.position.set(-1.8,-2.1,3.7).add(center);
    Object.assign(key.shadow.camera,{left:-radius,right:radius,bottom:-radius,top:radius,near:1,far:8});
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.bias=-radius*.00012;
    key.shadow.normalBias=radius*.0014;
  }
  return {frame};
}

// Finish codes also cover the six original MuJoCo mechanisms. Each entry
// supplies base colour, metalness and microfacet roughness respectively.
const finishes={
  '23313e':['35434a',.44,.34], '526273':['d4d8d7',.28,.34],
  '24282d':['282b2c',.09,.55], '101419':['191c20',.27,.38],
  '668398':['728a98',.71,.32], '8696a3':['a6aeb1',.72,.31], 'cdd3d6':['d3d7d8',.91,.225],
  'd3a768':['c29b63',.78,.3], '254d70':['345668',.43,.39],
  '7a9ca3':['819eab',.6,.31], 'cfd3cd':['e5e3d9',.23,.36],
  'e5e4dc':['ede9db',.18,.32], 'f3f0e9':['eeeae1',.12,.31],
  'e2883c':['b57847',.29,.36], 'de742c':['bc592d',.28,.35],
  'dc742f':['c38147',.36,.33], 'e49b4c':['ba8351',.4,.32],
  '28615e':['336061',.39,.37], '449888':['498782',.36,.35],
  '318889':['35878b',.43,.33], '27343c':['1c252b',.38,.235],
  '8fa5ac':['607781',.37,.16], 'e6eef1':['e9ebe7',.16,.41],
  'd8b187':['e1c3a2',.035,.44], 'bb8652':['c29669',.035,.42],
  'e8c99d':['edcfaa',.025,.49]
};
const grain=['d8b187','bb8652','e8c99d'];
export function materials(redraw) {
  const cache=new Map();
  // The same asset/robocasa pull_drawer_cabinet grain used in the film.
  // Keep the texture linear to use its red channel as a density mask.
  const oak=new T.TextureLoader().load(new URL('./oak.jpg',import.meta.url).href,redraw);
  oak.wrapS=oak.wrapT=T.RepeatWrapping;
  oak.anisotropy=4;
  return code=>{
    if(cache.has(code))return cache.get(code);
    const [color,metalness,roughness]=finishes[code]||[code,.12,.4];
    const mat=new T.MeshStandardMaterial({color:'#'+color,metalness,roughness});
    if (grain.includes(code)) {
      mat.map=oak;
      mat.bumpMap=oak;
      mat.bumpScale=.00032;
      mat.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
          float pores=texture2D(map,vMapUv).r;
          float lines=texture2D(map,vMapUv*vec2(2.2,1.3)).r;
          diffuseColor.rgb *= clamp(1.0+(pores-.405)*1.1+(lines-.405)*.52,.53,1.3);
        `);
      };
    }
    if(code==='8696a3'||code==='668398'||code==='cdd3d6'){
      // Satin sheet metal, with subtle fine lines along each panel.
      mat.onBeforeCompile=shader=>{
        shader.vertexShader='varying vec2 grainUV;\n'+shader.vertexShader.replace('#include <uv_vertex>',
          '#include <uv_vertex>\ngrainUV=uv;');
        shader.fragmentShader='varying vec2 grainUV;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          float row=floor(grainUV.y*400.);
          float scratch=fract(sin(row*13.726)*832.44)-.5;
          float amount=clamp(1.-fwidth(grainUV.y)*55.,0.,1.);
          roughnessFactor+=scratch*.09*amount;
          diffuseColor.rgb*=1.+scratch*.086*amount;
        `);
      };
    }
    if(code==='8fa5ac') {
      mat.transparent=true; mat.opacity=.5; mat.depthWrite=false;
    }
    if(code==='5ac9c0'||code==='56d8cb') {
      mat.emissive.setHex(0x12ae9b); mat.emissiveIntensity=.44;
    }
    cache.set(code,mat);
    return mat;
  };
}

function turned(r,h,bevel) {
  const n=r>.035?72:r>.01?44:r>.004?24:16;
  // A lathed fillet catches the soft boxes along the machined rim.
  const profile=[new T.Vector2(0,-h)];
  for(const s of [-1,1])for(let j=0;j<=3;j++){
    const a=(j/3+(s<0?-1:0))*Math.PI/2;
    profile.push(new T.Vector2(r-bevel+bevel*Math.cos(a),s*(h-bevel)+bevel*Math.sin(a)));
  }
  profile.push(new T.Vector2(0,h));
  const shape=new T.LatheGeometry(profile,n).rotateX(Math.PI/2);
  const flat=shape.toNonIndexed();
  shape.dispose();
  return flat;
}

function planarWood(geo,size,center) {
  // Keep the grain aligned with the length of each board, even on its edges.
  const p=geo.attributes.position, normal=geo.attributes.normal, uv=geo.attributes.uv;
  const axes=[0,1,2].sort((a,b)=>size[b]-size[a]);
  const shift=center[0]*.92+center[1]*.83+center[2]*.68;
  for(let i=0;i<p.count;i++){
    const axis=axes.find(k=>Math.abs(normal.getComponent(i,k))>.7)??axes[2];
    const [u,v]=axes.filter(k=>k!==axis);
    uv.setXY(i, p.getComponent(i,v)*1.85+.42+shift, p.getComponent(i,u)*1.03+.39-shift);
  }
}

export function buildPart(part,getMaterial) {
  const node=new T.Group(), batches=new Map();
  for(const [code,size,center,quat,radius] of part.shapes) {
    const small=Math.min(...size);
    const bevel=Math.min(.99*small,radius??Math.min(.0022,.24*small));
    let geometry;
    if(size.length===3) {
      const [x,y,z]=size.map(n=>2*n);
      const segments=bevel>.003?4:bevel>.0008?2:1;
      geometry=bevel>0 ? new T.RoundedBoxGeometry(x,y,z,segments,bevel) : new T.BoxGeometry(x,y,z).toNonIndexed();
      if(grain.includes(code))planarWood(geometry,size,center);
    } else {
      geometry=turned(...size,bevel);
    }
    if (quat) geometry.applyQuaternion(new T.Quaternion(quat[1],quat[2],quat[3],quat[0]));
    geometry.translate(...center);
    if(!batches.has(code))batches.set(code,[]);
    batches.get(code).push(geometry);
  }
  for(const [code,geos] of batches) {
    const mesh=new T.Mesh(T.mergeGeometries(geos),getMaterial(code));
    geos.forEach(g=>g.dispose());
    mesh.castShadow=mesh.receiveShadow=!mesh.material.transparent;
    node.add(mesh);
  }
  const axis=part.axis && new T.Vector3(...part.axis);
  function pose(q) {
    if(!part.pivot)return;
    const distance=q*(part.ratio??1);
    node.position.fromArray(part.pivot);
    if(part.rotate)node.quaternion.setFromAxisAngle(axis,distance);
    else node.position.addScaledVector(axis,distance);
  }
  return {node,pose};
}
