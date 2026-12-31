// Independent display drawings for three RoboCasa fixtures. Dimensions below
// are in mm. Joint centres and scale factors follow asset/robocasa/*/model.xml.
// Secondary drawers, buttons and racks stay in their resting positions.
const porcelain='f3f0e9', enamel='e5e4dc', steel='8696a3', chrome='cdd3d6',
      trim='23313e', rubber='24282d', black='101419', glass='8fa5ac',
      blue='214863', amber='ea6c2e', brass='d3a768', lamp='5ac9c0';
const cross=Math.SQRT1_2, alongX=[cross,0,cross,0], alongY=[cross,cross,0,0];
const all=[1,1,1];
function drawing(factor, joint, axis, end, grasp, view, note, rotate=true) {
  const world=p=>p.map((v,i)=>factor[i]*v*.001);
  const pivot=world(joint);
  function part(moving) {
    const shapes=[];
    const local=p=>world(p).map((v,i)=>v-(moving?pivot[i]:0));
    const box=(mat,x,y,z,w,d,h,edge=1.7)=>{
      shapes.push([mat,world([w/2,d/2,h/2]),local([x,y,z]),null,edge*.001]);
    };
    const rod=(mat,x,y,z,r,len,dir=2)=>{
      const radius=r*Math.min(factor[(dir+1)%3],factor[(dir+2)%3]);
      shapes.push([mat,[radius*.001,len*factor[dir]*.0005],local([x,y,z]),[alongX,alongY,null][dir]]);
    };
    return {shapes,box,rod,local};
  }
  const shell=part(false), leaf=part(true);
  const model={parts:[{shapes:shell.shapes},{shapes:leaf.shapes,pivot,axis,rotate}],
    range:[0,end],handle:leaf.local(grasp),view,note};
  return {shell,leaf,model};
}

function pull(part,x,y,z,face,length,radius,finish) {
  const {rod}=part;
  rod(finish,x,y,z,radius,length+radius*2);
  for(const s of [-1,1]){
    const at=z+s*length/2;
    rod(trim,x,face,at,radius*1.28,5,1);
    rod(finish,x,(face+y)/2,at,radius*.87,face-y,1);
  }
}

function dishwasher(variant){
  const side=variant==='structure', paint=variant==='appearance';
  const notes={
    baseline:'Pull the top bar to lower the door around its bottom hinge.',
    appearance:'The orange door keeps the bottom hinge of the original dishwasher.',
    scale:'The cabinet is 10% narrower, 4% deeper and 6% taller.',
    physics:'Door damping rises by 30% and hinge friction falls by 20%. The pivot stays in place.',
    structure:'The handle is vertical and the door now swings about its left edge.'
  };
  const {shell,leaf,model}=drawing(variant==='scale'?[.90,1.04,1.06]:all,
    side?[-308.417,-308.892,480.006]:[-.298,-285.025,103.385],
    side?[0,0,-1]:[1,0,0],85*Math.PI/180,
    side?[30.083,-398.892,560.006]:[0,-324.96,791.171],
    side?[30,17]:[31,23],notes[variant]);
  const {box,rod}=shell;
  const body=paint?blue:enamel, finish=paint?amber:porcelain;
  // Recessed plinth, folded side panels and a satin stainless steel tub.
  box(trim,0,39,54,580,535,77,5);
  box(steel,0,40,111,608,570,40,4);
  box(body,0,320,481,610,28,742,4);
  box(body,0,45,840,611,580,34,5);
  box(steel,0,45,819,559,564,9);
  box(steel,0,297,476,560,20,688);
  for(const s of [-1,1]){
    for(const y of [-193,272])rod(rubber,s*250,y,12,25,24);
    box(body,s*293,42,468,24,576,708,3);
    box(steel,s*278,43,468,9,559,689);
    box(rubber,s*276,-246,473,12,13,686,4);
    if(side)box(trim,s*288,-260,478,28,31,724,4);
    for(const z of [203,526]){
      box(chrome,s*268,43,z,10,478,13);
      box(trim,s*261,-152,z,11,37,11);
    }
  }
  box(rubber,0,-245,815,566,13,12,3);
  if(side){
    for(const z of [125,832])box(trim,0,-260,z,596,31,28,4);
    for(const z of [209,742])box(steel,-295,-281,z,24,69,30);
  }
  for(let i=-5;i<=5;i++)box(black,i*42,-229,63,31,3,6);
  // Two open wire baskets. The lower one has a taller back.
  for(const z of [206,529]){
    const height=z===206?148:110;
    const wire='7a9ca3';
    for(const s of [-1,1]){
      for(const h of [0,height/2,height]){
        rod(wire,0,30+235*s,z+h,4.4,519,0);
        rod(wire,255*s,30,z+h,4.4,475,1);
      }
      for(let i=-3;i<=3;i++)rod(wire,s*255,30+i*72,z+height/2,2.9,height);
    }
    for(let i=-6;i<=6;i++){
      const x=40*i;
      rod(wire,x,30,z,2.9,470,1);
      for(const y of [-205,265])rod(wire,x,y,z+height/2,2.9,height);
    }
    for(let i=-3;i<=3;i++)rod(wire,0,30+61*i,z,3,510,0);
    box(trim,0,-208,z+height,138,19,19,5);
    box(steel,0,-219,z+height,104,3,9);
  }
  const y=side?-301:-272;
  const face=y-23;
  leaf.box(finish,0,y,479,607,46,752,6);
  leaf.box(steel,0,y+23,477,554,9,678,5);
  leaf.box('526273',-61,y+32,612,191,17,108,7);
  leaf.box(trim,-61,y+43,612,144,6,72,3);
  leaf.box(chrome,-61,y+47,625,125,3,34);
  leaf.rod(trim,95,y+35,613,37,24,1);
  leaf.rod(steel,95,y+49,613,29,6,1);
  const panelHeight=side?817:818;
  leaf.box('27343c',0,face,panelHeight,596,6,37,3);
  leaf.box(chrome,0,face-3,panelHeight+19,592,3,3);
  for(const x of [-232,-192,-152,152,192,232]){
    leaf.rod(steel,x,face-5,817,10,4,1);
    leaf.rod(x===232?lamp:trim,x,face-8,817,6,2,1);
  }
  for(let i=-2;i<=2;i++)leaf.box(i===0?lamp:steel,i*16,face-4,819,10,2,4);
  if(side){
    pull(leaf,30.083,-398.892,560.006,face,100,9,chrome);
    for(const z of [209,742])rod(steel,-308,-309,z,9,68);
  }else{
    leaf.box(chrome,0,-324.96,791.171,191,16,40.186,7);
    for(const x of [-84,84])leaf.box(steel,x,-309,791,16,34,25,4);
    for(const x of [-242,242])rod(steel,x,-285,103,12,75,0);
  }
  return model;
}

