function mountTravelBook({tr,placeById,persist,compress,routeArt,theme,escape:esc}){
  const el=id=>document.getElementById(id);
  const board=el('journal-board'),status=el('journal-status'),generate=el('generate-journal');
  const sources={nearby:'我循著街角的線索，找到',along:'沿著原本的路線，我順道去了',compass:'羅盤替我挑了',destination:'這一站是原本的目的地：'};
  const name=v=>v?.placeName||placeById(v?.placeId)?.name||'街角的一站';
  const stopText=(v,i,alternate=false)=>{
    const lead=alternate?'第 '+(i+1)+' 站，我來到':sources[v.source]||'我走到了';
    return lead+name(v)+'。'+(v.note?(alternate?'那天留給自己的話是：「':'我記下：「')+v.note+'」':'');
  };
  const destination=placeById(tr.destination)?.name||'原本的目的地';
  const introductory='原本打算前往'+destination+'。'+(tr.visits.length?'沿路留下了 '+tr.visits.length+' 枚足跡。':'這一趟，留下的是走過的路。');
  function compose(version){
    const visits=tr.visits,first=visits[0],end=visits.at(-1);
    const planned=placeById(tr.destination)?.name;
    const detour=tr.detoured||tr.acceptedLostInvite;
    const title=first?(version%2?name(first)+'寫在途中':(planned&&name(first)!==planned?'去'+planned+'的途中':'從'+name(first)+'讀起')):'把今天留在路上';
    const opening=planned?'出發時，我把「'+planned+'」放在路線的最後一格。':'出發時，我把路線留白，讓每一次停留自己決定這一天的長度。';
    const pages=[opening+(detour?'走出原先的方向後，導航問我要不要回頭。我選了看看附近，於是原本只通向終點的一條線，有了值得單獨記住的岔路。':visits.length?'現在攤開足跡，沿途的名字一個個回到眼前。路線告訴我怎麼抵達，停在哪裡，卻是我在途中自己做的選擇。':'這頁先保留起點和路線，給今天的行程留一個位置。')];
    const detail={coffee:'這一頁，我用咖啡杯給這個地點做了記號。',book:'書頁是我給這一站挑的索引，翻回來就能找到。',nature:'地圖上的這一塊綠色，現在有了可以叫出來的名字。',art:'我把這個藝文地點的名字單獨寫下，當作這一頁的小標題。'};
    const stride=Math.max(1,Math.ceil(visits.length/4));
    for(let start=0;start<visits.length;start+=stride){
      pages.push(visits.slice(start,start+stride).map((v,k)=>{
        const i=start+k,place=placeById(v.placeId),n=name(v);
        const lead=i===0?'第一枚印章留給了'+n+'。':i===visits.length-1?'走到'+n+'，這一天的足跡在這裡收尾。':'從'+name(visits[i-1])+'往下讀，下一個被圈起來的名字是'+n+'。';
        const how=v.source==='along'?'它在原路線旁，我把終點先留在地圖上，給這個中途站留了一小段路。':v.source==='compass'?'這是從推薦裡選下的一站。出發前的清單裡沒有這一筆，現在它和原來的目的地一起留在手記上。':detail[place?.kind]||'從地圖上的一個標記，到手記裡的一筆，中間隔著我實際走過的那段路。';
        const note=v.note?.trim();return lead+how+(note?'在這裡，我留下了自己的註腳：「'+note+'」':v.photos?.length?'回看這一頁，當時留下的照片替文字收住了細節。':'');
      }).join(''));
    }
    pages.push(end?(version%2?'把手記合起來，最後看見的是':'回到這趟旅行的最後一格，我寫上')+name(end)+'。'+(detour?'如果只把起點和終點連起來，這些中途的名字都會消失。這次我想留下的，正是那段走出計畫以外的路。':'下次再經過這些街角，我可以從其中任何一站翻起，重新讀一遍這趟路。'):'這一趟沒有記下停靠點。我把空白留下，等下一次出發再寫。');
    return {title,pages,story:pages.join('\n\n'),version};
  }
  if(Adventure.read().owned.pressed){
    const toggle=document.createElement('button');toggle.textContent='野花標本框';
    const apply=()=>{const on=tr.journal?.floral??(Adventure.read().worn['手記']==='pressed');document.body.toggleAttribute('data-floral',on);toggle.setAttribute('aria-pressed',String(on));};
    toggle.onclick=()=>{if(tr.journal&&commit({floral:!document.body.hasAttribute('data-floral')}))apply();};
    document.querySelector('.tools').append(toggle);apply();
  }
  const original=tr.journal;
  let pages=original?.pages || (original?.story||introductory).split(/\n\s*\n/);
  let page=0;
  const last=()=>tr.journal?Math.max(0,Math.ceil(photos().length/3)-1,Math.ceil(pages.length/3)-1):0;
  let reading=false;
  const editions=['植物採集帖','街景剪報','咖啡旅行票'];
  function edition(){return tr.journal?.composition??({cafe:2,detour:0,city:1}[theme(tr)[0]]||0);}
  function commit(changes){
    const before=tr.journal;
    tr.journal={...before,...changes};
    if(persist())return true;
    tr.journal=before;return false;
  }
  function saveWords(){
    if(!tr.journal)return;
    const title=el('book-title')?.innerText.trim()||tr.journal.title;
    const fields=[...board.querySelectorAll('[data-paragraph]')];
    const next=[...pages];fields.forEach(x=>next[Number(x.dataset.paragraph)]=x.innerText.trim());
    if(title===tr.journal.title && next.every((t,i)=>t===pages[i]))return;
    if(commit({title,pages:next,story:next.join('\n\n')})){pages=next;status.textContent='手記已儲存';}
  }
  // Keep references to existing photos so opening the new layout does not duplicate them in storage.
  function photos(){
    const book=tr.journal;
    if(book.collage)return book.collage;
    const list=[];
    for(let i=0;i<=Math.max(tr.visits.length,...Object.keys(book.photoPages||{}).map(Number));i++){
      const images=book.photoPages?.[i]??tr.visits[i-1]?.photos??[];
      images.forEach((_,index)=>list.push({leaf:i,index}));
    }
    return list;
  }
  const photoSrc=x=>x.src??(tr.journal.photoPages?.[x.leaf]??tr.visits[x.leaf-1]?.photos??[])[x.index];
  function draw(){
    const book=tr.journal;
    generate.hidden=reading||tr.state!=='finished';generate.textContent=book?'重新編寫':'幫我編成遊記';el('print-journal').hidden=!book;
    el('book-back').disabled=!book||page===0;el('book-next').disabled=!book||page===last();
    el('book-count').textContent=book?(page*2+1)+' — '+(page*2+2):'';
    for(const id of ['edition','read-mode','print-journal'])el(id).hidden=!book;
    generate.hidden=reading||tr.state!=='finished';generate.textContent=book?'重新編寫':'幫我編成遊記';
    if(!book){board.innerHTML='<section class="waiting"><h2>這趟旅程的手記</h2><p>'+(tr.state==='finished'?'按「幫我編成遊記」，把這一路的風景收進來。':'完成旅行後，用實際足跡編成你的手記。')+'</p></section>';return;}
    const list=photos(),base=page*3,part=list.slice(base,base+3),v=tr.visits[Math.min(page,tr.visits.length-1)];
    const kind=placeById(v?.placeId)?.kind||'camera';
    const images=part.map((x,i)=>'<figure class="polaroid shot-'+i+'"><button class="picture" data-photo="'+(base+i)+'" aria-label="替換照片"><img src="'+esc(photoSrc(x))+'" alt="旅行照片"></button><figcaption>'+esc(x.leaf>0?name(tr.visits[x.leaf-1]):'旅途剪影')+'</figcaption><button class="edit remove" data-remove="'+(base+i)+'">移除</button></figure>').join('');
    const entries=pages.slice(base,base+3).map((t,j)=>'<div class="entry"><p contenteditable="'+(reading?'false':'plaintext-only')+'" data-paragraph="'+(base+j)+'">'+esc(t)+'</p><button class="edit" data-draft="'+(base+j)+'">換個寫法</button><div class="draft"></div></div>');
    const fieldNote=entries.length>1?entries.shift():'';const notes=entries.join('');
    board.innerHTML='<article class="spread design-'+edition()+(part.length?'':' without-photos')+'"><div class="book-art"></div><header class="coverline"><small>'+esc(editions[edition()])+' ／ '+esc(tr.date)+'</small><h2 id="book-title" contenteditable="'+(reading?'false':'plaintext-only')+'">'+esc(book.title)+'</h2></header><section class="photo-block">'+images+'</section><section class="field-note">'+fieldNote+'</section><section class="prose"><small>沿途筆記</small>'+notes+'</section><div class="ticket"><small>WANDERING · FIELD PASS</small><b>'+esc(v?name(v):destination)+'</b><span>'+tr.visits.length+' STOPS ／ '+esc(tr.date)+'</span></div><div class="specimen"></div><div class="wing"></div><div class="stamp">旅行留印</div><span class="arrow" aria-hidden="true">⤴</span><div class="activity">'+Avatar.svg(v?.avatar||tr.avatar||Avatar.load(),kind)+'</div><div class="route-inset">'+routeArt(tr)+'</div><div class="photo-actions"><button class="edit" id="add-photo">＋ 貼照片</button><input type="file" id="book-file" accept="image/*" hidden></div></article>';
    if(!notes && !part.length)board.querySelector('.prose').append(document.createTextNode('把這一刻留在紙上。'));
      board.querySelectorAll('[data-draft]').forEach(b=>b.onclick=()=>{
        saveWords();const i=Number(b.dataset.draft),v=tr.visits[i-1];
        const text=v?stopText(v,i-1,true):i===0?'我把前往'+destination+'的這一天收進了手帳。':pages[i];
        const preview=b.nextElementSibling;
        preview.innerHTML='<p>'+esc(text)+'</p><button>採用</button> <button>保留原文</button>';
        const [use,keep]=preview.querySelectorAll('button');
        use.onclick=()=>{b.previousElementSibling.textContent=text;saveWords();draw();};keep.onclick=()=>preview.replaceChildren();
      });
      const file=el('book-file');let slot=null;
      el('add-photo').onclick=()=>{slot=null;file.multiple=true;file.click();};
      board.querySelectorAll('[data-photo]').forEach(b=>b.onclick=()=>{if(reading)return;slot=Number(b.dataset.photo);file.multiple=false;file.click();});
      board.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{if(commit({collage:list.filter((_,i)=>i!==Number(b.dataset.remove))})){page=Math.min(page,last());draw();}});
      file.onchange=async()=>{
        const selected=[...file.files];if(!selected.length)return;
        const controls=[...board.querySelectorAll('button'),el('book-next')];controls.forEach(b=>b.disabled=true);
        try{
          const added=await Promise.all(selected.map(async f=>({src:await compress(f)})));
          const next=[...list];if(slot===null)next.push(...added);else next[slot]={...next[slot],...added[0]};
          commit({collage:next});
        }catch{status.textContent='無法讀取照片，請重試。';}
        page=Math.min(page,last());draw();
      };
    board.querySelectorAll('[contenteditable]').forEach(x=>x.onblur=saveWords);
  }
  el('edition').onclick=()=>{saveWords();if(commit({composition:(edition()+1)%3}))draw();};
  el('read-mode').onclick=()=>{saveWords();reading=!reading;document.body.classList.toggle('reading',reading);el('read-mode').textContent=reading?'返回編輯':'閱讀模式';draw();};
  generate.onclick=()=>{
    if(tr.state!=='finished')return;
    saveWords();if(tr.journal&&!confirm('重新編寫標題與內文？照片和足跡會保留。'))return;
    generate.disabled=true;status.textContent='正在按照到訪順序整理 '+tr.visits.length+' 站的照片與筆記…';
    setTimeout(()=>{
      const draft=compose((tr.journal?.version??-1)+1);
      if(commit({...draft,mode:'simulation',date:tr.date})){
        Adventure.record(tr,'journal');
        pages=draft.pages;page=0;status.textContent='本地模擬 AI 已編好手記。點標題、內文或照片就能編輯。';
      }
      generate.disabled=false;draw();
    },500);
  };
  el('book-next').onclick=()=>{saveWords();page=Math.min(last(),page+1);draw();};
  el('book-back').onclick=()=>{saveWords();page=Math.max(0,page-1);draw();};
  el('print-journal').onclick=()=>{
    saveWords();const old=page,print=document.createElement('div');print.className='print-leaves';
    for(page=0;page<=last();page++){draw();const spread=document.createElement('section');spread.className='print-spread';spread.innerHTML=board.innerHTML;print.append(spread);}
    page=old;draw();board.after(print);window.addEventListener('afterprint',()=>print.remove(),{once:true});window.print();
  };
  status.textContent=original?'點標題或段落就能編輯，離開欄位時自動儲存。':'';
  draw();
}
