'use strict';
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
const $=selector=>document.querySelector(selector);
const $$=selector=>[...document.querySelectorAll(selector)];
// Safari compatibility: old iOS exposes MediaQueryList.addListener only.
function onMediaChange(query,listener){
 if(typeof query.addEventListener==='function')query.addEventListener('change',listener);
 else if(typeof query.addListener==='function')query.addListener(listener);
}
const mobileLayoutQuery=matchMedia('(max-width: 900px), (hover: none) and (pointer: coarse)');
let mobileRevealObserver=null;
let stableViewportWidth=0;
let stableViewportHeight=0;
function viewportHeight(){return Math.max(1,window.visualViewport?window.visualViewport.height:window.innerHeight)}
function updateStableViewport(force=false){
 const width=window.innerWidth;
 if(force||Math.abs(width-stableViewportWidth)>2||!stableViewportHeight){
  stableViewportWidth=width;stableViewportHeight=viewportHeight();
  document.documentElement.style.setProperty('--mobile-vh',`${stableViewportHeight/100}px`);
 }
}

// Keyboard-accessible persona switch.
const tabs = $$('.role-buttons [role="tab"]');
function selectPersona(tab) {
  tabs.forEach(item => {
    const selected = item === tab;
    item.setAttribute('aria-selected', String(selected));
    item.tabIndex = selected ? 0 : -1;
    const panel = document.getElementById(item.getAttribute('aria-controls'));
    panel.hidden = !selected;
    if (selected) panel.querySelectorAll('.reveal').forEach(element => element.classList.add('visible'));
  });
}
tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => selectPersona(tab));
  tab.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const target = event.key === 'Home' ? tabs[0] : event.key === 'End' ? tabs[tabs.length-1] : tabs[(index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
    selectPersona(target);
    target.focus();
  });
});


