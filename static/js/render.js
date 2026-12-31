"use strict";
// Dependency-free WebGL voxel renderer: soft shadows, ambient occlusion, sky, animated water.
const FACES=[ // normal, 4 corners, shade
  {n:[0,1,0], c:[[0,1,1],[1,1,1],[1,1,0],[0,1,0]], s:1,  k:"top"},
  {n:[0,-1,0],c:[[0,0,0],[1,0,0],[1,0,1],[0,0,1]], s:.55,k:"bottom"},
  {n:[1,0,0], c:[[1,0,1],[1,0,0],[1,1,0],[1,1,1]], s:.72,k:"side"},
  {n:[-1,0,0],c:[[0,0,0],[0,0,1],[0,1,1],[0,1,0]], s:.72,k:"side"},
  {n:[0,0,1], c:[[0,0,1],[1,0,1],[1,1,1],[0,1,1]], s:.86,k:"side"},
  {n:[0,0,-1],c:[[1,0,0],[0,0,0],[0,1,0],[1,1,0]], s:.86,k:"side"}];
const STRIDE=10; // x y z u v r g b skylight kind

function uvs(tile){
  const tu=(tile%ATLAS_N)/ATLAS_N,tv=Math.floor(tile/ATLAS_N)/ATLAS_N,e=.02/ATLAS_N,w=1/ATLAS_N;
  return[[tu+e,tv+w-e],[tu+w-e,tv+w-e],[tu+w-e,tv+e],[tu+e,tv+e]];
}
function pushFace(out,f,tile,x,y,z,sx=1,sy=1,sz=1,tint){
  const uv=uvs(tile),t=tint||[1,1,1];
  for(const i of[0,1,2,0,2,3]){const c=f.c[i];
    out.push(x+c[0]*sx,y+c[1]*sy,z+c[2]*sz,uv[i][0],uv[i][1],f.s*t[0],f.s*t[1],f.s*t[2],1,0);}
}
const casts=id=>opaque(id)||isLeaves(id);
// two crossed quads, visible from both sides; only the top edge sways
function pushPlant(out,w,tile,x,y,z){
  const uv=uvs(tile),sky=y>w.top(x,z)?1:.55,cor=[[0,0],[1,0],[1,1],[0,1]];
  for(const[x1,z1,x2,z2]of[[.15,.15,.85,.85],[.15,.85,.85,.15]])for(const i of[0,1,2,0,2,3,0,2,1,0,3,2]){
    const[a,t]=cor[i];out.push(x+(a?x2:x1),y+t,z+(a?z2:z1),uv[i][0],uv[i][1],.95,.95,.95,sky,t?1:0);}
}
// Block face with per-corner ambient occlusion and soft sky shadow.
function pushBlockFace(out,w,f,tile,x,y,z,kind){
  const uv=uvs(tile),ax=f.n[0]?0:f.n[1]?1:2,a1=(ax+1)%3,a2=(ax+2)%3,n=[x+f.n[0],y+f.n[1],z+f.n[2]];
  const v=f.c.map(c=>{
    const d1=c[a1]?1:-1,d2=c[a2]?1:-1,p=n.slice(),q=n.slice(),r=n.slice();p[a1]+=d1;q[a2]+=d2;r[a1]+=d1;r[a2]+=d2;
    const s1=casts(w.get(...p)),s2=casts(w.get(...q)),s3=casts(w.get(...r)),ao=s1&&s2?0:3-s1-s2-s3;
    let sky=0;for(const m of[n,p,q,r])sky+=m[1]>w.top(m[0],m[2])?1:Math.max(.25,1-(w.top(m[0],m[2])-m[1]+1)*.16);
    return{c,light:[.5,.68,.84,1][ao]*f.s,sky:sky/4};
  });
  // flip the diagonal so shading interpolates evenly
  const order=v[0].light+v[2].light<v[1].light+v[3].light?[1,2,3,1,3,0]:[0,1,2,0,2,3];
  for(const i of order){const{c,light,sky}=v[i];out.push(x+c[0],y+c[1],z+c[2],uv[i][0],uv[i][1],light,light,light,sky,kind);}
}
// Water surface height at a block corner, averaged over the four touching cells.
function cornerHeight(w,x,y,z){
  let sum=0,n=0;
  for(const[a,b]of[[0,0],[-1,0],[0,-1],[-1,-1]]){
    if(isWater(w.get(x+a,y+1,z+b)))return 1;
    const id=w.get(x+a,y,z+b);
    if(isWater(id)){const h=id===WATER||id===FALLING?.88:(8-(id-29))/9,k=id===WATER?4:1;sum+=h*k;n+=k;}
    else if(!solid(id))n++;
  }
  return n?sum/n:.88;
}
function pushWater(out,w,tile,x,y,z){
  const uv=uvs(tile),sky=y>=w.top(x,z)?1:.55;
  const h=[[cornerHeight(w,x,y,z),cornerHeight(w,x,y,z+1)],[cornerHeight(w,x+1,y,z),cornerHeight(w,x+1,y,z+1)]];
  for(const f of FACES){
    const nb=w.get(x+f.n[0],y+f.n[1],z+f.n[2]);
    if(isWater(nb)||(opaque(nb)&&f.k!=="top"))continue;
    for(const i of[0,1,2,0,2,3]){const c=f.c[i],top=c[1]?h[c[0]][c[2]]:0;
      out.push(x+c[0],y+top,z+c[2],uv[i][0],uv[i][1],f.s,f.s,f.s,sky,c[1]?2:3);}
  }
}

