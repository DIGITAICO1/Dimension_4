"use strict";
// Hand, held item, swing, bobbing, crack overlay and break particles.
const anim={swing:1,mining:false,eating:false,moving:0,equip:1,last:undefined,crack:null,particles:[],lastPos:null,time:0};
function swing(){if(anim.swing>=1)anim.swing=0;}
const swingAngle=()=>anim.swing<1?-Math.sin(anim.swing*Math.PI)*1.5:0;
function burst(pos,id,n){
  const b=BLOCKS[id];if(!b)return;
  for(let k=0;k<n&&anim.particles.length<220;k++)anim.particles.push({
    x:pos[0]+Math.random(),y:pos[1]+Math.random(),z:pos[2]+Math.random(),
    vx:(Math.random()-.5)*2.6,vy:Math.random()*3,vz:(Math.random()-.5)*2.6,
    life:.35+Math.random()*.45,size:.06+Math.random()*.07,tile:b.side,u:Math.random()*.75,v:Math.random()*.75});
}
function animate(dt){
  anim.time+=dt;
  const p=player,moved=anim.lastPos?Math.hypot(p.x-anim.lastPos[0],p.z-anim.lastPos[1]):0;anim.lastPos=[p.x,p.z];
  anim.moving+=((moved>dt*.5&&onGround()?1:0)-anim.moving)*Math.min(1,dt*8);
  if(anim.swing<1)anim.swing+=dt*3.6;
  if(anim.mining&&anim.swing>=1)anim.swing=0;
  const held=inv[selected]?.id;
  if(held!==anim.last){anim.last=held;anim.equip=0;}
  anim.equip=Math.min(1,anim.equip+dt*5);
  for(const q of anim.particles){q.life-=dt;q.vy-=14*dt;
    const nx=q.x+q.vx*dt,ny=q.y+q.vy*dt,nz=q.z+q.vz*dt;
    if(solid(world.get(Math.floor(nx),Math.floor(ny),Math.floor(nz)))){q.vx=q.vz=q.vy=0;}else{q.x=nx;q.y=ny;q.z=nz;}}
  anim.particles=anim.particles.filter(q=>q.life>0);
}
function drawEffects(){
  const v=[],gl=R.gl;
  if(anim.crack){const[x,y,z]=anim.crack.pos,e=.003,t=T("crack"+anim.crack.stage);
    for(const f of FACES)pushFace(v,f,t,x-e,y-e,z-e,1+2*e,1+2*e,1+2*e);}
  for(const q of anim.particles){const all=uvs(q.tile),w=all[1][0]-all[0][0],h=all[0][1]-all[2][1];
    const u0=all[0][0]+q.u*w,v0=all[2][1]+q.v*h,uv=[[u0,v0+h/4],[u0+w/4,v0+h/4],[u0+w/4,v0],[u0,v0]];
    for(const f of FACES)for(const i of[0,1,2,0,2,3]){const c=f.c[i];
      v.push(q.x+(c[0]-.5)*q.size,q.y+(c[1]-.5)*q.size,q.z+(c[2]-.5)*q.size,uv[i][0],uv[i][1],f.s,f.s,f.s,1,0);}}
  gl.disable(gl.CULL_FACE);R.drawDynamic(v);gl.enable(gl.CULL_FACE);
}
const voxelCache=new Map();
function itemVoxels(id){
  let list=voxelCache.get(id);
  if(!list){const c=PIXELS.get(icons[id]),d=c.getContext("2d").getImageData(0,0,c.width,c.height).data;list=[];
    for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){const k=(y*c.width+x)*4;
      if(d[k+3]>100)list.push([x/c.width-.5,.5-(y+1)/c.height,[d[k]/230,d[k+1]/230,d[k+2]/230],1/c.width]);}
    voxelCache.set(id,list);}
  return list;
}
// Built in camera space (x right, y up, z forward) and then moved into the world.
function drawHand(eye,yaw,pitch){
  const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
  const r=[cy,0,-sy],u=[sy*sp,cp,cy*sp],f=[-sy*cp,sp,-cy*cp];
  const s=inv[selected],out=[],k=Math.min(1,anim.swing),wave=Math.sin(k*Math.PI);
  const bobX=Math.sin(walkTime)*.03*anim.moving,bobY=-Math.abs(Math.cos(walkTime))*.03*anim.moving;
  let ox=.5+bobX-wave*.22,oy=-.42+bobY-(1-anim.equip)*.5+wave*.12,oz=.82+wave*.08,tilt=-wave*1.3,turn=.6;
  if(anim.eating){ox=.1;oy=-.32+Math.sin(anim.time*24)*.035;oz=.6;tilt=0;turn=1.2;}
  // rotate a model point by tilt (around x) and turn (around y), then place it
  const place=(x,y,z)=>{
    let ry=y*Math.cos(tilt)-z*Math.sin(tilt),rz=y*Math.sin(tilt)+z*Math.cos(tilt);
    const rx=x*Math.cos(turn)+rz*Math.sin(turn);rz=-x*Math.sin(turn)+rz*Math.cos(turn);
    const a=rx+ox,b=ry+oy,c=rz+oz;return[0,1,2].map(i=>eye[i]+(r[i]*a+u[i]*b+f[i]*c)*.45);};
  const box=(x,y,z,w,h,d,tile,tint,perFace)=>{for(const face of FACES){const v=[];pushFace(v,face,perFace?perFace[face.k]:tile,x,y,z,w,h,d,tint);
    for(let i=0;i<v.length;i+=STRIDE){const p=place(v[i],v[i+1],v[i+2]);v[i]=p[0];v[i+1]=p[1];v[i+2]=p[2];}out.push(...v);}};
  if(!s){turn=-.25;tilt+=.95;box(-.09,-.45,-.09,.18,.55,.18,T("snow"),[.93,.72,.55]);box(-.095,-.5,-.095,.19,.2,.19,T("snow"),[.45,.25,.65]);}
  else if(BLOCKS[s.id]&&!isPlant(s.id))box(-.11,-.1,-.11,.22,.22,.22,0,null,BLOCKS[s.id]);
  else if(BLOCKS[s.id]){const t=BLOCKS[s.id].side;box(-.15,-.1,0,.3,.3,.001,t);}
  else{turn=anim.eating?.3:-.55;const size=anim.eating?.24:.36; // mirrored so tool handles point to the hand
    for(const[x,y,color,px]of itemVoxels(s.id))box(-x*size-px*size,y*size+.06,-.012,px*size,px*size,.024,T("snow"),color);}
  const gl=R.gl;gl.clear(gl.DEPTH_BUFFER_BIT);gl.disable(gl.CULL_FACE);R.drawDynamic(out);gl.enable(gl.CULL_FACE);
}
