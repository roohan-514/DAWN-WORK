const tr=document.getElementById('track'),ps=[...tr.children],n=ps.length,home=ps[0];
const mkRed=document.getElementById('mkRed'),mkCream=document.getElementById('mkCream');
/* opening frame: one looping product reel, mirrored into both blob layers */
const HC=document.createElement('video');
HC.id='homeClip';HC.muted=true;HC.loop=true;HC.playsInline=true;HC.preload='auto';
HC.setAttribute('muted','');HC.setAttribute('playsinline','');HC.setAttribute('aria-hidden','true');
HC.src='assets/video/home-clips.mp4?v=open-1';
const HP=new Image();HP.src='assets/video/home-clips-poster.jpg?v=open-1';
const BW=1200,BH=888;
function mkCanvas(host){const c=document.createElement('canvas');c.width=BW;c.height=BH;host.appendChild(c);return c.getContext('2d')}
const blobRed=document.getElementById('blobRed'),blobCream=document.getElementById('blobCream');
blobRed.insertBefore(HC,blobRed.firstChild);
const cxRed=mkCanvas(blobRed),cxCream=mkCanvas(blobCream);
let hT=-1,hPainted=false,hRetry=0;
function hDraw(src,sw,sh){
 const sa=sw/sh,da=BW/BH;let sx=0,sy=0,cw=sw,ch=sh;
 if(sa>da){cw=sh*da;sx=(sw-cw)/2}else{ch=sw/da;sy=(sh-ch)/2}
 cxRed.drawImage(src,sx,sy,cw,ch,0,0,BW,BH);cxCream.drawImage(src,sx,sy,cw,ch,0,0,BW,BH);
 hPainted=true;
}
function homeFrame(show){
 if(HC.readyState>=2&&HC.videoWidth){
  if(show){
   if(HC.paused&&performance.now()>=hRetry){const pr=HC.play();if(pr&&pr.catch)pr.catch(()=>{hRetry=performance.now()+1500})}
   const t=HC.currentTime;
   if(t!==hT){hT=t;hDraw(HC,HC.videoWidth,HC.videoHeight)}
  }else if(!HC.paused)HC.pause();
 }else if(!hPainted&&HP.complete&&HP.naturalWidth>0)hDraw(HP,HP.naturalWidth,HP.naturalHeight);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)HC.pause()});
let heroOn=0;
function heroWipe(toCream){const inc=toCream?mkCream:mkRed,out=toCream?mkRed:mkCream;
 inc.style.zIndex=3;out.style.zIndex=toCream?2:1;
 inc.style.transition='none';inc.style.clipPath='inset(0 0 0 100%)';inc.offsetWidth;
 inc.style.transition='clip-path 1s cubic-bezier(.65,0,.35,1)';
 requestAnimationFrame(()=>{inc.style.clipPath='inset(0 0 0 0)'});
 heroOn=toCream?1:0}
setInterval(()=>heroWipe(heroOn===0),6000);
let W=innerWidth,cur=0,tg=0,drag=null;
const DI=4,PIN=0,max=()=>(n-1+PIN)*W,clamp=v=>Math.max(0,Math.min(max(),v));
const off=c=>c<=DI*W?c:(c<=(DI+PIN)*W?DI*W:c-PIN*W),sc=i=>i<=DI?i*W:(i+PIN)*W;
const go=i=>{tg=clamp(sc(Math.max(0,Math.min(n-1,i))))};
addEventListener('resize',()=>{const r=cur/W;W=innerWidth;cur=tg=r*W});
addEventListener('wheel',e=>{if(recipesOn()||e.target.closest('#rangeMenu'))return;e.preventDefault();tg=clamp(tg+(Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY))},{passive:false});
addEventListener('keydown',e=>{
 if(recipesOn()){if(e.key==='Escape'){e.preventDefault();e.stopPropagation();setRecipes(false)}return}
 if(e.target.closest('button,[data-pack],#previews,input,textarea,select,[contenteditable]'))return;
 const i=Math.round(tg/W);if(/Right|Down/.test(e.key))tg=clamp((i+1)*W);if(/Left|Up/.test(e.key))tg=clamp((i-1)*W)});
addEventListener('pointerdown',e=>{if(recipesOn()||e.target.closest('.detail-tools,#rangeMenu'))return;drag={x:e.clientX,t:tg,m:0}});
addEventListener('pointermove',e=>{if(recipesOn())return;if(drag){drag.m=Math.abs(e.clientX-drag.x);tg=clamp(drag.t-(e.clientX-drag.x)*1.4)}});
addEventListener('pointerup',()=>{drag=null});
document.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>go(+b.dataset.i));

