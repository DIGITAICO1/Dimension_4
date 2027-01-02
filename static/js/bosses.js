"use strict";
// Giant boss models: each one has its own silhouette and idle animation.
function bossModel(m){
  const list=[],t=anim.time,s=Math.sin(m.walk*.6),B=(x,y,z,w,h,d,c,pivot,ang)=>list.push({x,y,z,w,h,d,c,pivot,ang});
  const C=(x,y,z,w,h,d,c,pivot,ang)=>B(x-w/2,y,z-d/2,w,h,d,c,pivot,ang); // centred in x and z
  const both=f=>{f(-1);f(1);};
  const orbit=(n,r,y,size,c,speed)=>{for(let k=0;k<n;k++){const a=t*speed+k*6.283/n;C(Math.cos(a)*r,y+Math.sin(t*2+k)*.3,Math.sin(a)*r,size,size,size,c);}};
  switch(m.type){
    case"stormhorn":{ // colossal storm goat with curled golden horns and orbiting sparks
      const wool=[.9,.93,1],shade=[.62,.68,.86],dark=[.3,.34,.52],gold=[1,.82,.22],spark=[.6,.95,1];
      both(a=>{for(const z of[-1.1,1.2]){const p=s*.4*a*(z<0?1:-1);C(a*1.15,0,z,.6,1.9,.65,dark,1.9,p);C(a*1.15,0,z-.08,.72,.4,.8,gold,1.9,p);}});
      C(0,1.6,.1,2.9,2.1,3.8,wool);C(0,3.6,-.4,2.4,.6,2,shade);C(0,3.9,.9,1.6,.5,1.4,wool);
      for(let k=0;k<5;k++)C(0,2.9+k*.38,-1.9-k*.06,2.5-k*.22,.6,.8,k%2?shade:wool); // mane
      C(0,3.9,-2.5,1.5,1.5,1.4,wool);C(0,3.5,-3.3,1,.9,.6,shade);C(0,2.4,-3.2,.5,1.2,.35,dark); // head and beard
      both(a=>{C(a*.95,5.1,-2.4,.55,.9,.55,gold);C(a*1.35,5.6,-1.9,.5,.5,.9,gold);C(a*1.75,5,-1.35,.45,.9,.45,gold);C(a*1.95,4.2,-1.8,.4,.9,.4,gold);C(a*1.95,4,-2.5,.35,.35,.8,gold);
        C(a*.45,4.65,-3.22,.38,.26,.06,[.3,.9,1]);C(a*.25,3.75,-3.62,.16,.16,.06,dark);});
      C(0,3,2.2,.6,1.1,.6,shade);orbit(6,3.2,3,.35,spark,1.8);orbit(4,2,6,.22,gold,-2.4);break;}
    case"grumrock":{ // mountain-sized golem: knuckles on the ground, moss and a molten core
      const rock=[.5,.5,.55],deep=[.33,.33,.38],light=[.66,.66,.7],moss=[.34,.55,.24],core=[1,.45+.15*Math.sin(t*4),.08];
      both(a=>{C(a*1.05,0,.2,1.3,.7,1.7,deep);C(a*1.05,.6,.2,1,1.8,1.1,rock,2.4,s*.3*a);});
      C(0,2.2,.2,2.6,1.2,1.7,deep);C(0,3.3,0,4.4,2.9,2.4,rock);C(0,6.1,.3,3.6,.5,1.9,moss);C(0,4,-1.23,1.4,1.4,.08,core);
      for(const[x,y,w,h]of[[-1.4,5.2,1.1,.14],[1.3,4.1,.9,.14],[-1.1,3.7,.14,1],[1.6,5,.14,.9]])C(x,y,-1.23,w,h,.06,core);
      both(a=>{const p=s*.35*a+Math.max(0,Math.sin(t*1.5))*.05;C(a*2.95,4.9,0,1.9,1.8,2,light);C(a*3.25,2.5,0,1.15,2.6,1.2,rock,5.6,p);C(a*3.4,.5,-.2,1.8,2,1.9,deep,5.6,p);C(a*2.9,6.7,.2,.9,.9,.9,rock);C(a*3.3,7.4,0,.4,.8,.4,light);});
      C(0,6,-1,1.8,1.5,1.5,light);C(0,5.8,-1.55,1.5,.5,.6,deep);both(a=>C(a*.45,6.65,-1.78,.45,.28,.06,core));C(0,7.4,-1,2,.35,1.7,deep);
      orbit(5,4.4,2,.55,deep,.7);break;}
    case"tidemaw":{ // long abyssal serpent-fish with a snapping jaw and a glowing lure
      const skin=[.07,.33,.5],belly=[.5,.86,.82],fin=[.12,.75,.72],tooth=[.97,.97,.9],lure=[1,.95,.4],open=.35+Math.max(0,Math.sin(t*2.4))*.75;
      C(0,2,-2.1,3.4,1.7,2.6,skin);C(0,2-open-.7,-2.2,3,.8,2.8,belly);C(0,2-open,-1.5,2.4,open,1.4,[.18,.02,.1]);
      for(let k=0;k<7;k++){const x=-1.4+k*.46;C(x,1.55,-3.38,.22,.5,.14,tooth);C(x+.2,2-open+.1,-3.48,.2,.45,.14,tooth);}
      both(a=>{C(a*1.25,3,-3.43,.7,.6,.08,lure);C(a*1.25,3.15,-3.5,.2,.35,.06,[.05,.05,.08]);C(a*2.5,1.7,-1,1.7,.16,1.1,fin);C(a*3.5,1.6+Math.sin(t*3)*.35,-.7,.7,.14,.8,fin);});
      C(0,3.7,-2.4,.22,1.5,.22,skin);C(0,5,-3,.18,.18,1.4,skin);C(0,4.5,-3.75,.55,.55,.55,lure);
      for(let k=0;k<7;k++){const x=Math.sin(t*3-k*.8)*(.15+k*.14),w=2.7-k*.33,z=.1+k*1.05;C(x,1.4+k*.08,z,w,w*.75,1.2,k%2?skin:[.09,.42,.6]);C(x,1.4+k*.08+w*.75,z,.16,.9-k*.08,.8,fin);}
      C(Math.sin(t*3-5.6)*1.25,.9,7.9,.2,2.8,1.2,fin);break;}
    case"thornmother":{ // towering root witch with writhing tentacles and a crown of blossoms
      const bark=[.34,.22,.13],dark=[.22,.14,.09],leaf=[.22,.5,.17],vine=[.36,.66,.24],pink=[.92,.22,.55],eye=[1,.15,.2];
      for(let k=0;k<9;k++){const a=k*.698;for(let j=1;j<6;j++){const r=.6+j*.55,w=Math.sin(t*2+k*1.7+j*.7)*.22*j*.5;
        C(Math.cos(a)*r+w,Math.max(0,1.5-j*.42+Math.sin(t*2.5+k+j)*.18),Math.sin(a)*r-w,.75-j*.1,.75-j*.1,.75-j*.1,j%2?bark:dark);}}
      C(0,.8,0,1.9,2.2,1.6,bark);C(0,2.9,0,1.4,1.4,1.2,dark);C(0,4.2,0,2.5,1.7,1.5,bark);C(0,4.5,-.78,.8,.9,.08,pink);
      for(let k=0;k<4;k++)C(0,2.6-k*.5,0,2.2+k*.35,.3,1.9+k*.3,k%2?leaf:vine); // leaf skirt
      both(a=>{let x=a*1.6,y=5.2;for(let j=0;j<7;j++){const w=Math.sin(t*1.8+j*.6+a)*.2;C(x+w,y,-j*.12,.6-j*.04,.6,.6-j*.04,j%2?bark:vine);x+=a*(j<3?.55:.2);y-=j<3?-.15:.6;}
        for(let c=-1;c<=1;c++)C(x+c*.3,y-.5,-.9,.14,.9,.14,tooth(c));C(a*1.4,6,0,.5,1,.5,dark);C(a*2,6.6,0,.35,1.1,.35,dark);C(a*2.4,7.4,0,.5,.5,.5,leaf);});
      C(0,5.9,0,1.6,1.6,1.4,[.46,.62,.3]);both(a=>C(a*.38,6.75,-.73,.36,.24,.06,eye));C(0,6.15,-.73,.8,.18,.06,dark);
      for(let k=0;k<8;k++){const a=k*.785;C(Math.cos(a)*.9,7.4+(k%2)*.3,Math.sin(a)*.8,.5,.5,.5,k%2?pink:[1,.75,.85]);}C(0,7.5,0,1,1,1,pink);orbit(7,3.6,4.5,.22,pink,.9);break;}
    case"ironhorn":{ // armoured minotaur champion with a war banner and a giant spear
      const hide=[.46,.24,.13],iron=[.6,.63,.72],steel=[.82,.85,.92],red=[.75,.1,.1],bone=[.96,.92,.78],hoof=[.14,.1,.09],wood=[.46,.3,.14];
      both(a=>{const p=s*.5*a;C(a*.75,0,.1,.85,.5,1.1,hoof,2.4,p);C(a*.75,.45,.35,.6,1.1,.6,hide,2.4,p);C(a*.75,1.4,0,.95,1.2,1,hide,2.4,p);});
      C(0,2.4,0,2.1,.7,1.3,hoof);C(0,1.4,-.7,1,1.4,.12,red);C(0,3,0,2.3,1,1.4,hide);C(0,3.9,0,3.2,1.6,1.8,iron);C(0,4.3,-.93,1,1,.08,steel);
      both(a=>{C(a*2.05,4.6,0,1.3,1.1,1.6,steel);C(a*2.3,5.7,0,.3,.7,.3,bone);C(a*2.1,2.9,0,.7,1.8,.8,hide,4.8,a<0?s*.4:.5);C(a*2.15,2.2,-.15,.85,.9,.95,iron,4.8,a<0?s*.4:.5);});
      C(0,5.4,-.4,1.5,1.4,1.4,hide);C(0,5.4,-1.3,1,.75,.55,[.72,.5,.4]);C(0,5.25,-1.62,.6,.5,.06,steel);
      both(a=>{C(a*1.15,6.3,-.4,.9,.4,.45,bone);C(a*1.7,6.45,-.4,.45,.9,.4,bone);C(a*1.75,7.3,-.7,.3,.3,.8,bone);C(a*.4,6.3,-1.13,.34,.22,.06,[1,.2,.05]);});
      C(2.5,3,-1.5,.24,.24,7,wood);C(2.5,2.85,-5.4,.55,.55,1,steel);C(2.5,2.95,-6.2,.3,.3,.7,steel);C(2.5,2.7,-4.7,.9,.15,.25,red);
      C(0,4.5,1.15,.2,4,.2,wood);C(0,6.6,1.3,1.8,1.7,.08,red);C(0,7,1.25,.6,.7,.06,bone);break;}
    case"abysswarden":{ // drowned king floating on tentacles, with a tall crown and a huge trident
      const robe=[.06,.2,.27],skin=[.3,.62,.55],glow=[.25,1,.85],gold=[.86,.7,.24],dark=[.03,.1,.15],b=Math.sin(t*1.6)*.25;
      for(let k=0;k<8;k++){const a=k*.785;for(let j=0;j<5;j++){const r=.5+j*.22+Math.sin(t*3+k+j)*.14*j;C(Math.cos(a)*r,2.4-j*.52+b,Math.sin(a)*r,.55-j*.08,.6,.55-j*.08,j%2?skin:robe);}}
      C(0,2.7+b,0,2,1.1,1.3,dark);C(0,3.7+b,0,2.6,1.8,1.5,robe);C(0,4.2+b,-.78,.7,.7,.08,glow);C(0,2.4+b,.95,3,3.2,.16,dark);
      both(a=>{C(a*1.75,4.9+b,0,1.1,.8,1.3,gold);C(a*2,3+b,0,.55,2,.6,skin,5+b,a<0?Math.sin(t*1.3)*.35:.8);C(a*2.1,5.6+b,0,.25,.8,.25,glow);});
      C(0,5.5+b,0,1.5,1.4,1.3,skin);for(let k=-2;k<=2;k++)C(k*.28,4.5+b+Math.sin(t*3+k)*.12,-.75,.18,1.2,.18,skin); // tentacle beard
      both(a=>C(a*.35,6.3+b,-.68,.34,.22,.06,glow));C(0,6.9+b,0,1.7,.35,1.5,gold);for(let k=-2;k<=2;k++)C(k*.4,7.2+b,-.6,.2,.6+(2-Math.abs(k))*.35,.2,gold);
      C(-2.6,.6+b,-1.4,.22,6.4,.22,gold);C(-2.6,6.9+b,-1.4,1.7,.22,.24,gold);for(const x of[-3.35,-2.6,-1.85]){C(x,7.1+b,-1.4,.22,1.3,.22,gold);C(x,8.4+b,-1.4,.34,.4,.34,glow);}
      orbit(6,3.4,3.5+b,.3,[.5,.85,1],-1.2);break;}
  }
  if(m.type==="tidemaw")for(const q of list){for(const k of["x","y","z","w","h","d"])q[k]*=1.4;if(q.pivot!==undefined)q.pivot*=1.4;}
  return list;
  function tooth(c){return c?[.9,.86,.7]:[1,.95,.8];}
}
