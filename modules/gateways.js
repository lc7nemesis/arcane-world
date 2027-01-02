import {station} from './sentinel.js';
import {gate,lane,rim,routeY,routes} from './routes.js';

// Extrude dressed stone courses and radial voussoirs directly into one
// indexed batch. Local X follows the road, Z spans the opening.
export function gatewayData(){
  const positions=[],colors=[],uv=[],indices=[];
  function block(profile,depth,tone){
    const centre=profile.reduce(([z,y],[u,v])=>[z+u/4,y+v/4],[0,0]);
    function ring(x,inset){
      return profile.map(([z,y])=>[x,y+(centre[1]-y)*inset,z+(centre[0]-z)*inset]);
    }
    function face(a,b,c,d,shade){
      const n=positions.length/3;
      for(const v of [a,b,c,d]){
        positions.push(...v);
        const t=shade*tone;
        colors.push(t,t*.945,t*.835);
        uv.push((v[2]+v[0]*.73)/3,(v[1]+v[0]*.51)/3);
      }
      indices.push(n,n+1,n+2,n,n+2,n+3);
    }
    const rings=[ring(-depth,.115),ring(-depth+.05,0),ring(depth-.05,0),ring(depth,.115)];
    face(...rings[0],1);
    face(...rings[3].slice().reverse(),1);
    for(let j=0;j<3;j++)for(let i=0;i<4;i++){
      const a=rings[j],b=rings[j+1],k=(i+1)%4;
      face(a[i],b[i],b[k],a[k],j===1?.88:1.12);
    }
  }
  for(const side of [-1,1]){
    function course(y,h,w,d,tone){
      const l=side*3.88-w/2,r=l+w;
      block([[l,y],[r,y],[r,y+h],[l,y+h]],d,tone);
    }
    course(-.04,.39,1.76,1,.78);
    course(.35,.22,1.53,.87,1);
    for(let i=0;i<6;i++)course(.57+i*.55,.55,1.22+.055*Math.sin(4*i),.72+.04*Math.cos(i),.8+.12*Math.sin(i+side));
    course(3.87,.18,1.45,.86,1.05);
    course(4.05,.35,1.76,1,.86);
  }
  for(let i=0;i<17;i++){
    const a=i*Math.PI/17,b=(i+1)*Math.PI/17,key=i===8;
    const point=(t,r)=>[Math.cos(t)*r,4.4+Math.sin(t)*r];
    function wedge(lo,hi,d,tone){
      block([point(a,lo),point(a,hi),point(b,hi),point(b,lo)],d,tone);
    }
    wedge(key?3.02:3.25,key?4.83:4.48,key?1:.78+.03*Math.sin(i),key?1.15:.9+.11*Math.sin(i*7));
    if(!key)wedge(4.48,4.73,.85,.74);
  }
  return {positions,colors,uv,indices};
}

export function buildGateways(T,parent,{axis,level,masonry,noise}){
  const {positions,colors,uv,indices}=gatewayData();
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);
  g.computeVertexNormals();
  const rock=masonry.clone();
  rock.vertexColors=true;
  const arches=new T.InstancedMesh(g,rock,2);
  arches.castShadow=arches.receiveShadow=true;
  parent.add(arches);
  g.addEventListener('dispose',()=>rock.dispose());

  // Feather the fog banks against the hills. One shared texture, one
  // instanced draw. Fade sheets near the lens in either travel direction.
  const n=64,pixels=new Uint8Array(n*n*4);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const offset=4*(j*n+i),u=i/(n-1),v=j/(n-1);
    const soft=Math.min(1,6*u,6*(1-u),2.6*(1-v),6*v);
    const cloud=noise(i*.078,j*.14);
    pixels.fill(255,offset,offset+3);
    pixels[offset+3]=Math.round(255*soft*soft*(.48+.38*cloud));
  }
  const map=new T.DataTexture(pixels,n,n);
  map.magFilter=map.minFilter=T.LinearFilter;
  map.needsUpdate=true;
  const veil=new T.MeshBasicMaterial({map,color:0xa3b0b4,transparent:true,side:T.DoubleSide,depthWrite:false,fog:false});
  veil.forceSinglePass=true;
  veil.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',
      '#include <map_fragment>\n diffuseColor.a*=smoothstep(1.,5.,1./gl_FragCoord.w);');
  };
  const fog=new T.InstancedMesh(new T.PlaneGeometry(17,13),veil,10);
  fog.geometry.addEventListener('dispose',()=>{veil.dispose();map.dispose();});
  parent.add(fog);
  const m=new T.Matrix4(),y=routeY(level);
  for(const [i,{side}] of routes.entries()){
    const z=station+side*lane;
    arches.setMatrixAt(i,m.makeTranslation(axis+rim-gate,y,z));
    for(let j=0;j<5;j++){
      m.makeRotationY(Math.PI/2);
      fog.setMatrixAt(i*5+j,m.setPosition(axis+rim-gate-4-4*j,y+6.4,z+Math.sin(j)*.64));
    }
  }
}