const VS=`attribute vec3 p;attribute vec2 t;attribute vec3 c;attribute vec2 e;uniform mat4 m;uniform vec3 eye;uniform float time;
varying vec2 vt;varying vec3 vc;varying vec3 wp;varying float d;varying float sk;varying float kind;
void main(){vec3 q=p;
 if(e.y>0.5&&e.y<1.5){q.x+=sin(time*1.6+p.y*2.0+p.z)*0.04;q.z+=cos(time*1.3+p.x+p.y)*0.04;}
 if(e.y>1.5&&e.y<2.5){q.y+=(sin(time*1.8+p.x*1.3)+cos(time*1.4+p.z*1.1))*0.025-0.02;}
 gl_Position=m*vec4(q,1.0);vt=t;vc=c;wp=q;sk=e.x;kind=e.y;d=length(q.xz-eye.xz);}`;
const FS=`precision highp float;uniform sampler2D s;uniform vec3 fog,zenith,sunCol,ambient,sunDir,eye;uniform float far,time,under;
varying vec2 vt;varying vec3 vc;varying vec3 wp;varying float d;varying float sk;varying float kind;
void main(){vec4 x=texture2D(s,vt);if(x.a<0.1)discard;
 vec3 light=ambient+sunCol*sk*sk;vec3 col=x.rgb*vc*light;
 if(kind>1.5){
  vec2 w=wp.xz;float a=sin(w.x*1.7+time*1.7)+sin(w.y*2.3-time*1.3)+sin((w.x+w.y)*3.1+time*2.2);
  float b=cos(w.y*1.9+time*1.5)+sin((w.x-w.y)*2.7-time*1.9);
  vec3 n=normalize(vec3(a*0.06,1.0,b*0.07)),v=normalize(eye-wp);
  float fres=pow(1.0-clamp(dot(n,v),0.0,1.0),3.0);vec3 refl=mix(fog,zenith,clamp(reflect(-v,n).y,0.0,1.0));
  col=mix(col,refl,clamp(fres*0.85+0.08,0.0,0.9))*(1.0+a*0.025);
  col+=sunCol*pow(max(dot(reflect(-sunDir,n),v),0.0),90.0)*1.4*sk;x.a=mix(0.62,0.93,fres);
 }
 col=mix(vec3(dot(col,vec3(0.299,0.587,0.114))),col,1.14); // richer colour
 float f=clamp((d-far*0.55)/(far*0.45),0.0,1.0);col=mix(col,fog,f*f);
 if(under>0.5)col=mix(col*vec3(0.45,0.75,1.0),vec3(0.03,0.16,0.34),clamp(length(wp-eye)/18.0,0.0,1.0));
 gl_FragColor=vec4(col,x.a);}`;
