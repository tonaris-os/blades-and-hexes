import { gaitDirection } from './map-class-gait.js';
import { path,fillOval } from './map-vfx-drawing.js';

export function paintAncientMantle(c,facing,size,time,reduced){
  const yaw=gaitDirection(facing)*Math.PI/4;
  const wind=(reduced?0:Math.sin(time/480)*2)+Math.cos(yaw)*7;
  c.save();c.scale(size,size);
  c.lineJoin='round';
  path(c,[[-13,-52],[10,-54],[14+wind,-34],[25+wind,-19],[13+wind,-13],[-2+wind,-18],[-17+wind,-14],[-12+wind,-30]],'#f0c070',1.6,'#735536');
  path(c,[[3,-52],[10,-53],[14+wind,-34],[25+wind,-19],[13+wind,-13],[11+wind,-25]],null,0,'#a07848');
  path(c,[[-16+wind,-17],[-2+wind,-21],[13+wind,-16],[23+wind,-20]],'#ffe6a2',.9);
  for(const x of [-13,-8,-3,2,7,12,17])fillOval(c,x+wind,-21+Math.cos(x)*1.3,.8,.8,'#ffe8a3');
  c.restore();
}
