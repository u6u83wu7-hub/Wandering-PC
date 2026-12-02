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
    generate.hidden=!!book||tr.state!=='finished';el('print-journal').hidden=!book;
    el('book-back').disabled=!book||page===0;el('book-next').disabled=!book||page===last();
    el('book-count').textContent=book?(page*2+1)+' — '+(page*2+2):'';
    for(const id of ['edition','read-mode','print-journal'])el(id).hidden=!book;
    generate.hidden=!!book||tr.state!=='finished';
    if(!book){board.innerHTML='<section class="waiting"><h2>這趟旅程的手記</h2><p>'+(tr.state==='finished'?'按「幫我編成遊記」，把這一路的風景收進來。':'完成旅行後，用實際足跡編成你的手記。')+'</p></section>';return;}
    const list=photos(),base=page*3,part=list.slice(base,base+3),v=tr.visits[Math.min(page,tr.visits.length-1)];
    const kind=placeById(v?.placeId)?.kind||'camera';
    const images=part.map((x,i)=>'<figure class="polaroid shot-'+i+'"><button class="picture" data-photo="'+(base+i)+'" aria-label="替換照片"><img src="'+esc(photoSrc(x))+'" alt="旅行照片"></button><figcaption>'+esc(x.leaf>0?name(tr.visits[x.leaf-1]):'旅途剪影')+'</figcaption><button class="edit remove" data-remove="'+(base+i)+'">移除</button></figure>').join('');
    const notes=pages.slice(base,base+3).map((t,j)=>'<div class="entry"><p contenteditable="'+(reading?'false':'plaintext-only')+'" data-paragraph="'+(base+j)+'">'+esc(t)+'</p><button class="edit" data-draft="'+(base+j)+'">換個寫法</button><div class="draft"></div></div>').join('');
    board.innerHTML='<article class="spread design-'+edition()+(part.length?'':' without-photos')+'"><div class="book-art"></div><header class="coverline"><small>'+esc(editions[edition()])+' ／ '+esc(tr.date)+'</small><h2 id="book-title" contenteditable="'+(reading?'false':'plaintext-only')+'">'+esc(book.title)+'</h2></header><section class="photo-block">'+images+'</section><section class="prose"><small>沿途筆記</small>'+notes+'</section><div class="ticket"><small>WANDERING · FIELD PASS</small><b>'+esc(v?name(v):destination)+'</b><span>'+tr.visits.length+' STOPS ／ '+esc(tr.date)+'</span></div><div class="specimen"></div><div class="wing"></div><div class="stamp">旅行留印</div><span class="arrow" aria-hidden="true">⤴</span><div class="activity">'+Avatar.svg(v?.avatar||tr.avatar||Avatar.load(),kind)+'</div><div class="route-inset">'+routeArt(tr)+'</div><div class="photo-actions"><button class="edit" id="add-photo">＋ 貼照片</button><input type="file" id="book-file" accept="image/*" hidden></div></article>';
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
    if(tr.state!=='finished'||tr.journal)return;
    generate.disabled=true;status.textContent='正在按照到訪順序整理 '+tr.visits.length+' 站的照片與筆記…';
    setTimeout(()=>{
      const next=[introductory,...tr.visits.map((v,i)=>stopText(v,i))];
      if(commit({title:tr.visits.length?name(tr.visits[0])+'，以及沿途的風景':'我的城市散步',story:next.join('\n\n'),pages:next,mode:'simulation',date:tr.date})){
        pages=next;status.textContent='本地模擬 AI 已編好手記。點標題、內文或照片就能編輯。';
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