/* ------------------------------------------------------------------ catalogue */
/*owner-data-start*/
let TIPS='Perfect as a quick snack, party appetizer, or part of a shared platter. Great with fries, potato wedges or dips such as mayo, garlic mayo or sweet chili.';
let LIFE='Keep frozen at -18°C or below. Do not refreeze once thawed.';
let ING='Full ingredients are printed on the product pack.';
const P=[
/* Ready to Cook */
{n:'Chicken<br>Nuggets',t:'Chicken Nuggets',c:0,r:'Nugget Range',img:'chicken-nuggets',pk:'Regular Pack',d:'A popular Dawn chicken favourite, quickly cooked with a light splash of oil or prepared in an air fryer. Ideal for meals, lunch boxes and party platters.',u:TIPS+' Cook with a light splash of oil or air fry until golden.'},
{n:'Jungle Fun<br>Nuggets',t:'Jungle Fun Nuggets',c:0,r:'Nugget Range',img:'jungle-fun-nuggets',pk:'Kids Pack',d:'Animal-shaped chicken nuggets made for the kids\u2019 table. Mild, crisp and ready in minutes \u2014 a favourite in lunch boxes and after-school snacks.',u:TIPS+' Cook until crisp; serve with ketchup or a mild dip for children.'},
{n:'Chicken Cheesy<br>Bites',t:'Chicken Cheesy Bites',c:0,r:'Nugget Range',img:'cheesy-bites',pk:'Regular Pack',d:'Golden breaded bites with a molten cheese centre \u2014 crisp outside, gooey inside. A guaranteed hit with kids and grown-ups alike.',u:TIPS+' Air fry until the coating is crisp and the cheese is fully melted.'},
{n:'Chicken<br>Chatpatta',t:'Chicken Chatpatta',c:0,r:'Nugget Range',img:'chatpatta',pk:'Regular Pack',d:'A desi-spiced chicken snack with a real chatpatta kick \u2014 tangy, peppery and made for chai-time cravings.',u:TIPS+' Fry from frozen until crisp; serve with tamarind or green chutney.'},
{n:'Chicken Burger<br>Patties',t:'Chicken Burger Patties',c:0,r:'Patties Range',img:'burger-patties',pk:'Family Pack',d:'Royal-style chicken burger patties \u2014 quick to pan-fry or heat through for burgers, wraps and sliders any day of the week.',u:TIPS+' Pan fry or heat in a sandwich press; assemble with your favourite bun.'},
{n:'Chicken<br>Fillet',t:'Chicken Fillet',c:0,r:'Patties Range',img:'chicken-fillet',pk:'Regular / Value',d:'Burger-house style chicken fillet, crisp on the outside and juicy within \u2014 the easy way to build a proper burger at home.',u:TIPS+' Use in burgers, wraps or salads; cook until the crumb is golden.'},
{n:'Chicken Royal<br>Burger Patty',t:'Chicken Royal Burger Patty',c:0,r:'Patties Range',img:'royal-burger-patty',pk:'Family Pack',d:'Royal-style chicken burger patties with a regal seasoning blend \u2014 quick to pan-fry and made for hearty buns.',u:TIPS+' Pan fry or heat through in a sandwich press; serve in a toasted bun.'},
{n:'Chicken Chapli<br>Kabab',t:'Chicken Chapli Kabab',c:0,r:'Patties Range',img:'chapli-kabab',pk:'Regular / Value / Family',d:'The desi classic shaped the Dawn way \u2014 spiced chicken chapli kababs that fry up crisp at the edges and stay soft in the middle.',u:TIPS+' Pan fry in a little oil, turning once, until heated through.'},
{n:'Chicken Crispy<br>Fillet',t:'Chicken Crispy Fillet',c:0,r:'Patties Range',img:'crispy-fillet',pk:'Regular Pack',d:'Crispy on the outside and juicy chicken within \u2014 a burger-house style fillet you can cook at home with a light splash of oil.',u:TIPS+' Use in burgers, wraps or salads; cook until the crumb is golden.'},
{n:'Chicken<br>Samosa',t:'Chicken Samosa',c:0,r:'Snack Range',img:'chicken-samosa',pk:'Value Pack \u00b7 32 pcs',d:'Crunchy pastry triangles packed with seasoned chicken \u2014 a crowd-pleasing snack for chai time, iftari and parties.',u:TIPS+' Bake or deep fry from frozen until the pastry is crisp.'},
{n:'Chicken Tikka<br>Samosa',t:'Chicken Tikka Samosa',c:0,r:'Snack Range',img:'tikka-samosa',pk:'Value Pack \u00b7 30 pcs',d:'Samosas filled with smoky, marinated chicken tikka \u2014 a desi favourite dressed up for tea time and iftari.',u:TIPS+' Bake or deep fry from frozen until the pastry is crisp and golden.'},
{n:'Chicken Fajita<br>Samosa',t:'Chicken Fajita Samosa',c:0,r:'Snack Range',img:'fajita-samosa',pk:'Value Pack \u00b7 30 pcs',d:'Crisp pastry parcels packed with chicken, peppers and fajita spice \u2014 a fiesta of flavour in every bite.',u:TIPS+' Bake or deep fry from frozen; serve with a cooling dip or salsa.'},
{n:'Chicken<br>Shots',t:'Chicken Shots',c:0,r:'Snack Range',img:'chicken-shots',pk:'Value / Regular / Family',d:'Bite-sized, crunchy chicken shots that are impossible to resist. Fry or air-fry from frozen for a quick snack, starter or sharing platter.',u:TIPS+' Deep fry or air fry until the coating is crisp and golden.'},
{n:'Punjabi<br>Samosa',t:'Punjabi Samosa',c:0,r:'Snack Range',img:'punjabi-samosa',pk:'Party Pack \u00b7 30 pcs',d:'The classic Punjabi samosa \u2014 flaky pastry, spiced potato filling and that unmistakable street-food taste.',u:TIPS+' Deep fry or bake from frozen until crisp; serve hot with chutney.'},
{n:'Hash<br>Browns',t:'Hash Browns',c:0,r:'Snack Range',img:'hash-browns',pk:'500g \u00b7 10 pcs',d:'Golden shredded-potato hash browns that crisp up in minutes. Perfect for breakfast, brunch or as a side with any meal.',u:TIPS+' Bake or fry from frozen until crisp; drain and serve hot.'},
{n:'Chicken<br>Spring Roll',t:'Chicken Spring Roll',c:0,r:'Snack Range',img:'spring-roll',pk:'Value Pack \u00b7 24 pcs',d:'Crunchy golden spring rolls filled with seasoned chicken and vegetables \u2014 ready in minutes from frozen.',u:TIPS+' Fry or air fry from frozen until the rolls are crisp and golden.'},
{n:'Chicken<br>Tenders',t:'Chicken Tenders',c:0,r:'Snack Range',img:'chicken-tenders',pk:'Regular Pack \u00b7 12 pcs',d:'Tender strips of chicken in a light, crunchy crumb \u2014 a lunchbox favourite and the easiest snack to plate up.',u:TIPS+' Fry or air fry from frozen; serve with fries and your favourite dip.'},
{n:'Aloo<br>Samosa',t:'Aloo Samosa',c:0,r:'Snack Range',img:'aloo-samosa',pk:'Party Pack \u00b7 30 pcs',d:'A tasty and crispy vegetable snack with a wide nutrient value, featuring spiced potato in a crisp pastry shell.',u:TIPS+' Bake or deep fry from frozen until crisp and golden.'},
{n:'Plain<br>Paratha',t:'Plain Paratha',c:0,r:'Paratha Range',img:'plain-paratha',pk:'Regular Pack \u00b7 10 pcs',d:'Soft, layered frozen parathas that cook in minutes on a hot tawa \u2014 flaky, buttery and always a family favourite.',u:TIPS+' Cook from frozen on a hot griddle, pressing gently, until golden on both sides.'},
{n:'Whole Wheat<br>Paratha',t:'Whole Wheat Paratha',c:0,r:'Paratha Range',img:'whole-wheat-paratha',pk:'Regular Pack \u00b7 10 pcs',d:'Wholesome whole wheat parathas with the same soft layers \u2014 a healthier everyday roti for the whole family.',u:TIPS+' Cook from frozen on a hot tawa until lightly browned on both sides.'},
{n:'Aloo<br>Paratha',t:'Aloo Paratha',c:0,r:'Paratha Range',img:'aloo-paratha',pk:'Regular Pack \u00b7 10 pcs',d:'Stuffed with a spiced potato filling \u2014 a complete breakfast or meal on its own, straight from the freezer.',u:TIPS+' Cook from frozen on a hot tawa; serve with butter, yoghurt or pickle.'},
{n:'Lacha<br>Paratha',t:'Lacha Paratha',c:0,r:'Paratha Range',img:'lacha-paratha',pk:'Regular Pack \u00b7 10 pcs',d:'Multi-layered lacha paratha that flakes apart beautifully \u2014 the perfect partner for curries and gravies.',u:TIPS+' Cook from frozen on a hot tawa until the layers crisp up; scrunch gently before serving.'},
{n:'Chicken<br>Paratha',t:'Chicken Paratha',c:0,r:'Paratha Range',img:'chicken-paratha',pk:'Regular Pack \u00b7 10 pcs',d:'Paratha layered with savoury chicken filling \u2014 a filling, protein-rich roll-up for any time of day.',u:TIPS+' Cook from frozen on a hot tawa until heated through and golden.'},
{n:'Whole Wheat<br>Chappati',t:'Whole Wheat Chappati',c:0,r:'Paratha Range',img:'whole-wheat-chappati',pk:'Regular Pack \u00b7 10 pcs',d:'Soft whole wheat chappatis that stay pliable after heating \u2014 an everyday staple made quick and convenient.',u:TIPS+' Heat from frozen on a hot tawa until soft and lightly puffed.'},
{n:'Lahori<br>Kulcha',t:'Lahori Kulcha',c:0,r:'Paratha Range',img:'lahori-kulcha',pk:'Regular Pack \u00b7 6 pcs',d:'Pillowy Lahori kulcha with a soft centre and light char \u2014 a restaurant favourite ready at home in minutes.',u:TIPS+' Heat from frozen on a hot tawa or in the oven until warmed through.'},
{n:'Fajita<br>Toppings',t:'Fajita Toppings',c:0,r:'Toppings',img:'fajita-toppings',pk:'Regular Pack \u00b7 200g',d:'A ready-to-use mix of seasoned fajita vegetables and spice \u2014 the finishing touch for pizzas, pastas and wraps.',u:TIPS+' Saut\u00e9 from frozen for two to three minutes; scatter over your favourite dish.'},
{n:'Tikka<br>Toppings',t:'Tikka Toppings',c:0,r:'Toppings',img:'tikka-toppings',pk:'Regular Pack \u00b7 200g',d:'Smoky tikka-spiced topping blend that lifts pizzas, parathas and grilled dishes with minimal effort.',u:TIPS+' Saut\u00e9 briefly from frozen and spoon over pizzas, rice or breads.'},
/* Ready to Eat */
{n:'Chicken Seekh<br>Kabab',t:'Chicken Seekh Kabab \u00b7 Regular Pack',c:1,r:'Kabab Range',img:'seekh-regular',pk:'Regular Pack',d:'The culturally popular chicken seekh kabab \u2014 easy to cook with just a little time, a quick fix for a delicious meal.',u:TIPS+' Microwave, pan fry or grill until heated through.'},
{n:'Chicken Seekh<br>Kabab',t:'Chicken Seekh Kabab \u00b7 Value Pack',c:1,r:'Kabab Range',img:'seekh-value',pk:'Value Pack',d:'The culturally popular chicken seekh kabab in a larger value pack \u2014 easy to cook with just a little time for a quick, delicious meal.',u:TIPS+' Microwave, pan fry or grill until heated through.'},
{n:'Chicken Seekh<br>Kabab',t:'Chicken Seekh Kabab \u00b7 Family Pack',c:1,r:'Kabab Range',img:'seekh-family',pk:'Family Pack',d:'The culturally popular chicken seekh kabab in the family size \u2014 easy to cook with just a little time for a quick, delicious meal.',u:TIPS+' Microwave, pan fry or grill until heated through.'},
{n:'Chicken Gola<br>Kabab',t:'Chicken Gola Kabab',c:1,r:'Kabab Range',img:'gola-kabab',pk:'Regular Pack',d:'Soft, juicy chicken gola kababs with a gentle spice blend, made for seekh-style platters, burgers and paratha rolls.',u:TIPS+' Fry or grill briefly; rest for a minute before serving.'},
{n:'Chicken<br>Shami Kabab',t:'Chicken Shami Kabab',c:1,r:'Kabab Range',img:'chicken-shami',pk:'Regular Pack',d:'Classic shami kababs of chicken, lentils and warm spice \u2014 crisp on the outside and melt-in-the-mouth inside.',u:TIPS+' Shallow fry from frozen until both sides are crisp and heated through.'},
{n:'Chicken<br>Kofta',t:'Chicken Kofta',c:1,r:'Kabab Range',img:'chicken-kofta',pk:'Regular / Family',d:'Flavourful chicken kofta from the Dawn range \u2014 soft, juicy and ready in minutes. Serve warm as a quick meal or as part of a shared platter.',u:TIPS+' Heat in a microwave or pan; serve with naan, rice or a dip.'}
];
const CATS=['Ready to Cook','Ready to Eat'];
/*owner-data-end*/
const ART=[{a:0,cx:.187},{a:2,cx:.813}];
P.forEach(d=>{const i=new Image();i.src='assets/images/packs/'+d.img+'.webp';const t=new Image();t.src='assets/images/packs/'+d.img+'-t.webp'});

