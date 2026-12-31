"use strict";
// Small dependency-free WebGL voxel renderer.
const FACES=[ // normal, 4 corners, shade
  {n:[0,1,0], c:[[0,1,1],[1,1,1],[1,1,0],[0,1,0]], s:1,  k:"top"},
  {n:[0,-1,0],c:[[0,0,0],[1,0,0],[1,0,1],[0,0,1]], s:.5, k:"bottom"},
  {n:[1,0,0], c:[[1,0,1],[1,0,0],[1,1,0],[1,1,1]], s:.7, k:"side"},
  {n:[-1,0,0],c:[[0,0,0],[0,0,1],[0,1,1],[0,1,0]], s:.7, k:"side"},
  {n:[0,0,1], c:[[0,0,1],[1,0,1],[1,1,1],[0,1,1]], s:.85,k:"side"},
  {n:[0,0,-1],c:[[1,0,0],[0,0,0],[0,1,0],[1,1,0]], s:.85,k:"side"}];

function pushFace(out,f,tile,x,y,z,sx=1,sy=1,sz=1,tint){
  const tu=(tile%ATLAS_N)/ATLAS_N,tv=Math.floor(tile/ATLAS_N)/ATLAS_N,e=.01/ATLAS_N,w=1/ATLAS_N;
  const uv=[[tu+e,tv+w-e],[tu+w-e,tv+w-e],[tu+w-e,tv+e],[tu+e,tv+e]];
  for(const i of[0,1,2,0,2,3]){const c=f.c[i],t=tint||[1,1,1];
    out.push(x+c[0]*sx,y+c[1]*sy,z+c[2]*sz,uv[i][0],uv[i][1],f.s*t[0],f.s*t[1],f.s*t[2]);}
}

class Renderer{
  constructor(canvas,atlas){
    const gl=this.gl=canvas.getContext("webgl",{antialias:false,preserveDrawingBuffer:true});
    if(!gl)throw new Error("WebGL is not supported");
    this.canvas=canvas;
    const sh=(t,src)=>{const s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s;};
    const p=this.prog=gl.createProgram();
    gl.attachShader(p,sh(gl.VERTEX_SHADER,`attribute vec3 p;attribute vec2 t;attribute vec3 c;uniform mat4 m;uniform vec3 eye;
      varying vec2 vt;varying vec3 vc;varying float d;void main(){gl_Position=m*vec4(p,1.0);vt=t;vc=c;d=length(p.xz-eye.xz);}`));
    gl.attachShader(p,sh(gl.FRAGMENT_SHADER,`precision mediump float;uniform sampler2D s;uniform vec3 sky;uniform float far;uniform float light;
      varying vec2 vt;varying vec3 vc;varying float d;void main(){vec4 x=texture2D(s,vt);if(x.a<0.1)discard;
      float f=clamp((d-far*0.7)/(far*0.3),0.0,1.0);gl_FragColor=vec4(mix(x.rgb*vc*light,sky,f),x.a);}`));
    gl.linkProgram(p);gl.useProgram(p);
    this.a={p:gl.getAttribLocation(p,"p"),t:gl.getAttribLocation(p,"t"),c:gl.getAttribLocation(p,"c")};
    this.u={m:gl.getUniformLocation(p,"m"),eye:gl.getUniformLocation(p,"eye"),sky:gl.getUniformLocation(p,"sky"),far:gl.getUniformLocation(p,"far"),light:gl.getUniformLocation(p,"light")};
    const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas);
    for(const[k,v]of[["MIN_FILTER","NEAREST"],["MAG_FILTER","NEAREST"],["WRAP_S","CLAMP_TO_EDGE"],["WRAP_T","CLAMP_TO_EDGE"]])
      gl.texParameteri(gl.TEXTURE_2D,gl["TEXTURE_"+k],gl[v]);
    this.dyn=gl.createBuffer();this.sky=[.55,.74,.98];
  }
  buffer(arr){const gl=this.gl,b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.STATIC_DRAW);return{b,n:arr.length/8};}
  free(mesh){if(mesh){this.gl.deleteBuffer(mesh.solid.b);this.gl.deleteBuffer(mesh.water.b);}}
  buildChunk(world,c){
    const solidV=[],waterV=[],x0=c.cx*CS,z0=c.cz*CS;
    for(let y=0;y<CH;y++)for(let z=0;z<CS;z++)for(let x=0;x<CS;x++){
      const id=c.data[(y*CS+z)*CS+x];if(!id)continue;const b=BLOCKS[id];
      for(const f of FACES){
        const n=world.get(x0+x+f.n[0],y+f.n[1],z0+z+f.n[2]);
        if(opaque(n)||(n===id&&(id===WATER||id===GLASS)))continue;
        pushFace(id===WATER?waterV:solidV,f,b[f.k],x0+x,y,z0+z);
      }
    }
    this.free(c.mesh);c.mesh={solid:this.buffer(solidV),water:this.buffer(waterV)};c.dirty=false;
  }
  draw(mesh){const gl=this.gl;if(!mesh.n)return;gl.bindBuffer(gl.ARRAY_BUFFER,mesh.b);
    for(const[k,n,o]of[["p",3,0],["t",2,12],["c",3,20]]){gl.enableVertexAttribArray(this.a[k]);gl.vertexAttribPointer(this.a[k],n,gl.FLOAT,false,32,o);}
    gl.drawArrays(gl.TRIANGLES,0,mesh.n);}
  drawDynamic(arr){const gl=this.gl;if(!arr.length)return;gl.bindBuffer(gl.ARRAY_BUFFER,this.dyn);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.DYNAMIC_DRAW);
    this.draw({b:this.dyn,n:arr.length/8});}
  begin(eye,yaw,pitch,far){
    const gl=this.gl,cv=this.canvas,w=cv.clientWidth,h=cv.clientHeight;
    if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}
    gl.viewport(0,0,w,h);gl.clearColor(...this.sky,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);gl.disable(gl.BLEND);
    const f=1/Math.tan(70*Math.PI/360),near=.08,fz=600,A=f/(w/h),B=(fz+near)/(near-fz),C=2*fz*near/(near-fz);
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
    const r=[cy,0,-sy],u=[sy*sp,cp,cy*sp],b=[sy*cp,-sp,cy*cp]; // camera axes (b = backwards)
    const dot=v=>v[0]*eye[0]+v[1]*eye[1]+v[2]*eye[2],tx=-dot(r),ty=-dot(u),tz=-dot(b);
    gl.uniformMatrix4fv(this.u.m,false,new Float32Array([
      A*r[0],f*u[0],B*b[0],-b[0], A*r[1],f*u[1],B*b[1],-b[1], A*r[2],f*u[2],B*b[2],-b[2], A*tx,f*ty,B*tz+C,-tz]));
    gl.uniform3fv(this.u.eye,eye);gl.uniform3fv(this.u.sky,this.sky);gl.uniform1f(this.u.far,far);gl.uniform1f(this.u.light,this.light??1);
  }
  blend(on){const gl=this.gl;if(on){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.disable(gl.CULL_FACE);}
    else{gl.disable(gl.BLEND);gl.depthMask(true);gl.enable(gl.CULL_FACE);}}
}
