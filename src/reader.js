const stage=$('stage');
let sceneVersion=0;
let motions=[];
let pull=null;
let opening=null;
const phase=()=>stage.dataset.phase;
const reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
function cleanScene(){
  resetCardTilt();
  ++sceneVersion;
  pull=null;
  opening=null;
  for(const motion of motions)motion.cancel();
  motions=[];
  stage.querySelectorAll('.paper-layer').forEach(node=>node.remove());
}
function runMotion(node,frames,ms,easing='linear'){
  const motion=node.animate(frames,{duration:reduced()?1:ms,easing,fill:'both'});
  motions.push(motion);
  return motion.finished.catch(()=>{});
}
function fitAddress(label){
  const line=label.firstElementChild;
  if(!line||!label.clientWidth)return;
  let size=label.parentElement.clientWidth*.067;
  label.style.fontSize=size+'px';
  const maxHeight=label.clientHeight-parseFloat(getComputedStyle(label).paddingBottom);
  while(size>7&&(line.offsetHeight>maxHeight||line.scrollWidth>label.clientWidth)){
    size-=.5;
    label.style.fontSize=size+'px';
  }
}
function writeAddress(label,name){
  const line=document.createElement('span');
  line.textContent='To. '+name;
  label.toggleAttribute('data-printed',name==='KIM');
  label.replaceChildren(line);
  fitAddress(label);
}
const deskEnvelope=$('deskEnvelope');
deskEnvelope.prepend($('envelope').querySelector('.front-art').cloneNode(true));
const nameObserver=new ResizeObserver(entries=>entries.forEach(entry=>fitAddress(entry.target)));
nameObserver.observe($('deskAddress'));
nameObserver.observe($('envelope').querySelector('.address'));
document.fonts.ready.then(()=>{
  fitAddress($('deskAddress'));
  fitAddress($('envelope').querySelector('.address'));
});
function previewFace(showEnvelope){
  deskEnvelope.hidden=!showEnvelope;
  $('insidePreview').hidden=showEnvelope;
  $('frontTab').setAttribute('aria-pressed',String(showEnvelope));
  $('insideTab').setAttribute('aria-pressed',String(!showEnvelope));
}
$('frontTab').onclick=()=>previewFace(true);
$('insideTab').onclick=()=>previewFace(false);
function readerShell(){
  cleanScene();
  document.body.classList.add('reader-mode');
  $('workspace').hidden=true;
  $('reader').hidden=false;
  $('readerError').textContent='';
  stage.dataset.phase='loading';
  $('letter').inert=true;
  $('download').hidden=true;
  $('tap').hidden=true;
  $('back').hidden=!sampleMode;
  window.scrollTo({top:0});
}
function reader(c){
  reading=c;
  readerShell();
  writeAddress($('envelope').querySelector('.address'),c.name);
  $('envelope').disabled=false;
  $('envelope').setAttribute('aria-label','ถึง '+c.name+' แตะเพื่อพลิกซอง');
  $('flapButton').disabled=true;
  stage.querySelector('.mail-back').setAttribute('aria-hidden','true');
  setCardText($('letterTo'),'ถึง '+c.name);
  setCardText($('letterMsg'),c.message);
  makeImage($('letterImage'),c.image||(c.artwork==='kim'?kimArt:''));
  stage.dataset.phase='front';
  $('tap').textContent='แตะตรงไหนก็ได้เพื่อพลิกซอง';
  $('tap').hidden=false;
}
$('envelope').onclick=async()=>{
  if(phase()!=='front')return;
  const version=sceneVersion;
  const sway=stage.querySelector('.sway');
  const drift=getComputedStyle(sway).transform;
  stage.dataset.phase='turning';
  $('envelope').disabled=true;
  $('tap').textContent='';
  const turn=stage.querySelector('.turntable');
  const imageReady=$('letterImage').querySelector('img')?.decode().catch(()=>{});
  await Promise.all([
    imageReady,cardFontsReady,
    runMotion(sway,[{transform:drift},{transform:'translateY(0px)'}],540,'ease-out'),
    runMotion(turn,[
      {transform:'translateY(0) rotateZ(0deg) rotateY(0deg)'},
      {transform:'translateY(-12px) rotateZ(-2.8deg) rotateY(84deg)',offset:.48},
      {transform:'translateY(0) rotateZ(0deg) rotateY(180deg)'}
    ],900,'cubic-bezier(.42,.02,.23,1)')
  ]);
  if(version!==sceneVersion)return;
  stage.dataset.phase='back';
  stage.querySelector('.mail-back').setAttribute('aria-hidden','false');
  $('flapButton').disabled=false;
  $('tap').textContent='แตะตรงไหนก็ได้ หรือลากฝาขึ้นเพื่อเปิด';
  $('flapButton').focus({preventScroll:true});
};
function paperLayer(kind,source,bounds,origin){
  const layer=document.createElement('div');
  layer.className='paper-layer '+kind;
  Object.assign(layer.style,{left:(bounds.left-origin.left)+'px',top:(bounds.top-origin.top)+'px',width:bounds.width+'px',height:bounds.height+'px'});
  layer.setAttribute('aria-hidden','true');
  layer.append(stage.querySelector(source).cloneNode(true));
  stage.append(layer);
  return layer;
}
const OPEN_MS=2460;