/* Packs and food use independent SVG layers traced from the supplied clip. */
const productArt=[
 {box:'80 525 480 400',center:[325,725],tilt:5,
  bag:'M170 555L463 534L465 565Q453 593 442 614L445 742L454 838L478 878L478 891L201 913L200 896L214 871L215 816L205 726L198 652L204 620L172 582Z',
  left:'M98 860Q100 830 127 821L153 803L178 786Q191 777 204 783L225 791Q244 806 238 829L223 854L204 870L184 899L151 907L126 897L107 881Z',
  right:'M452 578Q479 571 505 587Q526 601 527 628Q527 649 501 656L451 664Z M481 674L502 666L508 680L490 694Z'},
 {box:'680 550 500 360',center:[960,735],tilt:14,
  bag:'M789 644L817 630L1084 584L1135 795L879 875L844 873Z',
  left:'M692 695Q716 677 743 643L792 580Q802 567 806 576L817 631L813 721Z',
  right:'M1010 844L1050 815L1104 761Q1117 746 1121 762L1130 822L1151 884Q1155 894 1142 887Z'},
 {box:'1380 500 440 450',center:[1600,720],tilt:10,
  bag:'M1430 557L1703 510L1707 529L1700 558L1706 601L1715 665L1726 739L1737 794L1764 841L1777 875L1484 927L1482 911L1490 862L1488 812L1481 755L1471 685L1464 643L1468 620L1438 584Z',
  left:'M1405 784Q1408 767 1431 763Q1457 755 1473 777Q1485 795 1475 815Q1466 833 1441 829Q1417 831 1408 812Z',
  right:'M1720 637Q1730 627 1738 630Q1729 610 1751 600Q1777 594 1791 613Q1802 635 1783 652Q1768 663 1751 652Q1750 679 1734 687L1718 684Z'}
];
function productSVG(i){const art=productArt[i],layer=(part,source)=>`<g class="reveal-${part}" clip-path="url(#product-${i}-${part})"><image href="assets/images/products/reveal-${source}.webp" width="1920" height="1080"/></g>`;
 return `<svg class="pack-card" viewBox="${art.box}" aria-hidden="true"><defs>${['bag','left','right'].map(part=>`<clipPath id="product-${i}-${part}"><path d="${art[part]}"/></clipPath>`).join('')}</defs>${layer('right','revealed')}${layer('bag','start')}${layer('left','revealed')}</svg>`;
}

