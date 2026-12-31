"use strict";
// Non-block items, recipes, mining rules and original 8x8 pixel icons.
const STICK=101,COAL_ITEM=102,RAW_COPPER=103,RAW_IRON=104,RAW_GOLD=105,COPPER_INGOT=106,IRON_INGOT=107,GOLD_INGOT=108,
  EMERALD_GEM=109,AMETHYST_GEM=110,REDSTONE_DUST=111,APPLE=112,GOLDEN_APPLE=113;
const SHAPES={
  stick:["......##",".....##.","....##..","...##...","..##....",".##.....","##......","#......."],
  lump:["........","..###...",".#####..",".######.","########",".######.","..####..","........"],
  ingot:["........","........","...#####","..######",".######.","######..","#####...","........"],
  gem:["...##...","..####..",".######.","########",".######.","..####..","...##...","........"],
  dust:["........","...#....","..###.#.",".#####..","..####..",".######.","########","........"],
  apple:["....s...","...s....",".##.##..","#######.","#######.","#######.",".#####..","..#.#..."],
  pickaxe:["..####..",".#....##","#....s.#","....s..#","...s...#","..s.....",".s......","s......."],
  axe:["...##...","..####..",".#####..",".###s#..","...s##..","..s.....",".s......","s......."],
  shovel:[".....##.","....####","....####",".....##.","....s...","...s....","..s.....",".s......"],
  sword:["......##",".....###","....###.","...###..","#.###...",".##.....",".s#.....","s..#...."],
  heart:[".##.##..","#######.","#######.","#######.",".#####..","..###...","...#....","........"],
  meat:["....###.","...#####","..######","..#####.","...###..","..s.....","ss......",".s......"]
};
function pixelIcon(shape,color,half){
  const c=document.createElement("canvas");c.width=c.height=8;const g=c.getContext("2d");
  SHAPES[shape].forEach((row,y)=>[...row].forEach((ch,x)=>{if(ch===".")return;
    g.fillStyle=ch==="s"?"#7a5530":(half&&x>3?"#444":color);g.fillRect(x,y,1,1);}));
  return c.toDataURL();
}
const ITEMS={};
function item(id,name,shape,color,extra={}){ITEMS[id]={id,name,shape,color,...extra};}
item(STICK,"Stick","stick","#9a7040");
item(COAL_ITEM,"Coal","lump","#222");
item(RAW_COPPER,"Raw Copper","lump","#c06a44");
item(RAW_IRON,"Raw Iron","lump","#c9a892");
item(RAW_GOLD,"Raw Gold","lump","#d9a92c");
item(COPPER_INGOT,"Copper Ingot","ingot","#e0855a");
item(IRON_INGOT,"Iron Ingot","ingot","#e8e8ee");
item(GOLD_INGOT,"Gold Ingot","ingot","#ffd83c");
item(EMERALD_GEM,"Emerald","gem","#2ccd69");
item(AMETHYST_GEM,"Amethyst","gem","#a864dc");
item(REDSTONE_DUST,"Redstone","dust","#d72323");
item(APPLE,"Apple","apple","#d92f2f",{food:4});
item(GOLDEN_APPLE,"Golden Apple","apple","#ffd83c",{food:4,heal:8,always:true});

// Tools: tier 1 wood, 2 stone and copper, 3 iron
const MATERIALS=[["Wooden",PLANKS,1,2,60,"#b08a54"],["Stone",COBBLE,2,4,132,"#8d8d92"],
  ["Copper",COPPER_INGOT,2,5,190,"#e0855a"],["Iron",IRON_INGOT,3,6,250,"#e8e8ee"]];