function ramp(t,start,end){
  const x=Math.max(0,Math.min(1,(t-start)/(end-start)));
  return x*x*x*(x*(x*6-15)+10);
}

function animateCatBurst(frame,track){
  const party=stage.querySelector('.cat-party');
  party.querySelectorAll('.cat-sticker').forEach((cat,index)=>{
    const target=cat.getBoundingClientRect();
    const side=index%2===0?-1:1;
    const lower=index>=2;
    const centerX=target.left+target.width/2, centerY=target.top+target.height/2;
    const pocketX=frame.left+frame.width*(.5+side*(lower?.18:.085))-centerX;
    const pocketY=frame.top+frame.height*.65-centerY;
    const exitX=pocketX+side*frame.width*(lower?.14:.055);
    const exitY=frame.top-centerY-target.height*.54-4;
    const delay=index*.007;
    const rise=.255+index*.012, flight=.34+index*.025;
    const drift=side*frame.width*(lower?.085:.042);
    const lift=Math.min(frame.height*.09,40);
    const bezier=(a,b,c,d,t)=>{
      const u=1-t;
      return u*u*u*a+3*u*u*t*b+3*u*t*t*c+t*t*t*d;
    };
    const frames=[];
    const land=delay+rise+flight;
    // Overshoots a little past full size as it pops out, like a released spring.
    const popOut=x=>{const c=2.1,u=x-1;return 1+(c+1)*u*u*u+c*u*u};
    const bounce=Math.min(17,frame.height*.055);
    // Start below the V-shaped pocket. Keep the tangent continuous as the
    // sticker clears the paper and fans out towards its resting position,
    // then let it land with a damped wobble and squash.
    for(let step=0;step<=160;step++){
      const time=step/160;
      const up=Math.max(0,Math.min(1,(time-delay)/rise));
      const out=Math.max(0,Math.min(1,(time-delay-rise)/flight));
      let x,y;
      if(up<1){
        x=bezier(pocketX,pocketX,exitX-drift,exitX,up);
        y=bezier(pocketY,pocketY-frame.height*.31,exitY+lift,exitY,up);
      }else{
        const tangent=flight/rise;
        x=bezier(exitX,exitX+drift*tangent,side*(lower?16:7),0,out);
        y=bezier(exitY,exitY-lift*tangent,-12,0,out);
      }
      const scale=.52+.48*popOut(up);
      // Stretch along the way up while moving fast.
      const stretch=.13*Math.sin(Math.PI*up)*(1-.5*up);
      let sx=scale*(1-stretch*.65),sy=scale*(1+stretch);
      let angle=side*(-9*(1-up)+10*Math.sin(Math.PI*out)*(1-out));
      if(time>land){
        const sec=(time-land)*OPEN_MS/1000;
        const fade=Math.exp(-sec/.19);
        const dip=fade*Math.sin(2*Math.PI*2.5*sec);
        y+=dip*bounce;
        x-=side*dip*(lower?6:3.5);
        sx*=1+.12*dip;sy*=1-.14*dip;
        angle+=side*7*fade*Math.sin(2*Math.PI*1.8*sec+.5);
      }
      frames.push({offset:time,transform:'translate(-50%,-50%) translate('+x+'px,'+y+'px) rotate('+angle+'deg) scale('+sx+','+sy+')'});
    }
    frames[frames.length-1].transform='translate(-50%,-50%) translate(0px,0px) rotate(0deg) scale(1,1)';
    const clear=delay+rise;
    track(cat,[{offset:0,zIndex:3},{offset:clear-.0001,zIndex:3},{offset:clear,zIndex:5},{offset:1,zIndex:5}]);
    track(cat,frames);
  });
}