const ek=document.getElementById('fx');
const PK=ART.map((cfg,i)=>{
 const e=document.createElement('div');e.className='fk';e.dataset.pack=i;e.setAttribute('role','button');e.tabIndex=-1;
 e.innerHTML=productSVG(cfg.a)+`<img class="pack-detail" src="assets/images/packs/${P.find(p=>p.c===i).img}.webp" alt="" style="opacity:0">`;
 ek.appendChild(e);
 const art=productArt[cfg.a];
 return{e,a:e.children[0],b:e.children[1],bag:e.querySelector('.reveal-bag'),foods:[e.querySelector('.reveal-left'),e.querySelector('.reveal-right')],cx:cfg.cx,art,i,ready:0};
});
const reducedProducts=matchMedia('(prefers-reduced-motion: reduce)');
let productStarted=null;
function revealProducts(pos){
 if(Math.abs(pos-3)>.55){productStarted=null;return}
 if(productStarted===null&&Math.abs(pos-3)<.03)productStarted=performance.now();
 const elapsed=productStarted===null?0:performance.now()-productStarted;
 PK.forEach((p,i)=>{const art=p.art,local=elapsed-i*700;
  const turn=reducedProducts.matches?1:ez(cl(local/450));
  const emerge=reducedProducts.matches?1:1-Math.pow(1-cl((local-240)/550),3);
  const fade=cl(1-Math.abs(pos-3)/.55);
  p.bag.setAttribute('transform',`rotate(${art.tilt*turn} ${art.center.join(' ')})`);
  p.foods.forEach((food,j)=>{const dx=(j===0?55:-55)*(1-emerge),dy=(j===0?-12:12)*(1-emerge);
   food.setAttribute('transform',`translate(${dx} ${dy})`);food.style.opacity=emerge*fade;
  });
 });
}

/* ------------------------------------------------------------------ detail panel */
let mX=-1,mY=-1,hov=-1,moved=0,sd=null;
const word=document.getElementById('word'),ptype=document.getElementById('ptype'),
 pname=document.getElementById('pname'),pdesc=document.getElementById('pdesc'),
 ping=document.getElementById('ping'),ptips=document.getElementById('ptips'),
 pweights=document.getElementById('pweights'),plife=document.getElementById('plife'),
 previews=document.getElementById('previews');
let sel=0,selCat=0,pickTimer,searchOpen=false;
const detailTools=document.getElementById('detailTools'),
 searchToggle=document.getElementById('searchToggle'),
 psearch=document.getElementById('psearch');

