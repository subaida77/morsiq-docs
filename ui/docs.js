'use strict';
function prepareContent(c){
 const t=document.createElement('template');t.innerHTML=c.content;
 t.content.querySelectorAll('h2').forEach((h,n)=>h.id=h.id||`${c.id}-section-${n}`);
 t.content.querySelectorAll('h3').forEach((h,n)=>h.id=h.id||`${c.id}-topic-${n}`);
 t.content.querySelectorAll('details').forEach((d,n)=>d.id=d.id||`${c.id}-panel-${n}`);
 t.content.querySelectorAll('tbody tr').forEach((row,n)=>row.id=row.id||`${c.id}-setting-${n}`);
 return t.innerHTML;
}
const chapters=JSON.parse(document.getElementById('chapter-data').textContent).map(c=>({...c,content:prepareContent(c)}));
const article=document.getElementById('article'),toc=document.getElementById('page-toc');
const searchDialog=document.getElementById('search-dialog'),search=document.getElementById('doc-search'),results=document.getElementById('search-results');
const imageDialog=document.getElementById('image-dialog'),imageViewport=imageDialog.querySelector('.image-viewport'),largeImage=imageDialog.querySelector('img');
function plain(node){
 if(typeof node==='string'){const t=document.createElement('template');t.innerHTML=node;node=t.content;}
 const walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT),parts=[];
 while(walker.nextNode()){const text=walker.currentNode.textContent.trim();if(text)parts.push(text)}
 return parts.join(' ').replace(/\s+/g,' ').trim();
}
function searchEntries(c){
 const t=document.createElement('template');t.innerHTML=c.content;const entries=[];
 t.content.querySelectorAll('h2,h3').forEach(h=>{
  let text='',next=h.nextElementSibling;
  while(next&&!next.matches('h2,h3')){if(!next.matches('figure,details'))text+=' '+plain(next);next=next.nextElementSibling;}
  entries.push({chapter:c.id,chapterTitle:c.title,title:plain(h),target:h.id,text:text.trim()});
 });
 t.content.querySelectorAll('details').forEach(d=>{
  if(c.id==='catalog'||d.classList.contains('technical-info'))return;
  const title=plain(d.querySelector('summary'));if(!d.querySelector('table'))entries.push({chapter:c.id,chapterTitle:c.title,title,target:d.id,text:plain(d)});
 });
 if(c.id==='catalog')t.content.querySelectorAll('tbody tr').forEach(row=>{
  const cells=[...row.cells],section=row.closest('details')?.querySelector('summary .section-label,summary span');
  const title=plain(cells[1]?.querySelector('b')||cells[1]||row);
  const help=cells[2].cloneNode(true);help.querySelectorAll('details').forEach(d=>d.remove());
  entries.push({chapter:c.id,chapterTitle:c.title,title,target:row.id,scope:row.closest('[data-global-settings]')?'global':'section',context:row.closest('[data-global-settings]')?plain(cells[0]):[plain(section||row.closest('details').querySelector('summary')),plain(cells[0])].join(' → '),text:[title,plain(cells[0]),plain(help)].join(' ')});
 });
 return entries;
}
const index=chapters.flatMap(searchEntries);
let updateToc=()=>{},releaseToc=()=>{},tocFrame=0,routeVersion=0,pendingSearch=false;
function scheduleToc(){if(!tocFrame)tocFrame=requestAnimationFrame(()=>{tocFrame=0;updateToc()})}
window.addEventListener('scroll',scheduleToc,{passive:true});window.addEventListener('resize',scheduleToc);
for(const event of ['wheel','touchstart','pointerdown'])window.addEventListener(event,()=>releaseToc(),{passive:true});
window.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(e.key)&&!e.target.closest('input,textarea,select,[contenteditable]'))releaseToc()});
new ResizeObserver(scheduleToc).observe(article);
let imageTrigger=null;
imageDialog.addEventListener('close',()=>imageTrigger?.focus({preventScroll:true}));
let imageFitWidth=1,imageShownWidth=1,imageMaximumWidth=1,imageNaturalWidth=1,imageNaturalHeight=1;
function imageFit(){
 const style=getComputedStyle(imageViewport),width=imageViewport.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight),height=imageViewport.clientHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom);
 const naturalWidth=imageNaturalWidth,naturalHeight=imageNaturalHeight;
 imageFitWidth=Math.max(1,Math.min(naturalWidth,width,height*naturalWidth/naturalHeight));
 imageMaximumWidth=Math.max(imageFitWidth*1.5,Math.min(12000,Math.max(naturalWidth*2,imageFitWidth*4)));
 setImageWidth(imageFitWidth);
}
function setImageWidth(width){
 imageShownWidth=Math.max(imageFitWidth,Math.min(width,imageMaximumWidth));
 largeImage.style.width=`${imageShownWidth}px`;
 imageDialog.classList.toggle('is-zoomed',imageShownWidth>imageFitWidth+1);
 imageDialog.querySelector('[data-image-zoom]').disabled=imageShownWidth>=imageMaximumWidth-1;
 imageDialog.querySelector('[data-image-out]').disabled=imageShownWidth<=imageFitWidth+1;
 imageViewport.scrollTo(0,0);
}
function openImage(img){
 imageNaturalWidth=img.naturalWidth||img.width;imageNaturalHeight=img.naturalHeight||img.height;
 imageTrigger=img.closest('.figure-open');largeImage.src=img.currentSrc||img.src;largeImage.alt=img.alt;
 largeImage.width=img.naturalWidth;largeImage.height=img.naturalHeight;
 imageDialog.querySelector('[data-image-original]').href=largeImage.src;
 imageDialog.querySelector('.image-caption').textContent=img.closest('figure').querySelector('figcaption')?.textContent||img.alt;
 imageDialog.showModal();imageFit();
}
imageDialog.querySelector('[data-image-zoom]').addEventListener('click',()=>setImageWidth(imageShownWidth<=imageFitWidth+1?Math.max(imageNaturalWidth,imageShownWidth*1.5):imageShownWidth*1.5));
imageDialog.querySelector('[data-image-out]').addEventListener('click',()=>setImageWidth(imageShownWidth/1.5));
imageDialog.querySelector('[data-image-fit]').addEventListener('click',imageFit);
window.addEventListener('resize',()=>{if(imageDialog.open)imageFit()});
let supportConfig;
async function initSupportForm(){
 const form=article.querySelector('[data-support-form]');if(!form)return;
 const status=form.querySelector('[role="status"]'),fieldset=form.querySelector('fieldset');
 form.addEventListener('submit',event=>{if(fieldset.disabled||!form.getAttribute('action'))event.preventDefault()});
 try{
  supportConfig??=fetch(new URL('ui/support-config.json',location.href),{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('Support configuration unavailable');return r.json()});
  const config=await supportConfig;if(!form.isConnected)return;
  if(config.provider==='zoho'){
   const hosted=new URL(config.hostedUrl);
   if(hosted.protocol!=='https:'||hosted.hostname!=='forms.zohopublic.in'||hosted.username||hosted.password||hosted.hash||!hosted.pathname.includes('/formperma/')||config.verified!==true||config.acceptsAttachments!==true)return;
   const panel=document.createElement('div');panel.className='support-form';
   const message=document.createElement('p');message.textContent='Submit your request and optional screenshot securely through Zoho Forms. Subaida replies within two business days. After submitting, Zoho shows an on-screen receipt. This free setup does not send an automatic confirmation email.';
   const link=document.createElement('a');link.href=hosted.href;link.className='support-open';link.textContent='Open the support request form';
   panel.append(message,link);form.replaceWith(panel);
   article.querySelector('[data-support-intro]').textContent='Use the support form below, or email Subaida. Do not include passwords or payment details.';
   return;
  }
  if(config.provider==='formsubmit'){
   form.querySelector('[name="subject"]').name='_subject';
   const hidden=(name,value)=>{const input=document.createElement('input');input.type='hidden';input.name=name;input.value=value;form.append(input)};
   hidden('_template','table');hidden('_autoresponse',config.autoresponse||'Thank you for contacting MORSIQ support. Subaida replies within two business days.');
   const attachment=form.querySelector('[type="file"]');
   attachment.addEventListener('change',()=>attachment.setCustomValidity(attachment.files[0]?.size>5000000?'Choose an image no larger than 5 MB.':''));
   const help=form.querySelector('#support-file-help');help.textContent='PNG, JPEG or WebP, up to 5 MB. Remove passwords, payment details and private information.';
   const processor=document.createElement('p');processor.className='field-help';processor.textContent='When enabled, requests and screenshots are processed by FormSubmit and delivered to Subaida’s support inbox.';form.append(processor);
  }
  const endpoint=new URL(config.endpoint);
  if(endpoint.protocol!=='https:'||endpoint.username||endpoint.password||endpoint.hash||config.verified!==true||config.acceptsAttachments!==true||config.sendsAcknowledgements!==true)return;
  form.action=endpoint.href;fieldset.disabled=false;
  status.textContent='Complete the fields below. After submission, the connected support service should confirm receipt and send an email acknowledgement. Subaida replies within two business days.';
  article.querySelector('[data-support-intro]').textContent='Use this form to request MORSIQ theme support. You can also use the email above. Do not include passwords or payment details.';
 }catch{/* Keep the form disabled and the working email visible when not configured. */}
}

