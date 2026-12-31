'use strict';
const chapters=JSON.parse(document.getElementById('chapter-data').textContent);
const article=document.getElementById('article'),toc=document.getElementById('page-toc');
const searchDialog=document.getElementById('search-dialog'),search=document.getElementById('doc-search'),results=document.getElementById('search-results');
const imageDialog=document.getElementById('image-dialog');
const plain=html=>{const t=document.createElement('template');t.innerHTML=html;return t.content.textContent.replace(/\s+/g,' ').trim()};
const index=chapters.map(c=>({...c,text:plain(c.content)}));
let updateToc=()=>{},releaseToc=()=>{},tocFrame=0,routeVersion=0;
function scheduleToc(){if(!tocFrame)tocFrame=requestAnimationFrame(()=>{tocFrame=0;updateToc()})}
window.addEventListener('scroll',scheduleToc,{passive:true});
window.addEventListener('resize',scheduleToc);
for(const event of ['wheel','touchstart','pointerdown'])window.addEventListener(event,()=>releaseToc(),{passive:true});
window.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(e.key)&&!e.target.closest('input,textarea,select,[contenteditable]'))releaseToc()});
const articleResize=new ResizeObserver(scheduleToc);articleResize.observe(article);
function route(){
 const version=++routeVersion;
 const id=location.hash.slice(1).split('/')[0]||'introduction';
 const i=Math.max(0,chapters.findIndex(c=>c.id===id));const c=chapters[i];
 const intro=c.id==='introduction';
 article.innerHTML=(intro?'':`<header class="chapter-heading"><p class="eyebrow">${c.group}</p><h1>${c.title}</h1><p class="reading-meta">${c.id==='catalog'?'Settings reference':Math.max(2,Math.ceil(plain(c.content).split(' ').length/220))+' min read'} · MORSIQ for Shopify</p></header>`)+c.content;
 article.querySelectorAll('figure img').forEach(img=>{
  const button=document.createElement('button');button.type='button';button.className='figure-open';button.setAttribute('aria-label',`Enlarge image: ${img.alt}`);
  img.before(button);button.append(img);const hint=document.createElement('span');hint.className='expand-hint';hint.textContent='Click to view full size ↗';button.append(hint);
  button.addEventListener('click',()=>{const large=imageDialog.querySelector('img');large.src=img.src;large.alt=img.alt;imageDialog.querySelector('p').textContent=img.closest('figure').querySelector('figcaption')?.textContent||img.alt;imageDialog.showModal()});
 });
 toc.replaceChildren();let headings=[...article.querySelectorAll('h2')];
 const tocLabel=document.querySelector('.page-rail>.eyebrow');toc.hidden=headings.length===0;tocLabel.hidden=headings.length===0;
 let lockedHeading=null;releaseToc=()=>{lockedHeading=null;scheduleToc()};
 const markHeading=h=>toc.querySelectorAll('a').forEach(a=>{if(a.hash==='#'+c.id+'/'+h?.id)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')});
 updateToc=()=>{
  if(!headings.length)return;
  if(lockedHeading){markHeading(lockedHeading);return;}
  let active=headings[0];
  const readingLine=Math.min(140,innerHeight*.25);
  for(const h of headings){if(h.getBoundingClientRect().top<=readingLine)active=h;else break}
  if(window.scrollY>0&&Math.ceil(window.scrollY+innerHeight)>=document.documentElement.scrollHeight-2)active=headings[headings.length-1];
  markHeading(active);
 };
 async function jumpToHeading(h,smooth){
  lockedHeading=h;markHeading(h);
  const preceding=[...article.querySelectorAll('img')].filter(img=>Boolean(img.compareDocumentPosition(h)&Node.DOCUMENT_POSITION_FOLLOWING));
  preceding.forEach(img=>img.loading='eager');
  await Promise.all(preceding.map(img=>img.decode().catch(()=>null)));
  if(version!==routeVersion)return;
  h.scrollIntoView({behavior:smooth&&!matchMedia('(prefers-reduced-motion: reduce)').matches?'smooth':'instant',block:'start'});
  scheduleToc();
 }
 headings.forEach((h,n)=>{h.id=h.id||`${c.id}-section-${n}`;const a=document.createElement('a');a.href='#'+c.id+'/'+h.id;a.textContent=h.textContent;a.addEventListener('click',e=>{e.preventDefault();history.replaceState(null,'','#'+c.id+'/'+h.id);jumpToHeading(h,true)});toc.append(a)});
 article.querySelectorAll('details').forEach(d=>{if(d.querySelector('table'))d.classList.add('setting-details')});
 const pagination=document.createElement('nav');pagination.className='chapter-pagination';pagination.setAttribute('aria-label','Chapter navigation');
 if(i>0){const a=document.createElement('a');a.href='#'+chapters[i-1].id;a.textContent='← '+chapters[i-1].title;pagination.append(a)}
 if(i<chapters.length-1){const a=document.createElement('a');a.href='#'+chapters[i+1].id;a.textContent=chapters[i+1].title+' →';pagination.append(a)}article.append(pagination);
 document.querySelectorAll('[data-chapter]').forEach(a=>{a.removeAttribute('aria-current');if(a.dataset.chapter===c.id){a.setAttribute('aria-current','page');a.closest('details').open=true}});
 document.title=c.title+' · MORSIQ Shopify documentation';document.querySelector('.sidebar').classList.remove('menu-open');document.querySelector('.mobile-menu').setAttribute('aria-expanded','false');
 const target=location.hash.slice(1).split('/')[1],heading=target&&headings.find(h=>h.id===target);if(heading)jumpToHeading(heading,false);else{window.scrollTo(0,0);scheduleToc()}
}
function highlight(text,q){const fragment=document.createDocumentFragment();if(!q){fragment.append(text);return fragment}let start=0;let at=text.toLowerCase().indexOf(q.toLowerCase());while(at!==-1){fragment.append(text.slice(start,at));const m=document.createElement('mark');m.textContent=text.slice(at,at+q.length);fragment.append(m);start=at+q.length;at=text.toLowerCase().indexOf(q.toLowerCase(),start)}fragment.append(text.slice(start));return fragment}
function find(){const q=search.value.trim();results.replaceChildren();const words=q.toLowerCase().split(/\s+/).filter(Boolean);let found=words.length?index.filter(c=>words.every(w=>(c.title+' '+c.text).toLowerCase().includes(w))):index.slice(0,5);document.querySelector('.search-count').textContent=words.length?`${found.length} ${found.length===1?'chapter':'chapters'} found`:'Popular places to start';found.forEach(c=>{const a=document.createElement('a');a.className='search-result';a.href='#'+c.id;const strong=document.createElement('strong');strong.append(highlight(c.title,q));a.append(strong);let at=c.text.toLowerCase().indexOf(words[0]||'');let excerpt=c.text.slice(Math.max(0,at-65),Math.max(0,at-65)+190);const p=document.createElement('p');p.append(highlight((at>65?'…':'')+excerpt+'…',q));a.append(p);a.addEventListener('click',()=>{searchDialog.close();if(location.hash==='#'+c.id)route();requestAnimationFrame(()=>article.focus({preventScroll:true}))});results.append(a)});if(!found.length){const p=document.createElement('p');p.className='search-hint';p.textContent='No matching chapter. Try a shorter term such as “video”, “price” or “heading”.';results.append(p)}}
function openSearch(){searchDialog.showModal();find();search.focus()}
document.querySelector('[data-search-open]').addEventListener('click',openSearch);search.addEventListener('input',find);search.addEventListener('keydown',e=>{if(e.key==='ArrowDown'){e.preventDefault();results.querySelector('a')?.focus()}if(e.key==='Enter'){e.preventDefault();results.querySelector('a')?.click()}});
document.querySelector('[data-dialog-close]').addEventListener('click',()=>searchDialog.close());document.querySelector('[data-image-close]').addEventListener('click',()=>imageDialog.close());
for(const dialog of [searchDialog,imageDialog])dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}});
document.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();if(!searchDialog.open)openSearch()}});
document.querySelector('.mobile-menu').addEventListener('click',e=>{const open=document.querySelector('.sidebar').classList.toggle('menu-open');e.currentTarget.setAttribute('aria-expanded',String(open))});
window.addEventListener('hashchange',route);route();
