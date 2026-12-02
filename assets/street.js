function setupStreetMap({trip,places,placeById,origin,distance,persist,startTrip,arrival,finishTrip,confirmFinishTrip,resetDemo,remember}){
  const el=id=>document.getElementById(id);
  const say=message=>el('nav-status').textContent=message;
  el('reset').onclick=resetDemo;
  if(!window.L){say('地圖載入失敗，請確認網路後重新整理。');return;}
  let pos=trip().state==='finished'?origin:trip().position||origin;
  let action='',watch=null,request=0,shopRequest=0,lastQuery,shops=[],routeLine,endPin;
  const map=L.map('street-map').setView(pos,17);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
  const travelerIcon=()=>L.divIcon({className:'route-traveler',html:Avatar.svg(trip().avatar||Avatar.load(),el('transport').value||'walking'),iconSize:[55,76],iconAnchor:[27,70]});
  const user=L.marker(pos,{icon:travelerIcon(),zIndexOffset:500}).addTo(map).bindTooltip('目前位置');
  window.addEventListener('traveler-look',()=>user.setIcon(travelerIcon()));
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
  const saved=placeById(trip().destination);
  if(saved)option(saved);
  select.value=saved?.id||'green';
  el('transport').value=trip().mode;
  let path=trip().state==='active' && trip().streetPath || [];
  function guidance(on){
    document.body.classList.toggle('guiding',on);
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
  el('accept').onclick=()=>{
    if(crossing)return;
    Object.assign(trip(),{detoured:true,snoozed:true,acceptedLostInvite:true});if(!persist())return;
    stopGps();crossing=true;
    el('accept').disabled=true;el('decline').disabled=true;
    document.body.classList.add('fog-crossing');
    const delay=matchMedia('(prefers-reduced-motion: reduce)').matches?0:1800;
    setTimeout(()=>location.assign('explore.html?lost=1'),delay);
  };
  el('decline').onclick=()=>plan(true);

  el('start-pin').onclick=()=>{setAction('start');say('點一下地圖，選擇新的出發地。');};
  function changed(){
    invite(false);trip().snoozed=false;
    request++; setAction('');path=[];showRoute();
    if(trip().state==='active'){Object.assign(trip(),{streetPath:[],destination:select.value,mode:el('transport').value});persist();}
    say('已選擇「'+placeById(select.value).name+'」，可規劃路線。');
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
    const seq=++request,start=pos.slice(),end=placeById(select.value),mode=el('transport').value;
    if(afterClick)el('decline').disabled=true;
    say(afterClick?'正在從新位置更新路線…':'正在規劃路線…');
    try{
      const result=await routeFrom(start,end,mode);if(seq!==request||crossing)return;
      if(!afterClick){startTrip(end.id,mode);invite(false);trip().snoozed=false;if(watch===null)setAction('move');}
      if(afterClick){invite(false);trip().snoozed=false;}
      path=result.streetPath;guidance(true);
      Object.assign(trip(),result,{position:pos,demoRoute:false});persist();showRoute();
      followStreetCamera(map,pos,path.find(p=>distance(pos,p)>60)||path.at(-1));
      say('前往'+end.name+' · 剩餘 '+(result.streetDistance/1000).toFixed(2)+' 公里');
    }catch{if(seq===request)say('目前位置無法連到目的地。請點相鄰道路或重新規劃。');}
    finally{if(afterClick&&!crossing)el('decline').disabled=false;}
  }
  el('go').onclick=()=>plan(false);
  function updatePosition(next,accuracy=0,final=true){
    pos=next;user.setLatLng(pos);
    if(trip().state==='active'){
      trip().position=pos;
      if(trip().started && (!trip().track?.length||distance(pos,trip().track.at(-1))>=8))trip().track=[...(trip().track||[]),pos].slice(-2000);
      if(final||performance.now()-lastWrite>650){lastWrite=performance.now();persist();}
    }
    if(!path.length){followStreetCamera(map,pos,pos);return;}
    if(path.length){
      const end=placeById(select.value);
      const match=locateOnRoute(map,pos,path,distance,lastIndex);if(!match)return;
      const {gap,q,index}=match;
      if(!el('invitation').hidden)return;
      if(accuracy>60){say('等待更準確的定位。');return;}
      const threshold={walking:60,cycling:85,scooter:120,driving:150}[trip().mode]||60;
      if(gap<=30)trip().snoozed=false;
      if(gap>Math.max(threshold,accuracy+25) && !trip().snoozed){
        map.fitBounds([pos,q],{padding:[52,72],maxZoom:map.getZoom(),animate:false});
        invite(true);say('已偏離原路線，想繼續導航，還是看看附近？');
        return;
      }
      lastIndex=index;
      const rest=[q,...path.slice(index)],remaining=rest.slice(1).reduce((n,p,i)=>n+distance(rest[i],p),0);
      routeLine?.setLatLngs(rest);
      const look=rest.find(p=>distance(pos,p)>65)||rest.at(-1);
      followStreetCamera(map,pos,look);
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
    setAction('');el('gps').textContent='停止跟隨';say('正在取得目前位置…');
    watch=navigator.geolocation.watchPosition(p=>updatePosition([p.coords.latitude,p.coords.longitude],p.coords.accuracy),()=>{stopGps();say('無法取得定位，請確認瀏覽器權限，或使用模擬移動。');},{enableHighAccuracy:true,timeout:20000});
  };
  el('simulate').onclick=()=>{
    stopGps();setAction(action==='move'?'':'move');
    say(action==='move'?'點一下想去的位置，旅人才會移動。':'已停止點選移動。');
  };

  let motion=0;
  function follow(lat,lng){
    if(action!=='move'||!el('invitation').hidden||document.querySelector('dialog[open]'))return;
    const id=++motion,revision=++request,start=pos.slice(),end=[lat,lng],begin=performance.now();
    const duration=matchMedia('(prefers-reduced-motion:reduce)').matches?0:320;
    function tick(now){
      if(id!==motion||revision!==request||action!=='move'){if(id===motion)user.setLatLng(pos);return;}
      const t=duration?Math.min(1,(now-begin)/duration):1,e=t*(2-t);
      const at=[start[0]+(lat-start[0])*e,start[1]+(lng-start[1])*e];
      user.setLatLng(at);followStreetCamera(map,at,end);
      if(t<1){requestAnimationFrame(tick);return;}
      updatePosition(end);

    }
    requestAnimationFrame(tick);
  }
  map.on('click',({latlng:{lat,lng}})=>{
    if(action==='start'){
      stopGps();pos=[lat,lng];user.setLatLng(pos);changed();
      if(trip().state==='active'){trip().position=pos;persist();}
      say('已設定出發地。');return;
    }
    if(action==='move')follow(lat,lng);
    if(action!=='pick')return;
    const p={id:'pin-'+lat.toFixed(5)+'-'+lng.toFixed(5),name:'自選地點 '+lat.toFixed(4)+', '+lng.toFixed(4),lat,lng,kind:'art'};
    remember(p);option(p);select.value=p.id;changed();
  });
  el('finish').onclick=()=>{if(trip().state==='active')confirmFinishTrip();else location.href='journal.html';};
  if(path.length&&trip().started&&trip().state==='active'){setAction('move');guidance(true);}
  if(new URLSearchParams(location.search).has('resume') && trip().started){el('go').click();return;}
  showRoute();say(path.length?'前往'+placeById(select.value).name+' · 已恢復導航':'選擇目的地，或直接在地圖上指定位置。');
}
