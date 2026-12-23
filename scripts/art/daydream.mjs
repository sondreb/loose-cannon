// Original 32-bar yacht set, 120 BPM. Run with node scripts/art/daydream.mjs (ffmpeg on PATH).
import {spawnSync} from "node:child_process";
const sr=44100, beat=sr/2, n=128*beat;
const l=new Float32Array(n), r=new Float32Array(n);
const sin=x=>Math.sin(2*Math.PI*x);
const hz=m=>440*2**((m-69)/12);
let seed=860;
function play(start,duration,amp,pan,synth){
  const base=Math.round(start*beat);
  for(let i=0;i<duration*beat;i++){
    const j=(base+i)%n, t=i/sr;
    const sample=synth(t,i)*amp*Math.min(1,i/64,(duration*beat-i)/550);
    l[j]+=sample*(1-pan);
    r[j]+=sample*(1+pan);
  }
}
function noise(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return seed/2147483648-1;
}
const chords=[[38,53,57,60,64],[34,53,57,62,65],[41,52,55,57,60],[36,52,55,58,62]];
const hook=[69,72,76,74,72,69,67,65, 69,70,74,77,76,74,72,69,
            69,72,76,79,81,79,76,72, 67,70,74,76,74,72,67,64];
for(let b=0;b<32;b++){
  const k=b*4, [root,...keys]=chords[b%4], drop=b>=16 && b<20;
  for(let q=0;q<4;q++){
    if(!drop && !(b%8===7 && q===3))
      play(k+q,.86,.7,0,t=>(sin(51*t+3.2*(1-Math.exp(-48*t)))+.16*noise()*Math.exp(-200*t))*Math.exp(-9*t));
    if(q%2)play(k+q,.45,.31,.1,t=>noise()*(.4+.6*sin(1200*t))*Math.exp(-22*t)*(t<.036?1+sin(69*t):1));
    for(let j=0;j<4;j++){
      let prev=0;
      if(drop && j!==2)continue;
      play(k+q+j*.25+(j%2?.024:0),.39,j===2?.095:.036,j%2?-.42:.27,t=>{
        const x=noise(), hi=x-prev;prev=x;return hi*Math.exp(-(j===2?22:71)*t);
      });
    }
    if(!drop)for(const offset of q%2?[.5,.78]:[.02,.5]){
      const f=hz(root+(offset>.7?12:q===3?7:0));
      play(k+q+offset,offset>.7?.22:.42,.36,0,t=>Math.tanh(1.3*sin(f*t)+.28*sin(2*f*t)+.17*sin(3*f*t))*Math.exp(-5*t));
    }
    if(q%2===0 || !drop)keys.forEach((m,i)=>{
      const f=hz(m);
      play(k+q+(drop?0:.5)+.008*i,drop?2.7:.85,.077,i%2?.35:-.35,t=>
        (sin(t*f+.23*sin(t*f*2))+sin(t*f*1.004)*.66)*Math.exp(-(drop?1.8:8)*t)*Math.min(1,t*80));
    });
    if(b>=4 && (b<16 || b>=20) && q!==2){
      for(const j of [0,1]){
        if(b<8 && j || b%4===3 && q===3 && j)continue;
        const f=hz(hook[b%4*8+q*2+j]+(b>=24 && b%2?12:0));
        const note=k+q+(j?.76:q===1?.24:0);
        for(const echo of [0,1,2])play(note+echo*.75,1.32,.14*.29**echo,echo===1?-.62:echo===2?.63:.05,t=>
          (sin(f*t+.6*sin(2.01*f*t)*Math.exp(-13*t))+.25*sin(3.02*f*t))*Math.exp(-6*t));
      }
    }
  }
  if(b%8===7)for(let j=0;j<8;j++)play(k+3+j/8,.17,.08+j*.016,-.1,t=>(noise()+sin(167*t))*Math.exp(-45*t));
}
// Circular room reflections preserve the tail across the loop.
const pcm=new Int16Array(n*2);
for(let i=0;i<n;i++){
  const a=(n+i-1821)%n,d=(n+i-3401)%n;
  pcm[i*2]=Math.tanh(l[i]+r[a]*.13+l[d]*.09)*28600;
  pcm[i*2+1]=Math.tanh(r[i]+l[a]*.12+r[d]*.11)*28600;
}
const out=spawnSync("ffmpeg",["-loglevel","error","-y","-f","s16le","-ar",String(sr),"-ac","2","-i","-","-b:a","160k","-metadata","title=Daydream - North Pier","packages/client/public/music/daydream.mp3"],{input:Buffer.from(pcm.buffer)});
if(out.status)throw Error(out.stderr.toString());
