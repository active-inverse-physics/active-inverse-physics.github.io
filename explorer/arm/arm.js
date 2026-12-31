import * as T from '../three.min.js?v=2';

// Pro-m6-696 left arm. Use the shoulder mounting frame as the origin for
// the tabletop installation. The remaining transforms are URDF xyz and rpy.
const links = [
  // translation (m), fixed-axis RPY (rad), lower and upper joint angles
  [0, 0, 0,             0, 0, 0,          -3.1067, 3.1067],
  [0, 0, 0,             1.5708, 0, 0,     -2.0944, 2.0944],
  [0, .287, 0,         -1.5708, 0, 0,     -3.1067, 3.1067],
  [.018, 0, 0,         -1.5708, 0, 3.1416,-2.5307, 1.0472],
  [.018, -.314, 0,     -1.5708, 0, 3.1416,-3.1067, 3.1067],
  [0, 0, 0,             1.5708,-1.5708, 0,-1.0472, 1.0472],
  [0, 0, 0,             1.5708,-1.5708, 0,-1.5708, 1.5708]
];
const palette = [0xf1f0eb, 0x8eafc1, 0x79838d, 0x3d4954, 0x56616b, 0x182733].map(c => new T.Color(c));
export const mountHeight = .105;
export const limits = links.map(link => link.slice(-2));

// arm.bin holds reduced STL visuals in link space. Each indexed triangle
// mesh has two uint32 counts, then packed 10-byte vertices and uint16 indices.
// Vertex fields are xyz in 10 micrometre steps, signed normal, finish and AO.
function readVisuals(buffer) {
  const view = new DataView(buffer);
  if (view.getUint32(0) !== 0x41495031) throw Error('Unexpected arm mesh format');
  let at = 4;
  const meshes = [];
  while (at < buffer.byteLength) {
    const count = view.getUint32(at, true), indices = view.getUint32(at + 4, true);
    at += 8;
    const positions = new Float32Array(3 * count);
    const normals = new Int8Array(3 * count);
    const colors = new Uint8Array(3 * count);
    for (let i = 0; i < count; ++i, at += 10) {
      for (let j = 0; j < 3; ++j) {
        positions[3*i+j] = view.getInt16(at+2*j, true) * 1e-5;
        normals[3*i+j] = view.getInt8(at+6+j);
      }
      const finish = view.getUint8(at+9), base = palette[finish >> 5], light = (finish & 31) * 255 / 31;
      colors[3*i] = Math.round(base.r * light);
      colors[3*i+1] = Math.round(base.g * light);
      colors[3*i+2] = Math.round(base.b * light);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new T.BufferAttribute(normals, 3, true));
    geometry.setAttribute('color', new T.BufferAttribute(colors, 3, true));
    geometry.setIndex(new T.BufferAttribute(new Uint16Array(buffer, at, indices), 1));
    at += 2 * indices;
    meshes.push(geometry);
  }
  return meshes;
}

function frame(parent, name, [x=0,y=0,z=0,roll=0,pitch=0,yaw=0]=[]) {
  const group = new T.Group();
  group.position.set(x,y,z);
  group.rotation.set(roll,pitch,yaw,'ZYX');
  group.name = name;
  parent.add(group);
  return group;
}

function visual(parent, geometry, material) {
  const mesh = new T.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// A shallow three-piece mounting flange replaces the original robot torso.
function mount(root) {
  function ring(top, bottom, high, low, color) {
    const geo = new T.CylinderGeometry(top, bottom, high-low, 72).rotateX(Math.PI/2);
    const material = new T.MeshStandardMaterial({color, metalness:.52, roughness:.37});
    const disc = visual(root,geo,material);
    disc.position.z = (low+high)*.5;
  }
  ring(.0495, .054, -.094, -.097, 0x757f86);
  ring(.054, .055, -.097, -.103, 0x47525c);
  ring(.054, .053, -.103, -mountHeight, 0x29313c);
}

export async function loadArm() {
  const response = await fetch(new URL('./arm.bin', import.meta.url));
  if (!response.ok) throw Error('Arm mesh unavailable');
  const data = readVisuals(await response.arrayBuffer());
  const ceramic = new T.MeshStandardMaterial({vertexColors:true, metalness:.06, roughness:.26});
  const alloy = new T.MeshStandardMaterial({vertexColors:true, metalness:.38, roughness:.34});
  const gripFinish = new T.MeshStandardMaterial({vertexColors:true, metalness:.19, roughness:.43});
  const root = new T.Group();
  root.name = 'Pro-m6-696';
  mount(root);
  const joints = [];
  let parent = root;
  for (const [i,link] of links.entries()) {
    const fixed = frame(parent,'Joint'+(i+1)+'_L',link);
    const rotor = frame(fixed,'Link'+(i+1)+'_L');
    visual(rotor, data[i], [1,3,4].includes(i) ? ceramic : alloy);
    joints.push(rotor);
    parent = rotor;
  }
  const tcp = frame(parent,'TCP_Link_L',[0,-.095,0,1.5708,-1.5708,0]);
  const flange = frame(tcp,'Link8_L');
  visual(flange,data[7],alloy);
  const camera = frame(flange,'Link_Left_wrist',[.06,0,.057822,-1.5707,-.00012967,1.3615]);
  visual(camera,data[8],alloy);
  const palm = frame(flange,'Arm_L9_Link',[0,0,-.038,-1.5708,0,3.1416]);
  visual(palm,data[9],gripFinish);
  const fingers = [frame(palm,'Arm_L10_Link'),frame(palm,'Arm_L11_Link')];
  fingers.forEach((f,i) => visual(f,data[10+i],gripFinish));
  const grip = frame(tcp,'Contact',[0,0,.157]);

  // Both jaws start open. Their inner faces lie 41.79 mm either side
  // of the centerline at the contact plane. The URDF allows 40 mm per jaw.
  function setPose(q,width=.04) {
    for (let i=0; i<joints.length; ++i) {
      joints[i].rotation.z = Math.min(limits[i][1], Math.max(limits[i][0], q[i]));
    }
    const travel = Math.min(.04, Math.max(0,.04179 - width/2));
    fingers[0].position.z = -travel;
    fingers[1].position.z = travel;
  }
  function dispose() {
    root.removeFromParent();
    const materials = new Set();
    root.traverse(item => {
      if (!item.isMesh) return;
      item.geometry.dispose();
      materials.add(item.material);
    });
    materials.forEach(m => m.dispose());
  }
  return {root, setPose, grip, tcp, joints, fingers, dispose};
}
