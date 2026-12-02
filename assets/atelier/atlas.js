function setupTravelMap({trip,places,placeById,origin,distance,persist,arrival,openPassport,escape:esc}){
  const el=id=>document.getElementById(id), tr=trip(),world=el('world');
  // Coordinates are surveyed on the 720 × 480 master. Junctions lie on painted cobbles.
  const nodes=[[342,300],[297,279],[278,248],[260,220],[231,186],[210,164],[177,147],[125,141],[312,230],[344,213],[362,185],[391,158],[418,142],[476,137],[531,137],[395,277],[444,273],[484,262],[489,241],[326,330],[310,366],[297,396],[270,419],[214,433],[150,439],[345,405],[387,416],[425,429],[478,426],[530,422],[199,249],[153,261],[374,298],[117,268],[355,258]];
  const edges=[[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[2,8],[8,9],[9,10],[10,11],[11,12],[12,13],[13,14],[0,32],[32,15],[15,16],[16,17],[17,18],[0,19],[19,20],[20,21],[21,22],[22,23],[23,24],[21,25],[25,26],[26,27],[27,28],[28,29],[2,30],[30,31],[31,33],[9,34]];
  const entries=[
    ['tea','薄荷窗邊茶屋','coffee',[86,90],7,'窗邊有一縷熱茶的蒸氣。'],
    ['fantasyart1','巷弄書房','book',[552,79],14,'木窗裡露出幾本舊書的書脊。'],
    ['pocket','噴泉花園','nature',[505,217],18,'樹蔭後傳來細細水聲。'],
    ['fantasycoffee2','午後甜點屋','sweet',[477,374],28,'粉色遮棚下飄來烤點心的香氣。'],
    ['stamps','街角藝文館','art',[130,365],24,'拱廊盡頭留著一枚印章。'],
    ['fantasyfood1','巷口食堂','food',[144,211],31,'屋簷下的小桌剛擺好。']
  ].map(([id,name,kind,spot,door,clue])=>({id,name,kind,spot,door,clue}));
  const graph=nodes.map(()=>[]);
  const len=(a,b)=>Math.hypot(nodes[a][0]-nodes[b][0],nodes[a][1]-nodes[b][1]);
  edges.forEach(([a,b])=>{graph[a].push(b);graph[b].push(a);});
  function road(a,b){
    const cost=nodes.map(()=>Infinity),prev=[],open=new Set(nodes.keys());cost[a]=0;
    while(open.size){
      const n=[...open].reduce((x,y)=>cost[x]<cost[y]?x:y);open.delete(n);if(n===b)break;
      for(const k of graph[n])if(cost[n]+len(n,k)<cost[k]){cost[k]=cost[n]+len(n,k);prev[k]=n;}
    }
    const path=[b];while(path[0]!==a)path.unshift(prev[path[0]]);
    return {path,meters:Math.round(cost[b]*1.65)};
  }
  const state=tr.atlasScene ||= {node:0,known:[],anchor:(tr.position||origin).slice()};
  let mode='nearby',radius=500,interest='全部',time=15,target=entries.find(p=>p.id===state.target),busy=false,zoomFocus=null;
  const visited=p=>tr.visits.some(v=>v.placeId===p.id);
  const here=()=>nodes[state.node];
  const status=s=>el('scene-status').textContent=s;
  function position(element,[x,y]){element.style.left=x/7.2+'%';element.style.top=y/4.8+'%';}
  function geo(n){const [x,y]=nodes[n];return [state.anchor[0]+(300-y)*1.65/111320,state.anchor[1]+(x-342)*1.65/(111320*Math.cos(state.anchor[0]*Math.PI/180))];}
  function forward(){
    const dest=placeById(tr.destination);if(!dest)return 14;
    const v=[(dest.lng-state.anchor[1])*Math.cos(state.anchor[0]*Math.PI/180),state.anchor[0]-dest.lat];
    return [7,14,18,24,28,31].reduce((a,b)=>{const score=i=>{const n=nodes[i],dx=n[0]-342,dy=n[1]-300;return (dx*v[0]+dy*v[1])/Math.hypot(dx,dy);};return score(a)>score(b)?a:b;});
  }
  function candidates(){
    const main=road(state.node,forward());
    return entries.filter(p=>{const d=road(state.node,p.door).meters;
      if(mode==='nearby')return d<=radius;
      return d+road(p.door,forward()).meters-main.meters<=250 && d<=main.meters+125;
    }).sort((a,b)=>road(state.node,a.door).meters-road(state.node,b.door).meters);
  }
  function line(path,cls){return '<polyline class="'+cls+'" points="'+path.map(i=>nodes[i].join(',')).join(' ')+'"/>';}
  function render(){
    el('roads').innerHTML=(mode==='along'?line(road(state.node,forward()).path,'forward'):'')+(target?line(road(state.node,target.door).path,'trail'):'');
    el('fog').replaceChildren();el('sites').replaceChildren();
    for(const p of new Set([...candidates(),...entries.filter(visited),...(target?[target]:[])])){
      const known=state.known.includes(p.id)||visited(p);
      if(!known){const cloud=document.createElement('i');position(cloud,p.spot);el('fog').append(cloud);}
      const b=document.createElement('button');b.className='hotspot '+(known?'known':'unknown')+(visited(p)?' stamped':'');
      b.innerHTML='<span>'+ (visited(p)?'✓':known?esc(p.name):'✧')+'</span>';b.title=known?p.name:p.clue;b.setAttribute('aria-label',b.title);position(b,p.spot);
      b.onclick=e=>{e.stopPropagation();if(!busy)inspect(p);};el('sites').append(b);
    }
    el('walker').innerHTML=Avatar.svg(trip().avatar,'walking');position(el('walker'),here());
  }
  function close(){el('selected-place').hidden=true;el('picker').hidden=true;}
  function inspect(p,source=mode){
    close();if(!state.known.includes(p.id)){state.known.push(p.id);tr.discovered=[...new Set([...(tr.discovered||[]),p.id])];persist();}
    render();const box=el('selected-place');box.hidden=false;
    box.innerHTML='<button class="close" aria-label="關閉">×</button><small>街角發現 · 情境地點</small><h2>'+p.name+'</h2><p>'+p.clue+'</p><p>沿街約 '+road(state.node,p.door).meters+' 公尺</p><button class="primary">'+(visited(p)?'已收入旅行護照':'沿街前往')+'</button>';
    box.querySelector('.close').onclick=close;
    box.querySelector('.primary').onclick=()=>{close();if(visited(p))return;target=p;state.target=p.id;tr.waypointSource=source;persist();walk(p.door);};
  }
  async function walk(end){
    if(busy||tr.state==='finished'){if(tr.state==='finished')status('旅程已完成，請從導航開始下一趟。');return;}
    close();busy=true;const path=road(state.node,end).path;render();
    if(!target)el('roads').innerHTML+=line(path,'trail');
    const doll=el('walker');
    for(const n of path.slice(1)){
      const [x,y]=nodes[n],a=here();
      const anim=doll.animate([{left:a[0]/7.2+'%',top:a[1]/4.8+'%'},{left:x/7.2+'%',top:y/4.8+'%'}],{duration:matchMedia('(prefers-reduced-motion:reduce)').matches?1:Math.max(90,len(state.node,n)*10),easing:'linear'});
      await anim.finished;position(doll,nodes[n]);state.node=n;tr.position=geo(n);tr.track=[...(tr.track||[]),tr.position].slice(-2000);persist();
    }
    busy=false;
    if(target?.door===end){
      const p=target;target=null;delete state.target;
      const place={...placeById(p.id),name:p.name+'（情境）',kind:p.kind,lat:tr.position[0],lng:tr.position[1]};
      arrival(place,render);delete tr.waypointSource;status('已收集 '+p.name+' 的旅行印章。');
    }
    persist();render();
  }
  world.onclick=e=>{if(busy||e.target.closest('button'))return;const r=world.getBoundingClientRect(),x=(e.clientX-r.left)*720/r.width,y=(e.clientY-r.top)*480/r.height;
    const nearest=nodes.map(([nx,ny],i)=>[Math.hypot(nx-x,ny-y),i]).sort((a,b)=>a[0]-b[0])[0];
    if(nearest[0]<32)walk(nearest[1]);else status('點街道前進，或點亮光查看景點。');};
  function chips(id,items,active,change){const box=el(id);box.replaceChildren();for(const [value,label] of items){const b=document.createElement('button');b.textContent=label;b.setAttribute('aria-pressed',String(value===active));b.onclick=()=>{if(busy)return;change(value);controls();render();};box.append(b);}}
  function controls(){
    chips('modes',[['nearby','附近探索'],['along','順路看看']],mode,v=>{mode=v;close();});el('ranges').hidden=mode!=='nearby';
    chips('ranges',[300,500,1000,2000].map(n=>[n,n+' m']),radius,v=>{radius=v;close();});
    chips('interests',['全部','咖啡','藝文','散步','美食'].map(x=>[x,x]),interest,v=>interest=v);
    chips('time',[8,15,25].map(n=>[n,n+' 分鐘']),time,v=>time=v);
  }
  el('roll').onclick=()=>{if(busy)return;const open=el('picker').hidden;close();el('picker').hidden=!open;};
  el('picker').querySelector('.close').onclick=close;
  el('suggest').onclick=()=>{const kind={咖啡:['coffee','sweet'],藝文:['art','book'],散步:['nature'],美食:['food','sweet']};
    const list=candidates().filter(p=>!visited(p)&&(interest==='全部'||kind[interest].includes(p.kind))&&road(state.node,p.door).meters/70+2<=time);
    if(!list.length){status('目前條件沒有新線索，可放寬興趣、時間或半徑。');return;}
    const p=list[(list.findIndex(p=>p.id===zoomFocus)+1)%list.length];zoomFocus=p.id;inspect(p,'compass');};
  el('pack').onclick=openPassport;window.addEventListener('traveler-look',()=>{if(!busy)render();});
  let zoom=1;
  function centerWalker(){
    const parent=world.parentElement,r=world.getBoundingClientRect();
    parent.scrollTo({left:here()[0]/720*r.width-parent.clientWidth/2,top:here()[1]/480*r.height-parent.clientHeight/2});
  }
  function scaleBy(delta){
    zoom=Math.max(1,Math.min(2,zoom+delta));world.style.width=zoom*100+'%';world.style.height=zoom*100+'%';
    centerWalker();el('zoom-in').disabled=zoom===2;el('zoom-out').disabled=zoom===1;
  }
  el('zoom-in').onclick=()=>scaleBy(.25);el('zoom-out').onclick=()=>scaleBy(-.25);el('recenter').onclick=centerWalker;
  scaleBy(0);controls();render();
}