// A portrait card fits in this landscape envelope on its side. Keep it at its
// packed size until the lower edge has cleared the pocket.
function beginOpening(){
  const frame=stage.querySelector('.mailer').getBoundingClientRect();
  const card=$('letter').getBoundingClientRect();
  const origin=stage.getBoundingClientRect();
  const base=paperLayer('base','.lining',frame,origin);
  const fore=paperLayer('fore','.pocket',frame,origin);
  const hinge=paperLayer('hinge','.lid',frame,origin);
  const flap=hinge.firstElementChild;
  const inside=document.createElement('span');
  inside.className='paper-inside';
  flap.append(inside);

  const width=frame.width,height=frame.height;
  // The white side faces outward while the card sits in the envelope.
  // The open Figma frame places the edge 37px above its 562 x 371 body.
  const packedWidth=width*461/562,packedHeight=height*.82;
  const turnSideways=card.height>card.width;
  const startScaleX=(turnSideways?packedHeight:packedWidth)/card.width;
  const startScaleY=(turnSideways?packedWidth:packedHeight)/card.height;
  const startY=frame.top+height*.08+packedHeight/2-(card.top+card.height/2);
  const frames={envelope:[],card:[],flap:[],order:[],inside:[],verso:[],shade:[]};
  let aboveCard=true;
  for(let step=0;step<=64;step++){
    const t=step/64;
    const peek=ramp(t,.18,.37);
    const free=ramp(t,.45,.78);
    const settle=ramp(t,.64,1);
    const openAngle=180*ramp(t,0,.36);
    const fall=ramp(t,.66,.98);
    const sway=Math.sin(Math.PI*free);
    const envelopeX=width*(-.043*free-.022*fall);
    const envelopeY=height*(.43*free+.47*fall);
    const envelopeRoll=-3.3*free-2.3*fall;
    frames.envelope.push({
      transform:'translate('+envelopeX+'px,'+envelopeY+'px) rotate('+envelopeRoll+'deg)',
      opacity:1-ramp(t,.70,.97)
    });
    const x=width*(.065*free+.012*sway)*(1-settle);
    const y=(startY-height*(.08+37/371)*peek-height*.37*free)*(1-settle);
    const angle=((turnSideways?-90:0)+2.8*sway)*(1-ramp(t,.61,.975));
    const unpack=ramp(t,.61,.99);
    const scaleX=startScaleX+(1-startScaleX)*unpack;
    const scaleY=startScaleY+(1-startScaleY)*unpack;
    const faceTurn=180*(1-ramp(t,.55,.94));
    frames.card.push({transform:'translate('+x+'px,'+y+'px) rotate('+angle+'deg) rotateY('+faceTurn+'deg) scale('+scaleX+','+scaleY+')'});
    frames.flap.push({transform:'rotateX('+openAngle+'deg)'});
    frames.inside.push({opacity:ramp(openAngle,72,98)});
    frames.verso.push({opacity:faceTurn>=90?1:0});
    // Swap sides when the folded paper is edge-on, so it never cuts through the photo.
    const inFront=openAngle<89;
    if(inFront!==aboveCard){
      frames.order.push({offset:t-.0001,zIndex:6},{offset:t,zIndex:1});
      aboveCard=inFront;
    }
    frames.shade.push({opacity:.42*Math.sin(Math.PI*ramp(openAngle,0,150))});
  }
  frames.order.unshift({offset:0,zIndex:6});
  frames.order.push({offset:1,zIndex:1});
  const shade=document.createElement('span');
  shade.className='mouth-shadow';
  fore.prepend(shade);
  stage.dataset.phase='opening';
  $('tap').hidden=true;

  const tracks=[];
  function track(node,keyframes){
    const animation=node.animate(keyframes,{duration:OPEN_MS,fill:'both'});
    animation.pause();
    animation.currentTime=0;
    tracks.push(animation);
    motions.push(animation);
  }
  for(const node of [base,fore,hinge])track(node,frames.envelope);
  track(hinge,frames.order);
  track(flap,frames.flap);
  track(inside,frames.inside);
  track(stage.querySelector('.letter-reverse'),frames.verso);
  track(shade,frames.shade);
  track($('letter'),frames.card);
  track($('letterImage').querySelector('.foil-sweep'),[
    {offset:0,transform:'translateX(-125%)',opacity:0},
    {offset:.69,transform:'translateX(-125%)',opacity:0},
    {offset:.82,transform:'translateX(-20%)',opacity:.85},
    {offset:1,transform:'translateX(125%)',opacity:0}
  ]);
  if(!reduced())animateCatBurst(frame,track);
  opening={tracks,version:sceneVersion,playing:false};
  return opening;
}

