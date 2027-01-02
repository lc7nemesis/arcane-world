// All patterning is baked at construction. The spine, limbs and tail use the
// existing opaque fur finish. Palm and wrist stay in the swappable fist batch.
const bell=(x,r)=>Math.exp(-((x/r)**2));
export function bestialCoat(T,a,mat,form,strand){
  const wolf=a.kind==='wolf',tiger=a.kind==='tiger',lion=a.kind==='lion',ape=a.kind==='simian';
  const fur=mat(a.fur),light=mat(a.light),nail=mat(wolf?0x463834:0xe9cd9f);
  const paw=fur.clone();
  paw.color.multiplyScalar(ape?.42:.74);
  const dark=new T.Color(tiger?0x190f0b:wolf?0x373d48:lion?0x713817:0x391f16);
  const tint=new T.Color();
  function coat(part,zone,side=0){
    const g=part.geometry,p=g.attributes.position;
    const rgb=new Float32Array(3*p.count);
    part.userData.fur=true;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const axis=Math.abs(x),outer=side*x;
      const front=T.MathUtils.smoothstep(z,-.01,.1);
      const chest=zone==='torso';
      const bib=chest?front*bell(axis,.083+.083*bell(y-1.49,.12))*T.MathUtils.smoothstep(y,1,1.27)
        :zone==='paw'?.56:.55*T.MathUtils.smoothstep(-outer,.014,.1);
      const phase=zone==='arm'?1.2:zone==='leg'?2.7:0;
      const grain=Math.sin(83*x+16*y+35*z)*Math.cos(48*y-21*x);
      const shadow=chest?bell(x,.02)*bell(y-1.39,.19)+.68*bell(y-1.405+.24*axis,.017)*front:0;
      tint.copy(fur.color).lerp(light.color,bib*(lion?.59:ape?.41:.94));
      if(tiger&&zone!=='paw'){
        const stripe=Math.sin(34*y+phase+1.8*Math.sin(13*z+6*x)+12*axis+.48*Math.sin(22*y+7*x));
        const mask=chest?1-front*bell(axis,.152):T.MathUtils.smoothstep(outer,-.04,.058);
        tint.lerp(dark,.98*mask*T.MathUtils.smoothstep(stripe,.27,.85));
      }else if(wolf||ape){
        tint.lerp(dark,(1-front)*(.36+.2*grain)+.09);
      }
      tint.multiplyScalar(.99+.09*grain-.21*shadow).toArray(rgb,i*3);
    }
    g.setAttribute('color',new T.BufferAttribute(rgb,3));
    return part;
  }
  function torso(player){
    // Closed pelvic arch and a continuous surface to the trapezius.
    coat(form(player,fur,[
      [.861,.082,.077,-.006],[.89,.153,.111,-.008],[.944,.201,.134,-.009],
      [.994,.209,.138,-.011],[1.047,.194,.13,-.006],[1.099,.178,.12,0],
      [1.15,.173,.119,0],[1.19,.174,.123,0],[1.226,.178,.125,0],
      [1.262,.184,.13,0],[1.3,.19,.134,0],[1.342,.205,.139,0],
      [1.381,.219,.146,0],[1.409,.236,.155,0],[1.445,.251,.164,0],
      [1.481,.262,.166,0],[1.521,.269,.151,0],[1.552,.253,.135,0],
      [1.584,.203,.119,-.006],[1.62,.132,.102,-.01],[1.652,.092,.087,-.01]
    ],32,(p,u,v)=>{
      const x=Math.abs(p.x),y=p.y;
      const pec=bell(y-1.464+.12*x,.06),abs=bell(y-1.26,.143);
      const mass=ape?.74:lion?1.18:tiger?1.1:1;
      if(v>0)p.z+=mass*v*(pec*(.025*bell(x-.108,.081)-.009*bell(x,.018))
        +abs*((.014+.006*Math.cos(88*y))*bell(x-.047,.044)-.006*bell(x,.013))
        +.009*bell(x-.134,.028)*bell(y-1.271,.114));
      else p.z-=mass*(-v)*bell(y-1.449,.132)*(.018*bell(x-.122,.067)-.013*bell(x,.023));
      p.x+=u*.008*bell(y-1.4,.08);
    }),'torso');
    // Short collar tufts lie along the sternum, away from dorsal mounts.
    const mane=lion?[mat(0x643119),mat(0x854524)]:null;
    if(!ape)for(let i=-3;i<=3;i++){
      const q=Math.abs(i),x=i*.044;
      const part=strand(player,lion?mane[q%2]:light,[
        [x,1.635,.059,.034],[x*1.07,1.56,.133,.039],
        [x*1.13,1.498,.185-.005*q,.031],
        [x*1.26,(lion?1.31:1.384)+.039*q+.013*Math.sin(i*5),.182-.008*q,.002]],6,5);
      part.userData.fur=part.userData.trim=true;
    }
  }
  function leg(s,shin,foot){
    coat(form(shin,fur,[[-.439,.052,.054,-.013],[-.393,.053,.057,-.013],
      [-.337,.057,.061,-.017],[-.281,.064,.073,-.021],[-.224,.075,.086,-.024],
      [-.174,.085,.094,-.025],[-.123,.082,.089,-.017],[-.083,.075,.076,-.007],
      [-.049,.07,.07,0]],16,(p,u,v)=>{p.z+=.007*Math.max(0,v)*bell(u,.28);},false),'leg',s);
    // Match the original sole plane in shin coordinates.
    coat(form(foot,fur,[[-.513,.064,.092,.017],[-.502,.081,.121,.031],
      [-.476,.085,.125,.033],[-.451,.077,.113,.026],[-.42,.065,.091,.005],
      [-.39,.059,.065,-.013],[-.365,.051,.052,-.013]],16,
      (p,u,v)=>{p.x*=.89+.19*v;}),'paw',s);
    const n=ape?5:4;
    for(let j=0;j<n;j++){
      const t=j-(n-1)/2,x=s*t*(ape?.032:.041),z=.174-.013*t*t;
      coat(form(foot,fur,[[-.512,.014,.024,z-.022,x],[-.497,.022,.044,z-.019,x],
        [-.475,.022,.041,z-.021,x],[-.456,.013,.024,z-.038,x]],8),'paw',s);
      if(!ape)strand(foot,nail,[[x,-.478,z+.007,.009],[x,-.485,z+.028,.007],
        [x,-.501,z+.042,.001]],5,3).userData.trim=true;
    }
  }
  return {torso,paint:coat,leg,paw,nail,fur};
}
