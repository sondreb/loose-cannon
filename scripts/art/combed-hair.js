import * as T from "three";

const pi=Math.PI, {sin,cos,abs}=Math;
let fibres;
function fibreMap(){
  // Vertical fibres run from the root of each spline to its tip. Tile the
  // grain around its cross-section, leaving the broad highlights to the light.
  const c=document.createElement("canvas");
  c.width=128;c.height=256;
  const ctx=c.getContext("2d");
  ctx.fillStyle="#ececec";ctx.fillRect(0,0,128,256);
  for(let i=0;i<145;i++){
    const x=(i*97.93)%128;
    ctx.beginPath();ctx.moveTo(x,0);
    ctx.bezierCurveTo(x+sin(i)*5,85,x+cos(i)*5,170,x,256);
    ctx.strokeStyle=["#fff","#727272","#eee","#b9b9b9","#3d3d3d","#fff","#ddd"][i%7];
    ctx.lineWidth=.36+(i*13%11)/14;
    ctx.stroke();
  }
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

// Bundle all locks into one indexed mesh. A transported frame keeps each
// ribbon of hair continuous through changes of curvature and tight curls.
export function comb(profile){
  const xyz=[],uv=[],colors=[],indices=[];
  const {cut,hair}=profile;
  const tone=new T.Color("#"+hair).multiplyScalar(cut==="curls"?1.04:.91);
  const light=tone.clone().multiplyScalar(1.34).lerp(new T.Color("#c0a298"),.038);
  let seed=profile.landmarks[0]+1;
  const rand=()=>(seed=seed*16807%2147483647)/2147483647;
  function lock(points,r,flat=.74,tint=tone,steps=13,tip=.025){
    // Round off short changes in direction before sampling the spline.
    const control=points.map(p=>new T.Vector3(...p));
    const path=new T.CatmullRomCurve3(control.map((p,i)=>i===0||i===control.length-1?p:
      p.clone().lerp(control[i-1].clone().lerp(control[i+1],.5),points.length>12?.21:.14)));
    steps=Math.round(steps*(cut==="curls"?1.53:1.21));
    path.arcLengthDivisions=steps*4;
    const frames=path.computeFrenetFrames(steps,false);
    const n=r<.004?4:7,start=xyz.length/3;
    const shade=.73+rand()*.56;
    for(let i=0;i<=steps;i++){
      const t=i/steps,pos=path.getPointAt(t);
      const radius=r*(.47+.6*sin(pi*(t*.89+.1)))*(1-(1-tip)*t**3.1);
      for(let j=0;j<=n;j++){
        const a=j/n*pi*2;
        const v=pos.clone().addScaledVector(frames.normals[i],cos(a)*radius)
          .addScaledVector(frames.binormals[i],flat*sin(a)*radius);
        xyz.push(v.x,v.y,v.z);
        uv.push(j/n,1-t);
        const value=shade*(.34+.91*Math.min(1,t*3.2))*(.9+.12*sin(a*3+.5*t));
        colors.push(tint.r*value,tint.g*value,tint.b*value);
        if(i && j){
          const k=start+i*(n+1)+j;
          indices.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
        }
      }
    }
  }
  const both=[-1,1];
  const long=["long","curls","waves","sweep","bob"].includes(cut);
  const bob=cut==="bob", curly=cut==="curls", sweep=cut==="sweep";
  const cropped=["crop","slick","pompadour","quiff","punk","tail","rolls","knot"].includes(cut);
  // Sweep from the part across the scalp to the nape. A ragged, less
  // regular outline and a few fine flyaways break up the larger masses.
  if(long || cropped || cut==="beanie" || cut==="braids"){
    for(const s of both)for(let i=0;i<20;i++){
      const f=i/19, a=.77+f*2.35, xx=sin(a)*s,zz=cos(a);
      const part=sweep?.074:cut==="waves"?-.072:curly?-.041:.008;
      const length=bob?.154+.024*rand():long?.32+rand()*.18:.084+rand()*.045;
      const hat=cut==="beanie"||cut==="braids";
      const thick=long?.197:hat?.166:cut==="crop"?.163:.171;
      const ends=[[part,.188,.082-f*.19],[part*.72+.105*xx,(cut==="crop"?.183:.224)+.014*rand(),zz*.172-.018],
        [xx*thick*.93,.129+rand()*.025,zz*thick-.022]];
      for(let j=0;j<=7;j++){
        const t=j/7,wave=(curly?.025:bob?.003:long?.014:.004)*sin(t*(curly?13:6)+f*6);
        const radius=thick*(1-(bob?.134:long?-.048:.29)*t*t)+wave;
        ends.push([xx*radius,.074-(length+.074)*t,zz*radius-.024+(long?.031:-.032)*t]);
      }
      if(hat)ends.splice(0,2);
      lock(ends,long?.031+rand()*.014:.017,.86,i%7===0?light:tone,long?20:12,bob?.19:.04);
    }
  }
  if(long && !bob){
    for(const s of both)for(let i=0;i<21;i++){
      const f=i/20,phase=rand()*pi*2;
      const root=sweep?.071:cut==="waves"?-.07:curly?-.082:-.022;
      const reach=sweep && s>0?.18:curly?.41:cut==="waves"?.31:.46;
      const path=[[root,.165,.082],[.093*s+root*.71,.205+rand()*.035,.142-f*.12],
        [s*(.134+.065*f),.119+rand()*.05,.147-f*.073]];
      const len=reach*(.68+rand()*.55);
      for(let j=0;j<=17;j++){
        const t=j/17,y=.108-t*(len+.108);
        const a=phase+t*(curly?18+4*sin(i):cut==="waves"?8.2:5.6);
        const r=(curly?.031:cut==="waves"?.025:.013)*(.68+t*.48);
        path.push([s*(.146+.066*f+.058*t+sin(a)*r+(curly?.022:0)),y,.129-.117*f+cos(a)*r+.029*t]);
      }
      lock(path,i%4===0?.005:.014+rand()*.014,.8,i%7===1?light:tone,curly?34:23);
      if(i%2===0){
        const wisp=path.map(([x,y,z],j)=>[x+s*.016*sin(j*.52+i),y+.01*cos(j*.9),z+.023+.018*sin(j*.41+i)]);
        lock(wisp,.0017+.001*sin(i),.84,i%4?light:tone,29);
      }
    }
    // Sweep the front sections away from the part along the temples.
    const part=sweep?.081:curly?-.033:-.062;
    for(const s of both)for(let j=0;j<13;j++){
      const f=j/12;
      lock([[part,.146,.093],[part+s*.018,.173+.017*f,.154-f*.022],
        [s*(.097+.052*f),.159+.062*f,.143-.03*f],
        [s*(.146+.033*f),.085+.062*f,.102+.029*f],
        [s*(.164+.037*f),-.033+.091*f,.085]],
        .014+rand()*.008,.66,j%7===2?light:tone,17);
    }
    if(curly){
      // A loose section curls forward across the part and ends at the temple.
      for(let j=0;j<14;j++){
        const u=j/13;
        lock([[-.09,.126,.077],[-.103,.182,.111],[-.063+u*.04,.193+u*.048,.152-u*.041],
          [.069+u*.06,.163+u*.065,.149+.026*sin(7*u)],[.13+.036*u,.138,.158],[.146+u*.025,.088,.193],
          [.191+u*.012,.022,.164],[.21,-.088,.119]],j%4===0?.002:.012,.64,j%3? tone:light,24);
      }
    }
    // Part and temple wisps.
    for(let i=0;i<5;i++){
      const d=i*.006;
      if(sweep)lock([[.09,.179,.097],[.051-d,.213,.16],[ -.101-d,.111,.186-d],[-.13-d,.009,.167-d],[-.139-d,-.101,.142-d]],.018,.65,i===3?light:tone);
      else lock([[part,.168,.082],[part-.048,.155,.146],[-.141-d,.079,.142],[-.128-d,-.011,.153-d],[-.159,-.111,.113]],.005,.66,i===3?light:tone);
    }
  }
  if(bob){
    for(let i=0;i<=25;i++){
      const n=(i-12.5)/12.5;
      lock([[n*.037,.2,.045],[n*.095,.19,.149],[n*.149,.117,.194-n*n*.057],
        [n*.158,.052+rand()*.021,.197-n*n*.067]],.014+rand()*.004,.7,i%9===0?light:tone,12,.22);
    }
  }
  if(sweep || cut==="tail"){
    const pony=profile.outfit==="leopard";
    for(let i=0;i<21;i++){
      const a=i*2.4,dx=.087*cos(a);
      const l=rand()*.23+.25;
      lock([[.01,.143,-.124],[dx,.257+.037*sin(a),-.204],
        [dx*1.24,.151,-.282-.045*sin(a)],[dx*1.13+.035,-.055,-.292-.04*sin(a)],
        [dx*1.25+.058,-l,-.219+.038*cos(a)]],pony?.039:.026,.82,i%8? tone:light,15);
    }
    if(cut==="tail")for(let i=0;i<7;i++)lock([[.06,.172,.052],[.004,.197,.154],[-.113,.123,.149+i*.005],[-.15,-.012,.103+i*.008]],.014);
  }
  if(cut==="knot"||cut==="slick"){
    for(let j=-20;j<=20;j++){
      const f=j/20,x=.153*f;
      lock([[x,.111-.035*f*f,.092-.068*f*f],[x,.147-.062*f*f+rand()*.015,.132-.081*f*f],
        [x*.94,.217-.105*f*f,.068],[x*.89,.219-.093*f*f,-.068],
        [x*.42,.175,-.167],[x*.17,cut==="knot"?.205:-.05,-.179]],
        .014+rand()*.006,.66,j%9? tone:light,18);
    }
  }
  if(["crop","punk","pompadour","quiff"].includes(cut)){
    const height=cut==="pompadour"?.26:cut==="quiff"?.235:.216;
    for(let i=-13;i<=13;i++){
      const f=i/13,x=.128*f;
      const y=height-.058*f*f+rand()*.013;
      const lift=cut==="punk"?.044*rand():0;
      if(cut==="crop"){
        const fuzz=rand()*.017;
        lock([[x*.82,.143,-.14],[x*.8,.231-.066*f*f,-.058],[x*.8,.236-.062*f*f,.048],
          [x*.83,.201-.052*f*f,.117],[x*.85,.127+fuzz-.032*f*f,.145-.042*f*f]],.015,.65,i%8?tone:light);
        continue;
      }
      lock([[x,.089-.058*f*f,.105-.044*f*f],[x-.013,.121+.012*sin(i)-.02*f*f,.151-.044*f*f],
        [x+.023,y+lift-.023,.136],[x+.034,y+lift,.077],[x+.031,y-.004,.003],[x+.012,.175,-.131],[x,.048,-.19]],
        .019,.71,i%7===0?light:tone);
      if(cut==="punk"){
        const h=.156;
        lock([[x,.137,.105],[x+.024,.211,.061],[x+rand()*.085-.037,.212+h*rand(),rand()*.19-.031]],.02);
      }
    }
    if(cut==="crop")for(const s of both)for(let j=0;j<6;j++){
      lock([[s*.116,.146,.061],[s*.141,.077+j*.004,.089-j*.009],[s*.163,.005,.026-j*.007]],.007,.63);
    }
    if(cut==="pompadour"||cut==="quiff"){
      for(let i=0;i<6;i++)lock([[-.016,.19,.06],[-.062,.189,.165],[-.141,.108,.149+i*.004],[-.121,.042,.154]],.01);
    }
  }
  if(cut==="hawk"){
    for(let i=0;i<29;i++){
      const a=-.61+2.34*i/28,x=(rand()-.5)*.132;
      const length=.29+rand()*.082;
      lock([[x,.135*cos(a),-.164*sin(a)],[x,.221*cos(a),-.206*sin(a)],
        [x-.082+rand()*.101,length*cos(a),-length*sin(a)]],.024);
    }
    for(let j=0;j<14;j++){
      const d=j*.005;
      lock([[.007,.197,.042],[-.052,.205,.163],[-.111-d,.099,.15+d*.42],[-.167-d,.012,.127+d*.69]],.018,.78,j%6===2?light:tone);
    }
  }
  if(cut==="braids")for(const s of both){
    for(let i=0;i<3;i++){
      const path=Array.from({length:37},(_,j)=>{
        const f=j/36,t=i*pi*2/3+f*21;
        return [s*(.164+.024*sin(t)),.095-.623*f,Math.min(.221,.018+f*.38)+cos(t)*.022];
      });
      lock(path,.028,.94,i===0?light:tone,42,.36);
    }
  }
  if(cut==="afro")for(let i=0;i<142;i++){
    const a=i*2.3999,r=.26+rand()*.063;
    const x=sin(a)*r,y=.13+cos(a)*r*.79,z=-.175+rand()*.137;
    const points=Array.from({length:9},(_,j)=>[x+.034*cos(j*1.33),y+.03*sin(j*1.33),z+j*.015]);
    lock(points,.014,.91,i%13===0?light:tone,11);
  }
  // Fine hairs break the outline of the part and soften the hairline.
  if(long||cropped && cut!=="crop")for(const s of both)for(let j=0;j<14;j++){
    const f=j/13,reach=long?.153:.088;
    lock([[s*.048,.168,.044],[s*.107,.226+.028*rand(),.099-.06*f],
      [s*(long?.191:.15),.147+rand()*.031,.124-.075*f],
      [s*(long?.213:.169),.073,.134-.101*f],[s*(long?.181:.156),.075-reach*rand(),.113-.084*f]],
      .0009+.001*rand(),.73,j%4? tone:light,12);
  }
  if(!indices.length)return;
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mat=new T.MeshPhysicalMaterial({map:fibres??=fibreMap(),vertexColors:true,
    roughness:.56,specularIntensity:.46,anisotropy:.5,anisotropyRotation:pi/2});
  mat.name="hair-fibres";
  const mesh=new T.Mesh(geo,mat);
  mesh.name="combedHair";
  return mesh;
}
