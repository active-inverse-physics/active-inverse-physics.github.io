// Display reconstructions for AIP #49, #197, #251 and #259. Joint frames are
// taken from the local MJCF models. Geometry below is built in millimetres.
// Syringe fixture dimensions reference the AIP RFW-A adaptation (RFW-A-LICENSE.txt).
const ink='23313e', dark='24282d', steel='8696a3', chrome='cdd3d6', slate='668398';
const brass='d3a768', teal='28615e', enamel='449888', ivory='f3f0e9', grip='bb8652';
const X=[1,0,0], Y=[0,-1,0], Z=[0,0,1], sides=[-1,1];
const mm=v=>v.map(n=>n*.001);
const turn=(axis,t)=>[Math.cos(t/2),...axis.map(n=>n*Math.sin(t/2))];
const ax={x:turn([0,1,0],Math.PI/2),y:turn(X,Math.PI/2),z:null};
function link(pivot,axis,rotate=false) {
  return pivot ? {shapes:[],pivot:mm(pivot),axis,rotate} : {shapes:[]};
}
function box(p,mat,x,y,z,w,d,h,r,rot=null) {
  p.shapes.push([mat,[w*.0005,d*.0005,h*.0005],mm([x,y,z]),rot,r==null?undefined:r*.001]);
}
function cyl(p,mat,x,y,z,r,h,dir='z',edge) {
  p.shapes.push([mat,[r*.001,h*.0005],mm([x,y,z]),typeof dir==='string'?ax[dir]:dir,edge==null?undefined:edge*.001]);
}
function screw(p,x,y,z,r=3) {
  cyl(p,chrome,x,y,z+.43,r,.95);
  cyl(p,dark,x,y,z+.94,r*.52,.2);
  box(p,steel,x,y,z+1.05,r*.96,.5,.1,.02,turn(Z,.48));
}
function plate(p,w,d,h) {
  box(p,ink,0,0,h/2,w,d,h,2.4);
  box(p,'7a9ca3',0,0,h-.35,w-3.2,d-3.2,2,1);
  for(const i of sides)for(const j of sides)screw(p,(w/2-9)*i,(d/2-9)*j,h+.65,3.7);
}
function winder() {
  const base=link(), crank=link([79,-44,115],Y,true);
  const theta=Math.atan2(.34200235639,.93969909451), s=Math.sin(theta), c=Math.cos(theta);
  const spool=link([-78,12,119],[s,0,c],true);
  spool.ratio=3;
  // Painted die-cast housing and rubber isolation feet.
  for(const i of sides)for(const j of sides) {
    cyl(base,dark,113*i,50*j,5,10,10);
    screw(base,113*i,50*j,27,3.5);
  }
  box(base,ink,0,0,16,281,146,14,6);
  box(base,'cfd3cd',0,0,20,280,145,15,7);
  box(base,teal,0,0,31,203,86,8,4);
  box(base,'cfd3cd',0,0,59,196,81,55,6);
  box(base,'cfd3cd',70,0,90,55,81,53,7);
  cyl(base,'cfd3cd',70,0,114,27.5,81,'y',4);
  cyl(base,slate,79,-41,115,16,5,'y');
  cyl(base,brass,79,-45,115,12,6,'y');
  for(let i=-3;i<=3;i++)box(base,ink,-5+i*8,-40.6,57,3,1,21,.45,turn(Y,-.32));
  box(base,'cfd3cd',-78,9,86,60,61,30,6);
  cyl(base,ink,-82,12,101,24,6);
  const tilt=turn([0,1,0],theta);
  for(const [t,r,h,m] of [[-25,25,44,teal],[-6,22,5,steel],[0,16,8,brass]])
    cyl(base,m,-78+t*s,12,119+t*c,r,h,tilt);
  // Curved wire guide bent around a mandrel. Its open eye guides the thread.
  cyl(base,steel,-117,-49,29,10,5);
  cyl(base,brass,-117,-49,35,4,9);
  function rod(x,z,u,v){
    cyl(base,chrome,(x+u)/2,-49,(z+v)/2,1.5,Math.hypot(u-x,v-z)+.9,
      turn([0,1,0],Math.atan2(u-x,v-z)),.45);
  }
  rod(-117,37,-117,188);
  for(let i=0;i<18;i++){
    const t=i*Math.PI/10;
    rod(-106-11*Math.cos(t),188+11*Math.sin(t),-106-11*Math.cos(t+Math.PI/10),188+11*Math.sin(t+Math.PI/10));
  }
  // The last length of thread meets the outside of the winding tangentially.
  const line=[54,18,-2], length=Math.hypot(...line);
  cyl(base,'417b77',-79,-40,178,.68,length,
    turn([-line[1]/Math.hypot(...line.slice(0,2)),line[0]/Math.hypot(...line.slice(0,2)),0],Math.acos(line[2]/length)));
  // Crank and the freely rolling grip share a centreline at a radius of 72 mm.
  cyl(crank,chrome,0,-7,0,8,16,'y');
  box(crank,steel,0,-14,-36,15,8,72,3.6);
  for(const z of [0,-72])cyl(crank,chrome,0,-14,z,8,9,'y');
  cyl(crank,ink,0,-19,0,4,2,'y');
  cyl(crank,chrome,0,-29,-72,5,24,'y');
  cyl(crank,dark,0,-57,-72,10,44,'y',3.8);
  for(const y of [-39,-75])cyl(crank,brass,0,y,-72,10.1,1.6,'y');
  cyl(crank,chrome,0,-79,-72,4,2,'y');
  function disc(mat,t,r,h,b=1){cyl(spool,mat,t*s,0,t*c,r,h,tilt,b)}
  disc(steel,5,20,9);
  disc(ivory,13,61,6,2.6);
  disc(brass,10,59,1.5,.6);
  disc(ivory,65,19,102,1.8);
  disc(ink,116,15,.4,.1);
  // Fine alternating ridges on the wound fibre and a contrasting thread end.
  for(let i=0;i<29;i++){
    const t=18+i*2.7, r=39+4*Math.sin(i*Math.PI/28);
    disc(['417b77','477f79','3c7673'][i%3],t,r,3.1,1.2);
  }
  for(let j=0;j<3;j++){
    const t=2*Math.PI*j/3;
    cyl(spool,slate,16*s+52*c*Math.cos(t),52*Math.sin(t),16*c-52*s*Math.cos(t),3.2,1,tilt);
  }
  box(spool,brass,105*s,-19,105*c,4,1.8,18,.65,tilt);
  return {parts:[base,crank,spool],range:[0,2*Math.PI],handle:mm([0,-63,-72]),view:[24,23]};
}
function cam() {
  const base=link(), wheel=link([0,0,74],Y,true), table=link([0,0,107],Z);
  // An eccentric disk supporting a flat tappet gives the exact sinusoidal lift.
  table.map=q=>.018*Math.sin(q);
  plate(base,184,91,12);
  for(const x of [-66,66]){
    cyl(base,ink,x,0,18,10,12);
    cyl(base,brass,x,0,24,8,2);
    cyl(base,chrome,x,0,81,4.5,115);
    screw(base,x,0,146);
  }
  box(base,ink,0,23,46,42,18,68,2.5);
  cyl(base,steel,0,19,74,14,20,'y');
  box(base,ink,0,0,141,148,17,10,1.5);
  cyl(base,brass,0,0,142,12,17);
  cyl(base,steel,0,0,151,7,2);
  cyl(wheel,enamel,18,0,0,33,18,'y',.6);
  cyl(wheel,ink,18,-9,0,29,5,'y');
  cyl(wheel,steel,18,-12,0,26,2,'y');
  for(let i=0;i<6;i++){
    const t=i*Math.PI/3,x=18+20*Math.cos(t),z=20*Math.sin(t);
    cyl(wheel,ink,x,-13,z,4,1.2,'y');
    cyl(wheel,chrome,x,-13.65,z,2.8,.4,'y');
    cyl(wheel,dark,x,-13.95,z,1.5,.3,'y');
  }
  box(wheel,teal,21,-13.25,0,21,.6,2,.2);
  for(const i of sides)box(wheel,teal,28,-13.3,i*2,8,.6,1.8,.2,turn(Y,-i*.55));
  cyl(wheel,brass,0,-16,0,9,6,'y');
  cyl(wheel,chrome,0,-39,0,6,46,'y');
  box(wheel,grip,14,-63,0,30,9,13,2.3);
  for(const x of [0,28])cyl(wheel,grip,x,-63,0,8,10,'y');
  cyl(wheel,chrome,0,-68,0,4,2,'y');
  cyl(wheel,chrome,28,-94,0,6,54,'y');
  cyl(wheel,grip,28,-137,0,10,35,'y');
  for(const y of [-124,-150])cyl(wheel,brass,28,y,0,10.25,1.5,'y');
  cyl(wheel,ink,28,-155,0,9,2,'y');
  cyl(wheel,chrome,28,-156,0,4,1,'y');
  box(table,chrome,0,0,2,63,23,4,.8);
  box(table,teal,0,0,6,52,20,5,1);
  cyl(table,chrome,0,0,46,4.5,76);
  box(table,teal,0,0,87,74,36,6,1.25);
  box(table,steel,0,0,91,65,29,2,.75);
  for(const i of sides)for(const j of sides)screw(table,i*28,j*10,92);
  for(let x=-20;x<=20;x+=5)box(table,ink,x,0,92,1.4,23,.3,.1);
  return {parts:[base,wheel,table],range:[-1.24,1.24],handle:mm([28,-137,0]),view:[32,20]};
}
function rail() {
  // Absolute pull of the grip. The middle race travels 47.04 mm before
  // the runner moves another 61.60 mm relative to that race.
  const base=link(), runner=link([24.64,-7.84,52],X), middle=link([13.44,11.2,52],X);
  middle.map=q=>Math.min(q,.04704);
  plate(base,253.12,107.52,13.7);
  box(base,ink,0,25.76,52,226.24,10.08,75,1.6);
  for(const z of [19,86])box(base,ink,0,17.92,z,226.24,22.4,7,1.2);
  for(let j=-10;j<=10;j++){
    box(base,j===0?brass:ivory,j*10,17.92,89.55,j%5===0?1.7:.85,j%5===0?14:8,.28,.12);
  }
  for(let j=-2;j<=2;j++){
    cyl(base,steel,j*44.8,20,51,5.2,2,'y');
    cyl(base,dark,j*44.8,18.85,51,3,.6,'y');
  }
  box(middle,teal,0,2.24,0,215.04,10.08,59,1);
  box(runner,steel,0,0,0,203.84,12.32,40,1.5);
  for(const sign of sides){
    box(middle,enamel,0,-3.36,26*sign,215.04,20.16,7,1);
    box(middle,ink,0,-13.48,26*sign,208,.3,1.4,.12);
    for(let i=-9;i<=9;i++)cyl(middle,chrome,i*11.2,-7.84,22.2*sign,2.2,7,'y',.42);
    box(runner,chrome,0,-6.72,18*sign,203.84,7.84,5,.9);
    box(runner,slate,0,-6.16,11*sign,190,.44,1.1,.12);
  }
  for(let i=0;i<5;i++){
    const x=-84+36.96*i;
    cyl(runner,slate,x,-6.72,0,4.76,3.36,'y');
    cyl(runner,ink,x,-8.96,0,3.17,2.24,'y');
    box(runner,dark,x,-10.1,0,4, .3,.8,.1,turn(Y,.64));
  }
  box(runner,ink,87.36,-20.16,0,24.64,30.24,15,1.6);
  cyl(runner,grip,87.36,-34.72,10,11.2,62);
  for(const z of [-20,40])cyl(runner,ink,87.36,-34.72,z,12.32,3);
  for(const z of [-16,12,35])cyl(runner,brass,87.36,-34.72,z,11.45,1.2);
  screw(runner,87.36,-34.72,41.5,3.2);
  return {parts:[base,runner,middle],range:[0,.1087],handle:mm([87.36,-34.72,21]),view:[-15,29]};
}
function syringe() {
  const base=link(), rod=link([96.28,0,36],[-1,0,0]);
  plate(base,243.6,65,8.3);
  // Clear barrel over the translating shaft, with two machined clamps.
  for(const x of [-69.6,2.32]){
    box(base,teal,x,0,21,15.08,31,24,2);
    cyl(base,teal,x,0,36,18,12.76,'x');
    cyl(base,steel,x,0,36,18.5,3.48,'x');
    cyl(base,chrome,x,-15.6,16,2.6,1,'y');
    cyl(base,ink,x,-16.2,16,1.3,.5,'y');
  }
  cyl(base,'8fa5ac',-37.12,0,36,13,106.72,'x',1.5);
  cyl(base,ivory,-84,0,36,13,12,'x');
  for(const x of [-86,-81])cyl(base,enamel,x,0,36,13.15,1,'x');
  cyl(base,steel,-95.12,0,36,8,11.6,'x');
  cyl(base,enamel,-111.36,0,36,3,23.2,'x');
  cyl(base,ink,-122.96,0,36,1.45,.23,'x');
  box(base,ivory,17.4,0,36,5.8,48,34,2);
  for(const y of [-17,17]){
    cyl(base,slate,20.5,y,36,2.5,1,'x');
    cyl(base,ink,21.1,y,36,1.25,.45,'x');
  }
  for(let i=0;i<=18;i++){
    const x=-60+i*2.9, d=i%3===0?9:5;
    box(base,ink,x,-13,36,.72,.75,d,.17);
    box(base,ink,x,0,49,.72,d,.75,.17);
  }
  cyl(rod,chrome,-48.72,0,0,5,81.2,'x');
  cyl(rod,dark,-88.16,0,0,11,8.12,'x');
  for(const x of [-90,-86])cyl(rod,teal,x,0,0,11.8,1.3,'x');
  cyl(rod,enamel,-11.6,0,0,16,5.8,'x');
  box(rod,'e2883c',0,0,0,20.88,28,31,3);
  for(let i=-2;i<=2;i++)box(rod,brass,i*2.98,0,15.5,1.16,16.8,.7,.3);
  cyl(rod,teal,11.6,0,0,11,2.32,'x');
  cyl(rod,chrome,13,0,0,4,.85,'x');
  cyl(rod,dark,13.57,0,0,1.7,.45,'x');
  return {parts:[base,rod],range:[0,.0594],handle:mm([0,0,4]),view:[25,26]};
}
export function machine(id) {
  return ({winder,cam,rail,syringe})[id]();
}
