import { gearTemplate,tierOf } from './map-equipment-system.js';
import { equipmentAppearance } from './map-equipment-appearance.js';
import { paintGaitWeapon } from './map-gait-weapons.js';

const shapes={
  weapon:{greatsword:'greatsword',samurai:'katana',knight:'sword',berserker:'hammer',ninja:'kunai',
    archer:'bow',taoist:'peach',hexer:'skull',alchemist:'flask',mage:'staff',priest:'scepter'},
  offhand:{knight:'shield',berserker:'hammer',ninja:'kunai',taoist:'mirror',hexer:'bowl',alchemist:'crossbow',priest:'book'},
};

function poly(ctx,points,fill,edge){
  ctx.beginPath();
  for(const [x,y] of points)ctx.lineTo(x,y);
  ctx.closePath();ctx.fillStyle=fill;ctx.fill();
  if(edge){ctx.strokeStyle=edge;ctx.stroke();}
}
function curve(ctx,points,color,width=1){
  ctx.beginPath();
  for(const [x,y] of points)ctx.lineTo(x,y);
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();ctx.lineWidth=1;
}
function ring(ctx,x,y,rX,rY,color,width){
  ctx.beginPath();ctx.ellipse(x,y,rX,rY,0,0,Math.PI*2);
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();ctx.lineWidth=1;
}

export function paintGearIcon(ctx,id,x,y,size,stack){
  const gear=gearTemplate(id);
  if(!gear)return;
  const material=tierOf(stack), style=stack?equipmentAppearance({weapon:stack}).main:null;
  const metal=style?.metal??material.metal, cloth=style?.cloth??material.cloth, trim=style?.trim??material.trim;
  const shape=shapes[gear.slot]?.[gear.role];
  ctx.save();ctx.translate(x,y);ctx.scale(size/36,size/36);
  ctx.lineJoin='round';ctx.lineCap='round';ctx.lineWidth=1;
  if(shape){
    if(shape==='bow'){
      ctx.translate(17,20);ctx.rotate(-.73);ctx.scale(1.08,1.08);
      paintGaitWeapon(ctx,{kind:shape,grip:{x:0,y:0},tip:{x:12,y:0}},{metal,trim}); 
    }else if(['shield','bowl','book','skull','flask','mirror','crossbow'].includes(shape)){
      ctx.translate(18,shape==='shield'?14:18);
      const zoom={shield:.86,flask:1.42,mirror:1.46,book:1.46,skull:1.6,bowl:1.72,crossbow:1.44}[shape];
      ctx.scale(zoom,zoom);
      paintGaitWeapon(ctx,{kind:shape,grip:{x:0,y:0},tip:{x:7,y:0},extent:11,front:true,wiggle:.1},{metal,trim});
    }else{
      ctx.translate(10,26);ctx.rotate(-.80);
      const length={sword:23,greatsword:26,peach:23,katana:21,staff:22,scepter:20,hammer:16,kunai:18}[shape];
      const scale=['staff','greatsword','peach'].includes(shape)?.88:1;
      ctx.scale(scale,scale);
      paintGaitWeapon(ctx,{kind:shape,grip:{x:0,y:0},tip:{x:length,y:0},tail:8},{metal,trim});
    }
  }else if(gear.slot==='head'){
    const face=gear.armorClass==='ROBE';
    poly(ctx,[[6,25],[7,12],[12,6],[18,3],[24,6],[29,12],[30,25],[23,30],[18,25],[12,30]],face?cloth:metal,trim);
    poly(ctx,[[11,24],[12,16],[18,13],[24,16],[25,24],[20,27],[16,27]],'#22282a',face?metal:trim);
    if(!face)curve(ctx,[[8,16],[12,11],[24,11],[28,16]],'#d0d7cf',.9);
  }else if(gear.slot==='body'){
    const gown=gear.armorClass==='ROBE';
    poly(ctx,[[4,15],[7,8],[12,5],[16,7],[20,7],[24,5],[29,8],[32,15],[28,20],[25,16],[26,32],[10,32],[11,16],[8,20]],gown?cloth:metal,trim);
    poly(ctx,[[12,12],[18,15],[24,12],[23,24],[18,27],[13,24]],gown?metal:cloth,trim);
    curve(ctx,[[11,26],[18,29],[25,26]],trim,1.3);
  }else if(gear.slot==='feet'){
    for(const [gx,gy] of [[1,6],[11,0]]){
      ctx.save();ctx.translate(gx,gy);
      poly(ctx,[[6,7],[18,5],[18,14],[15,21],[20,23],[21,26],[6,28],[4,25],[7,20]],metal,trim);
      curve(ctx,[[7,10],[17,8],[17,13],[8,15]],trim);
      curve(ctx,[[6,25],[19,23]],cloth,2);
      ctx.restore();
    }
  }else if(gear.slot==='neck'){
    curve(ctx,[[7,6],[9,12],[12,18],[18,23],[24,18],[27,12],[29,6]],trim,2.3);
    curve(ctx,[[7,6],[9,12],[12,18],[18,23],[24,18],[27,12],[29,6]],metal,.8);
    poly(ctx,[[18,19],[24,24],[18,32],[12,24]],metal,trim);
    poly(ctx,[[18,22],[21,24],[18,29],[15,24]],'#b1e9eb',trim);
  }else{
    ring(ctx,18,22,9,9.7,cloth,4.7);
    ring(ctx,18,21.5,9,9.7,trim,2.8);
    poly(ctx,[[10,10],[14,5],[23,5],[27,10],[22,16],[14,16]],metal,trim);
    poly(ctx,[[14,10],[18,7],[23,10],[18,13]],'#d5fff2',trim);
  }
  ctx.restore();
}

