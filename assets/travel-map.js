function setupTravelMap({trip, places, placeById, origin, distance, persist, startTrip, arrival, finishTrip, confirmFinishTrip, openPassport, resetDemo, escape}) {
  const get = id => document.getElementById(id);
  const map = get('field-map');
  const world = get('map-world');
  if (!map) return;
  const exploring = !!get('selected-place');
  let activeMode = 'nearby';
  let interest = 'all';
  let selected;
  let walking=false,walkEnabled=false;
  let target=placeById(trip().waypoint);
  let discovery=new Set(trip().discovered||[]);
  let zoom=1;
  let centerMap=false;
  let activity='';
  const clues={coffee:'前面好像飄來一陣烘豆香。',sweet:'這裡飄著麵包香。',book:'這條小巷藏著一本故事。',nature:'前方有一片意想不到的綠意。',art:'街角有一扇很特別的窗。',food:'有陣熱騰騰的香氣。'};
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  let recommendationIds = new Set();
  let transitioning = false;
  const modes = {
    walking: ['步行', 'walk', 75], cycling: ['自行車', 'bike', 230],
    scooter: ['機車', 'scooter', 380], driving: ['汽車', 'car', 420]
  };
  const categories = {all:'全部', coffee:'咖啡', sweet:'甜點', nature:'散步', art:'藝文', book:'書店', food:'小吃'};
  const reasons = {
    coffee:'轉角有烘豆香，適合坐一會兒。', sweet:'木窗後有一份小小的甜。', food:'找點熱呼呼的東西補充體力。',
    nature:'有樹蔭，適合放慢腳步。', art:'在街角看看不同的創作。', book:'翻幾頁書，給腳步放個假。'
  };
  const placePosition = p => [p.lat, p.lng];
  const position = () => trip().position || origin;
  const destination = () => placeById(trip().destination) || placeById('science');
  let anchor=position().slice();
  let streets;
  if(exploring){
    streets=L.map(get('map-base'),{zoomControl:false,attributionControl:false,keyboard:false,dragging:false,
      scrollWheelZoom:false,doubleClickZoom:false,touchZoom:false,boxZoom:false,zoomAnimation:false}).setView(anchor,17);
    const offline=streets.createPane('localStreets');
    offline.style.zIndex='190';
    L.geoJSON({type:'MultiLineString',coordinates:demoStreets},{pane:'localStreets',renderer:L.canvas({pane:'localStreets'}),
      interactive:false,style:{color:'#c9ae82',weight:4}}).addTo(streets);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19}).addTo(streets);
  }
  const point = exploring ? coords=>{
    const pixel=streets.latLngToContainerPoint(coords),size=streets.getSize();
    return [1000*pixel.x/size.x,800*pixel.y/size.y];
  } : ([lat, lng]) => [(lng - 120.630) * 1000 / .050, (24.190 - lat) * 800 / .056];
  const coordinatePoint=point;
  const coordinate = ([x,y]) => [24.190 - y * .056 / 800, 120.630 + x * .050 / 1000];
  const pathText = path => path.map(p => point(p).map(x => x.toFixed(2)).join(',')).join(' ');
  const mix = (a,b,t) => a.map((value,i) => value+(b[i]-value)*t);
  function route() {
    if(trip().streetPath?.length>1)return trip().streetPath;
    const end = placePosition(destination());
    const delta = [end[0] - origin[0], end[1] - origin[1]];
    return [origin,[origin[0]+delta[0]*.37,origin[1]+delta[1]*.12],
      [origin[0]+delta[0]*.63,origin[1]+delta[1]*.85],end];
  }
  function nearest(p, path) {
    const lngScale = Math.cos(origin[0] * Math.PI / 180);
    let best = {meters:Infinity};
    for (let i=1;i<path.length;i++) {
      const a=path[i-1], b=path[i];
      const dy=b[0]-a[0], dx=(b[1]-a[1])*lngScale;
      const fraction=Math.min(1,Math.max(0,((p[0]-a[0])*dy+(p[1]-a[1])*lngScale*dx)/(dx*dx+dy*dy || 1)));
      const projected=mix(a,b,fraction);
      const meters=distance(p,projected);
      if(meters<best.meters) best={meters,projected,index:i};
    }
    return best;
  }
  function remaining() {
    const path=route();
    const closest=nearest(position(),path);
    return [closest.projected,...path.slice(closest.index).filter((p,i)=>i>0 || distance(closest.projected,p)>1)];
  }
  function move(p, flags = {}) {
    const current=trip();
    const previous={position:current.position,track:current.track,started:current.started,detoured:current.detoured,snoozed:current.snoozed};
    current.track=[...(current.track || [position()]),p].slice(-160);
    current.position=p;
    Object.assign(current,flags);
    if (persist()) return true;
    Object.assign(current,previous);
    return false;
  }
  function marker(p, html, className, label, click) {
    const [x,y]=point(p);
    const node=document.createElement(click ? 'button' : 'span');
    node.className='field-marker '+className;
    node.style.left=x/10+'%';
    node.style.top=y/8+'%';
    node.innerHTML=html;
    node.setAttribute('aria-label',label);
    if(click) {
      node.type='button';
      node.addEventListener('click',click);
    } else node.setAttribute('role','img');
    get('map-markers').append(node);
    return node;
  }
  const visited = p => trip().visits.find(v=>v.placeId===p.id);
  const category = Illustration.kind;
  let routeCache;
  function routeStops(){
    const here=position(),key=[...here,destination().id].join(',');
    if(routeCache?.key===key)return routeCache;
    const path=route(),lengths=[0];
    for(let i=1;i<path.length;i++)lengths.push(lengths[i-1]+distance(path[i-1],path[i]));
    function measure(coords){
      const near=nearest(coords,path),i=near.index;
      return {gap:near.meters,at:lengths[i-1]+distance(path[i-1],near.projected)};
    }
    const start=measure(here).at,stops=new Map();
    for(const p of places){
      if(p.id===destination().id)continue;
      const stop=measure(placePosition(p));
      if(stop.at>start+1 && stop.at<lengths.at(-1) && stop.gap<=220)
        stops.set(p.id,{ahead:stop.at-start,gap:stop.gap});
    }
    routeCache={key,stops};return routeCache;
  }
  const stopInfo=p=>routeStops().stops.get(p.id);
  const alongRoute=p=>stopInfo(p)?.gap ?? Infinity;
  function candidates(){
    const filtered=places.filter(p=>interest==='all'||category(p)===interest);
    if(activeMode==='nearby')return filtered.filter(p=>distance(position(),placePosition(p))<=Number(get('radius').value));
    const {stops}=routeStops();
    return filtered.filter(p=>stops.has(p.id)).sort((a,b)=>stops.get(a.id).ahead-stops.get(b.id).ahead);
  }
  function mapChoices(){
    const list=candidates();
    if(activeMode==='nearby')return list.sort((a,b)=>distance(position(),placePosition(a))-distance(position(),placePosition(b))).slice(0,3);
    if(list.length<=10)return list;
    const sampled=new Set([list[0],list.at(-1)]);
    const span=stopInfo(list.at(-1)).ahead-stopInfo(list[0]).ahead;
    for(let i=1;i<9;i++){
      const mark=stopInfo(list[0]).ahead+span*i/9;
      sampled.add(list.reduce((best,p)=>Math.abs(stopInfo(p).ahead-mark)<Math.abs(stopInfo(best).ahead-mark)?p:best));
    }
    return [...sampled];
  }
  function draw() {
    const current=trip();
    if(exploring){
      anchor=position().slice();
      streets.invalidateSize({pan:false});
      if(activeMode==='along')streets.fitBounds([position(),...remaining()],{padding:[48,55],maxZoom:17,animate:false});
      else streets.setView(anchor,17,{animate:false});
    }
    const [x,y]=point(position());
    world.style.transformOrigin=centerMap?'50% 50%':`${x/10}% ${y/8}%`;
    const limit=(offset,extent)=>Math.max(-extent*(zoom-1)/2,Math.min(extent*(zoom-1)/2,offset*zoom*extent));
    world.style.setProperty('--map-x',centerMap?limit(.5-x/1000,world.clientWidth)+'px':'0px');
    world.style.setProperty('--map-y',centerMap?limit(.5-y/800,world.clientHeight)+'px':'0px');
    world.style.setProperty('--map-zoom',zoom);
    get('map-in').disabled=zoom>=1.65;
    get('map-out').disabled=zoom<=1;
    get('map-home').setAttribute('aria-label','以旅人為中心重設地圖');
    const r=Number(get('radius')?.value || 500);
    const edge=point([anchor[0]+r/111320,anchor[1]+r/(111320*Math.cos(anchor[0]*Math.PI/180))]);
    const rx=Math.abs(edge[0]-x), ry=Math.abs(edge[1]-y);
    const ring=exploring && activeMode==='nearby' ? '<ellipse class="search-ring" cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'"/>' : '';
    const track=current.track?.length>1 ? '<polyline class="walk-track" points="'+pathText(current.track)+'"/>' : '';
    const routeLine = !exploring || activeMode==='along' ? '<polyline class="planned-line" points="'+pathText(exploring && activeMode==='along'?remaining():route())+'"/>' : '';
    const detour=target ? '<polyline class="detour-line" points="'+pathText([position(),placePosition(target)])+'"/>' : '';
    get('map-lines').innerHTML=ring+routeLine+track+detour;
    const holes=[position(),...current.visits.map(v=>placeById(v.placeId)).filter(Boolean).map(placePosition)]
      .map(p=>{const [cx,cy]=point(p);return '<circle cx="'+cx+'" cy="'+cy+'" r="95" fill="url(#clear-mist)"/>';}).join('');
    get('map-mist').innerHTML=exploring ? '<defs><radialGradient id="clear-mist"><stop offset="30%" stop-color="black"/><stop offset="100%" stop-color="black" stop-opacity="0"/></radialGradient><mask id="mist-mask"><rect width="1000" height="800" fill="white"/>'+holes+'</mask></defs><rect width="1000" height="800" fill="#fff7df" opacity=".34" mask="url(#mist-mask)"/>' : '';
    get('map-markers').replaceChildren();
    marker(placePosition(destination()),Illustration.icon('flag'),'destination-marker','原目的地 '+destination().name);
    if (exploring) {
      const bounds=world.getBoundingClientRect();
      const screen=([px,py])=>[px*bounds.width/1000,py*bounds.height/800];
      const occupied=[screen(point(position()))];
      const visible=new Set([...current.visits.map(v=>placeById(v.placeId)).filter(Boolean),...mapChoices(),...(selected?[selected]:[]),...(target?[target]:[])]);
      let index=0;
      visible.forEach(p=>{
        const visit=visited(p);
        const kind=category(p);
        const name=categories[kind];
        const facades={coffee:['building_cornerBeige_E','roof_gableBrown_E'],food:['building_cornerBeige_S','roof_gableGreen_S'],sweet:['building_cornerBeige_S','roof_gableGreen_S'],book:['building_doorWindowsBeige_S','roof_pointPurple_S'],art:['building_doorWindows_N','roof_churchGreen_N']};
        const parts=facades[kind];
        const scenery=parts?parts.map(part=>'<img src="assets/map/buildings/'+part+'.png" alt="">').join(''):'<img src="assets/map/buildings/tree_single_N.png" alt="">';
        const art='<span class="clue-scenery" aria-hidden="true">'+scenery+'</span>'+Illustration.icon(kind)+(visit?'<span class="visit-seal" aria-hidden="true">✓</span>':'');
        const state=visit?' visited':target===p?' en-route':discovery.has(p.id)?' discovered':' undiscovered';
        const pin=marker(placePosition(p),art,'place-marker marker-'+kind+state+(selected===p?' selected':''),
          visit?'已造訪 '+p.name:discovery.has(p.id)?p.name:(clues[kind]||name+'線索'),()=>selectPlace(p));
        const [left,top]=screen(point(placePosition(p)));
        const offsets=[[0,0],[39,0],[-39,0],[0,40],[0,-40],[43,38],[-43,38],[43,-38],[-43,-38],[0,80],[80,0],[-80,0],[0,-80]];
        const [dx,dy]=offsets.find(([ox,oy])=>occupied.every(([px,py])=>Math.hypot(left+ox-px,top+oy-py)>=37)) || offsets[0];
        occupied.push([left+dx,top+dy]);
        pin.title=visit||discovery.has(p.id)?p.name:(clues[kind]||name+'線索');
        if(discovery.has(p.id)||visit){
          const label=document.createElement('small');label.className='clue-name';
          label.textContent=p.name.replace('（情境）','');pin.append(label);
        }
        pin.style.marginLeft=dx/zoom+'px';
        pin.style.marginTop=dy/zoom+'px';
        pin.style.setProperty('--reveal',Math.min(index++,12)*43+'ms');
        pin.setAttribute('aria-pressed',String(selected===p));
      });
    }
    marker(position(),Avatar.svg(current.avatar,activity||(map.classList.contains('off-route')?'uncertain':current.mode)),'traveler-marker','旅人目前位置');
    get('visit-count').textContent=current.visits.length;
  }
  function moveOnMap(p) {
    const end=destination();
    if(distance(p,placePosition(end))<=25) {
      finishTrip(end);
      return;
    }
    const offRoute=nearest(p,route()).meters>60;
    const current=trip();
    if(transitioning)return;
    if(!move(p,{snoozed:offRoute && current.snoozed})) return;
    renderNav();
  }
  function renderNav() {
    const current=trip();
    const active=current.started && current.state==='active';
    const offRoute=active && nearest(position(),route()).meters>60;
    const offer=offRoute && !current.snoozed;
    const remainder=remaining();
    const meters=nearest(position(),route()).meters + remainder.slice(1).reduce((total,p,i)=>total+distance(remainder[i],p),0);
    get('route-metrics').textContent='約 '+(meters>1000?(meters/1000).toFixed(1)+' 公里':Math.round(meters)+' 公尺')+' · '+Math.ceil(meters/(modes[current.mode] || modes.walking)[2])+' 分鐘';
    get('nav-destination').textContent=destination().name;
    get('nav-summary').textContent=current.state==='finished' ? '這趟旅程已收進收藏。' : offer ? '已偏離示意路線。' : offRoute ? '可沿路前進接回路線。' : active ? '點地圖移動旅人，或沿路前進。' : '從逢甲大學出發 · 示意路線';
    get('route-tools').hidden=!active;
    get('nav-finish').hidden=!active;
    get('map-instruction').hidden=!active || offer;
    get('lost-modal').hidden=!offer;
    get('resume-explore').hidden=!active || !current.detoured;
    get('start-navigation').hidden=active;
    get('destination').disabled=active;
    map.classList.toggle('off-route',offer);
    get('travel-modes').querySelectorAll('button').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.mode===current.mode)));
    draw();
  }
  function setupNavigation() {
    const select=get('destination');
    select.innerHTML=places.filter(p=>!p.fictional).map(p=>'<option value="'+p.id+'">'+escape(p.name)+'</option>').join('');
    select.value=destination().id;
    const modeContainer=get('travel-modes');
    modeContainer.innerHTML=Object.entries(modes).map(([key,[name,icon]])=>'<button type="button" data-mode="'+key+'">'+Illustration.icon(icon)+'<span>'+name+'</span></button>').join('');
    let mode=trip().mode;
    modeContainer.addEventListener('click',event=>{
      const button=event.target.closest('[data-mode]');
      if(!button) return;
      mode=button.dataset.mode;
      if(trip().state==='active') {
        trip().mode=mode;
        persist();
        renderNav();
      } else modeContainer.querySelectorAll('button').forEach(btn=>btn.setAttribute('aria-pressed',String(btn===button)));
    });
    select.onchange=()=>{
      if(trip().state!=='active') return;
      trip().destination=select.value;
      persist();
      renderNav();
    };
    get('start-navigation').onclick=()=>{
      startTrip(select.value,mode);
      renderNav();
    };
    map.addEventListener('click',event=>{
      if(transitioning || !trip().started || trip().state!=='active' || event.target.closest('button,a,.lost-note,.map-utilities')) return;
      const rect=world.getBoundingClientRect();
      moveOnMap(coordinate([(event.clientX-rect.left)*1000/rect.width,(event.clientY-rect.top)*800/rect.height]));
    });
    get('advance-nav').onclick=()=>{
      const rest=remaining();
      if(!rest[1]) {moveOnMap(rest[0]);return;}
      const next=nearest(position(),route()).meters>60 ? rest[0] : mix(rest[0],rest[1],.58);
      moveOnMap(distance(next,rest[1])<12 ? rest[1] : next);
    };
    get('reset-demo').onclick=resetDemo;
    get('fake-lost').onclick=()=>{
      if(transitioning)return;
      transitioning=true;
      const here=position();
      const point=[Math.max(24.133,here[0]-.0011),Math.min(120.684,here[1]+.0030)];
      const traveler=world.querySelector('.traveler-marker');
      if(traveler&&!reduced()) {
        const [a,b]=[here,point].map(p=>p&&coordinatePoint(p));
        const rect=world.getBoundingClientRect();
        traveler.animate([{translate:'0 0'},{translate:`${(b[0]-a[0])*rect.width/1000}px ${(b[1]-a[1])*rect.height/800}px`}],{duration:430,fill:'forwards',easing:'ease-out'}).finished.then(()=>{
          transitioning=false;move(point,{snoozed:false});renderNav();
        });
      } else {transitioning=false;move(point,{snoozed:false});renderNav();}
    };
    get('dismiss-lost').onclick=()=>{
      trip().snoozed=true;
      persist();
      renderNav();
      get('advance-nav').focus();
    };
    get('accept-lost').onclick=()=>{
      if(transitioning) return;
      trip().detoured=true;
      if(!persist()) {trip().detoured=false;return;}
      transitioning=true;
      map.classList.add('leaving');
      setTimeout(()=>location.href='explore.html',window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:720);
    };
    get('nav-arrive').onclick=()=>finishTrip(destination());
    get('nav-finish').onclick=confirmFinishTrip;
    renderNav();
  }
  function resetRecommendation() {
    recommendationIds.clear();
    get('recommend-label').textContent='挑一個地方';
    get('recommend-status').textContent='';
  }
  function updateExplore() {
    get('radius-wrap').hidden=activeMode!=='nearby';
    get('explore-explain').textContent=activeMode==='nearby'
      ? '從旅人目前位置找出 '+candidates().length+' 個街角線索。'
      : '沿著前往'+destination().name+'的路線，前方有 '+candidates().length+' 個街角線索。';
    draw();
  }
  function closePlace(redraw=true) {
    if(!selected) return;
    map.classList.remove('preview-open');get('selected-place').hidden=true;
    selected=undefined;
    if(redraw) draw();
  }
  function selectPlace(p, recommended=false) {
    selected=p;
    if(!discovery.has(p.id)){
      discovery.add(p.id);
      trip().discovered=[...discovery];
      persist();
    }
    const kind=category(p);
    const isVisited=!!visited(p);
    const detail=get('selected-place');
    map.classList.add('preview-open');
    document.querySelector('.compass-panel').open=false;
    detail.hidden=false;
    const minutes=estimate(p);
    detail.innerHTML='<div class="place-illustration">'+Illustration.icon(kind)+'<small>情境插畫</small></div><div><span class="mini">'+(recommended?'AI 情境推薦':p.fictional?'情境地點':'街角地標')+'</span><h2>'+escape(p.name)+'</h2><p>'+escape(p.desc)+'</p><p class="field-note">'+reasons[kind]+'<br>直線約 '+Math.round(distance(position(),placePosition(p)))+' 公尺'+' · '+(activeMode==='along'?'繞路':'步行與停留')+'約 '+minutes+' 分鐘'+'</p><button type="button" class="btn primary tiny" id="place-go" '+(isVisited?'disabled':'')+'>'+(isVisited?'已收進足跡':target===p?'繼續前往':'前往這裡')+'</button></div><button type="button" id="close-place" aria-label="關閉景點">再看看</button>';
    get('close-place').onclick=()=>closePlace();
    get('place-go').onclick=()=>{
      if(trip().state==='finished') {get('recommend-status').textContent='這趟旅程已完成，請從導航開始新旅程。';return;}
      target=p;trip().waypoint=p.id;
      trip().waypointSource=recommended?'compass':activeMode==='along'?'along':'nearby';
      persist();closePlace(false);setWalking(true);draw();
      get('explore-explain').textContent='前往'+p.name+' · 點道路前進，靠近店門即可蓋章。';
    };
    draw();
    if(!matchMedia('(max-width:680px)').matches){
      const pin=world.querySelector('.place-marker.selected');
      if(pin){
        const box=map.getBoundingClientRect(),spot=pin.getBoundingClientRect();
        detail.style.left=Math.max(8,Math.min(box.width-detail.offsetWidth-8,spot.right-box.left+8))+'px';
        detail.style.top=Math.max(8,Math.min(box.height-detail.offsetHeight-8,spot.top-box.top))+'px';
      }
    }
  }
  function setWalking(on){
    walkEnabled=on;const b=get('click-walk');b.setAttribute('aria-pressed',String(on));b.textContent=on?'停止點選移動':'點地圖移動';
  }
  function walkTo(event){
    if(!walkEnabled||walking||trip().state==='finished'||event.target.closest('button,a,dialog,.place-detail,.map-utilities'))return;
    const r=world.getBoundingClientRect(),size=streets.getSize();
    const dest=streets.containerPointToLatLng([(event.clientX-r.left)*size.x/r.width,(event.clientY-r.top)*size.y/r.height]);
    const next=[dest.lat,dest.lng],from=point(position()),to=point(next);
    const doll=world.querySelector('.traveler-marker');
    const ring=document.createElement('i');ring.className='step-ring';ring.style.left=to[0]/10+'%';ring.style.top=to[1]/8+'%';world.append(ring);
    walking=true;
    const done=()=>{
      walking=false;ring.remove();if(!walkEnabled||!move(next))return;
      if(target && distance(next,placePosition(target))<=45){
        const arrived=target;target=undefined;delete trip().waypoint;
        arrival(arrived,updateExplore);delete trip().waypointSource;persist();
      }
      updateExplore();
    };
    if(reduced()||!doll){done();return;}
    doll.animate([{translate:'0 0'},{translate:(to[0]-from[0])*world.clientWidth/1000+'px '+(to[1]-from[1])*world.clientHeight/800+'px'}],{duration:420,easing:'ease-in-out'}).finished.then(done,done);
  }
  function estimate(p) {
    return Math.max(2,Math.ceil((activeMode==='along'?alongRoute(p)*2:distance(position(),placePosition(p)))/70)+2);
  }
  function recommend() {
    const mood=get('mood').value;
    const time=Number(get('time').value);
    const matching=p=>mood==='any'||category(p)===mood||(mood==='art'&&category(p)==='book');
    const options=candidates().filter(p=>!visited(p) && matching(p) && estimate(p)<=time)
      .sort((a,b)=>activeMode==='along'?stopInfo(a).ahead-stopInfo(b).ahead:estimate(a)-estimate(b)||distance(position(),placePosition(a))-distance(position(),placePosition(b)));
    if(!options.length) {
      get('recommend-status').textContent='這次條件下沒有新地點。可以調整興趣、時間或範圍。';
      return;
    }
    let next=options.find(p=>!recommendationIds.has(p.id));
    if(!next) {recommendationIds.clear();next=options[0];}
    recommendationIds.add(next.id);
    get('recommend-label').textContent='再挑一個';
    get('recommend-status').textContent=activeMode==='along'
      ? '沿路前方 '+(stopInfo(next).ahead/1000).toFixed(2)+' 公里，停靠可預留約 '+estimate(next)+' 分鐘。'
      : '從目前位置出發，約 '+estimate(next)+' 分鐘可以去看看。';
    selectPlace(next,true);
    if(window.matchMedia('(max-width: 680px)').matches) get('selected-place').scrollIntoView({block:'center'});
  }
  function setupExplore() {
    get('click-walk').onclick=()=>setWalking(!walkEnabled);
    setWalking(!!target);
    window.addEventListener('traveler-look',draw);
    map.addEventListener('click',walkTo);
    document.querySelector('.compass-panel').addEventListener('toggle',e=>{if(e.target.open)closePlace();});
    document.addEventListener('click',event=>{
      if(!event.target.closest('#selected-place,.place-marker,#recommend,dialog')) closePlace();
    },true);
    document.addEventListener('keydown',event=>{
      if(event.key==='Escape' && !document.querySelector('dialog[open]')) closePlace();
    });
    const modes=document.querySelectorAll('[data-explore-mode]');
    modes.forEach(btn=>btn.onclick=()=>{
      activeMode=btn.dataset.exploreMode;zoom=1;centerMap=false;closePlace(false);
      modes.forEach(other=>other.setAttribute('aria-pressed',String(other===btn)));
      resetRecommendation();
      updateExplore();
    });
    const interests=get('interests');
    interests.innerHTML=Object.entries(categories).map(([key,label])=>'<button type="button" data-interest="'+key+'" aria-pressed="'+(key==='all')+'">'+(key==='all'?'':Illustration.icon(key))+label+'</button>').join('');
    interests.onclick=event=>{
      const button=event.target.closest('[data-interest]');
      if(!button) return;
      interest=button.dataset.interest;
      interests.querySelectorAll('button').forEach(other=>other.setAttribute('aria-pressed',String(button===other)));
      resetRecommendation();
      updateExplore();
    };
    get('radius').onchange=()=>{resetRecommendation();updateExplore();};
    get('mood').onchange=resetRecommendation;
    get('time').onchange=resetRecommendation;
    get('passport-open').onclick=openPassport;
    get('recommend').onclick=()=>{
      const button=get('recommend');
      button.disabled=true;
      button.classList.add('spinning');
      setTimeout(()=>{button.classList.remove('spinning');button.disabled=false;recommend();},reduced()?0:540);
    };
    get('return-nav').onclick=()=>{trip().snoozed=true;delete trip().waypoint;delete trip().waypointSource;persist();};
    updateExplore();
    map.classList.add('arriving');
    setTimeout(()=>map.classList.remove('arriving'),1100);
  }
  get('map-in').onclick=()=>{zoom=Math.min(1.65,zoom+.2);draw();};
  get('map-out').onclick=()=>{zoom=Math.max(1,zoom-.2);draw();};
  get('map-home').onclick=()=>{centerMap=true;zoom=Math.max(zoom,1.25);draw();};
  if(exploring) {setupExplore();window.addEventListener('resize',draw);}
  else setupNavigation();
}





