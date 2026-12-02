const Adventure=(()=>{
  const key='wandering_adventures_v1';
  function read(){
    try{const raw=localStorage.getItem(key);
      if(raw){const saved=JSON.parse(raw);if(['trips','ledger','owned','worn'].every(k=>saved[k]&&typeof saved[k]==='object'))return saved;throw Error();}
    }catch{return {unavailable:true,trips:{},ledger:{},owned:{},worn:{}};}
    return {trips:{},ledger:{},owned:{},worn:{}};
  }
  let queue=Promise.resolve();
  function change(fn){
    const run=()=>{const state=read();if(state.unavailable)throw Error();const result=fn(state);if(result===false)return;
      localStorage.setItem(key,JSON.stringify(state));window.dispatchEvent(new CustomEvent('adventure-update',{detail:result}));};
    queue=queue.catch(()=>{}).then(()=>navigator.locks?navigator.locks.request(key,run):run()).catch(()=>window.dispatchEvent(new Event('adventure-save-error')));
    return queue;
  }
  const catalog={
    first:['意外的第一站','走訪原目的地以外的一站',20,1],
    coffee:['街角的味道','造訪咖啡、茶飲或甜點店',15,1], nature:['城市尋綠','走訪一處綠地',15,1],
    art:['文藝小旅行','造訪書店或藝文空間',15,1],food:['巷弄美食家','走訪一家餐館',15,1],
    photo:['留住這一刻','為探索足跡保存一張照片',10,1],mixed:['另一條路的風景','造訪兩類景點',20,2],
    back:['不忘初衷','探索後抵達原目的地',20,1],journal:['今天的故事','結束旅程並編成手記',30,1]};
  function group(p){return /咖啡|茶飲|甜點|蛋糕/.test(p.name)?'coffee':p.kind==='book'?'art':p.kind;}
  function begin(tr,candidates,context){
    if(!tr||tr.state!=='active')return;
    return change(s=>{
      if(s.trips[tr.id])return false;
      const visited=new Set(tr.visits.map(v=>v.placeId));
      const options=candidates.filter(x=>!visited.has(x.p.id)&&x.d<=context.minutes*70*(tr.mode==='walking'?1:2));
      const kinds=[...new Set(options.map(x=>group(x.p)))];
      const eligible=kinds.filter(k=>['coffee','nature','food','art'].includes(k));
      if(eligible.length>1){const offset=Array.from(tr.id).reduce((n,c)=>n+c.charCodeAt(0),0)%eligible.length;eligible.push(...eligible.splice(0,offset));}
      eligible.sort((a,b)=>Number(b===context.interest)-Number(a===context.interest));
      const ids=[...(options.length?['first','photo']:[]),'journal',...eligible.slice(0,1)];
      if(kinds.length>1)ids.push('mixed');
      if(context.along&&tr.destination)ids.push('back');
      ids.push(...eligible.slice(1));if(tr.destination)ids.push('back');
      s.trips[tr.id]={ids:[...new Set(ids)].slice(0,6),visited:{},progress:{},destination:tr.destination};
    });
  }
  function record(tr,event,p,visit){
    if(!tr||!read().trips[tr.id])return;
    const journal=tr.state==='finished'&&!!tr.journal;
    return change(s=>{const t=s.trips[tr.id];
      if(event==='visit'&&p)t.visited[p.id]=group(p)||'shop';
      if(event==='photo'&&visit?.photos?.length&&t.visited[visit.placeId])t.photo=true;
      const stops=Object.entries(t.visited),kinds=new Set(stops.map(x=>x[1]));
      const counts={first:Number(stops.some(x=>x[0]!==t.destination)),mixed:kinds.size,photo:+!!t.photo,back:+!!t.visited[t.destination],journal:+journal};
      for(const k of kinds)if(['coffee','nature','food','art'].includes(k))counts[k]=1;
      const earned=[];
      for(const id of t.ids){const [, ,amount,target]=catalog[id],tx=tr.id+'/'+id;
        t.progress[id]=Math.max(t.progress[id]||0,Math.min(target,counts[id]||0));
        if(t.progress[id]===target&&!s.ledger[tx]){s.ledger[tx]={amount,time:Date.now()};earned.push(id);}
      }
      return earned;
    });
  }
  const balance=s=>Object.values(s.ledger).reduce((n,v)=>n+v.amount,0);
  const goods=[
    ['pin','春枝髮飾','頭飾',30,'❀'],['scarf','莓果領巾','配件',35,'◆'],['coat','海員翻領','服裝',50,'⚓'],
    ['fringe','栗色側瀏海','髮型',50,'☘'],['bike','薄荷單車籃','單車',45,'▧'],
    ['forest','森林漫遊','地圖',60,'❧'],['spring','春日櫻花','地圖',65,'❀'],['autumn','秋日散步','地圖',65,'❧'],['night','星夜旅行','地圖',80,'✦'],['sea','海風旅行','網站',60,'≈'],['pressed','野花標本框','手記',50,'✿']];
  function use(id,buy){const item=goods.find(x=>x[0]===id);if(!item)return;
    return change(s=>{const [, ,slot,cost]=item;
      if(buy){if(s.owned[id]||balance(s)<cost)return false;s.ledger['shop/'+id]={amount:-cost,time:Date.now()};s.owned[id]=true;}
      if(!s.owned[id])return false;s.worn[slot]=!buy&&s.worn[slot]===id?null:id;
    });}
  return {read,begin,record,catalog,balance,goods,use};
})();