function route(){
 const version=++routeVersion,parts=location.hash.slice(1).split('/'),id=parts[0]||'introduction';
 const i=Math.max(0,chapters.findIndex(c=>c.id===id)),c=chapters[i],intro=c.id==='introduction';
 article.innerHTML=(intro?'':`<header class="chapter-heading"><p class="eyebrow">${c.group}</p><h1>${c.title}</h1><p class="reading-meta">${c.id==='catalog'?'Settings reference':Math.max(2,Math.ceil(plain(c.content).split(' ').length/220))+' min read'} · MORSIQ for Shopify</p></header>`)+c.content;
 article.querySelectorAll('figure img').forEach(img=>{
  const button=document.createElement('button');button.type='button';button.className='figure-open';button.setAttribute('aria-label',`Enlarge image: ${img.alt}`);img.before(button);button.append(img);
  const hint=document.createElement('span');hint.className='expand-hint';hint.textContent='View larger image ↗';button.append(hint);button.addEventListener('click',()=>openImage(img));
 });
 toc.replaceChildren();const headings=[...article.querySelectorAll('h2')],tocLabel=document.querySelector('.page-rail>.eyebrow');toc.hidden=!headings.length;tocLabel.hidden=!headings.length;
 let lockedHeading=null;releaseToc=()=>{lockedHeading=null;scheduleToc()};
 const markHeading=h=>toc.querySelectorAll('a').forEach(a=>{if(h&&a.hash==='#'+c.id+'/'+h.id)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')});
 updateToc=()=>{if(!headings.length)return;if(lockedHeading){markHeading(lockedHeading);return}let active=headings[0];for(const h of headings){if(h.getBoundingClientRect().top<=Math.min(140,innerHeight*.25))active=h;else break}if(window.scrollY>0&&Math.ceil(window.scrollY+innerHeight)>=document.documentElement.scrollHeight-2)active=headings.at(-1);markHeading(active)};
 async function jumpToTarget(target,smooth){
  lockedHeading=headings.includes(target)?target:[...headings].reverse().find(h=>Boolean(h.compareDocumentPosition(target)&Node.DOCUMENT_POSITION_FOLLOWING));markHeading(lockedHeading);
  for(let p=target;p&&p!==article;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;
  const preceding=[...article.querySelectorAll('img')].filter(img=>Boolean(img.compareDocumentPosition(target)&Node.DOCUMENT_POSITION_FOLLOWING));preceding.forEach(img=>img.loading='eager');if(version!==routeVersion)return;
  target.scrollIntoView({behavior:smooth&&!matchMedia('(prefers-reduced-motion: reduce)').matches?'smooth':'instant',block:'start'});
  if(pendingSearch){pendingSearch=false;target.tabIndex=-1;target.focus({preventScroll:true});target.classList.add('search-hit');setTimeout(()=>target.classList.remove('search-hit'),3500)}scheduleToc();
 }
 headings.forEach(h=>{const a=document.createElement('a');a.href='#'+c.id+'/'+h.id;a.textContent=h.textContent;a.addEventListener('click',e=>{e.preventDefault();history.replaceState(null,'',a.hash);jumpToTarget(h,true)});toc.append(a)});
 article.querySelectorAll('details').forEach(d=>{if(d.querySelector('table'))d.classList.add('setting-details')});
 const pagination=document.createElement('nav');pagination.className='chapter-pagination';pagination.setAttribute('aria-label','Chapter navigation');
 for(const n of [i-1,i+1])if(chapters[n]){const a=document.createElement('a');a.href='#'+chapters[n].id;a.textContent=n<i?'← '+chapters[n].title:chapters[n].title+' →';pagination.append(a)}article.append(pagination);
 document.querySelectorAll('[data-chapter]').forEach(a=>{a.removeAttribute('aria-current');if(a.dataset.chapter===c.id){a.setAttribute('aria-current','page');a.closest('details').open=true}});
 document.title=c.title+' · MORSIQ Shopify documentation';document.querySelector('.sidebar').classList.remove('menu-open');document.querySelector('.mobile-menu').setAttribute('aria-expanded','false');document.body.classList.toggle('is-introduction',intro);
 initSupportForm();
 const target=parts[1]&&[...article.querySelectorAll('[id]')].find(el=>el.id===parts[1]);if(target)jumpToTarget(target,false);else{window.scrollTo(0,0);scheduleToc()}
}
function highlight(text,q){const fragment=document.createDocumentFragment();if(!q){fragment.append(text);return fragment}let start=0,at=text.toLowerCase().indexOf(q.toLowerCase());while(at!==-1){fragment.append(text.slice(start,at));const m=document.createElement('mark');m.textContent=text.slice(at,at+q.length);fragment.append(m);start=at+q.length;at=text.toLowerCase().indexOf(q.toLowerCase(),start)}fragment.append(text.slice(start));return fragment}
function find(){
 const q=search.value.trim(),needle=q.toLowerCase(),words=needle.split(/\s+/).filter(Boolean);results.replaceChildren();
 let found=words.length?index.filter(e=>words.every(w=>(e.title+' '+(e.context||'')+' '+e.text+' '+e.chapterTitle).toLowerCase().includes(w))).map(e=>({...e,score:(e.title.toLowerCase()===needle?100:e.title.toLowerCase().includes(needle)?80:e.text.toLowerCase().includes(needle)?30:10)+(e.scope==='global'?8:0)})).sort((a,b)=>b.score-a.score):index.filter(e=>['installation','editor','builder','support'].includes(e.chapter)).slice(0,5);
 document.querySelector('.search-count').textContent=words.length?`${found.length} ${found.length===1?'result':'results'}${found.length>30?' · showing first 30':''}`:'Popular places to start';
 found.slice(0,30).forEach(e=>{
  const a=document.createElement('a');a.className='search-result';a.href='#'+e.chapter+'/'+e.target;const strong=document.createElement('strong');strong.append(highlight(e.title,q));a.append(strong);
  const context=document.createElement('span');context.className='search-context';context.textContent=e.chapterTitle+(e.context?' → '+e.context:'');a.append(context);
  const at=e.text.toLowerCase().indexOf(needle),start=Math.max(0,at<0?0:at-55),p=document.createElement('p');p.append(highlight((start?'…':'')+e.text.slice(start,start+190)+(e.text.length>start+190?'…':''),q));a.append(p);
  a.addEventListener('click',ev=>{ev.preventDefault();searchDialog.close();pendingSearch=true;if(location.hash===a.hash)route();else location.hash=a.hash});results.append(a);
 });
 if(!found.length){const p=document.createElement('p');p.className='search-hint';p.textContent='No matching setting or topic. Try a shorter term such as “video”, “price” or “heading”.';results.append(p)}
}
function openSearch(){searchDialog.showModal();find();search.focus()}
document.querySelector('[data-search-open]').addEventListener('click',openSearch);search.addEventListener('input',find);search.addEventListener('keydown',e=>{if(e.key==='ArrowDown'){e.preventDefault();results.querySelector('a')?.focus()}if(e.key==='Enter'){e.preventDefault();results.querySelector('a')?.click()}});
document.querySelector('[data-dialog-close]').addEventListener('click',()=>searchDialog.close());document.querySelector('[data-image-close]').addEventListener('click',()=>imageDialog.close());
for(const dialog of [searchDialog,imageDialog])dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}});
document.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();if(!searchDialog.open)openSearch()}});
document.querySelector('.mobile-menu').addEventListener('click',e=>{const open=document.querySelector('.sidebar').classList.toggle('menu-open');e.currentTarget.setAttribute('aria-expanded',String(open))});
window.addEventListener('hashchange',route);route();
