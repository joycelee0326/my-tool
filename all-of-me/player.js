'use strict';
const $ = id => document.getElementById(id);
const beat = 60 / 132;
const hands = {lh:'左手', rh:'右手'};
const saved = {lh:{index:0, time:0}, rh:{index:0, time:0}};
const stamp = time => {
  const cs = Math.round(time * 100);
  return Math.floor(cs/6000) + ':' + (Math.floor(cs/100)%60).toString().padStart(2,'0') +
         '.' + (cs%100).toString().padStart(2,'0');
};
let hand, clip, audio, source = 'piano', drawing, lastKey, pending;
const position = () => pending ?? audio.currentTime;
const lengthOfClip = () => clip.stop - clip.start;
const pressed = (id, flag) => $(id).setAttribute('aria-pressed', String(flag));

function showList() {
  const clips = library[hand];
  $('list').innerHTML = clips.map((l,i) =>
    '<button data-index="'+i+'"><small>'+l.id+'</small>'+l.title+
    '<small>'+stamp(l.ev[0].t).slice(0,-3)+'</small></button>').join('');
  $('jump').innerHTML = clips.map((l,i) =>
    '<option value="'+i+'">'+l.id+'　'+l.title+'</option>').join('');
  $('solo').textContent = hands[hand] + '示範';
  $('order').textContent = hand==='lh' ? '和弦順序' : '音符順序';
  for (const id of Object.keys(hands)) pressed(id, hand===id);
}

function select(nextHand, index, remember=false) {
  if (audio) saved[hand].time = audio.ended ? 0 : position();
  const switching = hand !== nextHand;
  hand = nextHand;
  if (switching) showList();
  const clips = library[hand];
  const i = (index + clips.length) % clips.length;
  const state = saved[hand];
  if (!remember || i!==state.index) state.time=0;
  state.index=i;
  clip=clips[i];
  history.replaceState(null,'','#'+hand+'-'+clip.id);
  $('jump').value=i;
  const nav=$('list');
  Array.from(nav.children).forEach((button,j)=>button.setAttribute('aria-current',String(i===j)));
  const row=nav.children[i];
  const a=row.getBoundingClientRect(), b=nav.getBoundingClientRect();
  if (a.top<b.top) nav.scrollTop+=a.top-b.top;
  if (a.bottom>b.bottom) nav.scrollTop+=a.bottom-b.bottom;
  $('ref').textContent=clip.id+'　·　'+clip.ref;
  $('title').textContent=clip.title;
  $('tip').textContent=clip.tip;
  $('end').textContent=stamp(clip.stop);
  $('range').max=lengthOfClip();
  $('events').innerHTML=clip.ev.map((e,j)=>
    '<button data-index="'+j+'"><small>'+stamp(e.t)+'</small>'+
    (hand==='lh'?e.chord:e.notes)+'</button>').join('');
  drawRoll();
  loadAudio(state.time);
}

function drawRoll() {
  const scale=600/lengthOfClip();
  let svg='';
  const all=clip.ev.flatMap(e=>e.midi);
  const hi=Math.max(...all), lo=Math.min(...all);
  for(let q=0; q<=clip.bars*4; q++) {
    const x=(clip.st+q*beat-clip.start)*scale;
    if(x<0 || x>=599) continue;
    svg+='<path d="M'+x+' 22v110" stroke="'+(q%4?'#dcd7cd':'#998f7f')+
      '" stroke-width="'+(q%4?1:2)+'"/><text x="'+(x+4)+'" y="16" font-size="14" fill="#625f55">'+(q%4+1)+'</text>';
  }
  for(const e of clip.ev) {
    const offset=(e.t-clip.st)/beat;
    const color=Math.abs(offset-Math.round(offset))>.19?'#b44929':'#176359';
    for(const note of e.midi) {
      const y=29+(hi-note)*88/Math.max(7,hi-lo);
      svg+='<rect x="'+(e.t-clip.start)*scale+'" y="'+y+'" height="5" rx="2" width="'+
        Math.max(2,e.d*scale)+'" fill="'+color+'"/>';
    }
  }
  $('beats').innerHTML='<svg viewBox="0 0 600 134" aria-hidden="true">'+svg+'</svg>';
}

function keyboard(notes) {
  let whites='', blacks='', count=0;
  // Start and end on white keys, using a fixed range for each hand.
  const from=hand==='lh'?48:53, to=hand==='lh'?65:88;
  for(let m=from; m<=to; m++) {
    const black=[1,3,6,8,10].includes(m%12);
    const x=count*34-(black?10:0), hit=notes.includes(m);
    let key='<rect x="'+(x+1)+'" y="1" rx="3" width="'+(black?18:32)+'" height="'+
      (black?59:99)+'" stroke="#a9aaa2" fill="'+(hit?'#176359':black?'#24241f':'white')+'"/>';
    if (hit) key+='<circle cx="'+(x+(black?10:17))+'" cy="'+(black?49:85)+'" r="5" fill="'+
      (m===Math.max(...notes)?'#ffa479':'#dafff8')+'"/>';
    if (black) blacks+=key;
    else {
      const label='C D EF G A B'[m%12]+(Math.floor(m/12)-1);
      whites+=key+'<text x="'+(x+17)+'" y="116" text-anchor="middle" font-size="12" fill="#42443c">'+label+'</text>';
      count++;
    }
  }
  $('keys').classList.toggle('wide',hand==='rh');
  $('keys').innerHTML='<svg viewBox="0 0 '+count*34+' 120" aria-hidden="true">'+whites+blacks+'</svg>';
}