function previewIndices(){
 if(!searchOpen)return P.reduce((a,d,i)=>{if(d.c===selCat)a.push(i);return a},[]);
 const q=psearch.value.trim().toLowerCase();
 return P.reduce((a,d,i)=>{
  if(!q)return(a.push(i),a);
   const hay=(d.t+' '+d.n.replace(/<br>/g,' ')+' '+d.pk+' '+CATS[d.c]).toLowerCase();
  if(hay.indexOf(q)>=0)a.push(i);
  return a;
 },[]);
}
function buildPreviews(){
 const list=previewIndices();
 previews.innerHTML='';
 if(!list.length){
  previews.innerHTML='<p class="no-hits">No products found</p>';
  return;
 }
 list.forEach(i=>{
  const d=P[i],b=document.createElement('button');
  b.type='button';b.dataset.selectPack=i;b.setAttribute('aria-label','View '+d.t);
  b.innerHTML=`<img src="assets/images/packs/${d.img}-t.webp" alt=""><em>${d.pk}</em>`;
  previews.appendChild(b);
 });
 previews.querySelectorAll('button').forEach(b=>{
  const on=+b.dataset.selectPack===sel;
  b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);
 });
}
function scrollToList(){
 const b=previews.querySelector('button.on');
 if(!b){previews.scrollTo({left:0});return}
 centerSelected();
}
function setSearch(open){
 searchOpen=open;
 detailTools.classList.toggle('open',open);
 searchToggle.setAttribute('aria-expanded',open);
 if(!open)psearch.value='';
 buildPreviews();
 scrollToList();
 if(open)setTimeout(()=>{try{psearch.focus({preventScroll:true})}catch(_){psearch.focus()}},260);
}
searchToggle.addEventListener('click',()=>setSearch(!searchOpen));
psearch.addEventListener('input',()=>{buildPreviews();scrollToList();});
psearch.addEventListener('keydown',e=>{
 if(e.key==='Escape'){setSearch(false);searchToggle.focus();return;}
 if(e.key==='Enter'){const k=previewIndices()[0];if(k!=null)pick(k);e.preventDefault();}
 e.stopPropagation();
});
function centerSelected(){
 const b=previews.querySelector('button.on');if(!b)return;
 const left=b.offsetLeft-(previews.clientWidth-b.offsetWidth)/2;
 previews.scrollTo({left:Math.max(0,left),behavior:'smooth'});
}
function pick(k,initial=false){
 sel=k;const d=P[k],cat=d.c;
  if(initial||cat!==selCat){selCat=cat;if(!searchOpen)buildPreviews()}
 document.querySelectorAll('#tabs button').forEach(s=>{const on=+s.dataset.k===cat;s.classList.toggle('on',on);s.setAttribute('aria-pressed',on)});
 previews.querySelectorAll('button').forEach(b=>{const on=+b.dataset.selectPack===k;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
 pweights.innerHTML=d.pk.split(/\s*[·\/]\s*/).filter(Boolean).map(w=>`<span class="o">${w}</span>`).join('');
 PK[cat].b.src='assets/images/packs/'+d.img+'.webp';
 const longest=d.n.split('<br>').reduce((m,s)=>Math.max(m,s.length),0);
 word.style.fontSize=(longest>13?6.3:longest>11?7.2:8)+'vw';
 word.classList.add('sw');clearTimeout(pickTimer);
 pickTimer=setTimeout(()=>{
  word.innerHTML=d.n;ptype.textContent=CATS[cat];pname.textContent=d.t;
  pdesc.textContent=d.d;ping.textContent=d.g||ING;ptips.textContent=d.u;plife.textContent=LIFE;
  word.classList.remove('sw');
 },initial?0:180);
 if(!initial){
  const rect=previews.querySelector(`button[data-select-pack="${k}"] img`);
  const inDetail=Math.abs(off(cur)/W-4)<.35;
  if(inDetail&&rect){
   const r=rect.getBoundingClientRect();
   const pack=PK[cat];
   pack.s={x:r.left+r.width/2,y:r.top+r.height/2,h:Math.max(70,r.height*1.5),r:-10,d:1};
   pack.flight={kind:'enter',from:{...pack.s},start:performance.now(),duration:1300};
   pack.exit=null;
  }
  if(!inDetail)tg=DI*W;
 }
 centerSelected();
}
pick(0,true);

function activateCat(c){
 const pos=off(cur)/W;
 if(pos<2.6||pos>4.4)return;
 rmClose(true);
 const k=P.findIndex(p=>p.c===c);
 if(k<0)return;
 if(searchOpen)setSearch(false);
 if(k===sel){tg=DI*W;return}
 pick(k);
}
previews.addEventListener('pointerdown',e=>{
 sd={x:e.clientX,l:previews.scrollLeft};moved=0;
 e.stopPropagation();
});
addEventListener('pointermove',e=>{
 if(!sd)return;const dx=e.clientX-sd.x;
 if(Math.abs(dx)>4)moved=1;
 previews.scrollLeft=sd.l-dx;
});
addEventListener('pointerup',()=>{sd=null});
addEventListener('pointercancel',()=>{sd=null});
addEventListener('blur',()=>{sd=null});
previews.addEventListener('wheel',e=>{
 if(Math.abs(e.deltaY)>Math.abs(e.deltaX)){previews.scrollLeft+=e.deltaY;e.preventDefault();e.stopPropagation()}
},{passive:false});
previews.addEventListener('click',e=>{
 if(moved)return;
 let b=e.target.closest('[data-select-pack]');
 if(!b)b=(document.elementFromPoint(e.clientX,e.clientY)||{closest:()=>null}).closest('[data-select-pack]');
 if(b)pick(+b.dataset.selectPack);
});
document.querySelectorAll('#tabs button').forEach(s=>s.onclick=e=>{e.stopPropagation();activateCat(+s.dataset.k)});
/* ------------------------------------------------------------------ range menu */
const RM={el:null,trig:null,tOpen:0,tClose:0,open:false,blocked:0,bx:-9e9,by:-9e9,px:-9e9,py:-9e9};
function rmEl(){
 if(RM.el)return RM.el;
 const el=document.createElement('div');
 el.id='rangeMenu';el.hidden=true;
 el.setAttribute('role','menu');
 el.setAttribute('aria-label','Products in this range');
 document.body.appendChild(el);
 el.addEventListener('pointerenter',()=>clearTimeout(RM.tClose));
 el.addEventListener('pointerleave',rmCloseLater);
 el.addEventListener('pointerdown',e=>{e.stopPropagation();drag=null});
 el.addEventListener('focusout',e=>{if(el.contains(e.relatedTarget))return;rmCloseLater()});
 el.addEventListener('click',e=>{
  const b=e.target.closest('.rm-i');if(!b)return;
  e.stopPropagation();e.preventDefault();
  const k=+b.dataset.i;rmClose(true);
  if(searchOpen)setSearch(false);
  pick(k);go(4);
 });
 el.addEventListener('keydown',e=>{
  const items=[...el.querySelectorAll('.rm-i')],at=items.indexOf(document.activeElement);
  if(e.key==='Escape'){e.stopPropagation();rmClose(true);if(RM.trig&&RM.trig.focus)RM.trig.focus();return}
  if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
  e.preventDefault();e.stopPropagation();
  if(!items.length)return;
  items[e.key==='ArrowDown'?Math.min(items.length-1,at+1):Math.max(0,at<0?0:at-1)].focus();
 });
 RM.el=el;return el;
}
function rmGroups(cat){
 const out=[];
 P.forEach((p,i)=>{
  if(p.c!==cat)return;
  let g=out[out.length-1];
  if(!g||g.name!==p.r){g={name:p.r,items:[]};out.push(g)}
  g.items.push({i,name:p.t,img:p.img});
 });
 return out;
}
function rmRender(cat){
 rmEl().innerHTML=rmGroups(cat).map(g=>
  '<div class="rm-group" role="group" aria-label="'+g.name+'">'+
  '<span class="rm-h">'+g.name+'</span>'+
  g.items.map(it=>'<button type="button" role="menuitem" class="rm-i" data-i="'+it.i+'">'+
   '<img src="assets/images/packs/'+it.img+'-t.webp" alt="" loading="lazy">'+
   '<span>'+it.name+'</span></button>').join('')+
  '</div>').join('');
}
function rmPlace(tr){
 const el=RM.el,r=tr.getBoundingClientRect();
 const w=Math.max(240,Math.min(340,Math.max(r.width,300)));
 el.style.width=w+'px';
 el.style.left=Math.min(Math.max(12,r.left),Math.max(12,innerWidth-w-12))+'px';
 el.style.top=(r.bottom+8)+'px';
 requestAnimationFrame(()=>{
  const m=el.getBoundingClientRect();
  if(m.bottom<=innerHeight-8)return;
  const up=r.top-m.height-8;
  el.style.top=(up>=8?up:Math.max(8,innerHeight-m.height-8))+'px';
 });
}
function rmOpen(tr){
 if(!tr)return;
 const key=+tr.dataset.k;
 if(!Number.isFinite(key))return;
 clearTimeout(RM.tClose);clearTimeout(RM.tOpen);RM.tOpen=0;
 const el=rmEl();
 rmRender(key);
 el.hidden=false;
 if(RM.trig&&RM.trig!==tr)RM.trig.setAttribute('aria-expanded','false');
 RM.trig=tr;RM.open=true;RM.blocked=0;
 rmPlace(tr);
 requestAnimationFrame(()=>{if(RM.open&&RM.trig===tr)el.classList.add('on')});
 tr.setAttribute('aria-expanded','true');
}
/* hold=true after an explicit dismissal: the pointer is usually left sitting on the
   trigger, and the hit-test change would otherwise bounce the menu straight back open */
function rmClose(hold){
 clearTimeout(RM.tOpen);clearTimeout(RM.tClose);RM.tOpen=0;
 if(hold){RM.blocked=performance.now();RM.bx=RM.px;RM.by=RM.py}
 if(RM.trig){RM.trig.setAttribute('aria-expanded','false');RM.trig=null}
 if(!RM.el)return;
 RM.open=false;
 RM.el.classList.remove('on');
 RM.el.hidden=true;
}
function rmCloseLater(){clearTimeout(RM.tClose);RM.tClose=setTimeout(()=>rmClose(false),250)}
function rmBind(){
  document.querySelectorAll('#tabs button[data-k]').forEach(tr=>{
  if(tr._rm)return;tr._rm=1;
  tr.setAttribute('aria-haspopup','menu');
  tr.setAttribute('aria-expanded','false');
   /* pointermove, not pointerenter: a tab that slides in under a parked cursor fires
      enter/over but never move, so it cannot pop the menu open by itself */
   tr.addEventListener('pointermove',e=>{
    if(e.pointerType&&e.pointerType!=='mouse')return;
    clearTimeout(RM.tClose);
    if(RM.open&&RM.trig===tr)return;
    /* a stationary pointer whose surroundings slid away must not re-open the menu */
    if(RM.blocked&&performance.now()-RM.blocked<500)return;
    if(RM.blocked&&Math.abs(e.clientX-RM.bx)<3&&Math.abs(e.clientY-RM.by)<3)return;
    if(RM.tOpen)return;
    RM.tOpen=setTimeout(()=>{RM.tOpen=0;rmOpen(tr)},120);
   });
  tr.addEventListener('pointerleave',()=>{clearTimeout(RM.tOpen);RM.tOpen=0;rmCloseLater()});
  tr.addEventListener('focusout',e=>{if(RM.el&&RM.el.contains(e.relatedTarget))return;rmCloseLater()});
  tr.addEventListener('keydown',e=>{
   if(e.key==='Escape'){rmClose(true);return}
   if(e.key!=='ArrowDown'&&e.key!=='Enter'&&e.key!==' ')return;
   e.preventDefault();rmOpen(tr);
   const f=RM.el&&RM.el.querySelector('.rm-i');if(f)f.focus();
  });
 });
}
rmBind();
addEventListener('pointerdown',e=>{
 if(!RM.open)return;
 if(e.target.closest('#rangeMenu,#tabs'))return;
 rmClose(true);
},true);
addEventListener('keydown',e=>{
 if(e.key!=='Escape'||!RM.open)return;
 e.stopPropagation();rmClose(true);
},true);
addEventListener('wheel',()=>{if(RM.open)rmClose(false)},{passive:true});
addEventListener('resize',()=>{if(RM.open)rmClose(false)});
addEventListener('pointermove',()=>{if(RM.open&&drag&&drag.m>6)rmClose(true)});

/* ------------------------------------------------------------------ flying packs */
const tip=document.getElementById('tip');
addEventListener('pointermove',e=>{mX=e.clientX;mY=e.clientY;RM.px=e.clientX;RM.py=e.clientY;
 if(RM.blocked&&(Math.abs(e.clientX-RM.bx)>4||Math.abs(e.clientY-RM.by)>4))RM.blocked=0});
addEventListener('pointerdown',()=>{if(!sd)moved=0});
addEventListener('pointermove',()=>{if(drag&&drag.m>6)moved=1});
addEventListener('click',e=>{
 if(moved)return;
 if(e.target.closest('#rangeMenu'))return;
 const card=e.target.closest('.pc'),pack=e.target.closest('[data-pack]');
 const c=card?+card.dataset.cat:pack?+pack.dataset.pack:-1;
 if(c>=0)activateCat(c);
});
PK.forEach(p=>p.e.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();activateCat(p.i)}}));
const ez=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2,cl=v=>Math.max(0,Math.min(1,v)),mx=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,h:a.h+(b.h-a.h)*t,r:a.r+(b.r-a.r)*t,d:a.d+(b.d-a.d)*t});
const PACK_MS=1300;
function tgt(k,pos,H){
 const p=PK[k],box=p.art.box.split(' ').map(Number),hero=k===selCat;
 const pr={x:p.cx*W,y:.60*H,h:Math.min(.42*H,.30*W)*box[3]/450,r:0,d:0};
 const as=(p.b.naturalWidth/p.b.naturalHeight)||.85;
 const det={x:.55*W,y:.44*H,h:Math.min(.52*H,.32*W/as),r:0,d:1};
 const out={x:-.42*W,y:.46*H,h:det.h,r:-75,d:hero?1:0};
 const far={x:-.75*W,y:.50*H,h:det.h,r:-150,d:hero?1:0};
 if(pos<=3)return{x:pr.x+(3-pos)*W,y:pr.y,h:pr.h,r:(3-pos)*45,d:0};
 if(pos<=4)return hero?mx(pr,det,ez(pos-3)):mx(pr,out,ez(pos-3));
 return mx(hero?det:out,far,ez(cl(pos-4)));
}
let lastFly=0;
function fly(pos){
 revealProducts(pos);const H=innerHeight,now=performance.now(),inProd=Math.abs(pos-3)<.35;
 const dt=lastFly?Math.min(80,now-lastFly):16;lastFly=now;
 let nh=-1;
 if(inProd){for(const p of [...PK].reverse()){
   const r=p.a.getBoundingClientRect();
   if(mX>r.left&&mX<r.right&&mY>r.top&&mY<r.bottom){nh=p.i;break}
 }}
 hov=nh;document.body.style.cursor=nh>=0?'pointer':'';tip.style.opacity=0;
 PK.forEach(p=>{
  const t=tgt(p.i,pos,H);if(!p.s)p.s={...t};
  if(p.flight){
   const f=p.flight,progress=cl((now-f.start)/f.duration),
    u=reducedProducts.matches?1:progress*progress*(3-2*progress),v=1-u;
   Object.assign(p.s,mx(f.from,t,u));
   p.s.x=v*v*v*f.from.x+3*v*v*u*(f.from.x+.10*W)+3*v*u*u*(f.from.x-.04*W)+u*u*u*t.x;
   p.s.y=v*v*v*f.from.y+3*v*v*u*f.from.y+3*v*u*u*(t.y+.12*H)+u*u*u*t.y;
   p.s.r+=Math.sin(Math.PI*u)*10;
   if(progress>=1||reducedProducts.matches)p.flight=null;
  }else if(Math.abs(pos-3)>1.1){
   p.s={...t};
  }else{
   const ease=Math.min(1,.085*dt/16.7);
   for(const q of ['x','y','h','r','d'])p.s[q]+=(t[q]-p.s[q])*ease;
  }
  p.hv=(p.hv||0)+((p.i===nh?1:0)-(p.hv||0))*.075;
  const sway=reducedProducts.matches?0:p.hv;
  const dx=Math.sin(now/650+p.i)*4*sway,dy=Math.cos(now/750+p.i)*5*sway;
  const angle=p.s.r+Math.sin(now/850+p.i)*2*sway;
  p.e.style.transform=`translate3d(${p.s.x+dx}px,${p.s.y+dy}px,0) translate(-50%,-50%) rotate(${angle}deg) scale(${1+.075*p.hv})`;
  p.e.style.width=(p.s.h*box_(p).w/box_(p).h)+'px';p.e.style.height=p.s.h+'px';
  p.e.style.opacity=p.s.x>W*1.6||p.s.x<-W*.6?0:1;
  p.e.style.filter=`drop-shadow(0 ${8+5*p.hv}px ${12+6*p.hv}px #00000022)`;
  const interactive=inProd&&p.s.x>0&&p.s.x<W;
  p.e.style.pointerEvents=interactive?'auto':'none';p.e.tabIndex=interactive?0:-1;
  p.a.style.opacity=1-cl(p.s.d);p.b.style.opacity=cl(p.s.d);
 });
}
function box_(p){const b=p.art.box.split(' ').map(Number);return{w:b[2],h:b[3]}}

