function setupStreetMap({trip,places,placeById,origin,distance,persist,startTrip,arrival,finishTrip,confirmFinishTrip,resetDemo,remember}){
  const el=id=>document.getElementById(id);
  const say=message=>el('nav-status').textContent=message;
  el('reset').onclick=resetDemo;
  if(!window.L){say('地圖載入失敗，請確認網路後重新整理。');return;}
  let pos=trip().state==='finished'?origin:trip().position||origin;
  let action='',watch=null,request=0,shopRequest=0,lastQuery,shops=[],routeLine,endPin;
  const map=L.map('street-map',journeyMapOptions).setView(pos,17);
  map.attributionControl.addAttribution('<a href="https://openfreemap.org/">OpenFreeMap</a> · <a href="https://openmaptiles.org/">OpenMapTiles</a> · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>');
  const travelerIcon=()=>L.divIcon({className:'route-traveler',html:Avatar.svg(trip().avatar||Avatar.load(),el('transport').value||'walking'),iconSize:[38,51],iconAnchor:[19,48]});
  const user=L.marker(pos,{icon:travelerIcon(),zIndexOffset:500}).addTo(map).bindTooltip('目前位置');
  window.addEventListener('traveler-look',()=>user.setIcon(travelerIcon()));
  const panel=document.querySelector('.street-panel');
  const layout=panel.parentElement;
  const panelResize=new ResizeObserver(()=>{
    layout.style.setProperty('--navigation-panel-height',panel.offsetHeight+'px');
  });
  panelResize.observe(panel);
  const attribution=map.attributionControl.getContainer();
  const creditResize=new ResizeObserver(()=>layout.style.setProperty('--credit-height',attribution.offsetHeight+'px'));
  creditResize.observe(attribution);
  el('fold-panel').onclick=()=>{
    const folded=panel.classList.toggle('folded');
    el('fold-panel').textContent=folded?'展開面板 ⌃':'收起面板 ⌄';
    el('fold-panel').setAttribute('aria-expanded',String(!folded));
    panel.scrollTop=0;
  };
  const provider=new MockLocationProvider(pos);
  const restore=new URLSearchParams(location.search).has('resume');
  const camera=new MapCameraController(map,provider,restore);
  provider.addEventListener('fix',({detail:f})=>updatePosition([f.latitude,f.longitude],f.accuracy));
  const select=el('dest');
  const rides={walking:'walk',cycling:'bike',scooter:'scooter',driving:'car'};
  for(const opt of el('transport').options){
    const btn=document.createElement('button');btn.type='button';btn.title=opt.text;btn.dataset.mode=opt.value;
    btn.innerHTML=Illustration.icon(rides[opt.value]);btn.append(document.createTextNode(opt.text.split('（')[0]));
    btn.onclick=()=>{el('transport').value=opt.value;changed();};el('mode-buttons').append(btn);
  }
  addInkMap(map,walkingDistrict);const footRouter=createWalkRouter(walkingDistrict,distance);
  let lastIndex=null,lastWrite=0;
  function option(p){
    if(!Array.from(select.options).some(o=>o.value===p.id))select.add(new Option(p.name,p.id));
  }
  places.filter(p=>!p.fictional).forEach(option);
  const resumeTrip=restore && trip().started && trip().state==='active';
  select.add(new Option('請選擇目的地',''),0);
  const saved=resumeTrip && placeById(trip().destination);
  if(saved)option(saved);
  select.value=saved?.id||'';
  el('transport').value=trip().mode;
  let path=saved && trip().streetPath || [];
  function guidance(on){
    document.body.classList.toggle('guiding',on);
    el('next-step').hidden=!on;
    if(!on)provider.stop();
    document.body.classList.remove('tools-open');
    el('toggle-tools').setAttribute('aria-expanded','false');
  }
  el('toggle-tools').onclick=()=>{
    const open=document.body.classList.toggle('tools-open');
    el('toggle-tools').setAttribute('aria-expanded',String(open));
  };
  el('edit-route').onclick=()=>{
    guidance(false);el('dest').focus();
  };
  function showRoute(){
    lastIndex=null;
    for(const btn of el('mode-buttons').children)btn.setAttribute('aria-pressed',String(btn.dataset.mode===el('transport').value));
    if(routeLine)map.removeLayer(routeLine);
    if(endPin)map.removeLayer(endPin);
    const end=placeById(select.value);
    el('go').disabled=!end;
    user.setIcon(travelerIcon());
    if(!end)return;
    endPin=L.circleMarker([end.lat,end.lng],{color:'#aa542c',radius:7}).addTo(map).bindTooltip(document.createTextNode(end.name));
    if(path.length)routeLine=L.polyline(path,{color:'#35694d',weight:5}).addTo(map);
    user.setIcon(travelerIcon());
  }
  function setAction(next){
    if(action!==next)request++;action=next;el('simulate').setAttribute('aria-pressed',String(next==='move'));
    el('simulate').textContent=next==='move'?'停止點選移動':'點地圖移動';
  }
  function invite(on){
    routeLine?.setStyle({opacity:on ? 0.42 : 1, dashArray:on ? '7 6' : null});
    el('invitation').hidden=!on;
    document.body.classList.toggle('at-crossroads',on);
    if(on)el('accept').focus({preventScroll:true});
  }
  let crossing=false;
  window.addEventListener('pageshow',()=>{crossing=false;document.body.classList.remove('fog-crossing');el('accept').disabled=false;el('decline').disabled=false;});
  el('lost-now').onclick=()=>{provider.paused=true;invite(true);};
  el('simulation').ontoggle=()=>{if(!el('simulation').open && action==='move')setAction('');};
  el('accept').onclick=()=>{
    if(crossing)return;
    Object.assign(trip(),{position:pos.slice(),detoured:true,snoozed:true,acceptedLostInvite:true});if(!persist())return;
    stopGps();provider.stop();crossing=true;
    el('accept').disabled=true;el('decline').disabled=true;
    document.body.classList.add('fog-crossing');
    const delay=matchMedia('(prefers-reduced-motion: reduce)').matches?0:1800;
    setTimeout(()=>location.assign('explore.html?lost=1'),delay);
  };
  el('decline').onclick=()=>{provider.paused=false;plan(true);};

  el('start-pin').onclick=()=>{setAction('start');say('點一下地圖，選擇新的出發地。');};
  function changed(){
    invite(false);trip().snoozed=false;
    request++; setAction('');path=[];showRoute();
    
    say(select.value?'已選擇「'+placeById(select.value).name+'」，可規劃路線。':'請選擇目的地。');
  }
  select.onchange=el('transport').onchange=changed;
  el('lookup').oninput=()=>{
    const term=el('lookup').value.trim();el('matches').replaceChildren();
    if(!term)return;
    for(const p of localShops.filter(x=>x.name.includes(term)).sort((a,b)=>distance(pos,[a.lat,a.lng])-distance(pos,[b.lat,b.lng])).slice(0,5)){
      const b=document.createElement('button');b.textContent=p.name+' · '+Math.round(distance(pos,[p.lat,p.lng]))+' m';
      b.onclick=()=>{remember(p);option(p);select.value=p.id;changed();el('matches').replaceChildren();el('lookup').value='';};el('matches').append(b);
    }
    if(!el('matches').children.length)el('matches').textContent='查無店名，也可以直接點選地圖。';
  };
  el('pick').onclick=()=>{setAction('pick');say('拖曳或縮放地圖，再點選目的地。');};
  async function routeFrom(start,end,mode){
    const goal=[end.lat,end.lng];
    let points=mode==='walking'?footRouter.local(start,goal):null;
    let duration;
    if(!points){
      const profile={walking:'foot',cycling:'bike',scooter:'car',driving:'car'}[mode];
      const coords=[start,goal].map(([lat,lng])=>lng+','+lat).join(';');
      const response=await fetch('https://routing.openstreetmap.de/routed-'+profile+'/route/v1/driving/'+coords+'?overview=full&geometries=geojson',{signal:AbortSignal.timeout(15000)});
      const r=(await response.json()).routes?.[0];if(!response.ok||!r)throw Error();
      points=r.geometry.coordinates.map(([lng,lat])=>[lat,lng]);duration=r.duration;
    }
    if(!points.length||distance(start,points[0])>75)throw Error();
    const line=[start,...points.filter((p,i)=>i>0||distance(p,start)>.1)];
    if(line.length<2)line.push(points.at(-1));
    const length=line.slice(1).reduce((n,p,i)=>n+distance(line[i],p),0);
    return {streetPath:line,streetDistance:length,streetDuration:duration??Math.round(length/1.25)};
  }
  async function plan(afterClick){
    if(!placeById(select.value))return;
    const seq=++request,start=pos.slice(),end=placeById(select.value),mode=el('transport').value;
    if(afterClick)el('decline').disabled=true;
    say(afterClick?'正在從新位置更新路線…':'正在規劃路線…');
    try{
      const result=await routeFrom(start,end,mode);if(seq!==request||crossing)return;
      provider.stop();
      if(!afterClick){startTrip(end.id,mode);invite(false);trip().snoozed=false;setAction('');trip().acceptedLostInvite=false;}
      if(afterClick){invite(false);trip().snoozed=false;}
      path=result.streetPath;guidance(true);
      Object.assign(trip(),result,{position:pos,demoRoute:false});persist();showRoute();
      guide(path);if(!restore)camera.follow();
      say('前往'+end.name+' · 剩餘 '+(result.streetDistance/1000).toFixed(2)+' 公里');
    }catch{if(seq===request)say('目前位置無法連到目的地。請點相鄰道路或重新規劃。');}
    finally{if(afterClick&&!crossing)el('decline').disabled=false;}
  }
  el('go').onclick=()=>plan(false);
  function guide(rest){
    const a=map.project(pos);

    const next=rest.findIndex(p=>distance(pos,p)>8);
    let instruction='沿路線前進';
    if(next>=0 && next+1<rest.length){
      const corner=map.project(rest[next]),after=map.project(rest[next+1]);
      const angle=Math.atan2(corner.x-a.x,a.y-corner.y)-Math.atan2(after.x-corner.x,corner.y-after.y);
      const turn=Math.atan2(Math.sin(angle),Math.cos(angle));
      if(Math.abs(turn)>.55)instruction='約 '+Math.round(distance(pos,rest[next]))+' 公尺後'+(turn>0?'左轉':'右轉');
    }else if(next>=0)instruction='前往前方目的地';
    el('next-step').textContent=instruction;

  }
  function updatePosition(next,accuracy=0,final=true){
    pos=next;user.setLatLng(pos);
    if(trip().state==='active'){
      trip().position=pos;
      if(trip().started && (!trip().track?.length||distance(pos,trip().track.at(-1))>=8))trip().track=[...(trip().track||[]),pos].slice(-2000);
      if(final||performance.now()-lastWrite>650){lastWrite=performance.now();persist();}
    }
    if(!path.length){return;}
    if(path.length){
      const end=placeById(select.value);
      const match=locateOnRoute(map,pos,path,distance,lastIndex);if(!match)return;
      const {gap,q,index}=match;
      if(!el('invitation').hidden)return;
      if(accuracy>60){say('等待更準確的定位。');return;}
      const threshold={walking:60,cycling:85,scooter:120,driving:150}[trip().mode]||60;
      if(gap<=30)trip().snoozed=false;
      if(gap>Math.max(threshold,accuracy+25) && !trip().snoozed){
        provider.paused=true;
        invite(true);say('已偏離原路線，想繼續導航，還是看看附近？');
        return;
      }
      if(gap<=Math.max(12,accuracy))user.setLatLng(q);
      lastIndex=index;
      const rest=[q,...path.slice(index)],remaining=rest.slice(1).reduce((n,p,i)=>n+distance(rest[i],p),0);
      routeLine?.setLatLngs([user.getLatLng(),...rest]);
      guide(rest);
      if(distance(pos,path.at(-1))<=25 && accuracy<=35){
        invite(false);say('已抵達'+end.name+'。可記錄這一站，或完成旅行。');
        if(!trip().visits.some(v=>v.placeId===end.id))arrival(end,()=>{});
        return;
      }
      const mins=Math.ceil(remaining*(trip().streetDuration||0)/(trip().streetDistance||1)/60);
      say(accuracy>60?'等待更準確的定位。':'前往'+end.name+' · 剩餘 '+(remaining/1000).toFixed(2)+' 公里'+(mins?' · 約 '+mins+' 分鐘':''));
    }
  }
  function stopGps(){if(watch!==null)navigator.geolocation.clearWatch(watch);watch=null;el('gps').textContent='跟隨我的位置';}
  el('gps').onclick=()=>{
    if(watch!==null){stopGps();return;}
    if(!navigator.geolocation){say('此瀏覽器無法定位，可點選模擬移動。');return;}
    provider.stop();setAction('');el('gps').textContent='停止跟隨';say('正在取得目前位置…');
    watch=navigator.geolocation.watchPosition(p=>{const next=[p.coords.latitude,p.coords.longitude],moved=distance(pos,next)>Math.max(3,p.coords.accuracy/2);provider.fix(next,p.coords.heading??(moved?travelHeading(pos,next):null),p.coords.speed??Number(moved),p.coords.accuracy);},()=>{stopGps();say('無法取得定位，請確認瀏覽器權限，或使用模擬移動。');},{enableHighAccuracy:true,timeout:20000});
  };
  el('simulate').onclick=()=>{
    stopGps();setAction(action==='move'?'':'move');
    say(action==='move'?'點一下想去的位置，旅人才會移動。':'已停止點選移動。');
  };

  
  function follow(lat,lng){
    if(action!=='move'||!el('invitation').hidden||document.querySelector('dialog[open]'))return;
    const line=footRouter.local(pos,[lat,lng]);
    if(line?.length>1)provider.play(line);else say('附近沒有連通的步行道路。');

  }
  map.on('click',({latlng:{lat,lng}})=>{
    if(action==='start'){
      stopGps();provider.stop();provider.position=[lat,lng];camera.arrow.setLatLng(provider.position);camera.accuracy.setLatLng(provider.position);pos=[lat,lng];user.setLatLng(pos);changed();
      if(trip().state==='active'){trip().position=pos;persist();}
      say('已設定出發地。');return;
    }
    if(action==='move')follow(lat,lng);
    if(action!=='pick')return;
    const p={id:'pin-'+lat.toFixed(5)+'-'+lng.toFixed(5),name:'自選地點 '+lat.toFixed(4)+', '+lng.toFixed(4),lat,lng,kind:'art'};
    remember(p);option(p);select.value=p.id;changed();
  });
  function playRoute(){
    if(path.length<2)return;
    stopGps();
    const match=locateOnRoute(map,pos,path,distance,lastIndex);
    const connector=footRouter.local(pos,match.q);
    if(match.gap>15&&!connector?.length)return;
    provider.play([pos,...(connector||[]),match.q,...path.slice(match.index)]);
  }
  el('play-route').onclick=playRoute;
  el('pause-route').onclick=()=>provider.paused=!provider.paused;
  cameraLab(camera,playRoute,()=>{
    if(path.length<2)return;
    const target=walkingDistrict.points.find(p=>distance(pos,p)>120 && distance(pos,p)<280 && locateOnRoute(map,p,path,distance,null).gap>100);
    const branch=target&&footRouter.local(pos,target);
    if(branch)provider.play(branch);
  });
  el('finish').onclick=()=>{if(trip().state==='active')confirmFinishTrip();else location.href='journal.html';};
  if(path.length&&trip().started&&trip().state==='active'){guidance(true);}
  if(saved && resumeTrip){el('go').click();return;}
  showRoute();
  if(path.length)updatePosition(pos);
  else say('選擇目的地，或直接在地圖上指定位置。');
}