function draw(t) {
  const absolute=t+clip.start;
  $('line').style.left=Math.min(100,100*t/lengthOfClip())+'%';
  $('range').value=t;
  $('now').textContent=stamp(absolute);
  const i=Math.max(0,clip.ev.findLastIndex(e=>e.t<=absolute+.0001));
  const e=clip.ev[i], on=absolute>=e.t-.0001 && absolute<e.t+e.d;
  const key=i+'-'+on;
  if (lastKey===key) return;
  lastKey=key;
  $('state').textContent=on ? hands[hand]+'按下　·　約 '+e.d.toFixed(2)+' 秒'
    : (absolute<e.t?'預覽第一個起音':'休止　·　保留上一個手形');
  $('keys').style.opacity=on?'1':'.56';
  $('chord').textContent=e.chord;
  $('note').textContent=e.notes;
  $('deg').textContent=e.degrees;
  Array.from($('events').children).forEach((b,j)=>b.classList.toggle('lit',j===i));
  keyboard(e.midi);
}

function frame() {
  cancelAnimationFrame(drawing);
  draw(position());
  $('play').textContent=audio.paused?'▶ 播放':'Ⅱ 暫停';
  if (!audio.paused) drawing=requestAnimationFrame(frame);
}
function seek(t) {
  t=Math.max(0,Math.min(t,lengthOfClip()));
  if (audio.readyState>=1) {
    pending=null;
    audio.currentTime=t;
  } else pending=t;
  draw(t);
}
function play() {
  if (audio.error) loadAudio(position(),false);
  if (audio.ended || position()>=lengthOfClip()-.005) seek(0);
  const current=audio;
  current.play().catch(error=>{
    if (audio===current && error.name!=='AbortError') {
      $('status').textContent='無法播放，請確認網路後再按播放。';
      frame();
    }
  });
}
function loadAudio(time, resume=audio && !audio.paused) {
  if(audio) {
    audio.onpause=audio.onplay=audio.onended=audio.onloadedmetadata=audio.onerror=null;
    audio.pause();
  }
  pressed('solo',source==='solo');
  pressed('piano',source==='piano');
  $('status').textContent='';
  audio=new Audio();
  audio.preload='auto';
  audio.loop=$('loop').checked;
  audio.preservesPitch=true;
  audio.defaultPlaybackRate=audio.playbackRate=Number($('speed').value);
  pending=time;
  lastKey=null;
  audio.onloadedmetadata=()=>{
    if (pending!==null) seek(pending);
    audio.playbackRate=Number($('speed').value);
  };
  audio.onerror=()=>{$('status').textContent='此段音訊載入失敗，請確認網路後按播放重試。';};
  audio.onplay=audio.onpause=audio.onended=frame;
  audio.src='audio/'+hand+'-'+clip.id+'-'+source+'.wav';
  frame();
  if (resume) play();
}
function route() {
  const match=/^#(lh|rh)-(\d{2})$/.exec(location.hash);
  if(match && library[match[1]][Number(match[2])-1]) select(match[1],Number(match[2])-1);
  else select('lh',0);
}
for(const h of Object.keys(hands)) $(h).onclick=()=>{
  if(h!==hand) select(h,saved[h].index,true);
};
for(const id of ['piano','solo']) $(id).onclick=()=>{
  if(source!==id) {
    source=id;
    loadAudio(position());
  }
};
$('list').onclick=event=>{
  const button=event.target.closest('button');
  if(button) select(hand,Number(button.dataset.index));
};
$('jump').onchange=e=>select(hand,Number(e.target.value));
$('events').onclick=event=>{
  const button=event.target.closest('button');
  if(button) seek(clip.ev[button.dataset.index].t-clip.start);
};
$('prev').onclick=()=>select(hand,saved[hand].index-1);
$('next').onclick=()=>select(hand,saved[hand].index+1);
$('play').onclick=()=>audio.paused?play():audio.pause();
$('home').onclick=()=>seek(0);
$('speed').onchange=e=>{audio.playbackRate=Number(e.target.value);};
$('loop').onchange=e=>{audio.loop=e.target.checked;};
$('range').oninput=e=>seek(Number(e.target.value));
$('roll').onclick=e=>{
  const rect=$('roll').getBoundingClientRect();
  seek((e.clientX-rect.left)/rect.width*lengthOfClip());
};
window.addEventListener('hashchange',route);
route();