/* ------------------------------------------------------------------ engagement */
const engSection=document.getElementById('eng'),engCards=[...document.querySelectorAll('#engCards .eg')];
let engStep=0,engOn=false,engTimer=0;
function syncEng(){
 engCards.forEach(card=>{
  const vids=[...card.querySelectorAll('video')],vis=vids[engStep%vids.length];
  vids.forEach(v=>{const on=v===vis;v.classList.toggle('on',on);
   if(on&&engOn){const pr=v.play();if(pr&&pr.catch)pr.catch(()=>{})}else v.pause()});
  card.querySelector('h3').textContent=vis.dataset.title;
 });
}
setInterval(()=>{engStep++;syncEng()},8000);

/* ------------------------------------------------------------------ scroll loop */
const nb=[...document.querySelectorAll('nav button')],bar=document.getElementById('bar'),hint=document.getElementById('hint');
(function loop(){cur+=(tg-cur)*.08;if(Math.abs(tg-cur)<.1)cur=tg;
 tr.style.transform=`translate3d(${-off(cur)}px,0,0)`;homeFrame(Math.abs(off(cur)/W)<.55);

 const oc=off(cur);ps.forEach((p,i)=>{const o=(i*W-oc)/W;p.style.setProperty('--p',o.toFixed(3));p.classList.toggle('act',Math.abs(o)<.55)});
 const x=Math.round(off(cur)/W);nb.forEach(b=>{const d=b.dataset.i;if(d===undefined||d==='')return;b.classList.toggle('on',+d==0?x==0:x>0)});
 bar.style.width=(cur/max()*100)+'%';hint.style.opacity=x==0?1:0;hint.style.color=heroOn?'#da1e20':'#fff';
 const eon=engSection.classList.contains('act');
 if(eon!==engOn){engOn=eon;syncEng()}
 fly(off(cur)/W);requestAnimationFrame(loop)})();

