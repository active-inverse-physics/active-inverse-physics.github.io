// Reuse the hand-drawn gallery fixtures. All frames are metric and Z-up.
// Values follow the AIP35 RoboCasa variants, without the gallery's arm-fit scaling.
// Only the selected degree of freedom is animated. Losses are model parameters.
import household from './additions.js';

const dimensions = {
  drawer: [.90,1.12,1.04], microwave: [1.16,.96,.92],
  toaster: [1.18,.95,.94], oven: [1.14,1.04,.92]
};
const views = {drawer:[33,24], microwave:[26,20], toaster:[33,29], oven:[26,22]};
const notes = {
  drawer: {
    baseline:'The drawer travels 380 mm along straight runners.',
    appearance:'The orange drawer and blue cabinet keep the original runners.',
    scale:'The cabinet is 10% narrower and the drawer travels 425.6 mm.',
    physics:'Slide friction drops from 3 to 2.1 N and damping falls by 25%.',
    structure:'The bin tips forward by up to 40° about its lower edge.'
  },
  microwave: {
    baseline:'The door swings 90° around a vertical hinge on the left.',
    appearance:'The orange door has the same side hinge and range of motion.',
    scale:'The housing is 16% wider, 4% shallower and 8% shorter.',
    physics:'Hinge friction drops from 0.32 to 0.24 N·m and damping falls by 20%.',
    structure:'A bottom hinge lets the door fold down by up to 75°.'
  },
  toaster: {
    baseline:'The lever moves 65 mm down the vertical guide.',
    appearance:'The orange lever still slides downward on the same guide.',
    scale:'The wider, shorter toaster has 61.1 mm of lever travel.',
    physics:'The return spring stiffens from 65 to 78 N/m and damping rises by 30%.',
    structure:'The lever moves up from the bottom toward a magnetic latch.'
  },
  oven: {
    baseline:'The door folds down on a hinge below the rack.',
    appearance:'The orange frame and dials leave the bottom hinge unchanged.',
    scale:'The oven is 14% wider, 4% deeper and 8% shorter.',
    physics:'Door damping rises by 35% and hinge friction rises by 20%.',
    structure:'The hinge moves to the top and the door lifts up by as much as 80°.'
  }
};

const xAxis=[Math.SQRT1_2,0,Math.SQRT1_2,0], yAxis=[Math.SQRT1_2,Math.SQRT1_2,0,0];
const steel='8696a3', chrome='cdd3d6', dark='23313e', blue='214863', orange='ea6c2e';
const block=(part,code,x,y,z,w,d,h,r=.001)=>part.shapes.push([code,[w/2,d/2,h/2],[x,y,z],null,r]);
const pin=(part,code,x,y,z,r,l,axis)=>part.shapes.push([code,[r,l/2],[x,y,z],axis,.0007]);

// The structural versions use new glazed fronts. The signed axis, full
// travel and handle offsets come from the replacement doors in model.xml.
function flipDoor(m,oven) {
  const [body,door]=m.parts;
  const sign=oven?-1:1;
  const width=oven ? .165793504 : .176954010, height=oven ? .109639508 : .123640502;
  const center=sign*(height+.028);
  const grip=oven ? -.196279015 : .224281004;
  const y=oven ? -.144438514 : -.230575020;
  const pivot=[oven ? -.035425504 : -.012630003,y,oven ? .367380002 : .018356497];
  // Remove the original hinge hardware. Add a plinth under the microwave
  // so its longer handle clears the table throughout the downward arc.
  body.shapes=body.shapes.filter(([,s,p])=>oven
    ? !(s.length===2 && Math.abs(p[2]-.09617397)<.0001)
    : !(p[0]<-.195 && p[1]<-.195 && (p[2]===.061 || p[2]===.268)));
  if (!oven) {
    for (const shape of body.shapes) shape[2][2]+=.036;
    pivot[2]+=.036;
    block(body,'d8b187',0,.022,.018,.606,.453,.036,.004);
  }
  m.range=[0,(oven?80:75)*Math.PI/180];
  m.handle=[0,-.09,grip];
  Object.assign(door,{axis:[sign,0,0],pivot,shapes:[]});
  block(door,'8fa5ac',0,.002,center,2*width,.006,2*height);
  for (const side of [-1,1]) {
    const edge=side*(width+.012), rail=center+side*(height+.012);
    block(door,'f3f0e9',edge,0,center,.024,.018,2*height+.048,.002);
    block(door,'f3f0e9',0,0,rail,width*2,.018,.024,.002);
    block(door,dark,side*(width-.003),-.002,center,.006,.006,2*height);
    block(door,dark,0,-.002,center+side*(height-.003),2*width,.006,.006);
    const lug=side*.06;
    pin(door,steel,lug,-.05,grip,.008,.082,yAxis);
    pin(door,chrome,lug,-.011,grip,.014,.005,yAxis);
    pin(door,dark,lug,-.014,grip,.010,.002,yAxis);
    pin(door,dark,edge,0,0,.008,.024,xAxis);
    pin(body,steel,pivot[0]+edge+side*.015,y,pivot[2],.007,.006,xAxis);
    block(body,steel,pivot[0]+edge+side*.015,y+.022,pivot[2],.006,.045,.012);
  }
  pin(door,chrome,0,-.09,grip,.009,.142,xAxis);
}

