// A continuous illustrated base map. Geometry is projected once; tiles share all drawing coordinates.
function addInkMap(map,data){
  // Keep a georeferenced overview underneath the rotating detail grid.
  const overview=map.createPane('street-overview',map.getPane('tilePane'));
  overview.style.zIndex='0';overview.style.pointerEvents='none';
  for(const key of ['14-13681-7056', '14-13681-7057', '14-13681-7058', '14-13681-7059', '14-13681-7060', '14-13682-7056', '14-13682-7057', '14-13682-7058', '14-13682-7059', '14-13682-7060', '14-13683-7056', '14-13683-7057', '14-13683-7058', '14-13683-7059', '14-13683-7060', '14-13684-7056', '14-13684-7057', '14-13684-7058', '14-13684-7059', '14-13684-7060']){
    const [z,x,y]=key.split('-').map(Number);
    const bounds=L.latLngBounds(map.unproject([x*256,y*256],z),map.unproject([(x+1)*256,(y+1)*256],z));
    L.imageOverlay('assets/atelier/overview/'+key+'.webp',bounds,{pane:'street-overview',interactive:false}).addTo(map);
  }
  const referenceZoom=18;
  const project=ll=>map.project(ll,referenceZoom);
  const make=(kind,coords,label,index)=>{
    const pts=coords.map(project);
    return {kind,pts,label,index,b:L.bounds(pts)};
  };
  const roads=data.roads.map(([k,name,,ids],i)=>make(k,ids.map(i=>data.points[i]),name,i));
  const areas=data.areas.map(([k,coords],i)=>make(k,coords,'',i)).sort((a,b)=>a.b.max.y-b.b.max.y);
  const coverage=data.coverage
    .map(([s,w,n,e])=>L.bounds(project([s,w]),project([n,e])));
  const trees=(data.trees||[]).map(project);
  const roofs=['#bd765e','#e4b77d','#92a9a8','#aab78b','#d99279','#debd94','#a8b9a4'];
  function layerTile(c){
    const tile=document.createElement('canvas'),ratio=Math.min(2,window.devicePixelRatio||1);
    tile.width=tile.height=256*ratio;const ctx=tile.getContext('2d');
    const scale=2**(c.z-referenceZoom),ox=c.x*256,oy=c.y*256;
    const bounds=L.bounds([(ox-150)/scale,(oy-150)/scale],[(ox+406)/scale,(oy+406)/scale]);
    ctx.scale(ratio,ratio);ctx.translate(-ox,-oy);ctx.scale(scale,scale);
    ctx.beginPath();for(const b of coverage)ctx.rect(b.min.x,b.min.y,b.max.x-b.min.x,b.max.y-b.min.y);ctx.clip();
    ctx.fillStyle='#e5dcc2';ctx.fillRect(ox/scale,oy/scale,256/scale,256/scale);
    ctx.lineJoin='round';ctx.lineCap='round';
    function path(pts,dx=0,dy=0,closed=false){ctx.beginPath();pts.forEach((p,i)=>ctx[i?'lineTo':'moveTo'](p.x+dx,p.y+dy));if(closed)ctx.closePath();}
    function stroke(color,width){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
    function fill(color){ctx.fillStyle=color;ctx.fill();}
    const ink='#766857',land=areas.filter(a=>bounds.intersects(a.b)),visible=roads.filter(r=>bounds.intersects(r.b));
    for(const a of land)if(a.kind!=='building'){
      path(a.pts,0,0,true);fill(a.kind==='park'?'#b6c99f':'#9dc9cc');stroke('#849980',1);
      if(a.kind==='park'){
        ctx.save();ctx.clip();for(let y=Math.max(a.b.min.y,bounds.min.y);y<a.b.max.y&&y<bounds.max.y;y=Math.floor(y/22+1)*22){
          for(let x=Math.ceil(Math.max(a.b.min.x,bounds.min.x)/31)*31;x<Math.min(a.b.max.x,bounds.max.x);x+=31){
            const yy=Math.floor(y/22)*22,xx=x+Math.abs(Math.sin(x+yy))*11;ctx.beginPath();ctx.moveTo(xx-3,yy-3);ctx.lineTo(xx,yy);ctx.lineTo(xx+2,yy-5);stroke('#899d72',1);}
        }ctx.restore();
      }
    }
    const width=k=>/primary|secondary/.test(k)?16:/tertiary|residential/.test(k)?10:/path|footway|steps/.test(k)?3:5;
    for(const outer of [true,false])for(const r of visible){path(r.pts);stroke(outer?'#baab90':width(r.kind)>12?'#f3d99d':'#fff3d9',width(r.kind)+(outer?2:0));}
    for(const a of land)if(a.kind==='building'){
      const h=Math.min(13,Math.max(2,Math.min(a.b.max.x-a.b.min.x,a.b.max.y-a.b.min.y)*.18));
      path(a.pts,3,3,true);fill('#b8ab90');
      for(let i=1;i<a.pts.length;i++){
        const u=a.pts[i-1],v=a.pts[i];path([u,v,L.point(v.x-2,v.y-h),L.point(u.x-2,u.y-h)],0,0,true);
        fill(u.x<v.x?'#dbc19c':'#bfaa88');stroke('#88765d',.8);
        const dx=v.x-u.x,dy=v.y-u.y,len=Math.hypot(dx,dy);
        for(let q=5;q<len-3;q+=9){const t=q/len;ctx.fillStyle='#766e5e';ctx.fillRect(u.x+dx*t-1,u.y+dy*t-h*.65,2,Math.max(1,h*.28));}
      }
      path(a.pts,-2,-h,true);fill(roofs[a.index%roofs.length]);stroke(ink,1.15);
      ctx.save();ctx.clip();
      const x=a.b.min.x-2,y=a.b.min.y-h,w=a.b.max.x-a.b.min.x,height=a.b.max.y-a.b.min.y;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+w*.51,y+height*.28);ctx.lineTo(x+w*.51,y+height*.72);ctx.lineTo(x,y+height);ctx.closePath();fill('#fff5cf45');
      ctx.beginPath();ctx.moveTo(x+w,y);ctx.lineTo(x+w*.51,y+height*.28);ctx.lineTo(x+w*.51,y+height*.72);ctx.lineTo(x+w,y+height);ctx.closePath();fill('#73524230');
      ctx.beginPath();ctx.moveTo(x+w*.51,y+height*.28);ctx.lineTo(x+w*.51,y+height*.72);stroke('#816d565e',1.4);
      if(w>18 && height>15 && a.index%3===0){
        const ventX=x+w*.27,ventY=y+height*.3;
        ctx.fillStyle='#7c8171';ctx.fillRect(ventX+1,ventY+2,5,6);ctx.fillStyle='#e2d6b5';ctx.fillRect(ventX,ventY,5,6);ctx.strokeStyle='#8e826e';ctx.lineWidth=.6;ctx.strokeRect(ventX,ventY,5,6);
      }
      const start=Math.ceil(Math.max(a.b.min.y-h,bounds.min.y)/5)*5;
      for(let y=start;y<Math.min(a.b.max.y,bounds.max.y);y+=5){ctx.beginPath();ctx.moveTo(a.b.min.x-4,y);ctx.lineTo(a.b.max.x,y+1);stroke('#ffffff33',.75);}
      ctx.restore();
    }
    for(const t of trees)if(bounds.contains(t)){
      const x=t.x,y=t.y;ctx.fillStyle='#9b8f6e60';ctx.beginPath();ctx.ellipse(x+1,y+1,7,3,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#806a49';ctx.fillRect(x-1,y-7,2,7);
      for(const [dx,dy,r,color] of [[0,-9,7,'#75885d'],[-3,-12,6,'#97aa72'],[2,-13,5,'#adbb80'],[-2,-15,3,'#cad198']]){
        ctx.beginPath();ctx.arc(x+dx,y+dy,r,0,Math.PI*2);fill(color);
      }
    }
    const labels=new Set();ctx.font='600 '+Math.min(21,11/scale)+'px "Microsoft JhengHei", sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    for(const r of visible)if(r.label&&r.pts.length>1){
      const a=r.pts[Math.floor((r.pts.length-1)/2)],b=r.pts[Math.floor((r.pts.length-1)/2)+1];
      const x=(a.x+b.x)/2,y=(a.y+b.y)/2,key=r.label+Math.floor(x/220)+','+Math.floor(y/210);
      if(labels.has(key)||width(r.kind)<6)continue;labels.add(key);
      ctx.save();ctx.translate(x,y);let angle=Math.atan2(b.y-a.y,b.x-a.x);if(Math.abs(angle)>Math.PI/2)angle+=Math.PI;ctx.rotate(angle);
      ctx.strokeStyle='#fff2d5';ctx.lineWidth=3/scale;ctx.strokeText(r.label,0,0);ctx.fillStyle='#645540';ctx.fillText(r.label,0,0);ctx.restore();
    }
    return tile;
  }
  // Blend the detailed survey into the continuous vector streets in geographic space.
  function createTile(coords,done){
    const detail=layerTile(coords),tile=document.createElement('canvas');
    tile.width=tile.height=detail.width;
    const ctx=tile.getContext('2d');
    ctx.drawImage(detail,0,0);
    const scale=2**(coords.z-referenceZoom);
    const mask=document.createElement('canvas');mask.width=mask.height=32;
    const brush=mask.getContext('2d'),pixels=brush.createImageData(32,32);
    let opaque=true,empty=true;
    for(let y=0;y<32;y++)for(let x=0;x<32;x++){
      const px=(coords.x*256+(x+.5)*8)/scale,py=(coords.y*256+(y+.5)*8)/scale;
      let depth=0;
      for(const b of coverage)depth=Math.max(depth,Math.min(px-b.min.x,b.max.x-px,py-b.min.y,b.max.y-py));
      const alpha=Math.min(1,depth/285);opaque=opaque&&alpha===1;empty=empty&&alpha===0;
      pixels.data[4*(y*32+x)+3]=Math.round(255*alpha*alpha*(3-2*alpha));
    }
    if(opaque){requestAnimationFrame(()=>done(null,tile));return tile;}
    brush.putImageData(pixels,0,0);
    const overlay=detail.getContext('2d');overlay.setTransform(1,0,0,1,0,0);
    overlay.globalCompositeOperation='destination-in';overlay.drawImage(mask,0,0,detail.width,detail.height);
    drawWorldStreetTile(tile,coords).then(()=>{
      if(!empty)ctx.drawImage(detail,0,0);
    }).catch(()=>{ctx.clearRect(0,0,tile.width,tile.height);ctx.drawImage(detail,0,0);}).finally(()=>done(null,tile));
    return tile;
  }
  const Ink=L.GridLayer.extend({createTile});return new Ink({maxZoom:19,minZoom:2,attribution:null,zIndex:3,updateWhenIdle:true,keepBuffer:2}).addTo(map);
}
function locateOnRoute(map,position,path,distance,previous){
  const p=map.project(position,18);let best=null;
  for(let i=1;i<path.length;i++){
    const a=map.project(path[i-1],18),b=map.project(path[i],18),c=L.LineUtil.closestPointOnSegment(p,a,b),ll=map.unproject(c,18),q=[ll.lat,ll.lng],gap=distance(position,q);
    if(!best||gap<best.gap-1||(Math.abs(gap-best.gap)<=1&&previous!=null&&Math.abs(i-previous)<Math.abs(best.index-previous)))best={gap,q,index:i};
  }
  return best;
}
function followStreetCamera(map,position,toward){
  const p=map.project(position),q=map.project(toward),dx=q.x-p.x,dy=q.y-p.y,len=Math.hypot(dx,dy);
  const ahead=Math.min(len,map.getSize().y*.16);
  map.panTo(map.unproject(len?p.add([dx/len*ahead,dy/len*ahead]):p),{animate:false});
}