/* ------------------------------------------------------------------ recipes overlay */
const SHORTS=[
 {id:'WqZfAPlieSA',t:'Fry, Air Fry or Bake? Enjoy Crispy Dawn Chicken Shots Your Way!'},{id:'lXbAabCoTOg',t:'Busy Day, Hungry Moments? Dawn Koftay to the Rescue!'},{id:'AW2NtwCl5NE',t:'Crunch More, Save More! | Dawn Chicken Nuggets Special Offer'},
 {id:'K1mkOuWb5wk',t:'Upgrade Your Burger Game with Dawn Chicken Burger Patties | Burger Ka Scene On!'},{id:'sFcjPdYkCjY',t:'Burger Ka Scene On Karo | Save Rs. 80–100 on Dawn Chicken Burger Patties!'},{id:'VBW15CTdRb4',t:'Burger Night, Made Extra Special | Delicious Burgers with Dawn Foods'},
 {id:'sWjboZ1kikA',t:'Make Busy Mornings Delicious | Quick & Crispy Breakfast with Dawn Foods'},{id:'tbI6IFhe3fM',t:'Crispy, Crunchy & Impossible to Resist | Dawn Chicken Shots'},{id:'c80VAasJoYM',t:'A Little Help, A Whole Lot of Delicious | Dawn Chicken Kofta'},
 {id:'Nf3_BWm-f-Q',t:'Koftay Ka Mood, Mehnat Ka Nahi? | Dawn Makes It Easy'},{id:'RO2rkBEfiQY',t:'Crispy Chicken Nuggets for a Happy Morning | Dawn Foods'},{id:'x5dBYNW-QkA',t:'One Shot After Another | Good Friends, Good Food | Dawn Foods'},
 {id:'tLUzW8rClIU',t:'Extra Crispy, Extra Cheesy, Extra Delicious | Dawn Foods'},{id:'-MaZqYeLRRA',t:'Every Plan Deserves a Delicious Bite | Dawn Foods'},{id:'fEDj3M0zT4I',t:'The Green Flag of Every Snack Time | Dawn Foods Nuggets'},
 {id:'pRyXc4cUbi4',t:'Back to School Made Real Good | Tasty Lunchbox Bites by Dawn Foods'},{id:'w1xiYXyLYYs',t:'Baarish ka mausam, family ka saath aur garam garam nuggets. Jab snack tayyar ho bina kisi hassle ke,'},{id:'BHxEOkN0fLk',t:'The Shami Kababs that bring everyone together. Add a little warmth, a lot of flavor, and make every'},
 {id:'JgcgBJt-vNw',t:'Warning: Extreme cheesiness ahead. Crunch through the golden coating and discover a rich, gooey cent'},{id:'n1A-ZqkJh9A',t:'The game is on. So are the cravings. Stack up your favorite burger and make every match moment even'},{id:'dlBls1FT5w8',t:'You look happier 😄Probably because Dawn Foods Chicken Nuggets are on the table. Golden, crispy bite'},
 {id:'evWkFPeGcX8',t:'Midnight cravings calling? 🍗 Hot, crispy chicken nuggets ready in minutes because late-night hunger'},{id:'rREtz0kG0iw',t:'He carried burdens we never saw so we could chase our dreams. Through every challenge, he was our st'},{id:'pOSwJah_C4k',t:'Match night with Dawn Foods? Made Real Good 🥟Good friends, loud reactions and snacks that keep the'},
 {id:'pmv7ZD4TkOM',t:'From playtime to nugget time, every summer moment made real good 🍗✨Crispy bites, happy vibes & snac'},{id:'U3WfsAAmRI4',t:'Dawat-e-Eid made real good✨ Snacking, sharing & celebrating made better with Dawnfoods. #DawnFoods'},{id:'o-1YFnATEOI',t:'Eid brings everyone together 🌙 Homes feel warmer, tables feel fuller, and every moment turns into a'},
 {id:'DbyM-d0Q-6c',t:'Mornings are hectic but lunch doesn’t have to be. ☀️Pack crispy hashbrowns and juicy nuggets from Da'},{id:'w5ozOO74rXo',t:'Crunch up your GupShup sessions with every bite. Dawn Foods Chicken Samosas & Spring Rolls Made Real'},{id:'F-_eT4-JhsM',t:'Exam stress getting real? 📚😓Take a quick break and grab something that actually hits the spot, Daw'},
 {id:'mIquS5JHk5M',t:'Happy Mothers Day'},{id:'EJWjq9bQaUE',t:'Your anytime crispy fix is here. Dawn Foods Hashbrowns made with premium potatoes and crispy perfect'},{id:'5nXzy8SXZT8',t:'A salute to the untiring hands behind every bite that brings us together, this International Labour'},
 {id:'U7YRKpP9jog',t:'Snack Like a Boss with Chicken Shots & Nuggets—crispy, juicy and packed with flavor. Crunch. Bite. R'},{id:'7d5vouFhtJ0',t:'Back to routine, but cravings don’t stop. Dawn Foods Chicken Nuggets—100% real chicken breast, golde'},{id:'Gl1bitYL9js',t:'Eid break is over, but the cravings aren’t. Dawn Foods Chicken Shots still taking shots, still crush'},
 {id:'TJ8Uk7c7iWY',t:'Dawn Foods Chicken Kofta: Convenient, easy to cook and melts in your mouth. Made with love, made re'},{id:'w3BHbPvPa94',t:'Eid ki ronaqain ho ya family ka fun time… 🌙✨Har dawat, har picnic, har pal full of flavor and love'},{id:'tQOwjq0bgaE',t:'Pakistan Resolution Day — 23rd March: A Nation That Chose to Rise, A Spirit That Inspires Generation'},
 {id:'ZJbsHLvEk0U',t:'Eid dawat ready mintoun mein… 🌙 Mehman-nawazi ho effortless aur har bite ho full of flavor and Made'},{id:'Dp4hd-HiSjc',t:'From festive feasts to sweet family treats, every moment tastes better when shared together. 🌙Celeb'},{id:'ChwmHUAlO60',t:'From festive feasts to sweet family treats, every moment tastes better when shared together. 🌙Celeb'},
 {id:'TwPuoJlzt6k',t:'Roll it. Bite it. Love it.Dawn Foods Seekh Kabab in a Doughstory Paratha.The Best Paratha Roll Combo'},{id:'3hkKaywzGXo',t:'Dawn Foods makes Ramadan Made Real Good.'},{id:'FI_rNUl_uDc',t:'Enjoy Zaiqa-e-Ramadan, made real good and real good bachat on Dawn Foods products.'}
];
const rcEl=document.getElementById('recipes'),rcGrid=document.getElementById('rcGrid');
function recipesOn(){const e=document.getElementById('recipes');return !!e&&!e.hidden}
function setRecipes(open){
 if(!rcEl)return;
 rcEl.hidden=!open;
 rcEl.setAttribute('aria-hidden',open?'false':'true');
 document.documentElement.classList.toggle('recipes-open',open);
 if(open){
  if(typeof rmClose==='function')rmClose(true);
  if(searchOpen&&typeof setSearch==='function')setSearch(false);
  const b=rcEl.querySelector('.rc-body');if(b)b.scrollTop=0;
  const c=document.getElementById('rcClose');if(c)c.focus();
 }
}
if(rcGrid){
 const frag=document.createDocumentFragment();
 SHORTS.forEach(s=>{
  const a=document.createElement('a');a.className='rc';
  a.href='https://www.youtube.com/shorts/'+s.id;a.target='_blank';a.rel='noopener';
  const th=document.createElement('span');th.className='rc-thumb';
  const img=document.createElement('img');img.src='assets/images/shorts/'+s.id+'.jpg';img.alt='';img.loading='lazy';
  const pl=document.createElement('i');pl.setAttribute('aria-hidden','true');
  th.appendChild(img);th.appendChild(pl);
  const t=document.createElement('span');t.className='rc-t';t.textContent=s.t;
  a.appendChild(th);a.appendChild(t);frag.appendChild(a);
 });
 rcGrid.appendChild(frag);
}
document.querySelectorAll('[data-recipes]').forEach(b=>{b.onclick=e=>{e.preventDefault();setRecipes(!recipesOn())}});
const rcCloseBtn=document.getElementById('rcClose');
if(rcCloseBtn)rcCloseBtn.onclick=()=>setRecipes(false);

/* deep-link helpers (used for visual QA) */
const qp=new URLSearchParams(location.search);
if(qp.has('p')){const i=Math.max(0,Math.min(n-1,+qp.get('p')));cur=tg=sc(i);
 PK.forEach(p=>{p.s={...tgt(p.i,off(cur)/W,innerHeight)}});
}
if(qp.has('cat')){const k=P.findIndex(z=>z.c===+qp.get('cat'));if(k>=0)pick(k)}
else if(qp.has('prod')){const k=+qp.get('prod');if(P[k])pick(k)}