function fridge(variant) {
  const mirror=variant==='structure', paint=variant==='appearance';
  const sign=mirror?-1:1;
  const notes={
    baseline:'The upper door opens on the right hinge. The freezer drawer stays closed.',
    appearance:'The upper door turns orange, with a blue cabinet and dark freezer front.',
    scale:'The cabinet is 10% taller, 10% narrower and 2% shallower.',
    physics:'Door damping increases by 25% and hinge friction by 30%.',
    structure:'The hinge moves to the left. A magnetic latch acts as the door nears the seal.'
  };
  const {shell,leaf,model}=drawing(variant==='scale'?[.90,.98,1.1]:all,
    [sign*360.238,-324.311,1179.67],[0,0,sign],Math.PI/2,
    [-sign*277.525,-424.466,1179.476],[-sign*22,18],notes[variant]);
  const {box,rod}=shell;
  const body=paint?blue:'c0c3bf';
  // Toe kick, freezer drawer and inset ventilation grille.
  box(trim,0,23,56,768,694,80,7);
  for(const x of [-322,322]){
    for(const y of [-242,360])rod(rubber,x,y,15,37,30);
  }
  for(let i=0;i<4;i++)box(black,0,-325,37+i*14,692,4,7);
  box(body,0,76,351,802,722,530,9);
  box(rubber,0,-289,352,735,13,511,3);
  box(paint?trim:porcelain,0,-329,353,776,71,522,13);
  box(chrome,0,-416,571,618,31,44,12);
  for(const x of [-280,280])box(steel,x,-381,571,33,55,28,4);
  // Fresh food compartment. Only the upper leaf moves.
  box(body,0,410,1194,798,56,1162,8);
  box(body,0,76,1754,802,722,46,9);
  box(enamel,0,74,626,797,719,25,6);
  for(const s of [-1,1]){
    box(body,s*371,76,1182,60,722,1100,8);
    box('e6eef1',s*339,76,1185,7,684,1092,3);
    box('526273',s*330,70,1678,14,450,30,4);
    box('e6eef1',s*321,70,1678,6,412,20);
    for(const z of [997,1359]){
      box(steel,s*326,102,z,20,520,19,3);
      for(let j=1;j<=3;j++)box('526273',s*334,99,z+j*50,8,473,9);
    }
  }
  box('526273',0,367,1216,300,26,972,9);
  for(let i=0;i<7;i++)box(trim,0,353,1485+22*i,224,5,7);
  // Clear shelves and a crisper with a recessed top pull.
  for(const z of [859,1011,1365]){
    box(glass,0,95,z,668,515,15,4);
    box(chrome,0,-163,z,664,12,20,4);
    box(rubber,0,-169,z-6,628,3,3);
  }
  box(glass,0,-156,741,642,22,193,6);
  box('526273',0,-170,813,635,22,43,6);
  box(trim,0,-182,806,342,6,13,3);
  for(const x of [-314,314])box(glass,x,99,738,15,509,190);
  for(const z of [629,1763]){
    box(steel,sign*361,-300,z,61,86,17,4);
    rod(chrome,sign*360.238,-324.311,z,17,28);
  }
  leaf.box(paint?amber:porcelain,-sign*10,-334,1199,743,44,1141,12);
  leaf.box('526273',-sign*10,-309,1199,714,11,1103,5);
  for(const s of [-1,1]){
    leaf.box(rubber,s*349-sign*10,-297,1199,14,24,1084,5);
    leaf.box(rubber,-sign*10,-297,1199+s*543,712,24,14,5);
  }
  // Vertical brushed grip and mounting pads.
  const x=-sign*277.525;
  leaf.box(chrome,x,-424.466,1179.476,48.58,26,642,11);
  for(const z of [880,1478]){
    leaf.box(steel,x,-385,z,37,71,33,6);
    leaf.box(trim,x,-358,z,49,7,44,4);
  }
  leaf.box(steel,sign*236,-357,1652,122,4,27,2);
  leaf.box(trim,sign*236,-359,1652,103,2,12,2);
  leaf.box(lamp,sign*200,-361,1652,11,2,5);
  for(const z of [709,1044,1426]){
    leaf.box(enamel,0,-251,z,558,109,12,4);
    leaf.box(glass,0,-199,z+49,558,11,96,4);
    leaf.box(steel,0,-199,z+95,558,12,7,2);
    for(const s of [-1,1])leaf.box(glass,s*274,-251,z+49,10,109,95,3);
  }
  if(mirror){
    leaf.box(trim,309,-293,1181,33,26,62,3);
    box(steel,348,-285,1181,28,8,64);
  }
  return model;
}