const conversations = {
  "speaking": {
    "question": "What should I improve before I try again?",
    "paragraphs": [
      "Your score is only part of the story. Let's look at what needs attention before your next attempt.",
      "Share a voice recording and tell me the task. We can work on the feedback that matters for that response.",
      "Already practised Describe Image on APEUni? Share the result for a more specific critique."
    ]
  },
  "writing": {
    "question": "Is good grammar enough for a higher score?",
    "paragraphs": [
      "Good grammar matters, but your ideas need to answer the question, develop clearly and follow a logical structure.",
      "It's not just what you write. It's how well you develop and communicate your ideas.",
      "Type your essay or send a photo of your handwritten work. We can look at what needs attention and how to make it stronger."
    ]
  },
  "roadmap": {
    "question": "I practise a lot. Why am I not improving?",
    "paragraphs": [
      "That can be frustrating. More practice is not always more purposeful practice.",
      "Share your Pearson score report and subskill profile with Leo. We can identify performance gaps and prioritise the areas that need attention.",
      "Then we can build a focused study roadmap. Don't just spend more time practising. Give each session a clear purpose."
    ]
  },
  "team": {
    "question": "What can you help our team with?",
    "paragraphs": [
      "I can help the SmartLabs team capture leads and tasks, set reminders, and draft documents and posters.",
      "Authorised admins can also manage LMS enrollments.",
      "What is taking up most of your time today?"
    ]
  }
};
let conversationTimer;
function showConversation(topic) {
  const sample = conversations[topic];
  if (!sample) return;
  window.clearTimeout(conversationTimer);
  $$('.demo-prompts button').forEach(button => {
    const selected = button.dataset.topic === topic;
    button.classList.toggle('selected', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
  $('.demo-user').textContent = sample.question;
  $('.demo-response').hidden = true;
  $('.typing-indicator').hidden = false;
  $('.chat-thread').setAttribute('aria-busy', 'true');
  const finish = () => {
    const container = $('.demo-response > div');
    container.replaceChildren(...sample.paragraphs.map(text => {
      const paragraph = document.createElement('p');
      paragraph.textContent = text;
      return paragraph;
    }));
    $('.typing-indicator').hidden = true;
    $('.demo-response').hidden = false;
    $('.chat-thread').setAttribute('aria-busy', 'false');
  };
  if (reduceMotion.matches) finish();
  else conversationTimer = window.setTimeout(finish, 650);
}
$$('.demo-prompts button').forEach(button => button.addEventListener('click', () => showConversation(button.dataset.topic)));

// Desktop uses the split-screen deck. Phones use native scrolling, without nested panels.
const pages=$$('.page');
const chapterNames=['MEET LEO','POSSIBILITIES','THE EXPERIENCE','SAY HELLO','LEO IN MOTION'];
const galleryChapterIndex=pages.length-1;
const totalScrollUnits=galleryChapterIndex+4;
const dots=$$('.chapter-dots a');
const deck=$('.deck');
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
let activeChapter=-1;
let framePending=false;
document.documentElement.classList.add('deck-enabled');
function isMobileLayout(){return mobileLayoutQuery.matches}
function scrollToPosition(top,immediate=false){
 const target=Math.max(0,top);
 if(immediate||reduceMotion.matches){window.scrollTo(0,target);return}
 try{window.scrollTo({top:target,behavior:'smooth'})}catch{window.scrollTo(0,target)}
}
function mobileGalleryMetrics(){
 const section=pages[galleryChapterIndex];
 const sticky=section.querySelector('.studio-sticky');
 const stickyTop=parseFloat(getComputedStyle(sticky).top)||76;
 const top=section.getBoundingClientRect().top+window.scrollY;
 const distance=Math.max(1,section.offsetHeight-sticky.offsetHeight-stickyTop);
 return {top:top-stickyTop,distance};
}
function chapterPosition(index){
 if(isMobileLayout()){
  if(index===galleryChapterIndex){const gallery=mobileGalleryMetrics();return gallery.top+gallery.distance*.60/4}
  const headerHeight=$('.header').getBoundingClientRect().height;
  return pages[index].getBoundingClientRect().top+window.scrollY-headerHeight-10;
 }
 const top=deck.getBoundingClientRect().top+window.scrollY;
 const distance=Math.max(1,deck.offsetHeight-window.innerHeight);
 return top+distance*(index===galleryChapterIndex?index+.60:index)/totalScrollUnits;
}
function goToChapter(index){scrollToPosition(chapterPosition(clamp(index,0,pages.length-1)))}
function updateActiveChapter(nearest,allowFocusMove=false){
 if(nearest===activeChapter)return;
 const previous=activeChapter>=0?pages[activeChapter]:null;
 const moveFocus=allowFocusMove&&previous&&previous.contains(document.activeElement);
 activeChapter=nearest;
 pages.forEach((page,index)=>page.classList.toggle('active',index===nearest));
 document.body.dataset.chapter=String(nearest);
 window.dispatchEvent(new CustomEvent('leo-chapter-change',{detail:{index:nearest}}));
 $$('.header nav a').forEach((link,index)=>{
  link.classList.toggle('current',index===nearest);
  if(index===nearest)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
 });
 dots.forEach((dot,index)=>{if(index===nearest)dot.setAttribute('aria-current','page');else dot.removeAttribute('aria-current')});
 $('.chapter-status').textContent=`0${nearest+1} / ${chapterNames[nearest]}`;
 $('#previous').disabled=nearest===0;
 $('#next').disabled=nearest===pages.length-1;
 if(moveFocus)pages[nearest].querySelector('h1,h2').focus({preventScroll:true});
}
function setProgress(progress){
 const fraction=clamp(progress,0,1);
 $('.reading-progress').style.width=`${fraction*100}%`;
 document.documentElement.style.setProperty('--brand-progress',String(fraction));
 // Native SVG attributes avoid depending on Safari's typed CSS calc support.
 const fill=$('.brand-progress-fill'),red=$('.brand-progress-red');
 if(fill)fill.style.strokeDashoffset=String(282.743*(1-fraction));
 if(red){red.style.strokeDashoffset=String(-282.743*fraction);red.style.opacity=fraction>0?'1':'0'}
}
function fitMobileAssembly(){
 const art=$('.studio-art'),stage=$('.assembly-stage');
 const size=Math.floor(Math.max(64,Math.min(art.clientWidth-8,art.clientHeight-46)));
 const value=`${size}px`;
 if(stage.style.getPropertyValue('--mobile-assembly-size')!==value)stage.style.setProperty('--mobile-assembly-size',value);
}
function renderMobileDeck(){
 const height=viewportHeight();
 const trigger=Math.min(height*.45,300);
 let nearest=0;
 pages.forEach((page,index)=>{
  if(page.getBoundingClientRect().top<=trigger)nearest=index;
  // Native reading order and touch scrolling remain available for every section.
  page.inert=false;page.removeAttribute('aria-hidden');page.classList.add('on-stage');
  page.style.setProperty('--opacity','1');page.style.setProperty('--travel-blur','0px');
 });
 updateActiveChapter(nearest);
 const gallery=mobileGalleryMetrics();
 const phase=clamp((window.scrollY-gallery.top)/gallery.distance,0,1)*4;
 fitMobileAssembly();renderAssembly(phase,nearest===galleryChapterIndex);
 const total=Math.max(1,document.documentElement.scrollHeight-window.innerHeight);
 setProgress(window.scrollY/total);
}
function renderDesktopDeck(){
 const rect=deck.getBoundingClientRect();
 const distance=Math.max(1,deck.offsetHeight-window.innerHeight);
 const rawProgress=clamp(-rect.top/distance,0,1)*totalScrollUnits;
 const progress=Math.min(galleryChapterIndex,rawProgress);
 const nearest=Math.round(progress);
 pages.forEach((page,index)=>{
  const delta=progress-index;
  const travel=clamp((Math.abs(delta)-.16)/.68,0,1);
  const signed=Math.sign(delta)*travel;
  page.style.setProperty('--travel-blur',reduceMotion.matches?'0px':`${travel*2}px`);
  const opacity=reduceMotion.matches?(index===nearest?1:0):1-travel;
  page.classList.toggle('on-stage',opacity>.001);
  page.querySelector('.from-left').style.setProperty('--slide',`${signed*112}%`);
  page.querySelector('.from-right').style.setProperty('--slide',`${-signed*112}%`);
  page.style.setProperty('--opacity',String(opacity));
  page.inert=index!==nearest;page.setAttribute('aria-hidden',String(index!==nearest));
 });
 updateActiveChapter(nearest,true);
 renderAssembly(rawProgress-galleryChapterIndex,nearest===galleryChapterIndex);
 setProgress(rawProgress/totalScrollUnits);
}
function renderDeck(){
 updateStableViewport();
 if(isMobileLayout())renderMobileDeck();else renderDesktopDeck();
 framePending=false;
}
function scheduleDeck(){if(!framePending){framePending=true;requestAnimationFrame(renderDeck)}}
function prepareMobileReveals(){
 if(mobileRevealObserver)mobileRevealObserver.disconnect();
 $$('.half').forEach(panel=>{panel.classList.remove('mobile-reveal');panel.classList.remove('is-revealed')});
 if(!isMobileLayout()||reduceMotion.matches||!('IntersectionObserver'in window))return;
 mobileRevealObserver=new IntersectionObserver(entries=>{
  entries.forEach(entry=>{
   if(entry.isIntersecting){entry.target.classList.add('is-revealed');mobileRevealObserver.unobserve(entry.target)}
  });
 },{threshold:.08,rootMargin:'0px 0px -20px 0px'});
 $$('.page:not(.studio-page)>.half').forEach(panel=>{
  const rect=panel.getBoundingClientRect();
  if(rect.top<viewportHeight()*.95&&rect.bottom>0)panel.classList.add('is-revealed');
  panel.classList.add('mobile-reveal');mobileRevealObserver.observe(panel);
 });
}
function configureLayout(){
 document.documentElement.classList.toggle('mobile-layout',isMobileLayout());
 updateStableViewport(true);prepareMobileReveals();scheduleDeck();
}
window.addEventListener('scroll',scheduleDeck,{passive:true});
window.addEventListener('resize',scheduleDeck,{passive:true});
window.addEventListener('orientationchange',()=>setTimeout(()=>{updateStableViewport(true);scheduleDeck()},180),{passive:true});
if(window.visualViewport)window.visualViewport.addEventListener('resize',scheduleDeck,{passive:true});
onMediaChange(mobileLayoutQuery,configureLayout);
onMediaChange(reduceMotion,()=>{prepareMobileReveals();scheduleDeck()});
$$('a[href^="#"]').forEach(link=>link.addEventListener('click',event=>{
 const id=link.getAttribute('href').slice(1),index=pages.findIndex(page=>page.id===id);
 if(index<0)return;event.preventDefault();history.replaceState(null,'','#'+id);goToChapter(index);
}));
$('#previous').addEventListener('click',()=>navigateChapterStep(-1));
$('#next').addEventListener('click',()=>navigateChapterStep(1));
window.addEventListener('keydown',event=>{
 if(event.defaultPrevented||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
 if(event.target.closest('button,a,input,textarea,select,summary,[contenteditable="true"]'))return;
 const direction=['ArrowDown','ArrowRight','PageDown'].includes(event.key)?1:['ArrowUp','ArrowLeft','PageUp'].includes(event.key)?-1:0;
 if(direction){event.preventDefault();navigateChapterStep(direction)}
 else if(event.key==='Home'||event.key==='End'){event.preventDefault();goToChapter(event.key==='Home'?0:pages.length-1)}
});
window.addEventListener('hashchange',()=>{const index=pages.findIndex(page=>page.id===location.hash.slice(1));if(index>=0)goToChapter(index)});
document.documentElement.classList.toggle('mobile-layout',isMobileLayout());updateStableViewport(true);renderDeck();prepareMobileReveals();
const initialChapter=pages.findIndex(page=>page.id===location.hash.slice(1));
if(initialChapter>0)requestAnimationFrame(()=>scrollToPosition(chapterPosition(initialChapter),true));
// Stagger words without flattening emphasis, line breaks or accessible headings.
$$('.page h1,.page h2').forEach(heading=>{
  heading.setAttribute('aria-label',heading.innerText.replace(/\s+/g,' ').trim());
  const walker=document.createTreeWalker(heading,NodeFilter.SHOW_TEXT);
  const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
  let wordIndex=0;
  nodes.forEach(node=>{
    const fragment=document.createDocumentFragment();
    node.textContent.split(/(\s+)/).forEach(part=>{
      if(!part)return;
      if(/^\s+$/.test(part)){fragment.append(document.createTextNode(part));return}
      const word=document.createElement('span');
      word.className='animated-word';
      word.setAttribute('aria-hidden','true');
      word.style.setProperty('--word-index',wordIndex++);
      word.textContent=part;fragment.append(word);
    });
    node.replaceWith(fragment);
  });
});
$$('[role="tabpanel"]').forEach(panel=>panel.querySelectorAll('.chapter-card').forEach((card,index)=>card.style.setProperty('--card-index',index)));
$$('.mini-wave i').forEach((bar,index)=>bar.style.setProperty('--bar-index',index));
document.documentElement.classList.add('text-ready');

// Facial overlay is aligned to the original image, so blinks stay on the face.
const leoCharacter=$('.leo-character');
const eyelids=$('.blink-cover');
let blinkTimer,secondBlinkTimer,greetingTimer,reactionTimer;
let blinkAnimation;
function blinkLeo(){
  if(reduceMotion.matches||document.hidden||!$('#home').classList.contains('active'))return;
  if(typeof eyelids.animate!=='function'){eyelids.classList.remove('fallback-blink');void eyelids.getBoundingClientRect();eyelids.classList.add('fallback-blink');setTimeout(()=>eyelids.classList.remove('fallback-blink'),230);return;}
  if(blinkAnimation)blinkAnimation.cancel();
  blinkAnimation=eyelids.animate([
    {opacity:0,offset:0},
    {opacity:1,offset:.28},
    {opacity:1,offset:.60},
    {opacity:0,offset:1}
  ],{duration:210,easing:'ease-in-out',fill:'none'});
}
function scheduleBlink(delay){
  clearTimeout(blinkTimer);
  if(reduceMotion.matches||document.hidden)return;
  blinkTimer=setTimeout(()=>{
    blinkLeo();
    if(Math.random()<.24){clearTimeout(secondBlinkTimer);secondBlinkTimer=setTimeout(blinkLeo,310)}
    scheduleBlink(3000+Math.random()*3500);
  },delay===undefined?3000+Math.random()*3500:delay);
}
const greetings=["Every mistake has a lesson. Let's find yours.","Your next attempt can have a clearer purpose.","You bring the effort. I'll help you find direction.","Let's understand what went wrong, then work on what's next."];
let greetingIndex=0;
leoCharacter.addEventListener('click',()=>{
  clearTimeout(greetingTimer);clearTimeout(reactionTimer);
  const greeting=$('.leo-greeting');
  greeting.textContent=greetings[greetingIndex++%greetings.length];
  greeting.classList.add('visible');
  if(!reduceMotion.matches){
    leoCharacter.classList.remove('hello');
    void leoCharacter.offsetWidth;
    leoCharacter.classList.add('hello');
    blinkLeo();
    reactionTimer=setTimeout(()=>leoCharacter.classList.remove('hello'),1000);
  }
  greetingTimer=setTimeout(()=>greeting.classList.remove('visible'),3300);
});
if(matchMedia('(pointer:fine)').matches){
  leoCharacter.addEventListener('pointermove',event=>{
    if(reduceMotion.matches)return;
    const rect=leoCharacter.getBoundingClientRect();
    leoCharacter.style.setProperty('--leo-ry',`${((event.clientX-rect.left)/rect.width-.5)*9}deg`);
    leoCharacter.style.setProperty('--leo-rx',`${-((event.clientY-rect.top)/rect.height-.5)*6}deg`);
  },{passive:true});
  leoCharacter.addEventListener('pointerleave',()=>{
    leoCharacter.style.setProperty('--leo-rx','0deg');
    leoCharacter.style.setProperty('--leo-ry','0deg');
  });
}
function resetLeoMotion(){
  clearTimeout(blinkTimer);clearTimeout(secondBlinkTimer);
  if(blinkAnimation)blinkAnimation.cancel();
  if(reduceMotion.matches){
    leoCharacter.classList.remove('hello');
    leoCharacter.style.setProperty('--leo-rx','0deg');
    leoCharacter.style.setProperty('--leo-ry','0deg');
  }
  scheduleBlink(1600);
}
document.addEventListener('visibilitychange',resetLeoMotion);
onMediaChange(reduceMotion,resetLeoMotion);
scheduleBlink(1600);
// A real readiness welcome, with an optional immediate entrance and a hard timeout.
(function welcomeLeo(){
  const screen=$('.welcome-screen');
  if(!screen)return;
  const nativeWelcome=typeof screen.showModal==='function';
  const welcomeBackground=nativeWelcome?[]:[$('.header'),deck,$('.deck-controls')];
  const previousWelcomeAria=welcomeBackground.map(element=>element.getAttribute('aria-hidden'));
  function restoreWelcomeBackground(){welcomeBackground.forEach((element,index)=>{element.inert=false;const previous=previousWelcomeAria[index];if(previous===null)element.removeAttribute('aria-hidden');else element.setAttribute('aria-hidden',previous)})}
  let closed=false,leaving=false,welcomeBlinkTimer,readyTimer,leaveTimer;
  const skip=$('.welcome-skip');
  const heroOverlay=$('.leo-eyelids');
  if(heroOverlay){
    const overlay=heroOverlay.cloneNode(true);
    overlay.querySelectorAll('[id]').forEach(node=>{node.id='welcome-'+node.id});
    overlay.querySelectorAll('[fill],[filter]').forEach(node=>{
      ['fill','filter'].forEach(attribute=>{
        const value=node.getAttribute(attribute);
        if(value&&value.startsWith('url(#'))node.setAttribute(attribute,value.replace('url(#','url(#welcome-'));
      });
    });
    $('.welcome-character').append(overlay);
  }
  function finishWelcome(){
    if(leaving||closed)return;
    leaving=true;
    clearTimeout(welcomeBlinkTimer);clearTimeout(readyTimer);
    screen.classList.add('finished');
    $('.welcome-status').textContent='Ready when you are.';
    screen.classList.add('leaving');
    leaveTimer=setTimeout(()=>{
      if(closed)return;
      closed=true;
      if(nativeWelcome)screen.close();else{screen.removeAttribute('open');restoreWelcomeBackground()}
      document.documentElement.classList.remove('welcoming');
      // Restart the first chapter reveal after the curtain has left.
      const current=pages[activeChapter];
      if(current){current.classList.remove('active');void current.offsetWidth;current.classList.add('active')}
      $('.header .logo').focus({preventScroll:true});
    },reduceMotion.matches?0:(isMobileLayout()?700:1050));
  }
  skip.addEventListener('click',finishWelcome);
  screen.addEventListener('keydown',event=>{if(event.key==='Escape')finishWelcome()});
  screen.addEventListener('cancel',event=>{event.preventDefault();finishWelcome()});
  screen.addEventListener('close',()=>{
    clearTimeout(welcomeBlinkTimer);clearTimeout(readyTimer);clearTimeout(leaveTimer);
    closed=true;document.documentElement.classList.remove('welcoming');
  });
  try{if(nativeWelcome)screen.showModal();else{screen.setAttribute('open','');screen.setAttribute('role','dialog');screen.setAttribute('aria-modal','true');welcomeBackground.forEach(element=>{element.inert=true;element.setAttribute('aria-hidden','true')});skip.focus({preventScroll:true})}document.documentElement.classList.add('welcoming')}catch{return}
  if(!reduceMotion.matches){
    const cover=screen.querySelector('.blink-cover');
    const blinkWelcome=()=>{
      if(closed||leaving)return;
      if(cover&&typeof cover.animate==='function')cover.animate([{opacity:0},{opacity:1,offset:.3},{opacity:1,offset:.6},{opacity:0}],{duration:220});
      welcomeBlinkTimer=setTimeout(blinkWelcome,1700);
    };
    welcomeBlinkTimer=setTimeout(blinkWelcome,650);
  }
  const minimum=new Promise(resolve=>setTimeout(resolve,reduceMotion.matches?100:1500));
  const image=$('.welcome-character img');
  const imageReady=typeof image.decode==='function'?image.decode().catch(()=>{}):Promise.resolve();
  const fontsReady=document.fonts?document.fonts.ready.catch(()=>{}):Promise.resolve();
  const ready=Promise.allSettled([imageReady,fontsReady]);
  const maximum=new Promise(resolve=>{readyTimer=setTimeout(resolve,4500)});
  Promise.race([Promise.all([minimum,ready]),maximum]).then(finishWelcome);
})();
// Decorative brand animation pauses while the browser tab is hidden.
function syncBrandAnimation(){
 const eyes=document.querySelector('.leo-brand-svg .logo-eyes');
 if(eyes)eyes.style.animationPlayState=document.hidden?'paused':'running';
}
document.addEventListener('visibilitychange',syncBrandAnimation);
syncBrandAnimation();
// Face expressions are real vector eye changes, not whole-image substitutions.
const facePresets={
 happy:{left:'M492 441 Q526 369 589 423',right:'M708 391 Q742 319 805 373',message:'Every mistake has a lesson. Leo helps you find it.'},
 curious:{left:'M493 426 Q535 369 587 416',right:'M711 380 Q758 365 802 364',message:'Your score report has answers. Let us look closer.'},
 thinking:{left:'M496 418 Q542 408 584 401',right:'M714 367 Q760 357 799 350',message:'Stop practising everything. Start improving what matters.'},
 celebrate:{left:'M490 438 Q527 355 590 420',right:'M706 388 Q743 305 807 370',message:'Every purposeful practice session is a step worth taking.'}
};
function setLeoMood(mood,announce=true){
 const preset=facePresets[mood];if(!preset)return;
 leoCharacter.dataset.mood=mood;
 leoCharacter.querySelector('.gaze-left').setAttribute('d',preset.left);
 leoCharacter.querySelector('.gaze-right').setAttribute('d',preset.right);
 $$('.leo-mood-picker button').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mood===mood)));
 if(announce){
  clearTimeout(greetingTimer);
  $('.leo-greeting').textContent=preset.message;
  $('.leo-greeting').classList.add('visible');
  greetingTimer=setTimeout(()=>$('.leo-greeting').classList.remove('visible'),3700);
 }
}
$$('.leo-mood-picker button').forEach(button=>button.addEventListener('click',()=>setLeoMood(button.dataset.mood)));
setLeoMood('happy',false);
if(matchMedia('(pointer:fine)').matches){
 leoCharacter.addEventListener('pointermove',event=>{
  if(reduceMotion.matches)return;
  const rect=leoCharacter.getBoundingClientRect();
  const x=clamp((event.clientX-rect.left)/rect.width-.5,-.5,.5)*17;
  const y=clamp((event.clientY-rect.top)/rect.height-.5,-.5,.5)*12;
  leoCharacter.querySelector('.gaze-tracking').style.transform=`translate(${x}px,${y}px)`;
 },{passive:true});
 leoCharacter.addEventListener('pointerleave',()=>leoCharacter.querySelector('.gaze-tracking').style.transform='translate(0px,0px)');
}
// Occasional short prompts, paused out of view and while the welcome screen is open.
let idleBubbleTimer;
const idlePrompts=['Ready to make your next attempt count?','Every mistake has a lesson. Leo helps you find it.','Your effort deserves a clear direction.'];
let idlePromptIndex=0;
function scheduleIdleBubble(){
 clearTimeout(idleBubbleTimer);
 if(document.hidden)return;
 idleBubbleTimer=setTimeout(()=>{
  if(!document.documentElement.classList.contains('welcoming')&&activeChapter===0&&!reduceMotion.matches){
   clearTimeout(greetingTimer);
   $('.leo-greeting').textContent=idlePrompts[idlePromptIndex++%idlePrompts.length];
   $('.leo-greeting').classList.add('visible');
   greetingTimer=setTimeout(()=>$('.leo-greeting').classList.remove('visible'),3400);
  }
  scheduleIdleBubble();
 },9500);
}
document.addEventListener('visibilitychange',scheduleIdleBubble);scheduleIdleBubble();
let practiceMode="essay";
let practiceInsights=[
 {label:'01 / THE MAIN IDEA',title:'Your position is clear.',text:"You've answered the question directly. Now give your reader a more specific reason to agree."},
 {label:'02 / DEVELOP THE REASON',title:'Explain what that time makes possible.',text:'Instead of just saying students have more time, explain how a manageable workload can support rest, physical activity and attention in class.'},
 {label:'03 / MAKE THE EXAMPLE WORK',title:'Connect the example to your argument.',text:'For example, a shorter homework task could give a student time for sports and enough sleep. Explain how that balance supports learning, then link it back to your position.'}
];
let practiceStep=0;
function renderPractice(){
 const insight=practiceInsights[practiceStep];
 $('.practice-step').textContent=insight.label;
 $('.practice-feedback h4').textContent=insight.title;
 $('.practice-feedback p').textContent=insight.text;
 $('.practice-count').textContent=`${practiceStep+1} / ${practiceInsights.length}`;
 $('#practice-back').disabled=practiceStep===0;
 $('#practice-next').textContent=practiceStep===practiceInsights.length-1?'Try again':'Next insight \u2192';
 const feedback=$('.practice-feedback');feedback.classList.remove('updated');void feedback.offsetWidth;feedback.classList.add('updated');
}
$('#start-practice').addEventListener('click',()=>{
 configurePractice('essay');practiceStep=0;renderPractice();$('.practice-demo').hidden=false;$('.chat-window').classList.add('showing-practice');$('#close-practice').focus({preventScroll:true});
});
$('#practice-next').addEventListener('click',()=>{practiceStep=(practiceStep+1)%practiceInsights.length;renderPractice()});
$('#practice-back').addEventListener('click',()=>{practiceStep=Math.max(0,practiceStep-1);renderPractice()});
$('#close-practice').addEventListener('click',()=>{$('.practice-demo').hidden=true;$('.chat-window').classList.remove('showing-practice');$(practiceMode==='speaking'?'#start-speaking-practice':'#start-practice').focus({preventScroll:true})});
// Anonymised product example transcribed from the owner's supplied screenshots.
$('#view-real-feedback').addEventListener('click',()=>{
 $('.practice-demo').hidden=true;
 $('.chat-window').classList.remove('showing-practice');
 $('.chat-window').classList.add('showing-real-feedback');
 $('.real-feedback-demo').hidden=false;
 $('#close-real-feedback').focus({preventScroll:true});
});
$('#close-real-feedback').addEventListener('click',()=>{
 $('.real-feedback-demo').hidden=true;
 $('.chat-window').classList.remove('showing-real-feedback');
 $('#view-real-feedback').focus({preventScroll:true});
});
$('#start-practice').addEventListener('click',()=>{
 $('.real-feedback-demo').hidden=true;
 $('.chat-window').classList.remove('showing-real-feedback');
});
const actualTabs=$$('.real-feedback-tabs [role="tab"]');
function selectActualTab(tab){
 actualTabs.forEach(item=>{
  const selected=item===tab;item.setAttribute('aria-selected',String(selected));item.tabIndex=selected?0:-1;
  document.getElementById(item.getAttribute('aria-controls')).hidden=!selected;
 });
}
actualTabs.forEach((tab,index)=>{
 tab.addEventListener('click',()=>selectActualTab(tab));
 tab.addEventListener('keydown',event=>{
  if(!['ArrowRight','ArrowLeft','Home','End'].includes(event.key))return;
  event.preventDefault();
  const next=event.key==='Home'?actualTabs[0]:event.key==='End'?actualTabs[actualTabs.length-1]:actualTabs[(index+1)%actualTabs.length];
  selectActualTab(next);next.focus();
 });
});
// Separate demonstrations keep written and spoken practice honest about the evidence.
const essayPracticeInsights=practiceInsights.map(item=>({...item}));
const speakingPracticeInsights=[
 {label:'01 / SELECT THE KEY FEATURES',title:'Lead with the biggest comparison.',text:'Cars are the largest category at 40%, while walking is the smallest at 10%. Those two features give your listener a clear starting point.'},
 {label:'02 / BUILD A CLEAR ANSWER',title:'Introduce, compare, then summarise.',text:'Try: The chart compares four ways of travelling. Cars account for 40%, followed by buses at 30%. Walking is the least common at 10%.'},
 {label:'03 / PRACTISE THE DELIVERY',title:'Now say it naturally.',text:'Record yourself saying the answer at a comfortable pace. Aim for clear phrasing and steady flow. This text-only example cannot assess your pronunciation or fluency.'}
];
function configurePractice(mode){
 practiceMode=mode;
 const speaking=mode==='speaking';
 practiceInsights=speaking?speakingPracticeInsights:essayPracticeInsights;
 $('.practice-demo').dataset.mode=mode;
 $('.practice-header .mono').textContent=speaking?'SPEAKING TRANSCRIPT / GUIDED FEEDBACK':'SAMPLE ESSAY / GUIDED FEEDBACK';
 $('.practice-question').textContent=speaking?'Describe this travel comparison.':'Should schools give students less homework?';
 $('.practice-demo blockquote').textContent=speaking?'Example chart data: cars 40%, buses 30%, bicycles 20%, walking 10%. Sample answer: The chart is about travel. Cars are the highest. People also use buses and bikes.':'Students should have less homework because it gives them more time. For example, they can play sport. Therefore, homework should be reduced.';
 $('.practice-demo>small').textContent=speaking?'Illustrative text-only speaking example. No audio analysis, live scoring or official score.':'Illustrative teaching example. No live scoring or official score.';
}
$('#start-speaking-practice').addEventListener('click',()=>{
 configurePractice('speaking');practiceStep=0;renderPractice();
 $('.real-feedback-demo').hidden=true;
 $('.chat-window').classList.remove('showing-real-feedback');
 $('.practice-demo').hidden=false;$('.chat-window').classList.add('showing-practice');
 $('#close-practice').focus({preventScroll:true});
});
const chapterMoodNames=['happy','curious','thinking','celebrate','happy'];
const companionFaces={
 happy:['M23 36q7-11 14 0','M47 36q7-11 14 0'],
 curious:['M23 35q7-14 14 0','M47 34q7-2 14-2'],
 thinking:['M23 32l14-2','M47 32l14-2'],
 celebrate:['M22 36q8-17 16 0','M46 36q8-17 16 0']
};
const chapterMessages=["You bring the effort. Let's give it direction.",'Know what went wrong. Learn how to make it better.','Your score is only part of the story.',"Let's make every practice session count.",'Every mistake has a lesson.'];
let companionBubbleTimer;
function updateCompanion(mood,message,showMessage=true){
 const paths=companionFaces[mood]||companionFaces.happy;
 $('.companion-left-eye').setAttribute('d',paths[0]);
 $('.companion-right-eye').setAttribute('d',paths[1]);
 const title=mood[0].toUpperCase()+mood.slice(1);
 $('.companion-mood').textContent=title+' Leo';
 $('.companion-button').setAttribute('aria-label',`Leo is ${mood}. Change his expression`);
 if(showMessage){
  clearTimeout(companionBubbleTimer);
  $('.chapter-speech').textContent=message;
  $('.chapter-speech').classList.add('visible');
  companionBubbleTimer=setTimeout(()=>$('.chapter-speech').classList.remove('visible'),3600);
 }
}
function syncChapterLeo(index,announce=true){
 const mood=chapterMoodNames[index]||'happy';
 setLeoMood(mood,false);
 updateCompanion(mood,chapterMessages[index],announce&&!document.documentElement.classList.contains('welcoming'));
}
window.addEventListener('leo-chapter-change',event=>syncChapterLeo(event.detail.index));
syncChapterLeo(activeChapter,false);
$('.companion-button').addEventListener('click',()=>{
 const current=leoCharacter.dataset.mood||'happy';
 const next=chapterMoodNames[(chapterMoodNames.indexOf(current)+1)%chapterMoodNames.length];
 setLeoMood(next,false);updateCompanion(next,facePresets[next].message);
});
$$('.leo-mood-picker button').forEach(button=>button.addEventListener('click',()=>updateCompanion(button.dataset.mood,facePresets[button.dataset.mood].message,false)));
// Gaze responds to the whole viewport and eases back when the pointer leaves it.
if(matchMedia('(pointer:fine)').matches){
 let gazeFramePending=false,pointerX=innerWidth/2,pointerY=innerHeight/2;
 function renderGaze(){
  if(!reduceMotion.matches){
   const x=clamp(pointerX/innerWidth-.5,-.5,.5),y=clamp(pointerY/innerHeight-.5,-.5,.5);
   leoCharacter.querySelector('.gaze-tracking').style.transform=`translate(${x*17}px,${y*12}px)`;
   $('.companion-gaze').style.transform=`translate(${x*3}px,${y*2}px)`;
  }
  gazeFramePending=false;
 }
 document.addEventListener('pointermove',event=>{
  pointerX=event.clientX;pointerY=event.clientY;
  if(!gazeFramePending){gazeFramePending=true;requestAnimationFrame(renderGaze)}
 },{passive:true});
 document.documentElement.addEventListener('pointerleave',()=>{
  leoCharacter.querySelector('.gaze-tracking').style.transform='translate(0px,0px)';
  $('.companion-gaze').style.transform='translate(0px,0px)';
 });
 onMediaChange(reduceMotion,()=>{
  if(reduceMotion.matches){leoCharacter.querySelector('.gaze-tracking').style.transform='none';$('.companion-gaze').style.transform='none'}
 });
}
// Final studio: each pose is one image shown through four exact quarter windows.
function assemblyState(phase){
 const bounded=clamp(phase,0,4);
 const index=Math.min(3,Math.floor(bounded));
 const local=bounded-index;
 const entry=clamp((local-.03)/.54,0,1);
 const joined=1-Math.pow(1-entry,3);
 const exit=index<3?clamp((local-.83)/.17,0,1):0;
 return {index,local,scatter:1-joined+exit,joined,opacity:1-exit*.85,progress:bounded/4};
}
function renderAssembly(phase,active){
 const stage=$('.assembly-stage');if(!stage)return;
 const state=assemblyState(phase);
 const directions=[[-220,0],[0,-220],[0,220],[220,0]];
 const twists=[-7,7,-7,7];
 $$('.assembly-pose').forEach((pose,index)=>{
  const selected=index===state.index;
  pose.classList.toggle('is-current',selected);
  pose.setAttribute('aria-hidden',String(!selected));
  pose.style.opacity=reduceMotion.matches?'1':String(state.opacity);
  if(selected)pose.querySelectorAll('.assembly-piece').forEach((piece,part)=>{
   const scatter=reduceMotion.matches?0:state.scatter;
   piece.style.transform=`translate3d(${directions[part][0]*scatter}%,${directions[part][1]*scatter}%,0) rotate(${twists[part]*scatter}deg)`;
  });
 });
 stage.style.setProperty('--assembly-joined',String(state.joined));
 $('.studio-art').style.setProperty('--assembly-progress',String(state.progress));
 const titles=['Understand what went wrong.','Improve what matters most.','Make every attempt count.','Your effort deserves support.'];
 const descriptions=['Personalised correction gives your next attempt a clearer purpose.','Turn your score report into a focused study roadmap.','Build on what you learn, one purposeful practice session at a time.','Meet Leo, your AI PTE Academic trainer, created by SmartLabs.'];
 if(stage.dataset.assemblyIndex!==String(state.index)){
  stage.dataset.assemblyIndex=String(state.index);
  $('.pose-counter').textContent=`POSE 0${state.index+1} / 04`;
  $('.pose-name').textContent=titles[state.index];
  $('.pose-description').textContent=descriptions[state.index];
  $$('.assembly-picker button').forEach((button,index)=>button.setAttribute('aria-pressed',String(index===state.index)));
 }
 if(active){
  $('#previous').disabled=false;
  $('#next').disabled=state.index===3;
  $('#previous').setAttribute('aria-label',state.index?'Previous Leo pose':'Previous chapter');
  $('#next').setAttribute('aria-label','Next Leo pose');
  $('.chapter-status').textContent=`05 / LEO IN MOTION / 0${state.index+1}`;
  $('.assembly-instruction').lastChild.textContent=state.joined>.98?' LEO, ALL TOGETHER. KEEP SCROLLING.':' SCROLL TO BRING LEO TOGETHER';
 }else{
  $('#previous').setAttribute('aria-label','Previous chapter');
  $('#next').setAttribute('aria-label','Next chapter');
 }
}
function goToAssembly(index){
 index=clamp(index,0,3);
 if(isMobileLayout()){const gallery=mobileGalleryMetrics();scrollToPosition(gallery.top+gallery.distance*(index+.60)/4);return}
 const top=deck.getBoundingClientRect().top+window.scrollY;
 const distance=deck.offsetHeight-window.innerHeight;
 scrollToPosition(top+distance*(galleryChapterIndex+index+.60)/totalScrollUnits);
}
function navigateChapterStep(direction){
 if(activeChapter===galleryChapterIndex){
  const index=Number($('.assembly-stage').dataset.assemblyIndex||0);
  if(direction<0&&index===0)goToChapter(activeChapter-1);
  else goToAssembly(index+direction);
 }else goToChapter(activeChapter+direction);
}
$$('.assembly-picker button').forEach(button=>button.addEventListener('click',()=>goToAssembly(Number(button.dataset.assemblyIndex))));
// A tap gives the touch-screen equivalent of the desktop gaze reaction.
let touchGazeTimer;
function lookAtTouch(point){
 if(reduceMotion.matches)return;
 const rect=leoCharacter.getBoundingClientRect();
 const x=clamp((point.clientX-rect.left)/Math.max(1,rect.width)-.5,-.5,.5);
 const y=clamp((point.clientY-rect.top)/Math.max(1,rect.height)-.5,-.5,.5);
 const gaze=leoCharacter.querySelector('.gaze-tracking');
 gaze.style.transform=`translate(${x*17}px,${y*12}px)`;
 clearTimeout(touchGazeTimer);
 touchGazeTimer=setTimeout(()=>{gaze.style.transform='translate(0px,0px)'},650);
}
if('PointerEvent'in window){
 leoCharacter.addEventListener('pointerdown',event=>{if(event.pointerType==='touch'||event.pointerType==='pen')lookAtTouch(event)},{passive:true});
}else{
 leoCharacter.addEventListener('touchstart',event=>{if(event.touches&&event.touches[0])lookAtTouch(event.touches[0])},{passive:true});
}
