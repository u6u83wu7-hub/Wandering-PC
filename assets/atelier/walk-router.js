function createWalkRouter(data,distance){
  const pts=data.points,links=pts.map(()=>[]),edges=[],blocked=new Set(data.blocked);
  for(const [,,allowed,ids] of data.roads){
    if(!allowed)continue;
    for(let i=1;i<ids.length;i++){
      const a=ids[i-1],b=ids[i];if(a===b||blocked.has(a)||blocked.has(b))continue;
      const len=distance(pts[a],pts[b]);links[a].push([b,len]);links[b].push([a,len]);edges.push([a,b]);
    }
  }
  function nearest(p){
    let best=null,min=Infinity;const scale=Math.cos(p[0]*Math.PI/180);
    for(const [a,b] of edges){
      const u=pts[a],v=pts[b],x=(v[1]-u[1])*scale,y=v[0]-u[0];
      const t=Math.max(0,Math.min(1,(((p[1]-u[1])*scale*x+(p[0]-u[0])*y)/(x*x+y*y||1))));
      const q=[u[0]+y*t,u[1]+(v[1]-u[1])*t],d=(q[0]-p[0])**2+((q[1]-p[1])*scale)**2;
      if(d<min){min=d;best={a,b,q};}
    }
    return {...best,gap:distance(p,best.q)};
  }
  function local(start,end){
    const s=nearest(start),t=nearest(end);
    if(s.gap>65||t.gap>65)return null;
    if(s.a===t.a&&s.b===t.b||s.a===t.b&&s.b===t.a)return [s.q,t.q];
    const costs=new Map(),prev=new Map(),heap=[];
    function push(id,c,parent){
      if(c>=(costs.get(id)??Infinity))return;
      costs.set(id,c);prev.set(id,parent);let at=heap.length;heap.push(null);
      while(at){const up=(at-1)>>1;if(heap[up][0]<=c)break;heap[at]=heap[up];at=up;}heap[at]=[c,id];
    }
    function pop(){
      const first=heap[0],last=heap.pop();if(heap.length){let i=0;
        while(i*2+1<heap.length){let k=i*2+1;if(k+1<heap.length&&heap[k+1][0]<heap[k][0])k++;
          if(heap[k][0]>=last[0])break;heap[i]=heap[k];i=k;}heap[i]=last;}return first;
    }
    push(s.a,distance(s.q,pts[s.a]),-1);push(s.b,distance(s.q,pts[s.b]),-1);
    let best=Infinity,winner=null;
    while(heap.length){
      const [cost,id]=pop();if(cost>=best)break;if(cost!==costs.get(id))continue;
      if(id===t.a||id===t.b){const total=cost+distance(pts[id],t.q);if(total<best){best=total;winner=id;}}
      for(const [k,len] of links[id])push(k,cost+len,id);
    }
    if(winner===null)return null;
    const line=[t.q];for(let i=winner;i!==-1;i=prev.get(i))line.unshift(pts[i]);line.unshift(s.q);return line;
  }
  return {local,nearest};
}