function windowFrame(variant){
  const slider=variant==='structure', paint=variant==='appearance';
  const notes={
    baseline:'The left sash swings outward on two hinges along the jamb.',
    appearance:'A blue sash and orange surround replace the light sash and dark frame.',
    scale:'The opening is 18% wider and 8% shorter.',
    physics:'Hinge damping increases by 35% and hinge friction by 20%.',
    structure:'The left sash slides 370 mm to the right, in front of the fixed pane.'
  };
  const {shell,leaf,model}=drawing(variant==='scale'?[1.18,.95,.92]:all,
    [-451,slider?-55:2,466],slider?[1,0,0]:[0,0,-1],slider ? .37:100*Math.PI/180,
    slider?[-46,-140,466]:[-27,-29,416],[slider?22:12,15],notes[variant],!slider);
  const {box,rod}=shell;
  const casing=paint?amber:trim, panel=paint?blue:porcelain;
  const depth=slider?143:67, offset=slider?-6:26;
  // Rebated outer frame, two tracks on the sliding model and an oak sill.
  box('d8b187',0,offset-8,10,1010,depth+62,20,4);
  box(casing,0,offset,919,966,depth,35,3);
  box(casing,0,offset,29,966,depth,17,3);
  if(!slider)box(casing,0,42,467,18,23,857,2);
  for(const z of [42,896]){
    box(casing,0,offset,z===42?40:z,912,depth,8,2);
    box(steel,0,offset-depth/2,z,898,2,3,1);
  }
  for(const s of [-1,1]){
    box(casing,s*468,offset,469,30,depth,872,3);
    box(steel,s*465,offset-depth/2,476,4,2,862);
    if(slider){
      for(const y of [-45,35])box(steel,0,y,466+s*427,905,13,14);
    }else{
      for(const z of [170,762]){
        rod(chrome,s*451,2,z,9,92);
        rod(brass,s*451,2,z,10,7);
        box(steel,s*461,0,z,24,7,54);
      }
    }
  }
  function sash(p,s,y){
    if(!slider){
      for(const z of [170,762])p.box(steel,s*434,7,z,34,15,72,3);
    }
    const x=s*225;
    for(const t of [-1,1]){
      p.box(panel,x+208*t,y,466,31,25,844,3);
      p.box(panel,x,y,466+403*t,386,25,38,3);
      p.box(trim,x+187*t,y,466,13,14,769);
      p.box(trim,x,y,466+381*t,369,14,8);
      p.box('526273',x+191*t,y-12,466,4,3,768);
      p.box('526273',x,y-12,466+388*t,377,3,4);
    }
    p.box(glass,x,y+3,466,362,4,756,1);
    if(!slider){
      p.box(steel,s*27,y-13,416,23,6,112,3);
      pull(p,s*27,-29,416,y-17,64,7,brass);
    }
  }
  sash(leaf,-1,slider?-45:12);
  sash(shell,1,slider?35:12);
  if(slider)pull(leaf,-46,-140,466,-57,100,9,chrome);
  return model;
}

export function fixture(id,variant='baseline'){
  return {dishwasher,fridge,window:windowFrame}[id](variant);
}
