'use strict';
const $ = id=>document.getElementById(id);
const paths={
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  full:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
  close:'M5 5l14 14M5 19 19 5',prev:'M14.5 5l-7 7 7 7',next:'M9.5 5l7 7-7 7',
  left:'M20 12H4m7-7-7 7 7 7',right:'M4 12h16m-7-7 7 7-7 7',
  play:'M6 4Q6 2 8 3L21 11Q22 12 21 13L8 21Q6 22 6 20Z',
  pause:'M5 5q0-1 1-1h3q1 0 1 1v14q0 1-1 1H6q-1 0-1-1zM14 5q0-1 1-1h3q1 0 1 1v14q0 1-1 1h-3q-1 0-1-1z',
  mute:'M2 9h4l6-5v16l-6-5H2zM16 10l5 5m0-5-5 5',
  sound:'M2 9h4l6-5v16l-6-5H2zM15 9q3 3 0 6m3-9q6 6 0 12',
  pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  link:'M10 14a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2M14 10a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2-2',
};
const icon = name=>`<svg viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-width="${['pause','play'].includes(name)?0:1.9}" stroke-linejoin="round" stroke-linecap="round" fill="${['pause','play'].includes(name)?'currentColor':'none'}"><path d="${paths[name]}"/></svg>`;
const safe = str=>String(str??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function label(el,sym,title){
  el.innerHTML=icon(sym); el.title=title; el.setAttribute('aria-label',title);
}
function btn(id,sym,title,cls='icon'){
  return `<button class="${cls}" id="${id}" aria-label="${title}" title="${title}">${icon(sym)}</button>`;
}
document.querySelectorAll('[data-icon]').forEach(b=>{
  b.insertAdjacentHTML('afterbegin',icon(b.dataset.icon)); if(b.title)b.setAttribute('aria-label',b.title);
});
let timer;
function toast(s){$('toast').hidden=false;$('toast').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,3700)}
function badge(c){
  const initial=Array.from(c.name.trim())[0]||'';
  return `<span class="badge" aria-hidden="true"><i>${safe(initial.toUpperCase())}</i></span>`;
}

// Keep only one small preview per category, in memory for the current page.
function firstFrame(src){
  return new Promise(resolve=>{
    const video=document.createElement('video');
    video.muted=true;
    video.playsInline=true;
    video.preload='auto';
    const timeout=setTimeout(()=>finish(''),9000);
    function finish(frame){
      clearTimeout(timeout);
      video.onerror=video.onloadeddata=video.onseeked=null;
      video.removeAttribute('src');
      video.load();
      resolve(frame);
    }
    function capture(){
      const canvas=document.createElement('canvas');
      const scale=Math.min(1,640/Math.max(video.videoWidth,video.videoHeight));
      canvas.width=Math.max(1,Math.round(video.videoWidth*scale));
      canvas.height=Math.max(1,Math.round(video.videoHeight*scale));
      try{
        canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height);
        finish(canvas.toDataURL('image/jpeg',.85));
      }catch{finish('')}
    }
    video.onerror=()=>finish('');
    video.onloadeddata=()=>{
      if(!(video.duration>.1))return capture();
      video.onseeked=capture;
      video.currentTime=.08;
    };
    video.src=src;
  });
}
async function getPreview(c){
  const first=c.items[0];
  const choices=[c.thumbnail,first?.kind==='video'?first.poster:first?.src];
  for(const src of new Set(choices.filter(Boolean))){
    const image=new Image();
    image.src=src;
    try{await image.decode();return src}catch{}
  }
  return first?.kind==='video'?firstFrame(first.src):'';
}
async function displayPreview(root,c){
  c.preview??=getPreview(c);
  const src=await c.preview;
  if(!src||!root.isConnected)return;
  const circle=root.querySelector('.badge i');
  const background=root.querySelector('.scene .media');
  if(background){background.onerror=()=>background.remove();background.src=src}
  if(circle){
    const img=new Image();
    img.alt='';
    img.onerror=()=>img.remove();
    img.src=src;
    circle.append(img);
  }
}
const previewObserver=new IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries){
    if(!isIntersecting)continue;
    previewObserver.unobserve(target);
    displayPreview(target,catalog[+target.dataset.index]);
  }
},{rootMargin:'160px'});
function validLink(str){try{let u=new URL(str);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:''}catch{return ''}}
const catalog=[];
let sequence=[],groups=[];
let page='',cat=0,pos=0,muted=true,paused=false,holding=false,clock=0,last=0,raf,epoch=0,ready=false,movie=null,bar;
const wrap=(i,n)=>(i%n+n)%n;
const textValue=v=>typeof v==='string'?v.trim():'';
const hex=(v,fallback)=>/^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v)?v:fallback;

