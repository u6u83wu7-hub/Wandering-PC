const TravelGoods=(()=>{
  const paths={
    pin:'<g transform="translate(301 216) rotate(18)"><path d="M-30 8Q0 1 28-20" fill="none" stroke="#617753" stroke-width="6"/><g fill="#ebbcad" stroke="#935f58" stroke-width="2"><circle cx="0" cy="-4" r="9"/><circle cx="13" cy="-12" r="8"/><circle cx="24" cy="-20" r="6"/></g></g>',
    scarf:'<path d="M175 359q46 28 93-3l-24 29-28-6-17 39-14-12 14-34z" fill="#b95a67" stroke="#76474a" stroke-width="4"/>',
    coat:'<g fill="#496c82" stroke="#d8d8bd" stroke-width="5"><path d="m158 365 39-13 29 37 27-37 34 13-44 72-18-30-19 30z"/></g>',
    fringe:'<path d="M134 229q8-89 105-78 33 0 50 27-52-5-74 36l7-24q-35 28-66 43l11-24z" fill="#835743" stroke="#57463b" stroke-width="4"/>',
    bike:'<g transform="translate(262 546)" stroke="#536657" stroke-width="4"><path d="M0 0h80l-11 46H10z" fill="#a8cabb"/><path d="m8 13 62 0m-57 16h54M23 3l3 39M44 3v39M63 3l-4 39" fill="none"/></g>'};
  let equipped=Adventure.read().worn;
  function layers(pose,preview){const worn=preview||equipped;return Object.values(worn).filter(k=>paths[k]&&(k!=='bike'||pose==='cycling')).map(k=>paths[k]).join('');}
  function themes(){const worn=Adventure.read().worn,root=document.documentElement;root.dataset.mapTheme=worn['地圖']||'';root.dataset.siteTheme=worn['網站']||'';}
  function shop(){const host=document.getElementById('travel-shop');if(!host)return;
    const state=Adventure.read();host.querySelector('summary').textContent='旅行商店　✦ '+Adventure.balance(state);
    const rows=Object.entries(state.ledger).sort((a,b)=>b[1].time-a[1].time);
    const earned=rows.reduce((sum,[,v])=>sum+Math.max(0,v.amount),0),spent=earned-Adventure.balance(state);
    const history=host.querySelector('.coin-ledger div');history.replaceChildren();
    const totals=document.createElement('p');totals.textContent='累積獲得 '+earned+'　已使用 '+spent;history.append(totals);
    for(const [key,tx] of rows){
      const id=key.split('/').pop(),name=tx.amount<0?Adventure.goods.find(g=>g[0]===id)?.[1]:Adventure.catalog[id]?.[0];
      const line=document.createElement('p');line.textContent=new Date(tx.time).toLocaleDateString('zh-TW')+'　'+(name||'旅程紀錄')+'　'+(tx.amount>0?'+':'')+tx.amount;history.append(line);
    }
    const shelf=host.querySelector('.reward-shelf');shelf.replaceChildren();
    for(const [id,name,slot,cost,mark] of Adventure.goods){
      const item=document.createElement('article'),owned=state.owned[id],on=state.worn[slot]===id;
      const preview=paths[id]?Avatar.svg(Avatar.load(),id==='bike'?'cycling':slot==='髮型'||slot==='頭飾'?'portrait':'idle',{[slot]:id}):'<span class="sample '+id+'">'+mark+'</span>';
      item.innerHTML=preview+'<small>'+slot+'</small><strong>'+name+'</strong><button type="button"></button>';
      const b=item.querySelector('button');b.textContent=on?'使用中 · 取下':owned?'已解鎖 · 使用':Adventure.balance(state)>=cost?'兌換 ✦ '+cost:'星幣不足 · '+cost;
      b.disabled=!owned&&Adventure.balance(state)<cost;b.onclick=()=>Adventure.use(id,!owned);shelf.append(item);
    }
  }
  function refresh(){equipped=Adventure.read().worn;themes();shop();document.querySelector('#pose')?.dispatchEvent(new Event('change'));}
  addEventListener('adventure-update',refresh);addEventListener('storage',refresh);document.addEventListener('DOMContentLoaded',refresh);
  return {layers};
})();
