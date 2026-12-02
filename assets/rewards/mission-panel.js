function openAdventurePanel(tr,candidates,context,map,provider){
  if(tr.state!=='active')return;
  const panel=document.createElement('section');panel.className='adventure-sheet';panel.hidden=true;
  panel.innerHTML='<button class="quest-handle" type="button" aria-controls="quest-list"></button><progress aria-label="任務進度"></progress><div id="quest-list"></div><button class="quest-fold" type="button">收合任務</button>';
  document.querySelector('.viewport').append(panel);
  const handle=panel.querySelector('.quest-handle'),list=panel.querySelector('#quest-list'),bar=panel.querySelector('progress');
  let level=0;
  function size(n){if(n>0&&tr.mode!=='walking'&&provider.timer&&!provider.paused)n=0;level=Math.max(0,Math.min(2,n));panel.dataset.level=level;handle.setAttribute('aria-expanded',String(!!level));
    if(level){for(const id of ['picker','selected-place'])document.getElementById(id).hidden=true;}
    const world=map.getContainer();world.style.height=level&&!matchMedia('(min-width:701px)').matches?'calc(100% - '+panel.offsetHeight+'px)':'';
    map.invalidateSize({pan:true,animate:false});render();}
  function render(){const state=Adventure.read(),t=state.trips[tr.id];if(!t)return;
    const done=id=>(t.progress[id]||0)>=Adventure.catalog[id][3],count=t.ids.filter(done).length;
    bar.title='尚可獲得 '+t.ids.filter(id=>!done(id)).reduce((n,id)=>n+Adventure.catalog[id][2],0)+' 星幣';
    handle.textContent='今日的小冒險　'+count+' / '+t.ids.length+'　✦ '+Adventure.balance(state);
    bar.max=t.ids.length;bar.value=count;
    const ids=level===1?t.ids.filter(id=>!done(id)).slice(0,3):t.ids;
    list.innerHTML=ids.map(id=>{const [name,condition,points,target]=Adventure.catalog[id];return '<article><strong>'+(done(id)?'✓ ':'')+name+'</strong><span>✦ '+points+'</span><small>'+condition+' · '+(t.progress[id]||0)+' / '+target+'</small></article>';}).join('');
    panel.hidden=false;
  }
  let lastDrag=-Infinity;handle.onclick=()=>{if(performance.now()-lastDrag>350)size((level+1)%3);};panel.querySelector('.quest-fold').onclick=()=>size(0);
  let y;handle.onpointerdown=e=>{y=e.clientY;handle.setPointerCapture(e.pointerId);};handle.onpointerup=e=>{const dy=e.clientY-y;if(Math.abs(dy)>24){lastDrag=performance.now();size(level+(dy<0?1:-1));}};
  document.addEventListener('click',e=>{if(level&&!panel.contains(e.target))size(0);},true);
  provider.addEventListener('fix',()=>{if(level&&tr.mode!=='walking'&&provider.timer&&!provider.paused)size(0);});
  const observer=new MutationObserver(()=>{if(level&&document.querySelector('dialog[open],#selected-place:not([hidden]),#picker:not([hidden])'))size(0);});
  observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open','hidden']});
  const first=!Adventure.read().trips[tr.id];Adventure.begin(tr,candidates,context)?.then(()=>{render();if(first&&innerWidth<=700&&tr.mode==='walking'&&document.getElementById('picker').hidden)size(1);});
  addEventListener('adventure-update',render);
}
addEventListener('adventure-update',e=>{if(!Array.isArray(e.detail)||!e.detail.length)return;
  const ids=e.detail;document.querySelector('.quest-toast')?.remove();const toast=document.createElement('output');toast.className='quest-toast';
  toast.textContent=ids.map(id=>Adventure.catalog[id][0]).join('、')+' 完成　✦ +'+ids.reduce((n,id)=>n+Adventure.catalog[id][2],0);(document.querySelector('dialog[open]')||document.body).append(toast);setTimeout(()=>toast.remove(),2600);
});