// Resolve all media relative to index.html, including on subdirectory deployments.
function mediaPath(value){
  const path=textValue(value);
  if(!path)return '';
  const base=new URL('./assets/',document.baseURI);
  const url=new URL(path,document.baseURI);
  if(!/^(?:\.\/)?assets\//.test(path)||!url.href.startsWith(base.href)){
    throw new Error('Lokasi media tidak valid: '+path);
  }
  return path;
}

function optionalImage(path){
  try{return mediaPath(path)}catch{return ''}
}
function parseStory(entry,defaults){
  if(!entry||typeof entry!=='object')return null;
  const options={...defaults,...entry};
  const src=mediaPath(entry.src);
  const video=!!src&&(entry.type==='video'||/\.(mp4|webm)$/i.test(src));
  if(src&&!video&&!/\.(jpe?g|png|webp)$/i.test(src))throw Error('Format tidak didukung: '+src);
  const title=textValue(entry.title),desc=textValue(entry.description),caption=textValue(entry.caption);
  if(!src&&!title&&!desc&&!caption&&!validLink(entry.url))return null;
  const seconds=Number(entry.duration??(video?null:defaults.duration));
  return {
    id:textValue(entry.id),src,title,desc,caption,kind:video?'video':src?'photo':'text',
    poster:optionalImage(entry.thumbnail)||optionalImage(entry.poster),url:validLink(entry.url),
    seconds:Number.isFinite(seconds)&&seconds>0?seconds:video?null:10,
    at:['top','middle','bottom'].includes(options.position)?options.position:'bottom',
    align:['left','center','right'].includes(options.align)?options.align:'left',
    bg:hex(options.background,'#262433'),color:hex(options.color,'#ffffff'),
    fit:options.fit==='contain'?'contain':'cover',shade:options.shade!==false,pin:entry.pin===true
  };
}

// "after" is 1-based across all main categories. Insertions never change that count.
function buildSequence(categories,placements){
  const playable=categories.filter(c=>c.items.length);
  const main=playable.filter(c=>!c.isAds);
  // The existing standalone Unpaid Ads viewer also works without a main series.
  if(!main.length)return playable;

  const byId=new Map();
  for(const category of playable){
    if(!category.isAds)continue;
    for(const ad of category.items){
      if(ad.id&&!byId.has(ad.id))byId.set(ad.id,ad);
    }
  }
  const slots=new Map();
  for(const placement of Array.isArray(placements)?placements:[]){
    const after=placement?.after;
    const ad=byId.get(textValue(placement?.adId));
    if(!Number.isSafeInteger(after)||after<1||!ad)continue;
    if(!slots.has(after))slots.set(after,new Set());
    slots.get(after).add(ad);
  }
  if(!slots.size)return main;

  let number=0;
  return main.map(category=>{
    const items=[];
    for(const story of category.items){
      items.push(story);
      const ads=slots.get(++number);
      if(ads)for(const ad of ads)items.push(ad);
    }
    return {...category,items};
  });
}

async function start(){
  const notice=$('notice');
  try{
    const response=await fetch('./data/stories.json',{cache:'no-cache'});
    if(!response.ok)throw Error('stories.json HTTP '+response.status);
    const {categories,defaults={},adPlacements=[]}=await response.json();
    if(!Array.isArray(categories))throw Error('Daftar kategori tidak valid.');
    for(const c of categories){
      if(!textValue(c?.name)||!Array.isArray(c.stories))continue;
      const items=[];
      for(const entry of c.stories){
        try{
          const s=parseStory(entry,defaults);
          if(s)items.push(s);
        }catch(error){console.warn(c.name,error)}
      }
      const isAds=c.name.trim().toLowerCase()==='unpaid ads';
      const category={name:c.name,index:catalog.length,thumbnail:optionalImage(c.thumbnail),items,isAds};
      if(isAds)for(const ad of items)ad.adCategory=category.index;
      catalog.push(category);
    }
    sequence=buildSequence(catalog,adPlacements);
    groups=sequence;
    if(!catalog.length){notice.textContent='Belum ada Story yang tersedia.';return}
    if(!groups.length){notice.hidden=true;return collection()}
    for(const id of ['brand','library','expand'])$(id).disabled=false;
    notice.hidden=true;
    show();
  }catch(error){
    console.error(error);
    notice.hidden=false;
    notice.textContent=location.protocol==='file:'?'Buka TongTech Awards 2026 melalui server HTTP atau HTTPS.':'Story tidak dapat dimuat. Silakan muat ulang halaman.';
  }
}

