// Project the discovery boundary from metres into the current map view.
function createRangeFog(map, position, radius) {
  const canvas=document.createElement('canvas');
  canvas.className='range-fog';canvas.setAttribute('aria-hidden','true');
  map.getContainer().append(canvas);
  const ctx=canvas.getContext('2d'), count=80;
  const rays=Array.from({length:count},(_,i)=>2*Math.PI*i/count);
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  function paint(){
    if(canvas.hidden||document.hidden)return;
    const {x:w,y:h}=map.getSize();
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    ctx.clearRect(0,0,w,h);
    const [lat,lng]=position(),r=radius(),phase=reduced.matches?0:performance.now()/5500;
    for(const [edge,alpha] of [[1,.06],[1.04,.08],[1.09,.12]]){
      ctx.beginPath();ctx.rect(0,0,w,h);
      rays.forEach((a,i)=>{
        const meters=r*(edge+.014*Math.sin(9*a+phase)+.008*Math.cos(15*a-phase));
        const ll=[lat+meters*Math.cos(a)/111195,lng+meters*Math.sin(a)/(111195*Math.cos(lat*Math.PI/180))];
        const p=map.latLngToContainerPoint(ll);
        if(i===0)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);
      });
      ctx.closePath();ctx.fillStyle='rgba(226,235,229,'+alpha+')';ctx.fill('evenodd');
    }
  }
  let frame=0;
  function refresh(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint();});}
  map.on('move zoom rotate pitch resize',refresh);
  const timer=setInterval(refresh,125);
  map.once('unload',()=>{clearInterval(timer);cancelAnimationFrame(frame);});
  refresh();return canvas;
}
