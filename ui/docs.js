'use strict';
const chapters=JSON.parse(document.getElementById('chapter-data').textContent);
const article=document.getElementById('article'),toc=document.getElementById('page-toc');
const searchDialog=document.getElementById('search-dialog'),search=document.getElementById('doc-search'),results=document.getElementById('search-results');
const imageDialog=document.getElementById('image-dialog');
const plain=html=>{const t=document.createElement('template');t.innerHTML=html;return t.content.textContent.replace(/\s+/g,' ').trim()};
const index=chapters.map(c=>({...c,text:plain(c.content)}));
let tocObserver;
function route(){
 tocObserver?.disconnect();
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
 headings.forEach((h,n)=>{h.id=h.id||`${c.id}-section-${n}`;const a=document.createElement('a');a.href='#'+c.id+'/'+h.id;a.textContent=h.textContent;a.addEventListener('click',e=>{e.preventDefault();history.replaceState(null,'','#'+c.id+'/'+h.id);h.scrollIntoView({behavior:'smooth',block:'start'})});toc.append(a)});
 tocObserver=new IntersectionObserver(entries=>{const visible=entries.filter(e=>e.isIntersecting).sort((a,b)=>a.boundingClientRect.top-b.boundingClientRect.top);if(!visible.length)return;toc.querySelectorAll('a').forEach(a=>{if(a.hash.endsWith('/'+visible[0].target.id))a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')})},{rootMargin:'-5% 0px -60% 0px',threshold:0});headings.forEach(h=>tocObserver.observe(h));
 article.querySelectorAll('details').forEach(d=>{if(d.querySelector('table'))d.classList.add('setting-details')});
 const pagination=document.createElement('nav');pagination.className='chapter-pagination';pagination.setAttribute('aria-label','Chapter navigation');
 if(i>0){const a=document.createElement('a');a.href='#'+chapters[i-1].id;a.textContent='← '+chapters[i-1].title;pagination.append(a)}
 if(i<chapters.length-1){const a=document.createElement('a');a.href='#'+chapters[i+1].id;a.textContent=chapters[i+1].title+' →';pagination.append(a)}article.append(pagination);
 document.querySelectorAll('[data-chapter]').forEach(a=>{a.removeAttribute('aria-current');if(a.dataset.chapter===c.id){a.setAttribute('aria-current','page');a.closest('details').open=true}});
 document.title=c.title+' · MORSIQ Shopify documentation';document.querySelector('.sidebar').classList.remove('menu-open');document.querySelector('.mobile-menu').setAttribute('aria-expanded','false');
 const target=location.hash.slice(1).split('/')[1];if(target)document.getElementById(target)?.scrollIntoView();else window.scrollTo(0,0);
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
