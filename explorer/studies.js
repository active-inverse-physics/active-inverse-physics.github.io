import samples from './study-samples.js';

// Household observations use the same outward command (downward for the
// toaster). The last column gives the time highlighted for force comparison.
const households={
  drawer:['Drawer cabinet','Linear slide','Bottom hinge',.27],
  dishwasher:['Dishwasher','Bottom hinge','Left hinge',.27],
  microwave:['Microwave','Left hinge','Bottom hinge',.09],
  fridge:['Refrigerator','Right hinge','Left hinge and latch',.21],
  toaster:['Toaster','Downward slide','Upward slide and latch',.27],
  oven:['Countertop oven','Bottom hinge','Top hinge',.09],
  window:['Window','Left hinge','Horizontal slide',.21]
};
const changes={
  drawer:'The drawer slides out on rails. The tilt-out bin pivots about its lower edge.',
  dishwasher:'Moving the hinge to the left makes the door swing sideways instead of folding down.',
  microwave:'The side hinge carries the handle to the left. The bottom hinge carries it down.',
  fridge:'The doors open in opposite directions. The second door also has a magnetic latch.',
  toaster:'The downward push moves the original lever. The second lever can only move up.',
  oven:'The same pull sends one handle down and the other up.',
  window:'The outward pull opens the hinged pane. The sliding pane needs a sideways push.'
};
const machines={
  turntable:['Turntable','Push right','Low',164,'R0 predicts a straight slide. By R2, the handle follows the measured arc.'],
  winder:['Yarn winder','Push right','High',49,'R0 predicts a straight slide. R2 recovers the arc traced by the crank.'],
  cam:['Cam lift','Lift','High',197,'Both checkpoints predict rotation. R2 stops at 24°, while R6 reaches the measured 71° turn.'],
  rail:['Telescopic rail','Pull right','Low',251,'The earlier twin stops at 61.5 mm. R10 recovers the travel of both rail stages.'],
  lift:['Counterweighted lift','Lift','Low',241,'R10 allows only downward travel. R15 also captures the upward stroke and the drop of the counterweight.'],
  syringe:['Syringe plunger','Push left','High',259,'R10 predicts a hinge that barely moves. R15 captures the straight plunger stroke.'],
  bolt:['Sliding bolt','Slide left','Low',391,'R10 slides past the stop. R15 finds the stop on probe three and checks it on probe four.']
};
const rounds={
  checkpoints:{turntable:[0,2],rail:[2,10],bolt:[10,15]},
  noise:{winder:[0,2],cam:[2,6],rail:[6,10],lift:[10,15],syringe:[10,15],bolt:[10,15]}
};
const variants={structure:'Structure',appearance:'Appearance',scale:'Scale',physics:'Dynamics'};
export function catalog(study) {
  return Object.keys(samples[study]).filter(id=>id!=='times').map(id=>({
    id,label:(households[id]||machines[id])[0],
    noise:study==='noise'?machines[id][2]:''
  }));
}
export function comparison(study,id,choice) {
  const times=samples[study].times, channels=samples[study][id];
  if(study==='households'){
    const [label,action,other,forceTime]=households[id];
    const variant=choice||'structure';
    function model(version) {
      const channel={baseline:0,appearance:0,scale:2,physics:4,structure:6}[version];
      const rotation=version==='structure'? !['window','toaster'].includes(id) : !['drawer','toaster'].includes(id);
      return {id,version,label:variants[version]||'Original',
        action:version==='structure'?other:action,
        values:channels[channel],force:channels[channel+1],unit:rotation?'°':' mm'};
    }
    return {id,label,options:variants,choice:variant,times,
      info:id==='toaster'?'Downward push':'Outward pull',
      start:times.indexOf(variant==='physics'?forceTime:1.74),
      panels:[model('baseline'),model(variant)],note:variant==='structure'?changes[id]:null};
  }
  const [label,action,noise,number,note]=machines[id];
  const [a,b]=rounds[study][id], options={early:'R'+a,late:'R'+b};
  function model(version) {
    const wrongJoint=version==='early' && ['turntable','winder','syringe'].includes(id);
    const rotation=wrongJoint?id==='syringe':['turntable','winder','cam'].includes(id);
    return {id,version,label:options[version]||'Ground truth',
      action:rotation?'Rotation':'Translation',unit:rotation?'°':' mm',
      values:channels[{early:0,late:1,truth:2}[version]]};
  }
  const selected=choice||'early';
  return {id,label,choice:selected,options,times,start:times.indexOf(1.15),
    info:action+' · '+noise.toLowerCase()+' noise · #'+number,
    panels:[model('truth'),model(selected)],note};
}