const SKY_VS=`attribute vec2 p;varying vec2 q;void main(){q=p;gl_Position=vec4(p,0.0,1.0);}`;
const SKY_FS=`precision highp float;varying vec2 q;uniform vec3 fwd,right,up,fog,zenith,sunDir,sunCol,eye;uniform float time,night,under;
float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}
void main(){vec3 d=normalize(fwd+right*q.x+up*q.y);
 vec3 col=mix(fog,zenith,pow(clamp(d.y,0.0,1.0),0.55));
 float sd=dot(d,sunDir);col+=sunCol*pow(max(sd,0.0),24.0)*0.3*(1.0-night);
 vec3 r=normalize(cross(sunDir,vec3(0.0,0.0,1.0))),u=cross(r,sunDir);
 float box=max(abs(dot(d,r)),abs(dot(d,u)));
 if(sd>0.0&&box<0.055)col=mix(vec3(1.0,0.82,0.35),vec3(1.0,0.97,0.8),step(box,0.04));
 if(sd<0.0&&box<0.04)col=vec3(0.82,0.86,0.95)*(0.85+0.15*hash(floor(vec2(dot(d,r),dot(d,u))*90.0)));
 if(d.y>0.0){vec3 g=floor(d*170.0);if(hash(g.xy+g.z*7.0)>0.997)col+=vec3(night*clamp(d.y*3.0,0.0,1.0));}
 if(d.y>0.02){vec2 c=floor((eye.xz+d.xz/d.y*(110.0-eye.y)+vec2(time*1.2,0.0))/12.0);
  vec2 k=floor(c/4.0),f=fract(c/4.0);f=f*f*(3.0-2.0*f);
  float v=mix(mix(hash(k),hash(k+vec2(1.0,0.0)),f.x),mix(hash(k+vec2(0.0,1.0)),hash(k+vec2(1.0,1.0)),f.x),f.y)*0.8+hash(c)*0.2;
  if(v>0.62)col=mix(col,mix(vec3(1.0),vec3(0.16,0.18,0.28),night),0.82*clamp(d.y*5.0,0.0,1.0));}
 if(under>0.5)col=vec3(0.03,0.16,0.34);
 gl_FragColor=vec4(col,1.0);}`;