function refine(id,m,structure) {
  const [body,part]=m.parts;
  if (id==='drawer') {
    // Recessed finger pull in the lower panel and shadow line under the top.
    block(body,dark,0,-.280,.382,.176,.002,.017,.001);
    block(body,steel,0,-.282,.390,.181,.005,.003);
    block(body,'bb8652',0,-.272,.768,.578,.013,.0035);
    for (const s of [-1,1]) {
      pin(part,dark,s*(structure ? .068 : .121),m.handle[1],m.handle[2],structure ? .007 : .010,.002,xAxis);
      if (!structure) block(body,steel,s*.289,-.01,.535,.0018,.46,.03);
    }
  }
  if (id==='toaster') {
    // Crumb tray, folded sheet-metal vents and graduations beside the slider.
    block(body,dark,0,-.151,.035,.176,.007,.008);
    block(body,chrome,0,-.155,.035,.063,.005,.005);
    for (let n=0;n<9;n++)
      block(body,steel,.111,.072+.009*n,.071,.001,.003,.037);
    for (let n=0;n<7;n++) {
      const w=n%3===0 ? .011 : .005;
      block(body,steel,.016+w/2,-.154,.118+.0108*n,w,.001,.0014);
    }
    if (structure) {
      part.axis=[0,0,1];
      part.pivot=[0,0,-.065];
      block(body,steel,.004,-.155,.194,.016,.004,.004);
    }
  }
  if (id==='microwave'||id==='oven') {
    if (structure) flipDoor(m,id==='oven');
    else if (id==='oven') {
      // Undo the gallery's extra 12 mm of gripper clearance. The study
      // uses the original oven handle radius from the door axis.
      for (const [,size,center] of part.shapes) {
        if (center[1]===m.handle[1]) center[1]+=.012;
        else if (center[1]<-.015 && size.length===3) {
          size[1]-=.006;
          center[1]+=.006;
        }
      }
      m.handle[1]+=.012;
    }
    if (id==='microwave') {
      // A dark inner screen behind the glass. Square sections keep this
      // fine grille inexpensive to batch and give the panel some depth.
      const [,size,[x,y,z]]=part.shapes.find(s=>s[0]==='8fa5ac');
      for (let i=-12;i<=12;i++)
        block(part,'101419',x,y+.004,z+i*size[2]/13,size[0]*2,.0009,.00135,0);
      for (let i=-17;i<=17;i++)
        block(part,'101419',x+i*size[0]/18,y+.005,z,.00135,.0009,size[2]*2,0);
    }
    // Fine perimeter gasket follows the moving pane.
    if (!structure) {
      const [,size,c]=part.shapes.find(s=>s[0]==='8fa5ac');
      for (const side of [-1,1]) {
        block(part,'101419',c[0],c[1]-.002,c[2]+side*(size[2]-.002),size[0]*2,.004,.004);
        block(part,'101419',c[0]+side*(size[0]-.002),c[1]-.002,c[2],.004,.004,size[2]*2);
      }
    }
  }
}

function refinish(id,m) {
  const [body,door]=m.parts;
  for (const s of body.shapes) {
    const [c,size,[x,y,z]]=s;
    if (id==='drawer') {
      if (c==='d8b187'||c==='bb8652') s[0]=z>.77 ? '27343c' : blue;
      if (c==='f3f0e9') s[0]='27343c';
    } else if (id==='toaster') {
      if (c==='f3f0e9') s[0]=blue;
      if (y<-.158 && (c===chrome||c===steel||x>.03)) s[0]=orange;
    } else if (c===steel || c===chrome) {
      if (size.length===3 && Math.max(...size)>.12) s[0]=blue;
      if (id==='oven' && size.length===2 && y<-.13) s[0]=orange;
    }
  }
  for (const s of door.shapes) {
    if (id==='drawer') {
      if (['d8b187','e8c99d'].includes(s[0])) s[0]=orange;
      if (s[2][1]<-.29) s[0]=dark;
    } else if (s[0]==='27343c') s[0]=orange;
  }
}

// Scale each local frame before rotating the joint. Round controls keep
// circular cross-sections even when the enclosure is stretched unevenly.
function resize(m,f) {
  const scaled=v=>v.map((x,i)=>x*f[i]);
  m.handle=scaled(m.handle);
  if (!m.parts[1].rotate) m.range[1]*=f[m.parts[1].axis.findIndex(x=>x!==0)];
  for (const p of m.parts) {
    if (p.pivot) p.pivot=scaled(p.pivot);
    for (const s of p.shapes) {
      s[2]=scaled(s[2]);
      if (s[1].length===3) s[1]=scaled(s[1]);
      else {
        const axis=s[3]?.[2]?0:s[3]?.[1]?1:2;
        s[1][0]*=Math.min(f[(axis+1)%3],f[(axis+2)%3]);
        s[1][1]*=f[axis];
      }
      if (s[4]) s[4]*=Math.min(...f);
    }
  }
}

export function appliance(id,variant='baseline') {
  const structure=variant==='structure';
  const source=household[id==='drawer'&&structure?'tilt':id];
  const model=structuredClone(source);
  refine(id,model,structure);
  if (variant==='appearance') refinish(id,model);
  if (variant==='scale') resize(model,dimensions[id]);
  return {...model,view:views[id],note:notes[id][variant]};
}
