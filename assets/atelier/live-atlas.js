function setupTravelMap({trip,places,placeById,origin,distance,persist,arrival,confirmFinishTrip,openPassport,escape:esc}){
  const el=id=>document.getElementById(id),data=walkingDistrict,router=createWalkRouter(data,distance);
  const tr=trip();let pos=(tr.position||origin).slice(),mode='nearby',radius=500,mood='全部',minutes=15;
  let selected=null,walking=false,version=0,lastSave=0,frame=0,extra=[],lastQuery=null,queryId=0,previousPick='';
  const known=new Set(tr.discovered||[]),seen=p=>tr.visits.some(v=>v.placeId===p.id),coord=p=>[p.lat,p.lng];
  const map=L.map('world',{...journeyMapOptions,zoomSnap:.1}).setView(pos,18);
  map.attributionControl.addAttribution('<a href="https://openfreemap.org/">OpenFreeMap</a> · <a href="https://openmaptiles.org/">OpenMapTiles</a> · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>');
  addInkMap(map,data);const icons=L.layerGroup().addTo(map);
  const style={coffee:'茶香與咖啡',food:'街角食堂',book:'書頁線索',shop:'街角商店',nature:'綠地線索',art:'藝文線索'};
  const kinds={咖啡:'coffee',美食:'food',書店:'book',商店:'shop',散步:'nature',藝文:'art'};
  const body=()=>L.divIcon({className:'real-walker',html:Avatar.svg(trip().avatar,'walking'),iconSize:[38,51],iconAnchor:[19,48]});
  const walker=L.marker(pos,{icon:body(),interactive:false,zIndexOffset:1100}).addTo(map);
  const provider=new MockLocationProvider(pos);
  const camera=new MapCameraController(map,provider,tr.acceptedLostInvite&&!location.search.includes('free'));
  provider.addEventListener('fix',()=>{
    pos=provider.position.slice();tr.position=pos;walker.setLatLng(pos);
    if(walking)provider.onTravel?.();
  });
  cameraLab(camera);
  let pathLine=null,originalLine=null;
  const notice=el('scene-status'),dock=document.querySelector('.map-dock');
  let expiry,swipeStart;
  function dismissNotice(){clearTimeout(expiry);notice.hidden=true;}
  function say(message){
    clearTimeout(expiry);notice.textContent=message;notice.hidden=false;
    expiry=setTimeout(dismissNotice,3500);
  }
  notice.addEventListener('pointerdown',e=>{swipeStart=e.clientY;notice.setPointerCapture(e.pointerId);});
  notice.addEventListener('pointerup',e=>{if(e.clientY-swipeStart>22)dismissNotice();swipeStart=null;});
  const phoneLayout=matchMedia('(max-width:700px)');
  const originalParent=notice.parentElement;
  function anchorNotice(){(phoneLayout.matches?dock:originalParent).append(notice);}
  phoneLayout.addEventListener('change',anchorNotice);
  anchorNotice();say(notice.textContent);

  const pool=new Map([...localShops,...data.pois].map(p=>[p.id,p]));
  for(const p of places)if(!p.fictional&&!p.id.startsWith('osm-')&&!data.pois.some(q=>q.name===p.name&&distance(coord(q),coord(p))<100))pool.set(p.id,p);
  const destination=tr.streetPath?.at(-1);
  let track=tr.streetPath||[],prefix=[0],routeRequest=0;
  for(let i=1;i<track.length;i++)prefix.push(prefix[i-1]+distance(track[i-1],track[i]));
  function project(p,firstSegment=1){
    const scale=Math.cos(p[0]*Math.PI/180);let best={gap:Infinity,along:0};
    for(let i=firstSegment;i<track.length;i++){
      const a=track[i-1],b=track[i],x=(b[1]-a[1])*scale,y=b[0]-a[0],t=Math.max(0,Math.min(1,((p[1]-a[1])*scale*x+(p[0]-a[0])*y)/(x*x+y*y||1)));
      const gap=distance(p,[a[0]+t*y,a[1]+t*(b[1]-a[1])]);if(gap<best.gap)best={gap,along:prefix[i-1]+t*(prefix[i]-prefix[i-1]),point:[a[0]+t*y,a[1]+t*(b[1]-a[1])],i};
    }return best;
  }
  let progress=track.length>1?project(pos):null;
  function trimGreen(){
    if(!progress)return;
    const next=project(pos);
    if(next.gap<=35 && next.along>progress.along){
      if(progress.i!==next.i)measurements.clear();
      progress=next;
    }
    originalLine?.setLatLngs([progress.point,...track.slice(progress.i)]);
  }
  const measurements=new Map();
  function candidates(){
    if(mode==='along'&&!originalLine)return [];
    const here=mode==='along'?progress:null;
    return [...new Map([...pool,...extra.map(p=>[p.id,p])]).values()].map(p=>{
      const d=distance(pos,coord(p));if(here){if(!measurements.has(p.id))measurements.set(p.id,project(coord(p),here.i));
        const m=measurements.get(p.id);return {p,d,ahead:m.along-here.along,gap:m.gap};}return {p,d};
    }).filter(x=>mode==='along'?x.ahead>0&&x.gap<=100&&x.p.id!==tr.destination:x.d<=radius).sort((a,b)=>here?a.ahead-b.ahead:a.d-b.d);
  }
  function drawPins(){
    icons.clearLayers();const occupied=[];
    const visible=candidates().filter(({p})=>map.getBounds().contains(coord(p)));
    // On a dense shopping street, prefer distinct shop types before filling the remaining frontage.
    const types=new Set(),first=[],rest=[];
    for(const x of visible){if(types.has(x.p.kind))rest.push(x);else{first.push(x);types.add(x.p.kind);}}
    for(const {p} of [...first,...rest]){
      const ll=coord(p),px=map.latLngToContainerPoint(ll);
      if(occupied.some(v=>v.distanceTo(px)<58)||occupied.length>=Math.min(100,Math.max(24,map.getSize().x*map.getSize().y/8000)))continue;occupied.push(px);
      const visited=seen(p),kind=style[p.kind]?p.kind:'shop',title=known.has(p.id)||visited?p.name:style[kind];
      let html=visited?'<span class="walk-seal">✓</span>':'<span class="category-sticker">'+(kind==='shop'?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h16l-1 12H5Z" fill="#e5c080" stroke="#72593e"/><path d="M8 10V7a4 4 0 018 0v3" fill="none" stroke="#72593e" stroke-width="2"/></svg>':Illustration.icon(kind))+'</span>';
      const zoom=map.getZoom();
      if(!visited && zoom<16)html='<span class="walk-seal">•</span>';
      if(!visited && zoom>=16.6){
        const facades={
          coffee:['building_cornerBeige_E','building_cornerBeige_S'],
          food:['building_doorWindowsBeige_S','building_cornerBeige_S'],
          book:['building_center_S','building_doorWindows_N'],
          art:['building_center_S','building_cornerBeige_E'],
          nature:['tree_single_N'],
          shop:['building_doorWindows_N','building_doorWindowsBeige_S']
        };
        const fronts=facades[kind];
        const hash=Array.from(String(p.id)).reduce((v,c)=>(v*31+c.charCodeAt(0))>>>0,0);
        html='<img class="shop-front" alt="" src="assets/map/buildings/'+fronts[hash%fronts.length]+'.png"><small>'+Illustration.icon(kind)+'</small>';
      }
      const marker=L.marker(ll,{title:p.name,alt:p.name,icon:L.divIcon({className:'shop-pin category-hit',html,iconSize:[52,52],iconAnchor:[26,zoom>=16.6&&!visited?52:26]})}).addTo(icons);
      marker.bindTooltip(document.createTextNode(p.name),{direction:'top'});marker.on('click',()=>inspect(p,mode));
    }
  }
  function close(){el('selected-place').hidden=true;el('picker').hidden=true;}
  function inspect(p,source){
    if(walking)return;close();selected=p;known.add(p.id);tr.discovered=[...known];persist();drawPins();
    const box=el('selected-place');box.hidden=false;
    box.innerHTML='<button class="close" aria-label="關閉">×</button><small>'+esc(style[p.kind]||'街區地點')+'</small><h2>'+esc(p.name)+'</h2><p>直線約 '+Math.round(distance(pos,coord(p)))+' 公尺</p><button class="primary">'+(seen(p)?'再走到這裡':'沿街前往')+'</button>';
    box.querySelector('.close').onclick=close;box.querySelector('.primary').onclick=()=>walk(coord(p),p,source);
  }
  function stop(replan=true){
    provider.stop();version++;cancelAnimationFrame(frame);const wasWalking=walking;walking=false;if(replan&&wasWalking&&mode==='along')drawAlong();el('pause-walk').hidden=true;
    if(pathLine){map.removeLayer(pathLine);pathLine=null;}persist();
  }
  async function road(start,end){
      let line=router.local(start,end);
      if(!line){
        const coords=[start,end].map(([lat,lon])=>lon+','+lat).join(';');
        const res=await fetch('https://routing.openstreetmap.de/routed-foot/route/v1/driving/'+coords+'?overview=full&geometries=geojson',{signal:AbortSignal.timeout(12000)});
        if(!res.ok)throw Error();const route=(await res.json()).routes?.[0];if(!route)throw Error();
        line=route.geometry.coordinates.map(([lng,lat])=>[lat,lng]);
        if(distance(start,line[0])>75||distance(end,line.at(-1))>75)throw Error();
      }
      return line;
  }
  async function walk(end,p=null,source='nearby'){
    if(tr.state==='finished'){say('這趟旅程已完成，請先開始新旅程。');return;}
    stop(false);originalLine?.remove();originalLine=null;close();const seq=version;walking=true;el('pause-walk').hidden=false;say('正在尋找可步行的街道…');
    try{
      const line=await road(pos,end);
      if(seq!==version)return;
      const steps=[0];for(let i=1;i<line.length;i++)steps[i]=steps[i-1]+distance(line[i-1],line[i]);
      const total=steps.at(-1),start=performance.now();let edge=1,cameraAt=-Infinity;
      pathLine=L.polyline(line,{color:mode==='along'?'#587452':'#a04728',weight:4,dashArray:'5 8',interactive:false}).addTo(map);
      tr.started=true;if(p){tr.waypoint=p.id;tr.waypointSource=source;}say((p?'前往'+p.name:'沿街移動')+' · 步行路徑 '+Math.round(total)+' 公尺');
      provider.onTravel=()=>{
        trimGreen();
        const match=locateOnRoute(map,pos,line,distance,edge);if(match){edge=match.index;pathLine.setLatLngs([pos,...line.slice(edge)]);}
        if(performance.now()-lastSave>650){lastSave=performance.now();tr.track=[...(tr.track||[]),pos].slice(-2000);persist();}
      };
      provider.play(line,()=>{stop();delete tr.waypoint;if(p){arrival(p,drawPins);delete tr.waypointSource;}persist();drawPins();refreshArea();say(p?'已走到'+p.name+'附近的步道。':'已走到選擇的街道位置。');});
    }catch{if(seq===version){stop();say('找不到連通的步行路線。可以改點鄰近的路口。');}}
  }
  async function refreshArea(){
    if([...pool.values()].some(p=>distance(pos,coord(p))<400)||lastQuery&&distance(lastQuery,pos)<300)return;
    const seq=++queryId;lastQuery=pos.slice();
    const q='[out:json][timeout:10];(nwr(around:1500,'+pos.join(',')+')[amenity~"^(cafe|restaurant|library|arts_centre)$"][name];nwr(around:1500,'+pos.join(',')+')[shop][name];nwr(around:1500,'+pos.join(',')+')[leisure=park][name];);out center;';
    try{const r=await fetch('https://overpass-api.de/api/interpreter?data='+encodeURIComponent(q),{signal:AbortSignal.timeout(14000)});if(!r.ok)throw Error();
      const result=await r.json();if(seq!==queryId)return;extra=result.elements.map(e=>({id:'osm-'+e.type+'-'+e.id,name:e.tags['name:zh']||e.tags.name,kind:e.tags.shop==='books'||e.tags.amenity==='library'?'book':e.tags.amenity==='restaurant'?'food':e.tags.amenity==='cafe'?'coffee':e.tags.leisure?'nature':e.tags.amenity==='arts_centre'?'art':'shop',lat:(e.center||e).lat,lng:(e.center||e).lon}));drawPins();
    }catch{if(seq===queryId){lastQuery=null;say('附近地點暫時無法讀取。');}}
  }
  function chips(id,items,active,fn){const box=el(id);box.replaceChildren();for(const [v,label] of items){const b=document.createElement('button');b.textContent=label;b.setAttribute('aria-pressed',String(active===v));b.onclick=()=>{fn(v);controls();drawPins();};box.append(b);}}
  const rangeCircle=L.circle(pos,{radius,interactive:false,weight:1,dashArray:'4 6',color:'#60846c',fill:false}).addTo(map);
  provider.addEventListener('fix',()=>rangeCircle.setLatLng(provider.position));
  const fog=createRangeFog(map,()=>pos,()=>radius);
  function frameRange(){
    const bounds=L.latLng(pos).toBounds(radius*2);
    map.setView(pos,map.getBoundsZoom(bounds,false,L.point(28,28)),{animate:false});
  }
  async function drawAlong(){
    const request=++routeRequest,here=walker.getLatLng(),start=[here.lat,here.lng];
    try{
      const bearing=provider.heading*Math.PI/180;
      const ahead=[start[0]+450*Math.cos(bearing)/111320,start[1]+450*Math.sin(bearing)/(111320*Math.cos(start[0]*Math.PI/180))];
      const line=await road(start,destination||ahead);
      if(request!==routeRequest||mode!=='along'||walking)return;
      track=[start,...line];prefix=[0];
      for(let i=1;i<track.length;i++)prefix.push(prefix[i-1]+distance(track[i-1],track[i]));
      measurements.clear();progress=project(start);
      originalLine?.remove();
      originalLine=L.polyline(track,{color:'#587452',dashArray:'7 5',interactive:false}).addTo(map);
      drawPins();refreshArea();say('已從目前位置更新順路路線與沿途景點。');
    }catch{
      if(request===routeRequest&&mode==='along'){mode='nearby';controls();drawPins();say('目前位置無法接到目的地的步行路線。');}
    }
  }
  function controls(){
    fog.hidden=mode!=='nearby';
    rangeCircle.setRadius(radius);
    if(mode==='nearby')rangeCircle.addTo(map);else rangeCircle.remove();
    chips('modes',[['nearby','附近探索'],['along','順路看看']],mode,v=>{

      routeRequest++;mode=v;close();if(originalLine){map.removeLayer(originalLine);originalLine=null;}
      if(v==='along'){
        if(walking){
          stop(false);
          delete tr.waypoint;delete tr.waypointSource;persist();
        }
        measurements.clear();icons.clearLayers();selected=null;previousPick='';
        map.panTo(pos,{animate:false});
        drawAlong();
      }
    });
    el('ranges').hidden=mode==='along';chips('ranges',[300,500,1000].map(x=>[x,x+' m']),radius,v=>{radius=v;frameRange();});
    chips('interests',['全部',...Object.keys(kinds)].map(x=>[x,x]),mood,v=>mood=v);
    chips('time',[8,15,25].map(x=>[x,x+' 分鐘']),minutes,v=>minutes=v);
  }
  const accepted=tr.acceptedLostInvite===true && !new URLSearchParams(location.search).has('free');
  el('finish-explore').hidden=!accepted||tr.state!=='active';
  el('finish-explore').onclick=confirmFinishTrip;
  el('detour-tasks').hidden=!accepted;
  if(!accepted){el('return-route').href='navigation.html';el('return-route').textContent='開始導航';}
  el('roll').hidden=!accepted;
  if(accepted && new URLSearchParams(location.search).has('lost')){
    el('picker').hidden=true;
    const url=new URL(location.href);url.searchParams.delete('lost');history.replaceState(null,'',url);
  }
  el('roll').onclick=()=>{const hide=!el('picker').hidden;close();el('picker').hidden=hide;};
  el('picker').querySelector('.close').onclick=close;
  el('suggest').onclick=()=>{const opts=candidates().filter(({p,d,gap})=>!seen(p)&&(mood==='全部'||kinds[mood]===p.kind)&&((mode==='along'?2*gap:d)/70+2)<=minutes);
    if(!opts.length){say('這個範圍沒有符合條件的新地點。');return;}
    const p=opts[(opts.findIndex(x=>x.p.id===previousPick)+1)%opts.length].p;previousPick=p.id;camera.setMode('FREE_CAMERA');map.panTo(coord(p));inspect(p,'compass');};
  el('pause-walk').onclick=()=>{stop();delete tr.waypoint;delete tr.waypointSource;persist();drawPins();say('已停在目前位置。');};
  el('pack').onclick=openPassport;el('zoom-in').onclick=()=>map.zoomIn();el('zoom-out').onclick=()=>map.zoomOut();el('recenter').onclick=()=>camera.recenter();
  map.on('click',e=>{if(mode==='nearby'&&distance(pos,[e.latlng.lat,e.latlng.lng])>radius){say('這裡在霧外，可以擴大探索範圍。');return;}if(!walking)walk([e.latlng.lat,e.latlng.lng]);});
  map.on('moveend zoomend rotateend',()=>{if(!walking)drawPins();});window.addEventListener('traveler-look',()=>walker.setIcon(body()));
  window.addEventListener('pagehide',()=>{if(walking)persist();});if(!tr.acceptedLostInvite||location.search.includes('free'))frameRange();controls();drawPins();refreshArea().finally(()=>{
    openAdventurePanel(tr,candidates(),{minutes,interest:kinds[mood],along:mode==='along'},map,provider);
  });
}