function scene(s){
  const video=s.kind==='video';
  return `<div class="scene ${s.at}" style="background:${s.bg}">
    ${!s.src?'':video?'<video class="media" muted playsinline preload="auto"></video>':'<img class="media" alt="" decoding="async">'}
    ${s.src&&s.shade&&(s.title||s.desc||s.caption)?'<div class="shade"></div>':''}</div>`;
}
function copy(s){
  return `<div class="copy ${s.at}" style="text-align:${s.align};color:${s.color}">
  ${s.caption?`<div class="caption" style="justify-content:${s.align==='left'?'start':s.align==='right'?'end':'center'}">${s.pin?icon('pin'):''}${safe(s.caption)}</div>`:''}
  ${s.title?`<h1>${safe(s.title)}</h1>`:''}${s.desc?`<p>${safe(s.desc)}</p>`:''}
  ${validLink(s.url)?`<a href="${safe(validLink(s.url))}" target="_blank" rel="noopener noreferrer">${icon('link')} Kunjungi situs</a>`:''}</div>`;
}
function fitText(root){
  const box=root.querySelector('.copy');if(!box||!box.offsetWidth)return;
  box.querySelectorAll('h1,p,.caption').forEach(el=>el.style.fontSize='');
  const max=root.clientHeight*(box.classList.contains('middle') ? .68 : .75);
  for(let factor=.95;box.offsetHeight>max&&factor>.25;factor-=.05){
    box.querySelectorAll('h1,p,.caption').forEach(el=>el.style.fontSize=factor*(el.tagName==='H1'?11.7:el.tagName==='P'?4.2:3.6)+'cqw');
  }
}
function loadScene(root,s){
  const media=root.querySelector('.media');
  if(media){
    media.style.objectFit=s.fit;
    if(media.tagName==='VIDEO'&&s.poster)media.poster=s.poster;
    media.src=s.src;
  }
  fitText(root);
}
function tile(c,cls='tile'){
  const count=c.items.length;
  const info=count?count+' Story':'Belum ada Story';
  return `<button class="${cls}" data-index="${c.index}" aria-label="${safe(c.name)} ${info}" ${count?'':'disabled'}>
    <span class="scene" style="background:${c.items[0]?.bg||'#262433'}"><img class="media" alt="" decoding="async"></span>
    <span class="summary">${badge(c)}<strong>${safe(c.name)}</strong><small>${info}</small></span></button>`;
}
function linkTiles(root){
  root.querySelectorAll('[data-index]').forEach(b=>{
    const c=catalog[+b.dataset.index];
    previewObserver.observe(b);
    if(c.items.length)b.onclick=()=>{
      const index=sequence.findIndex(group=>group.index===c.index);
      // Opening the ad category directly is separate from inline playback.
      groups=index<0?[c]:sequence;
      show(Math.max(index,0),0,+(b.dataset.dir||1));
    };
  });
}
function switchPage(next){
  cancelAnimationFrame(raf);
  epoch++;
  previewObserver.disconnect();
  holding=false;
  if(movie){movie.pause();movie.removeAttribute('src');movie.load();movie=null}
  $('track').replaceChildren();
  $('collection').replaceChildren();
  $('end').replaceChildren();
  $('end').hidden=next!=='end';
  $('expand').hidden=next==='end'||!groups.length;
  page=next;
  $('viewer').hidden=next!=='viewer';
  $('collection').hidden=next!=='collection';
  if(next!=='viewer')exitFocus();
  window.scrollTo(0,0);
}
function collection(){
  switchPage('collection');
  groups=sequence;
  const root=$('collection');
  root.innerHTML='<div class="pagehead"><h1>Koleksi Story</h1></div><div class="tiles">'+catalog.map(c=>tile(c)).join('')+'</div>';
  linkTiles(root);
}
function finishSequence(){
  const lastCategory=groups[cat];
  switchPage('end');
  const end=$('end');
  end.innerHTML=`<section class="frame finished" aria-labelledby="finished-title">
    <div class="scene"><img class="media" alt=""></div>
    <img class="endMark" src="assets/mark.svg" alt=TongTech Awards 2026">
    <h1 id="finished-title">Semua Story selesai</h1>
    <button id="replay">Mulai dari Awal</button>
    <button id="home">Kembali ke Beranda</button>
  </section>`;
  displayPreview(end,lastCategory);
  $('replay').onclick=()=>{groups=sequence;show(0,0,1)};
  $('home').onclick=collection;
  $('replay').focus({preventScroll:true});
}
function show(i=0,j=0,direction=0){
  const list=groups,n=list.length;
  if(!n)return collection();
  if(i>=n)return finishSequence();
  const changingGroup=page==='viewer'&&cat!==i;
  switchPage('viewer');cat=i;const c=list[cat];pos=Math.min(j,c.items.length-1);
  const s=c.items[pos],track=$('track'),ticket=epoch;
  const adCategory=catalog[s.adCategory];
  const labelText=adCategory?'UNPAID AD':c.name;
  const side=(dir,d)=>{
    const idx=wrap(cat+dir*d,n);
    return tile(list[idx],'side'+(d===2?' far':'')).replace('<button',`<button data-dir="${dir}" style="--dir:${dir}"`);
  };
  const count=list.reduce((a,b)=>a+b.items.length,0);
  track.style.setProperty('--motion',direction);
  const neighbors=n>=5?side(-1,2)+side(1,2):n===4?side(cat<2?1:-1,2):'';
  track.innerHTML=`${neighbors}${n>=3?side(-1,1)+side(1,1):n===2?side(cat===0?1:-1,1):''}
    ${count>1?btn('prev','prev','Story sebelumnya','step')+btn('next','next','Story berikutnya','step'):''}
    <article class="frame" id="mainFrame" aria-label="${safe(labelText)} · Story ${pos+1}">
      ${scene(s)}<div class="surface"></div>${copy(s)}
      <div class="progress">${c.items.map((_,k)=>`<span><i style="transform:scaleX(${k<pos?1:0})"></i></span>`).join('')}</div>
      <div class="storyBar"><button class="meta" title="Koleksi Story">${badge(adCategory||c)}<strong class="${adCategory?'adLabel':''}">${safe(labelText)}</strong><small>${pos+1}/${c.items.length}</small></button>
        ${s.kind==='video'?btn('sound','mute','Aktifkan suara'):''}${btn('pause','pause','Jeda')}${btn('close','close','Tutup viewer')}
      </div></article>`;
  const frame=$('mainFrame');
  if(direction)frame.classList.add('enter');
  if(changingGroup)track.querySelectorAll('.side').forEach(el=>el.classList.add('enter'));
  linkTiles(track);
  displayPreview(frame.querySelector('.meta'),adCategory||c);
  bar=frame.querySelectorAll('.progress i')[pos];
  if(count>1){
    $('prev').style.setProperty('--dir',-1);$('next').style.setProperty('--dir',1);
    $('prev').disabled=!cat&&!pos;
    $('prev').onclick=()=>move(-1);$('next').onclick=()=>move(1);
  }
  $('close').onclick=collection;frame.querySelector('.meta').onclick=collection;
  $('pause').onclick=toggle;
  const link=frame.querySelector('a');if(link)link.onclick=()=>{if(!paused)toggle()};
  let duration=(s.seconds||10)*1000;
  const media=frame.querySelector('.media');
  paused=false;ready=!media;clock=0;
  function loaded(){if(epoch!==ticket)return;ready=true;last=performance.now()}
  if(media){
    media.onerror=()=>{if(epoch!==ticket)return;frame.insertAdjacentHTML('beforeend','<div class="message">Media tidak dapat dimuat</div>');media.hidden=true;movie=null;if($('sound'))$('sound').hidden=true;loaded()};
    if(s.kind==='video'){
      movie=media;
      movie.loop=false;
      movie.muted=muted;
      movie.onplaying=loaded;
      movie.onwaiting=()=>{if(epoch===ticket)ready=false};
      movie.onloadedmetadata=()=>{
        if(!Number.isFinite(media.duration)||media.duration<=0)return;
        if(!s.seconds)duration=media.duration*1000;
        media.loop=duration>media.duration*1000;
      };
      movie.onended=()=>{
        if(epoch!==ticket)return;
        move(1);
      };
      movie.oncanplay=()=>{if(epoch===ticket&&!paused&&!holding&&!document.hidden&&movie?.paused)playVideo()};
      $('sound').onclick=()=>{muted=!muted;movie.muted=muted;muteLabel()};muteLabel();
    }else media.onload=loaded;
  }
  loadScene(frame,s);
  gesture(frame.querySelector('.surface'));

  last=performance.now();
  function tick(now){
    if(ticket!==epoch)return;
    if(ready&&!paused&&!holding&&!document.hidden&&(!movie||!movie.paused)){
      if(movie&&!movie.loop)clock=movie.currentTime*1000;
      else clock+=Math.max(0,now-last);
    }
    last=now;
    bar.style.transform='scaleX('+Math.min(1,clock/duration)+')';
    if(clock>=duration)return move(1);
    raf=requestAnimationFrame(tick);
  }
  raf=requestAnimationFrame(tick);
}
function muteLabel(){label($('sound'),muted?'mute':'sound',muted?'Aktifkan suara':'Bisukan')}
function playVideo(){
  const v=movie;if(!v)return;
  v.play().catch(e=>{
    if(movie!==v||e.name==='AbortError'||v.error)return;
    if(!v.muted){muted=true;v.muted=true;muteLabel();playVideo()}
    else if(!paused){toggle();toast('Tekan putar untuk memulai video')}
  })
}
function sync(){
  last=performance.now();
  if(!movie)return;
  if(holding||paused||document.hidden)movie.pause();else playVideo();
}
function toggle(){paused=!paused;label($('pause'),paused?'play':'pause',paused?'Putar':'Jeda');sync()}
function move(dir){
  const list=groups;
  let i=cat,j=pos+dir;
  if(j<0){
    if(i===0){sync();return}
    i--;j=list[i].items.length-1;
  }
  else if(j>=list[cat].items.length){i++;j=0}
  show(i,j,dir);
}
function gesture(el){
  let start;
  el.oncontextmenu=e=>e.preventDefault();
  el.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    el.setPointerCapture(e.pointerId);start={x:e.clientX,y:e.clientY,t:performance.now()};holding=true;sync();
  };
  el.onpointerup=e=>{
    if(!start||!e.isPrimary)return;
    const {x,y,t}=start,dx=e.clientX-x,dy=e.clientY-y;start=null;holding=false;
    if(Math.abs(dx)>36&&Math.abs(dx)>Math.abs(dy))return move(dx<0?1:-1);
    if(dy>85)return collection();
    if(performance.now()-t<300&&Math.hypot(dx,dy)<16){
      const box=el.getBoundingClientRect(),ratio=(x-box.left)/box.width;
      if(ratio<.36||ratio>.64)return move(ratio>.64?1:-1);
      return toggle();
    }
    sync();
  };
  el.onlostpointercapture=el.onpointercancel=()=>{if(start){start=null;holding=false;sync()}};
}
function exitFocus(){
  document.body.classList.remove('focus');
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
}
$('expand').onclick=()=>{
  if(page!=='viewer')show(0,0)
  if(page!=='viewer')return;
  document.body.classList.add('focus');
  document.documentElement.requestFullscreen?.().catch(()=>{});
};
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)document.body.classList.remove('focus')});
$('brand').onclick=$('library').onclick=collection;
document.addEventListener('visibilitychange',()=>{if(page==='viewer')sync()});
document.addEventListener('keydown',e=>{
  if(page==='end'&&e.key==='Escape')return collection();
  if(page!=='viewer'||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.key==='ArrowRight')move(1);
  else if(e.key==='ArrowLeft')move(-1);
  else if(e.code==='Space'){e.preventDefault();if(!e.repeat)toggle()}
  else if(e.key==='Escape'){if(document.body.classList.contains('focus'))exitFocus();else collection()}
  else if(e.key.toLowerCase()==='m'&&movie)$('sound').click();
});
document.fonts.ready.then(()=>document.querySelectorAll('.frame').forEach(fitText));

start();
