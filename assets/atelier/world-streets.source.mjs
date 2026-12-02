import {VectorTile} from '@mapbox/vector-tile';
import Pbf from 'pbf';
const cache=new Map();
const bundled=new Set(["14/13681/7056", "14/13681/7057", "14/13681/7058", "14/13681/7059", "14/13681/7060", "14/13682/7056", "14/13682/7057", "14/13682/7058", "14/13682/7059", "14/13682/7060", "14/13683/7056", "14/13683/7057", "14/13683/7058", "14/13683/7059", "14/13683/7060", "14/13684/7056", "14/13684/7057", "14/13684/7058", "14/13684/7059", "14/13684/7060"]);
let endpoint;
async function load(z,x,y){
  const key=[z,x,y].join('/');
  if(cache.has(key))return cache.get(key);
  const promise=(async()=>{
    let buffer;
    if(bundled.has(key)){
      const response=await fetch('assets/atelier/tiles/'+key.replaceAll('/','-')+'.pbf');
      if(response.ok)buffer=await response.arrayBuffer();
    }
    if(!buffer){
      endpoint??=fetch('https://tiles.openfreemap.org/planet').then(r=>r.json()).then(j=>j.tiles[0]).catch(e=>{endpoint=null;throw e});
      const url=(await endpoint).replace('{z}',z).replace('{x}',x).replace('{y}',y);
      const response=await fetch(url);if(!response.ok)throw Error(response.status);
      buffer=await response.arrayBuffer();
    }
    return new VectorTile(new Pbf(buffer));
  })();
  cache.set(key,promise);if(cache.size>80)cache.delete(cache.keys().next().value);
  try{return await promise;}catch(e){cache.delete(key);throw e;}
}
window.drawWorldStreetTile=async(canvas,c)=>{
  const z=Math.min(c.z,14),factor=2**(c.z-z),x=Math.floor(c.x/factor),y=Math.floor(c.y/factor);
  const tile=await load(z,x,y),ctx=canvas.getContext('2d'),ratio=canvas.width/256;
  ctx.save();ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.fillStyle='#e5dcc2';ctx.fillRect(0,0,256,256);ctx.lineJoin=ctx.lineCap='round';
  function features(name,callback){
    const layer=tile.layers[name];if(!layer)return;
    for(let i=0;i<layer.length;i++){
      const f=layer.feature(i),s=factor*256/layer.extent,ox=(c.x-x*factor)*256,oy=(c.y-y*factor)*256;
      const box=f.bbox();if(box[2]*s<ox-18||box[0]*s>ox+274||box[3]*s<oy-18||box[1]*s>oy+274)continue;
      const lines=f.loadGeometry().map(line=>line.map(p=>[p.x*s-ox,p.y*s-oy]));
      callback(f,lines);
    }
  }
  function trace(lines,dx=0,dy=0){
    ctx.beginPath();for(const pts of lines){pts.forEach(([x,y],i)=>ctx[i?'lineTo':'moveTo'](x+dx,y+dy));}
  }
  for(const layer of ['landcover','park','water']){
    features(layer,(f,lines)=>{if(layer==='landcover'&&!['grass','wood','forest'].includes(f.properties.class))return;
      trace(lines);ctx.fillStyle=layer==='water'?'#9dc9cc':'#b6c99f';ctx.fill('evenodd');});
  }
  const roads=[];features('transportation',(f,lines)=>{if(f.type!==2)return;
    const cls=f.properties.class,major=['motorway','trunk','primary','secondary'].includes(cls);
    roads.push({lines,major,w:Math.max(.8,(major?17:cls==='path'?3.5:9)*2**(c.z-18))});
  });
  for(const casing of [true,false])for(const r of roads){trace(r.lines);ctx.lineWidth=r.w+(casing?1.7:0);ctx.strokeStyle=casing?'#baab90':r.major?'#f3d99d':'#fff3d9';ctx.stroke();}
  const roofs=['#bd765e','#e4b77d','#92a9a8','#aab78b','#d99279','#debd94','#a8b9a4'];
  features('building',(f,lines)=>{
    const h=Math.min(9,Math.max(.4,3*2**(c.z-17)));
    trace(lines,1,1);ctx.fillStyle='#ac9c80';ctx.fill('evenodd');
    trace(lines,-h*.35,-h);ctx.fillStyle=roofs[Math.abs(Number(f.id)||Math.round(f.properties.render_height||1))%roofs.length];ctx.fill('evenodd');
    ctx.lineWidth=Math.min(1,h/3);ctx.strokeStyle='#907b63';ctx.stroke();
  });
  const used=new Set();
  features('transportation_name',(f,lines)=>{
    const name=f.properties['name:zh']||f.properties.name;if(!name||used.has(name))return;
    const pts=lines[0];if(pts.length<2)return;
    const mid=Math.floor((pts.length-1)/2),a=pts[mid],b=pts[mid+1],px=(a[0]+b[0])/2,py=(a[1]+b[1])/2;
    if(px<0||py<0||px>256||py>256)return;
    used.add(name);ctx.save();ctx.translate(px,py);let angle=Math.atan2(b[1]-a[1],b[0]-a[0]);if(Math.abs(angle)>Math.PI/2)angle+=Math.PI;ctx.rotate(angle);
    ctx.font='11px sans-serif';ctx.textAlign='center';ctx.strokeStyle='#fff2d5';ctx.lineWidth=3;ctx.strokeText(name,0,0);ctx.fillStyle='#645540';ctx.fillText(name,0,0);ctx.restore();
  });ctx.restore();
};
