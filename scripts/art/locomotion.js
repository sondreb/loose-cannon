// Metres in the unscaled skeleton. The shoe pivot lies 95 mm above the
// sole. The stance foot travels back at constant speed, then recovers on a
// cubic with the same velocity at toe-off and the next heel strike.
const stance=.58, reach=.245;
const ease=t=>t*t*(3-2*t);
export function footfall(cycle,hipHeight){
  const u=cycle-Math.floor(cycle);
  let z,pitch,lift=0;
  if(u<stance){
    const t=u/stance;
    z=reach*(1-2*t);
    pitch=-.146*(1-ease(Math.min(1,t/.21)))+.222*ease(Math.max(0,(t-.69)/.31));
  }else{
    const t=(u-stance)/(1-stance);
    z=reach*(2*ease(t)-1)-2*reach*(1-stance)/stance*t*(1-t)*(1-2*t);
    pitch=.222-.368*ease(t)+.13*Math.sin(Math.PI*2*t)*Math.sin(Math.PI*t);
    lift=.085*Math.sin(Math.PI*t)**2;
  }
  // Roll around the contact point, not the middle of the boot.
  const pivot=pitch<0?-.124:.236;
  const ankleY=.095*Math.cos(pitch)+pivot*Math.sin(pitch)+lift;
  z+=pivot*(1-Math.cos(pitch))+.095*Math.sin(pitch);
  const drop=hipHeight-ankleY;
  const knee=2*Math.acos(Math.min(1,Math.hypot(z,drop)/.816));
  const thigh=Math.atan2(-z,drop)-knee/2;
  return {thigh,knee,ankle:pitch-thigh-knee};
}

export function hipLevel(phase){
  return .891-.014*Math.cos(phase*2-.46);
}
