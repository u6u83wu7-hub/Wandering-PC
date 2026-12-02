(() => {
'use strict';
const $=id=>document.getElementById(id);
const PLACES=[
{id:'fengchia-snack',name:'夜市旁的小吃攤（情境）',lat:24.1774,lng:120.6462,kind:'food',icon:'🍢',desc:'從校門拐個彎，停下來吃點熱食。',fictional:true},
{id:'fengchia-book',name:'巷口書房（情境）',lat:24.1784,lng:120.6474,kind:'book',icon:'📚',desc:'在窗邊翻幾頁書，再繼續上路。',fictional:true},
{id:'nationaltheater',name:'臺中國家歌劇院',lat:24.1623,lng:120.6403,kind:'art',icon:'🎭',desc:'沿著弧形外牆，走進七期的藝文街區。'},
{id:'tea',name:'薄荷窗邊茶屋（情境）',lat:24.1484,lng:120.6677,kind:'coffee',desc:'斜陽落在木窗上，窗邊有一壺溫熱的薄荷茶。',fictional:true},
{id:'pocket',name:'袋口小公園（情境）',lat:24.1478,lng:120.6671,kind:'nature',desc:'兩張長椅藏在樹影裡，適合停下來聽風。',fictional:true},
{id:'stamps',name:'小郵票工作室（情境）',lat:24.1472,lng:120.6656,kind:'art',desc:'看看把街角的窗、樹與招牌刻進去的小印章。',fictional:true},
{id:'green',name:'草悟道',lat:24.1500,lng:120.6636,kind:'nature',icon:'🌿',desc:'樹影與步道，適合城市裡的慢慢走。'},
{id:'square',name:'市民廣場',lat:24.1510,lng:120.6647,kind:'nature',icon:'🌳',desc:'廣闊草坪和午後的天空。'},
{id:'audit',name:'審計新村',lat:24.1454,lng:120.6609,kind:'art',icon:'🎨',desc:'舊宿舍群改造的特色街區。'},
{id:'artmuseum',name:'國立臺灣美術館',lat:24.1410,lng:120.6636,kind:'art',icon:'🖼️',desc:'藝術與城市綠地交錯的地方。'},
{id:'science',name:'國立自然科學博物館',lat:24.1579,lng:120.6660,kind:'art',icon:'🏛️',desc:'適合充滿好奇心的旅程。'},
{id:'park',name:'臺中市民廣場周邊綠地',lat:24.1518,lng:120.6660,kind:'nature',icon:'🌱',desc:'靠近草悟道的休息空間。'},
{id:'fantasycoffee1',name:'巷弄咖啡小屋（情境）',lat:24.1481,lng:120.6672,kind:'coffee',icon:'☕',desc:'沿著街角的招牌轉進巷子，找個位置停一下。',fictional:true},
{id:'fantasycoffee2',name:'木窗甜點店（情境）',lat:24.1468,lng:120.6640,kind:'coffee',icon:'🍰',desc:'沿著街角的招牌轉進巷子，找個位置停一下。',fictional:true},
{id:'fantasycoffee3',name:'轉角老屋咖啡（情境）',lat:24.1535,lng:120.6591,kind:'coffee',icon:'☕',desc:'沿著街角的招牌轉進巷子，找個位置停一下。',fictional:true},
{id:'fantasyfood1',name:'午后麵食攤（情境）',lat:24.1442,lng:120.6663,kind:'food',icon:'🍜',desc:'沿著街角的招牌轉進巷子，找個位置停一下。',fictional:true},
{id:'fantasyfood2',name:'街邊飯糰店（情境）',lat:24.1527,lng:120.6702,kind:'food',icon:'🍙',desc:'沿著街角的招牌轉進巷子，找個位置停一下。',fictional:true},
{id:'fantasyart1',name:'獨立書店（情境）',lat:24.1470,lng:120.6595,kind:'art',icon:'📚',desc:'沿著街角的招牌轉進巷子，找個位置停一下。',fictional:true},
{id:'fantasyart2',name:'小型展覽空間（情境）',lat:24.1409,lng:120.6702,kind:'art',icon:'🖌️',desc:'沿著街角的招牌轉進巷子，找個位置停一下。',fictional:true},
{id:'fantasynature1',name:'街角小花園（情境）',lat:24.1544,lng:120.6706,kind:'nature',icon:'🌼',desc:'示範 UI 用的虛構地點，非已驗證實際景點。',fictional:true},
{id:'fantasyfood3',name:'暖心點心舖（情境）',lat:24.1492,lng:120.6561,kind:'food',icon:'🥟',desc:'沿著街角的招牌轉進巷子，找個位置停一下。',fictional:true},
];
const ORIGIN=[24.1790,120.6465];
const KEY='wandering_real_multipage_v2';
const localDemo=['localhost','127.0.0.1','[::1]'].includes(location.hostname)||location.protocol==='file:';
const today=()=>new Date().toLocaleDateString('zh-TW');
function makeTrip(){return {id:'trip-'+Date.now(),name:'今天的偏航小旅行',date:today(),startedAt:new Date().toISOString(),state:'active',destination:null,mode:'walking',visits:[],journal:null,avatar:Avatar.load()}}
let store;
try{
  const oldKey='wandering_real_multipage_v1';
  if(localDemo)localStorage.removeItem(oldKey);
  store=JSON.parse(localStorage.getItem(KEY)||(!localDemo && localStorage.getItem(oldKey))||'null');
}catch(e){}
if(!store||!Array.isArray(store.archive)){store={trip:makeTrip(),archive:[]}};
function persist(){try{localStorage.setItem(KEY,JSON.stringify(store));return true}catch(e){alert('本機儲存空間不足，建議減少照片或先備份旅行文字。');return false}}
function currentTrip(){
  if(!store.trip)store.trip=makeTrip();
  if(store.trip.state==='active')store.trip.avatar=Avatar.load();
  return store.trip;
}
function placeById(id){return PLACES.find(p=>p.id===id) || store.mapPlaces?.[id] || (typeof localShops!=="undefined" && localShops.find(p=>p.id===id))}
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function distance(a,b){const R=6371000,toRad=n=>n*Math.PI/180;const dlat=toRad(b[0]-a[0]),dlng=toRad(b[1]-a[1]);return 2*R*Math.asin(Math.sqrt(Math.sin(dlat/2)**2+Math.cos(toRad(a[0]))*Math.cos(toRad(b[0]))*Math.sin(dlng/2)**2))}
function startTrip(destination,mode) {
  const oldTrip=store.trip;
  const oldArchive=store.archive;
  if(currentTrip().state==='finished') {
    store.archive=[store.trip,...store.archive.filter(t=>t.id!==store.trip.id)];
    store.trip=makeTrip();
  }
  const tr=currentTrip();
  const isFresh=!tr.position;
  const previous={destination:tr.destination,mode:tr.mode,started:tr.started,position:tr.position,track:tr.track,avatar:tr.avatar};
  Object.assign(tr,{destination,mode,started:true});
  if(isFresh) Object.assign(tr,{position:ORIGIN,track:[ORIGIN],avatar:Avatar.load()});
  if(!persist()) {
    Object.assign(tr,previous);
    store.trip=oldTrip;
    store.archive=oldArchive;
  }
}
function initializeFreeWalk() {
  if(!new URLSearchParams(location.search).has('free')) return;
  const tr=currentTrip();
  if(tr.state==='finished'||!tr.started) startTrip(null,tr.mode);
  const active=currentTrip();
  active.detoured=true;
  active.snoozed=true;
  persist();
}
function resetDemo() {
  const current=currentTrip();
  if(current.state==='active'&&(current.started||current.visits.length)&&!confirm('重置這趟進行中的旅程？已完成的收藏和角色會保留。')) return;
  const old=store;
  store={mapPlaces:store.mapPlaces,trip:makeTrip(),archive:current.state==='finished'?[current,...store.archive.filter(t=>t.id!==current.id)]:store.archive};
  if(persist()) location.href='navigation.html'; else store=old;
}
function openPassport() {
  const tr=currentTrip();
  const visits=tr.visits;
  const kinds=new Set(visits.map(v=>placeById(v.placeId)).filter(Boolean).map(Illustration.kind));
  $('passport-stamps').innerHTML=visits.length?visits.map((v,i)=>visitMarkup(v,i,false)).join(''):'<p>走訪第一站後，這裡會出現你的紀念印章。</p>';
  const tasks=[
    ['coffee','尋找一間陌生的咖啡館',kinds.has('coffee')],
    ['flower','拍下一朵街角的小花',visits.some(v=>placeById(v.placeId)?.kind==='nature'&&v.photos.length)],
    ['art','探索一個文創地點',kinds.has('art')],
    ['kinds','收集三種不同的旅行印章',kinds.size>=3],
    ['discovery','發現一個原本沒計畫造訪的地方',(tr.discovered||[]).some(id=>id!==tr.destination)]
  ];
  const chosen=new Set(tr.quests||[]);
  $('passport-quests').innerHTML=tasks.map(([id,label,done])=>'<label class="quest"><input type="checkbox" value="'+id+'" '+(chosen.has(id)?'checked':'')+'> '+label+(done?' <b>已達成</b>':'')+'</label>').join('');
  $('passport-quests').onchange=()=>{
    const previous=tr.quests;
    tr.quests=[...$('passport-quests').querySelectorAll('input:checked')].map(input=>input.value);
    if(!persist()) tr.quests=previous;
  };
  $('passport').showModal();
}
function finishTrip(finalStop) {
  const tr=currentTrip();
  if(tr.state!=='active') return;
  const previous={state:tr.state,finishedAt:tr.finishedAt,position:tr.position,track:tr.track,visits:tr.visits};
  if(finalStop) {
    const endpoint=[finalStop.lat,finalStop.lng];
    tr.track=[...(tr.track || [tr.position || ORIGIN]),endpoint].slice(-160);
    tr.position=endpoint;
    if(!tr.visits.some(v=>v.placeId===finalStop.id)) {
      tr.visits=[...tr.visits,{placeId:finalStop.id,time:new Date().toISOString(),note:'',photos:[],avatar:tr.avatar}];
    }
  }
  tr.state='finished';
  tr.finishedAt=new Date().toISOString();
  if(!persist()) {
    Object.assign(tr,previous);
    return;
  }
  location.href='journal.html';
}
function confirmFinishTrip() {
  if(confirm('要結束這趟旅程，前往遊記嗎？')) finishTrip();
}
function arrival(p,refresh) {
  const tr=currentTrip();
  (store.mapPlaces ||= {})[p.id]=p;
  let visit=tr.visits.find(v=>v.placeId===p.id);
  if(!visit) {
    visit={placeId:p.id,placeName:p.name,source:tr.waypointSource||(p.id===tr.destination?'destination':'nearby'),time:new Date().toISOString(),note:'',photos:[],avatar:tr.avatar};
    tr.visits.push(visit);
    if(!persist()) {tr.visits.pop();return;}
  }
  Adventure.record(tr,'visit',p,visit);
  const d=document.createElement('dialog');
  d.className='arrival-dialog';
  d.innerHTML=`<div class="arrival-doll">${Avatar.svg(visit.avatar||tr.avatar,Illustration.kind(p))}</div><span class="mini mist-label"><img src="assets/scrapbook/tape/paperclip.svg" alt="">旅行足跡</span><h2>又收藏了一個小小的風景！</h2><p>${esc(p.name)}已收進足跡。</p>
    <div class="arrival-collect"><span class="passport-seal">${Illustration.icon(Illustration.kind(p))}</span><span>獲得一枚旅行印章</span></div>
    <details class="arrival-writing"><summary>補一張照片或一句心得</summary><label class="instant-camera" for="arrival-photos"><img src="assets/map/markers/camera.svg" alt="">加入照片（選填）</label><input type="file" accept="image/*" multiple class="visually-hidden" id="arrival-photos">
    <button class="btn tiny" id="demo-photo" type="button">加一張示範照片</button>
    <div class="photo-preview"></div><label class="field" for="arrival-note">這一站的心得（選填）</label>
    <textarea class="inp" rows="2" id="arrival-note">${esc(visit.note)}</textarea>
    <button class="btn" id="arrival-save">儲存筆記</button></details><button class="btn primary" id="arrival-cancel">收好印章，繼續走</button>`;
  document.body.append(d);
  const photos=d.querySelector('#arrival-photos');
  const preview=d.querySelector('.photo-preview');
  const btn=d.querySelector('#arrival-save');
  let demoPhoto=false;
  d.querySelector('#demo-photo').onclick=()=>{
    demoPhoto=!demoPhoto;
    d.querySelector('#demo-photo').textContent=demoPhoto?'取消示範照片':'加一張示範照片';
    photos.onchange();
  };
  let urls=[];
  const clear=()=>{urls.forEach(URL.revokeObjectURL);urls=[];preview.replaceChildren();};
  photos.onchange=()=>{
    clear();
    for(const file of [...photos.files].slice(0,3)) {
      const img=document.createElement('img');
      const url=URL.createObjectURL(file);
      urls.push(url);
      img.src=url;
      img.alt='待儲存的旅行照片';
      preview.append(img);
    }
    if(demoPhoto) preview.insertAdjacentHTML('beforeend','<figure><img src="assets/illustrations/streets/street-in-kyoto.jpg" alt="示範照片：京都街景版畫"><figcaption>示範素材 · 京都街景版畫</figcaption></figure>');
  };
  d.addEventListener('close',()=>{clear();d.remove();refresh();},{once:true});
  d.addEventListener('cancel',e=>{if(btn.disabled)e.preventDefault();});
  d.querySelector('#arrival-cancel').onclick=()=>{if(!btn.disabled)d.close();};
  btn.onclick=async()=>{
    btn.disabled=true;
    const previous={photos:visit.photos,note:visit.note};
    try {
      const additions=await Promise.all([...photos.files].slice(0,3).map(compress));
      if(demoPhoto) additions.push('assets/illustrations/streets/street-in-kyoto.jpg#demo');
      visit.photos=[...previous.photos,...additions].slice(-6);
      visit.note=d.querySelector('#arrival-note').value.trim();
      if(persist()){Adventure.record(tr,'photo',p,visit);d.close();}
      else Object.assign(visit,previous);
    }catch{
      alert('照片處理失敗，請換一張照片。');
    }finally{btn.disabled=false;}
  };
  d.showModal();
}
function visitMarkup(v,i,editable=true) {
  const p=placeById(v.placeId);
  const kind=p?Illustration.kind(p):'flag';
  const time=new Date(v.time);
  const date=Number.isNaN(+time)?'':time.toLocaleTimeString('zh-TW',{hour:'2-digit',minute:'2-digit'});
  return `<article class="visit-card timeline-stop"><div class="passport-seal stamp-${kind}">${Illustration.icon(kind)}</div><div class="timeline-note">
    <span class="mini stop-ticket">第 ${i+1} 站 <time>${date}</time></span><h3>${esc(p?.name||'城市一角')}</h3>
    ${v.note?`<p>${esc(v.note)}</p>`:''}
    <div class="timeline-images">${v.photos.map(src=>`<figure><img src="${esc(src)}" alt="旅行照片">${src.endsWith('#demo')?'<figcaption>示範素材</figcaption>':''}</figure>`).join('')}</div>
    ${editable?`<button class="btn tiny" data-edit="${i}">編輯這一站</button>`:''}
  </div><div class="timeline-doll">${Avatar.svg(v.avatar||currentTrip().avatar,kind)}</div></article>`;
}
async function compress(file){return new Promise((resolve,reject)=>{const fr=new FileReader();fr.onerror=()=>reject(Error('讀取失敗'));fr.onload=()=>{const img=new Image();img.onload=()=>{const scale=Math.min(1,960/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=Math.round(img.width*scale);c.height=Math.round(img.height*scale);c.getContext('2d').drawImage(img,0,0,c.width,c.height);resolve(c.toDataURL('image/jpeg',.65))};img.onerror=()=>reject(Error('無法開啟照片'));img.src=fr.result};fr.readAsDataURL(file)})}
function initFootprints() {
  if(!$('visits')) return;
  const tr=currentTrip();
  const editor=$('visit-editor');
  const input=$('visit-photo');
  const save=$('save-visit');
  let active;
  $('trip-name').textContent=tr.name+' · '+tr.visits.length+' 站';
  $('trip-state').textContent=tr.state==='finished'?'旅程已完成':'旅程進行中';
  $('finish-trip').disabled=tr.state==='finished'||!tr.visits.length;
  $('finish-trip').onclick=confirmFinishTrip;
  function draw() {
    $('visits').innerHTML=tr.visits.map((v,i)=>visitMarkup(v,i,tr.state!=='finished')).join('')||'<p class="empty">第一個足跡，等你去發現。</p>';
  }
  $('visits').onclick=event=>{
    const button=event.target.closest('[data-edit]');
    if(!button||tr.state==='finished') return;
    active=tr.visits[Number(button.dataset.edit)];
    $('visit-edit-title').textContent=placeById(active.placeId)?.name||'這一站';
    $('visit-note').value=active.note||'';
    input.value='';
    $('photo-preview').innerHTML=active.photos.map(src=>'<img src="'+esc(src)+'" alt="已收藏的照片">').join('');
    editor.showModal();
  };
  editor.addEventListener('cancel',event=>{if(save.disabled)event.preventDefault();});
  save.onclick=async()=>{
    save.disabled=true;
    const previous={note:active.note,photos:active.photos};
    try {
      const images=[...input.files].slice(0,4);
      const newPhotos=await Promise.all(images.map(compress));
      active.note=$('visit-note').value.trim();
      active.photos=[...active.photos,...newPhotos].slice(-6);
      if(persist()){if(newPhotos.length)Adventure.record(tr,'photo',null,active);editor.close();draw();}else Object.assign(active,previous);
    } catch { alert('照片處理失敗。'); }
    finally {save.disabled=false;}
  };
  draw();
}
function tripTheme(tr) {
  const kinds=tr.visits.map(v=>placeById(v.placeId)).filter(Boolean).map(Illustration.kind);
  if(kinds.filter(k=>k==='coffee'||k==='sweet').length>=Math.ceil(kinds.length/2)&&kinds.length) return ['cafe','午後咖啡日記'];
  return tr.detoured?['detour','意外探險紀錄']:['city','城市漫遊手帳'];
}
function journalRoute(tr) {
  const points=tr.track||[];
  if(points.length<2) return '';
  const latitudes=points.map(p=>p[0]),longitudes=points.map(p=>p[1]);
  const south=Math.min(...latitudes),north=Math.max(...latitudes);
  const west=Math.min(...longitudes),east=Math.max(...longitudes);
  const length=Math.max(north-south,east-west,.0001);
  const dots=points.map(([lat,lng])=>[10+(lng-west)*82/length,9+(north-lat)*82/length]);
  const end=dots.at(-1);
  return `<figure class="journal-route-v2"><svg viewBox="0 0 102 102" role="img" aria-label="這趟旅行走過的路線"><polyline points="${dots.map(p=>p.join(',')).join(' ')}" fill="none" stroke="#647c5a" stroke-width="3" stroke-linecap="round" stroke-dasharray="3 5"/><circle cx="${end[0]}" cy="${end[1]}" r="5" fill="#c78062"/></svg><figcaption>走過的路</figcaption></figure>`;
}
function readingTrip() {
  const id=new URLSearchParams(location.search).get('trip');
  return store.archive.find(t=>t.id===id);
}
function initJournal() {
  if(!$('journal-board')) return;
  const tr=readingTrip() || currentTrip();
  mountTravelBook({tr,placeById,persist,compress,routeArt:journalRoute,theme:tripTheme,escape:esc});
}
function initMemories() {
  if(!$('memories')) return;
  const tr=currentTrip();
  const books=tr.state==='finished'?[tr,...store.archive.filter(t=>t.id!==tr.id)]:store.archive;
  const savedBooks=books.filter(t=>t.journal);
  const clear=$('clear-journals'),confirm=$('clear-confirm');
  clear.hidden=!savedBooks.length;
  clear.onclick=()=>{confirm.returnValue='';confirm.showModal();};
  confirm.onclose=()=>{
    if(confirm.returnValue!=='delete')return;
    const previous=savedBooks.map(t=>t.journal);
    savedBooks.forEach(t=>{t.journal=null;});
    if(!persist()){savedBooks.forEach((t,i)=>{t.journal=previous[i];});return;}
    initMemories();$('clear-result').textContent='已清除 '+previous.length+' 本遊記。';
  };
  let pending=$('unfinished-books');
  if(!pending){pending=document.createElement('details');pending.id='unfinished-books';$('clear-result').after(pending);}
  const drafts=books.filter(t=>!t.journal);
  pending.hidden=!drafts.length;
  pending.innerHTML='<summary>從已完成的旅程編成手記（'+drafts.length+'）</summary>'+drafts.map(t=>'<p><a class="btn tiny" href="journal.html?trip='+encodeURIComponent(t.id)+'">'+esc(t.date)+' · '+esc(t.name)+'</a></p>').join('');
  const stamps=books.flatMap(book=>book.visits);
  $('memory-stats').textContent=books.length+' 趟已完成 · '+new Set(stamps.map(v=>v.placeId)).size+' 個走訪地點 · '+stamps.length+' 枚印章';
  $('memories').innerHTML=savedBooks.map(t=>`<article class="collection-item">
    <div class="collection-cover"><img src="assets/illustrations/streets/street-in-kyoto.jpg" alt=""><span class="collection-avatar">${Avatar.svg(t.avatar||Avatar.load())}</span></div>
    <span class="mini">${t.demoRoute?"錄影示範 · ":""}${esc(t.date)}</span><h2>${esc(t.journal?.title||t.name)}</h2>
    <p>${t.visits.length} 個探索足跡 · ${t.journal?'遊記已保存':'等待寫成遊記'}</p>
    <a class="btn tiny" href="journal.html?trip=${encodeURIComponent(t.id)}">翻閱遊記</a></article>`).join('')
    ||'<article class="collection-item blank-book"><div class="collection-cover"><img src="assets/illustrations/streets/street-in-kyoto.jpg" alt=""></div><h2>第一本旅行手記</h2><p>完成第一趟旅行後，就能在這裡翻閱。</p></article>';
}
function refreshTraveler(){
  if($('header-avatar')) $('header-avatar').innerHTML=Avatar.svg(Avatar.load(),'portrait');
  window.dispatchEvent(new Event('traveler-look'));
}
window.addEventListener('pageshow',refreshTraveler);
window.addEventListener('storage',e=>{if(e.key==='wandering_avatar_v2')refreshTraveler();});
if($('header-avatar')) $('header-avatar').innerHTML=Avatar.svg(Avatar.load(),'portrait');
if($('selected-place')) initializeFreeWalk();
if(document.getElementById('street-map')) setupStreetMap({trip:currentTrip,places:PLACES,placeById,origin:ORIGIN,distance,persist,startTrip,arrival,finishTrip,confirmFinishTrip,resetDemo,remember(p){(store.mapPlaces ||= {})[p.id]=p;}});
if(typeof setupTravelMap==='function') setupTravelMap({trip:currentTrip,places:typeof localShops==="undefined"?PLACES:[...PLACES,...localShops],placeById,origin:ORIGIN,distance,persist,startTrip,arrival,finishTrip,confirmFinishTrip,openPassport,resetDemo,escape:esc});
initFootprints();
initJournal();
initMemories();
})();