async function finishOpening(forward){
  const scene=opening;
  if(!scene||scene.playing)return;
  scene.playing=true;
  $('flapButton').disabled=true;
  for(const animation of scene.tracks){
    if(reduced()){
      animation.currentTime=forward?OPEN_MS:0;
    }else{
      animation.playbackRate=forward?1:-1.55;
      animation.play();
    }
  }
  if(!reduced())await Promise.all(scene.tracks.map(a=>a.finished.catch(()=>{})));
  if(scene.version!==sceneVersion)return;
  stage.dataset.phase=forward?'revealed':'back';
  cleanScene();
  if(forward){
    $('letter').inert=false;
    $('download').hidden=false;
    $('letter').focus({preventScroll:true});
  }else{
    $('flapButton').disabled=false;
    $('tap').hidden=false;
    $('flapButton').focus({preventScroll:true});
  }
}

const flapButton=$('flapButton');
flapButton.onclick=()=>{
  if(phase()!=='back')return;
  beginOpening();
  finishOpening(true);
};
flapButton.addEventListener('pointerdown',event=>{
  if(!event.isPrimary||event.button!==0||phase()!=='back'||reduced())return;
  pull={id:event.pointerId,startY:event.clientY,distance:Math.max(60,stage.querySelector('.mailer').clientHeight*.42),progress:0};
  flapButton.setPointerCapture(event.pointerId);
});
flapButton.addEventListener('pointermove',event=>{
  if(pull?.id!==event.pointerId)return;
  const dy=pull.startY-event.clientY;
  if(!opening && dy<7)return;
  const scene=opening||beginOpening();
  pull.progress=Math.min(1,Math.max(0,dy/pull.distance));
  for(const animation of scene.tracks)animation.currentTime=pull.progress*OPEN_MS*.38;
});
function releaseFlap(event,cancelled){
  if(pull?.id!==event.pointerId)return;
  const commit=!cancelled && pull.progress>=.22;
  pull=null;
  if(opening)finishOpening(commit);
}
flapButton.addEventListener('pointerup',event=>releaseFlap(event,false));
flapButton.addEventListener('pointercancel',event=>releaseFlap(event,true));
flapButton.addEventListener('lostpointercapture',event=>releaseFlap(event,true));
// Any tap on the reader moves the envelope on to its next step.
$('reader').addEventListener('click',event=>{
  if(event.target.closest('#back,#download,a'))return;
  if(phase()==='front' && !$('envelope').disabled)$('envelope').click();
  else if(phase()==='back' && !flapButton.disabled && !opening)flapButton.click();
});
const revealedCard=$('letter');
let cardDrag=null;
function resetCardTilt(){
  const active=cardDrag;
  cardDrag=null;
  if(active && revealedCard.hasPointerCapture(active.id))revealedCard.releasePointerCapture(active.id);
  revealedCard.classList.remove('is-dragging');
  for(const name of ['--tilt-x','--tilt-y','--tilt-roll','--light-x','--light-y'])revealedCard.style.removeProperty(name);
}
revealedCard.addEventListener('dragstart',event=>event.preventDefault());
revealedCard.addEventListener('pointerdown',event=>{
  if(phase()!=='revealed'||!event.isPrimary||event.button!==0)return;
  const note=event.target.closest('.cardtext');
  if(note && note.scrollHeight>note.clientHeight+1)return;
  cardDrag={id:event.pointerId,x:event.clientX,y:event.clientY};
  revealedCard.setPointerCapture(event.pointerId);
  revealedCard.classList.add('is-dragging');
});
revealedCard.addEventListener('pointermove',event=>{
  if(cardDrag?.id!==event.pointerId)return;
  const dx=Math.tanh((event.clientX-cardDrag.x)/85);
  const dy=Math.tanh((event.clientY-cardDrag.y)/85);
  revealedCard.style.setProperty('--light-x',(42+dx*48)+'%');
  revealedCard.style.setProperty('--light-y',(35+dy*46)+'%');
  if(reduced())return;
  revealedCard.style.setProperty('--tilt-x',(-dy*8)+'deg');
  revealedCard.style.setProperty('--tilt-y',(dx*10)+'deg');
  revealedCard.style.setProperty('--tilt-roll',(dx*1.4)+'deg');
});
for(const type of ['pointerup','pointercancel','lostpointercapture']){
  revealedCard.addEventListener(type,event=>{if(cardDrag?.id===event.pointerId)resetCardTilt()});
}
window.addEventListener('blur',resetCardTilt);