const RECIPES=[];
function recipe(out,n,rows,key){
  const w=rows[0].length;RECIPES.push({out,n,w,h:rows.length,cells:rows.join("").split("").map(c=>c===" "?0:key[c])});
}
recipe(PLANKS,4,["L"],{L:LOG});
recipe(STICK,4,["P","P"],{P:PLANKS});
recipe(TABLE,1,["PP","PP"],{P:PLANKS});
recipe(FURNACE,1,["CCC","C C","CCC"],{C:COBBLE});
recipe(GOLDEN_APPLE,1,["GGG","GAG","GGG"],{G:GOLD_INGOT,A:APPLE});
MATERIALS.forEach(([label,mat,tier,speed,dur,color],m)=>{
  [["pickaxe","Pickaxe",["MMM"," S "," S "]],["axe","Axe",["MM","MS"," S"]],["shovel","Shovel",["M","S","S"]],["sword","Sword",["M","M","S"]]]
  .forEach(([kind,word,rows],k)=>{const id=120+m*4+k;item(id,label+" "+word,kind,color,{kind,tier,speed,dur});recipe(id,1,rows,{M:mat,S:STICK});});
});

// Grid matching ignores where the shape sits in the grid; mirrored shapes also match.
function findRecipe(ids,size){
  const xs=[],ys=[];ids.forEach((id,i)=>{if(id){xs.push(i%size);ys.push(i/size|0);}});
  if(!xs.length)return null;
  const x0=Math.min(...xs),y0=Math.min(...ys),w=Math.max(...xs)-x0+1,h=Math.max(...ys)-y0+1;
  return RECIPES.find(r=>r.w===w&&r.h===h&&[false,true].some(flip=>
    r.cells.every((c,i)=>ids[(y0+(i/w|0))*size+x0+(flip?w-1-i%w:i%w)]===c)))||null;
}
const SMELT={[RAW_COPPER]:COPPER_INGOT,[RAW_IRON]:IRON_INGOT,[RAW_GOLD]:GOLD_INGOT,[COBBLE]:STONE,[SAND]:GLASS};
const FUEL={[COAL_ITEM]:8,[LOG]:1.5,[PLANKS]:1.5,[STICK]:.5}; // items smelted per fuel
const SMELT_TIME=6;
const DROPS={[COAL]:COAL_ITEM,[COPPER]:RAW_COPPER,[IRON]:RAW_IRON,[GOLD]:RAW_GOLD,[EMERALD]:EMERALD_GEM,[AMETHYST]:AMETHYST_GEM,[REDSTONE]:REDSTONE_DUST};
// minimum pickaxe tier needed to get a drop
const NEEDS={[STONE]:1,[COBBLE]:1,[COAL]:1,[FURNACE]:1,[COPPER]:2,[IRON]:2,[GOLD]:3,[EMERALD]:3,[AMETHYST]:3,[REDSTONE]:3};
const TOOL_FOR={pickaxe:[STONE,COBBLE,COAL,COPPER,IRON,GOLD,EMERALD,AMETHYST,REDSTONE,FURNACE],axe:[LOG,PLANKS,TABLE],shovel:[GRASS,DIRT,SAND,SNOW]};
function breakTime(block,held){
  const t=ITEMS[held],base=BLOCKS[block].time;
  if(t?.kind&&TOOL_FOR[t.kind]?.includes(block))return base/t.speed;
  return NEEDS[block]?base*2.5:base;
}
const maxStack=id=>ITEMS[id]?.dur?1:64;
const itemName=id=>(BLOCKS[id]||ITEMS[id])?.name||"?";
function makeIcons(atlas){
  const out={};
  for(const b of BLOCKS)if(b){const c=document.createElement("canvas");c.width=c.height=16;
    c.getContext("2d").drawImage(atlas,(b.side%ATLAS_N)*16,Math.floor(b.side/ATLAS_N)*16,16,16,0,0,16,16);out[b.id]=c.toDataURL();}
  for(const i of Object.values(ITEMS))out[i.id]=pixelIcon(i.shape,i.color);
  return out;
}
const HUD={heart:pixelIcon("heart","#e32626"),heartHalf:pixelIcon("heart","#e32626",true),heartEmpty:pixelIcon("heart","#444"),
  meat:pixelIcon("meat","#b86a32"),meatHalf:pixelIcon("meat","#b86a32",true),meatEmpty:pixelIcon("meat","#444")};
