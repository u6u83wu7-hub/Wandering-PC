class LocationProvider extends EventTarget {
  constructor(position){super();this.position=position;this.heading=0;this.speed=45;this.paused=false;this.timer=0;}
  fix(position,heading,speed,accuracy=5){
    if(Number.isFinite(heading)&&speed>0)this.heading=(heading+360)%360;
    this.position=position;
    this.dispatchEvent(new CustomEvent('fix',{detail:{latitude:position[0],longitude:position[1],heading:this.heading,speed,accuracy,timestamp:Date.now()}}));
  }
}
class MockLocationProvider extends LocationProvider {
  stop(){clearInterval(this.timer);this.timer=0;}
  play(line,onEnd){
    this.stop();this.paused=false;
    const pts=line.map(p=>L.latLng(p));let index=1,offset=0,last=performance.now();
    this.timer=setInterval(()=>{
      const now=performance.now(),dt=Math.min(.25,(now-last)/1000);last=now;
      if(this.paused)return;
      offset+=this.speed*dt;
      while(index<pts.length){
        const a=pts[index-1],b=pts[index],length=a.distanceTo(b);
        if(length>.01 && offset<length){
          const f=offset/length;
          this.fix([a.lat+(b.lat-a.lat)*f,a.lng+(b.lng-a.lng)*f],travelHeading(a,b),this.speed);return;
        }
        offset-=length;index++;
      }
      this.stop();
      const end=pts.at(-1);this.fix([end.lat,end.lng],this.heading,0);onEnd?.();
    },80);
  }
}
function travelHeading(a,b){
  a=L.latLng(a);b=L.latLng(b);
  return Math.atan2((b.lng-a.lng)*Math.cos(a.lat*Math.PI/180),b.lat-a.lat)*180/Math.PI;
}
const journeyMapOptions={rotate:true,rotateControl:false,touchRotate:true,touchPitch:true,pitchDrag:true,zoomControl:false};
class MapCameraController {
  constructor(map,provider,restore){
    this.map=map;this.provider=provider;this.mode='HEADING_UP';this.heading=provider.heading;
    if(restore){
      try{const s=JSON.parse(sessionStorage.getItem('wandering-camera'));if(s){
        map.setView(s.center,s.zoom);map.setBearing(-s.bearing);map.setPitch(s.pitch);this.mode=s.mode;this.heading=provider.heading=s.heading;
      }}catch{}
    }
    this.arrow=L.marker(provider.position,{icon:L.divIcon({className:'heading-marker',html:'<span aria-hidden="true"><svg width="10" height="14" viewBox="0 0 10 14"><path d="M1.4 6.6 5 2l3.6 4.6M5 2v10" fill="none" stroke="#21688a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>',iconSize:[10,14],iconAnchor:[-24,31]}),interactive:false,zIndexOffset:1500}).addTo(map);
    this.accuracy=L.circle(provider.position,{radius:5,interactive:false,color:'#477994',weight:1,fillOpacity:.09}).addTo(map);
    const container=map.getContainer();
    const control=(corner,label,action)=>{
      const c=L.control({position:corner});let button;
      c.onAdd=()=>{button=document.createElement('button');button.className='camera-button';button.type='button';button.title=label;button.setAttribute('aria-label',label);L.DomEvent.disableClickPropagation(button);button.onclick=action;return button;};c.addTo(map);return button;
    };
    this.compass=control('topright','北方朝上',()=>this.setMode('NORTH_UP'));
    for(const [angle,label,icon] of [[-30,'向左旋轉地圖','↶'],[30,'向右旋轉地圖','↷']]){
      const rotate=control('topright',label,()=>{this.setMode('FREE_CAMERA');map.setBearing(map.getBearing()+angle,{animate:true,duration:.2});});
      rotate.textContent=icon;
    }
    this.compass.innerHTML='<span>▲</span>';
    map.attributionControl.setPosition('bottomleft');
    this.track=control('bottomright','重新定位或切換追蹤',()=>this.recenter());
    const free=()=>{this.mode='FREE_CAMERA';this.draw();};
    map.on('dragstart',free);
    container.addEventListener('pointermove',e=>{if(e.buttons===2||e.ctrlKey&&e.buttons)free();},{capture:true});
    container.addEventListener('touchmove',e=>{if(e.touches.length>1)free();},{capture:true,passive:true});
    container.addEventListener('wheel',free,{capture:true,passive:true});
    container.addEventListener('dblclick',free,true);
    map.on('rotate',()=>this.draw());
    provider.addEventListener('fix',({detail:f})=>{
      this.arrow.setLatLng(provider.position);this.accuracy.setLatLng(provider.position).setRadius(f.accuracy);
      const delta=(f.heading-this.heading+540)%360-180;
      if(Math.abs(delta)>2)this.heading=f.heading;
      this.follow();this.draw();
    });
    this.draw();
    addEventListener('pagehide',()=>{const c=map.getCenter();sessionStorage.setItem('wandering-camera',JSON.stringify({center:[c.lat,c.lng],zoom:map.getZoom(),bearing:-map.getBearing(),pitch:map.getPitch(),mode:this.mode,heading:this.heading}));});
  }
  draw(){
    const rotation=this.map.getBearing();
    this.compass.firstChild.style.transform='rotate('+rotation+'deg)';
    this.arrow.getElement().firstChild.style.transform='rotate('+(this.heading+rotation)+'deg)';
    this.track.textContent={FREE_CAMERA:'◎ 定位',NORTH_UP:'↑ 北向',HEADING_UP:'➤ 隨行'}[this.mode];
  }
  setMode(mode){this.mode=mode;this.follow();this.draw();}
  recenter(){this.setMode(this.mode==='HEADING_UP'?'NORTH_UP':'HEADING_UP');}
  follow(){
    if(this.mode==='FREE_CAMERA')return;
    const map=this.map,target=this.mode==='NORTH_UP'?0:-this.heading;
    const delta=((target-map.getBearing())%360+540)%360-180;
    const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
    cancelAnimationFrame(this.frame);
    const current=map.getCenter(),initial=map.project(current),start=performance.now(),from=map.getBearing();
    const tick=now=>{
      if(this.mode==='FREE_CAMERA')return;
      const f=reduced?1:Math.min(1,(now-start)/180),ease=1-(1-f)**2;
      if(Math.abs(delta)>.03)map.setBearing(from+delta*ease);
      const at=map.latLngToContainerPoint(this.provider.position);
      const target=map.containerPointToLatLng(at.subtract([0,this.mode==='HEADING_UP'?map.getSize().y*.13:0]));
      const dest=map.project(target);
      map.panTo(map.unproject(initial.add(dest.subtract(initial).multiplyBy(ease))),{animate:false});
      if(f<1)this.frame=requestAnimationFrame(tick);
    };
    this.frame=requestAnimationFrame(tick);
  }
}
function cameraLab(camera,route,detour){
  const query=new URLSearchParams(location.search);
  if(!query.has('dev')&&!sessionStorage.getItem('wandering-dev'))return;
  sessionStorage.setItem('wandering-dev','1');
  const panel=document.createElement('details');panel.className='camera-lab';panel.camera=camera;panel.innerHTML='<summary>攝影機測試</summary>';
  camera.map.getContainer().parentElement.append(panel);
  const p=camera.provider,m=camera.map;
  function slider(label,max,value,update){
    const box=document.createElement('label');box.textContent=label;
    const input=document.createElement('input');input.type='range';input.max=max;input.value=value;input.oninput=()=>update(+input.value);box.append(input);panel.append(box);
  }
  function button(label,run){const b=document.createElement('button');b.textContent=label;b.onclick=run;panel.append(b);}
  const aim=h=>p.fix(p.position,h,1);
  slider('使用者方向',360,p.heading,aim);
  slider('地圖方向',360,0,v=>{camera.setMode('FREE_CAMERA');m.setBearing(-v);});
  slider('俯角',60,m.getPitch(),v=>m.setPitch(v));
  slider('縮放',19,m.getZoom(),v=>m.setZoom(Math.max(3,v)));
  slider('速度 m/s',100,p.speed,v=>p.speed=v);
  for(const mode of ['NORTH_UP','HEADING_UP','FREE_CAMERA'])button(mode,()=>camera.setMode(mode));
  button('向左轉',()=>aim(p.heading-90));button('向右轉',()=>aim(p.heading+90));
  if(route)button('沿路前進',route);
  button('暫停／繼續',()=>p.paused=!p.paused);
  if(detour)button('模擬偏航',detour);
  button('隱藏面板',()=>{sessionStorage.removeItem('wandering-dev');panel.hidden=true;});
}