class Renderer{
  constructor(canvas,atlas){
    const gl=this.gl=canvas.getContext("webgl",{antialias:true,preserveDrawingBuffer:true});
    if(!gl)throw new Error("WebGL is not supported");
    this.canvas=canvas;
    const sh=(t,src)=>{const s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s;};
    const link=(v,f,attrs,unis)=>{const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,v));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,f));
      attrs.forEach((a,i)=>gl.bindAttribLocation(p,i,a));gl.linkProgram(p);
      if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
      return{p,u:Object.fromEntries(unis.map(n=>[n,gl.getUniformLocation(p,n)]))};};
    this.world=link(VS,FS,["p","t","c","e"],["m","eye","fog","zenith","sunCol","ambient","sunDir","far","time","under"]);
    this.skyProg=link(SKY_VS,SKY_FS,["p"],["fwd","right","up","fog","zenith","sunDir","sunCol","eye","time","night","under"]);
    this.quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.quad);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas);
    gl.generateMipmap(gl.TEXTURE_2D); // stops distant textures from shimmering
    for(const[k,v]of[["MIN_FILTER","NEAREST_MIPMAP_LINEAR"],["MAG_FILTER","NEAREST"],["WRAP_S","CLAMP_TO_EDGE"],["WRAP_T","CLAMP_TO_EDGE"]])
      gl.texParameteri(gl.TEXTURE_2D,gl["TEXTURE_"+k],gl[v]);
    this.dyn=gl.createBuffer();this.environment(1,0,false);
  }
  // angle: position of the sun in its daily circle
  environment(angle,time,under){
    const h=Math.sin(angle),mix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k),clamp=v=>Math.max(0,Math.min(1,v));
    const day=clamp(h*2.2+.45),dusk=clamp(1-Math.abs(h)*3.2),m=Math.hypot(Math.cos(angle),h,.35);
    this.env={time,under:under?1:0,night:1-day,sunDir:[Math.cos(angle)/m,h/m,.35/m],
      zenith:mix([.015,.022,.07],[.28,.52,.95],day),
      fog:mix(mix([.05,.07,.14],[.68,.82,.98],day),[.98,.56,.32],dusk*.8),
      sunCol:mix(mix([.1,.13,.24],[.58,.54,.46],day),[.75,.42,.22],dusk*.7),
      ambient:mix([.2,.23,.34],[.46,.5,.6],day)};
  }
  buffer(arr){const gl=this.gl,b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.STATIC_DRAW);return{b,n:arr.length/STRIDE};}
  free(mesh){if(mesh){this.gl.deleteBuffer(mesh.solid.b);this.gl.deleteBuffer(mesh.water.b);}}
  buildChunk(world,c){
    const solidV=[],waterV=[],x0=c.cx*CS,z0=c.cz*CS;
    for(let y=0;y<CH;y++)for(let z=0;z<CS;z++)for(let x=0;x<CS;x++){
      const id=c.data[(y*CS+z)*CS+x];if(!id)continue;const b=BLOCKS[id];
      if(isWater(id)){pushWater(waterV,world,b.side,x0+x,y,z0+z);continue;}
      if(isPlant(id)){pushPlant(solidV,world,b.side,x0+x,y,z0+z);continue;}
      if(id===BED){const h=.56;for(const f of FACES){const v=[];pushFace(v,f,b[f.k],x0+x,y,z0+z,1,h,1);for(let i=8;i<v.length;i+=STRIDE)v[i]=y>=world.top(x0+x,z0+z)?1:.55;solidV.push(...v);}continue;}
      for(const f of FACES){
        const n=world.get(x0+x+f.n[0],y+f.n[1],z0+z+f.n[2]);
        if(opaque(n)||(n===id&&id===GLASS))continue;
        pushBlockFace(solidV,world,f,b[f.k],x0+x,y,z0+z,isLeaves(id)?1:0);
      }
    }
    this.free(c.mesh);c.mesh={solid:this.buffer(solidV),water:this.buffer(waterV)};c.dirty=false;
  }
  draw(mesh){const gl=this.gl;if(!mesh.n)return;gl.bindBuffer(gl.ARRAY_BUFFER,mesh.b);
    [[3,0],[2,12],[3,20],[2,32]].forEach(([n,o],i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,STRIDE*4,o);});
    gl.drawArrays(gl.TRIANGLES,0,mesh.n);}
  drawDynamic(arr){const gl=this.gl;if(!arr.length)return;gl.bindBuffer(gl.ARRAY_BUFFER,this.dyn);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.DYNAMIC_DRAW);
    this.draw({b:this.dyn,n:arr.length/STRIDE});}
  begin(eye,yaw,pitch,far){
    const gl=this.gl,cv=this.canvas,w=cv.clientWidth,h=cv.clientHeight,E=this.env;
    if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}
    gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const tan=Math.tan(70*Math.PI/360),asp=w/h,f=1/tan,near=.08,fz=600,A=f/asp,B=(fz+near)/(near-fz),C=2*fz*near/(near-fz);
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
    const r=[cy,0,-sy],u=[sy*sp,cp,cy*sp],b=[sy*cp,-sp,cy*cp]; // camera axes (b = backwards)
    const set3=(P,n,v)=>gl.uniform3fv(P.u[n],v);
    // sky first, without depth
    let P=this.skyProg;gl.useProgram(P.p);gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);
    for(let i=1;i<4;i++)gl.disableVertexAttribArray(i);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.quad);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    set3(P,"fwd",b.map(v=>-v));set3(P,"right",r.map(v=>v*tan*asp));set3(P,"up",u.map(v=>v*tan));set3(P,"eye",eye);
    for(const n of["fog","zenith","sunDir","sunCol"])set3(P,n,E[n]);
    for(const n of["time","night","under"])gl.uniform1f(P.u[n],E[n]);
    gl.drawArrays(gl.TRIANGLES,0,3);
    P=this.world;gl.useProgram(P.p);gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);
    const dot=v=>v[0]*eye[0]+v[1]*eye[1]+v[2]*eye[2],tx=-dot(r),ty=-dot(u),tz=-dot(b);
    gl.uniformMatrix4fv(P.u.m,false,new Float32Array([
      A*r[0],f*u[0],B*b[0],-b[0], A*r[1],f*u[1],B*b[1],-b[1], A*r[2],f*u[2],B*b[2],-b[2], A*tx,f*ty,B*tz+C,-tz]));
    set3(P,"eye",eye);for(const n of["fog","zenith","sunDir","sunCol","ambient"])set3(P,n,E[n]);
    gl.uniform1f(P.u.far,far);gl.uniform1f(P.u.time,E.time);gl.uniform1f(P.u.under,E.under);
  }
  blend(on){const gl=this.gl;if(on){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.disable(gl.CULL_FACE);}
    else{gl.disable(gl.BLEND);gl.depthMask(true);gl.enable(gl.CULL_FACE);}}
}
