const Avatar=(()=>{const key='wandering_avatar_v2',defaults={name:'小旅人',hair:3,hc:'#665044',skin:'#f2ccaa',outfit:0,color:'#91a88b',acc:['bag']};const names=['短碎髮','旁分','微捲短髮','韓系中分','蘑菇短髮','狼尾','帽下短髮','短鮑伯','中長直髮','微捲長髮','高馬尾','雙低馬尾','丸子頭','半包頭','貝雷帽長髮','清爽短髮','短碎髮・輕量','韓系中分・短','三七旁分','羊毛小捲','日系蘑菇頭','刺蝟頭','美式短髮','短狼尾','慵懶微分碎蓋'];const outfits=['吊帶褲','小洋裝','短袖','襯衫','帽T','針織背心','探險外套','條紋短袖','寬鬆帽T','棒球外套','牛仔吊帶褲','文青襯衫','針織背心・學院','工裝外套','休閒短褲','運動風','男款・落肩短袖','男款・直筒襯衫'];const accessories={bag:'背包',hat:'漁夫帽',beret:'貝雷帽',beanie:'毛帽',glasses:'眼鏡',camera:'相機',bow:'蝴蝶結',flower:'花朵髮夾',scarf:'領巾',tote:'帆布袋',sling:'斜背包',phones:'耳機'};
  const load=()=>{try{return {...defaults,...JSON.parse(localStorage.getItem(key)||'{}')}}catch{return {...defaults}}};
  const save=a=>localStorage.setItem(key,JSON.stringify(a));

  let sequence=0;
  const hairStyles=[
    [7,10],[3,4],[2,5],[1,2],[6,9],[4,12,4],[9,13],
    [12,9,4],[12,8,2],[11,5,2],[10,2,2],[8,11,1],[9,6,1],[5,7,4],[11,1,2]
  ];
  const wardrobe=[
    ['top/1','bottom/7'],['dress/2'],['top/11','bottom/3'],['top/3','bottom/1'],
    ['top/5','bottom/3'],['top/6','bottom/2'],['top/4','bottom/1'],
    ['top/11','bottom/3'],['top/5','bottom/1'],['top/4','bottom/3'],['top/1','bottom/7'],
    ['top/3','bottom/1'],['top/6','bottom/1'],['top/4','bottom/1'],['top/11','bottom/2'],['top/1','bottom/3']
  ];
  const skinValues={'#f8e0c7':1,'#f2ccaa':2,'#d8aa87':3,'#b98460':14,'#966648':5,'#704c36':6};
  const activities={coffee:'coffee',sweet:'sweet',food:'food',art:'art',book:'book',nature:'tree',camera:'camera',
    cycling:'bike',scooter:'scooter',driving:'car'};
  const reference='assets/avatar/';
  function image(group,file,paint='') {
    return '<image width="444" height="700" href="'+reference+group+'/'+file+'.png"'+paint+'/>';
  }
  function tint(id,color) {
    const rgb=(/^#[0-9a-f]{6}$/i.test(color)?color:'#775546').slice(1).match(/../g).map(x=>parseInt(x,16)/255);
    return '<filter id="'+id+'" color-interpolation-filters="sRGB"><feComponentTransfer>'+
      ['R','G','B'].map((channel,i)=>'<feFunc'+channel+' type="linear" slope="'+(rgb[i]*.92+.06)+'"/>').join('')+
      '</feComponentTransfer></filter>';
  }
  function svg(a=load(),pose='idle',rewardPreview) {
    const uid='paper-doll-'+(++sequence);
    const hair=' filter="url(#'+uid+'-hair)"';
    const pants=' filter="url(#'+uid+'-pants)"';
    const clothes=' filter="url(#'+uid+'-clothes)"';
    const short=Number(a.hair)>=15&&Number(a.hair)<names.length;
    const newHair=short?'<image width="444" height="700" href="'+reference+'hairstyles/v2-short-'+(Number(a.hair)-15)+'.svg"'+hair+'/>':'';
    const outfitExtra=Number(a.outfit)>=7&&Number(a.outfit)<16?'<image width="444" height="700" href="'+reference+'outfits/v2-style-'+(Number(a.outfit)-7)+'.svg"/>':'';
    const [rear,fringe,extra]=hairStyles[a.hair]||hairStyles[defaults.hair];
    const straight=a.outfit===16||a.outfit===17;
    const layers=straight?['bottom/1']:wardrobe[a.outfit]||wardrobe[0];
    const shirt=straight?'<g stroke="#584c43" stroke-width="2.8" stroke-linejoin="round"><path d="M204 370 Q220 380 243 370 L265 377 Q275 380 286 404 L278 421 267 417 274 469 Q233 477 186 466 L193 415 179 420 162 404 175 382 Z" fill="#faf7ea"'+clothes+'/>'+ (a.outfit===17?'<path d="m204 371 15 21 8-11 11 11 9-21m-20 10 1 88m13-63h17v14l-8 5-9-5z" fill="none"/>':'<path d="M204 371q17 22 39 0" fill="none"/>')+'</g>':'';
    const acc=Array.isArray(a.acc)?a.acc:[];
    const accessory=key=>(key==='straps'||acc.includes(key))?'<image width="444" height="700" href="'+reference+'accessories/'+key+'.svg"/>':'';
    const vehicle=['cycling','scooter','driving'].includes(pose);
    const prop=activities[pose];
    const propLayer=prop&&typeof Illustration!=='undefined'
      ? '<g class="doll-prop" transform="'+(vehicle?'translate(66 424) scale(6.2)':'translate(257 385) scale(2.25)')+'">'+Illustration.icon(prop).replace("<svg ","<svg width=\"50\" height=\"50\" ")+'</g>' : '';
    const traits='<g fill="#d98680" opacity=".44"><ellipse cx="169" cy="291" rx="15" ry="7"/><ellipse cx="284" cy="291" rx="15" ry="7"/></g>';
    const transport=vehicle?' transform="'+(pose==='driving'?'translate(29 89) scale(.88)':'translate(62 45) rotate(8 220 430) scale(.83)')+'"':'';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+(pose==='portrait'?'88 105 265 280':vehicle?'20 28 420 690':'60 62 335 610')+'" role="img" aria-label="旅行角色" class="paper-doll" data-pose="'+(vehicle||prop||['walking','uncertain'].includes(pose)?pose:'idle')+'">'+
      '<defs>'+tint(uid+'-hair',a.hc)+tint(uid+'-clothes',a.color)+tint(uid+'-pants','#a69a81')+'<clipPath id="'+uid+'-seat"><path d="M0 0h444v552H0z"/></clipPath></defs><g class="doll-person"'+transport+'>'+
      accessory('bag')+(!short&&extra?image('hairstyles','hair_bonus/'+extra,hair):'')+
      (short?'':image('hairstyles','hair_back/'+rear,hair))+image('bodies','body/'+(skinValues[a.skin]||2))+
      image('bodies','PUPILS/3')+image('bodies','EYELASHES/2')+image('bodies','EYEBROWS/2')+image('bodies','MOUTH/5')+traits+
      layers.map(part=>image('outfits',part,part.startsWith('bottom')&&a.outfit!==0?pants:clothes)).join('')+image('outfits','shoes/2',hair)+
      shirt+'<g'+(short||a.hair<=6?' transform="translate(0 -7) scale(1 1.09)"':'')+'>'+(short?newHair:image('hairstyles','hair/'+rear,hair)+image('hairstyles','bangs/'+fringe,hair))+'</g>'+outfitExtra+
      ([0,10].includes(Number(a.outfit))?accessory('straps'):'')+acc.filter(key=>Object.hasOwn(accessories,key)&&key!=='bag').map(accessory).join('')+
      '</g>'+propLayer+(typeof TravelGoods==='undefined'?'':TravelGoods.layers(pose,rewardPreview))+'</svg>';
  }
  return {load,save,svg,names,outfits,accessories,defaults};
})();

