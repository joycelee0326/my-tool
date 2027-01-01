const $=s=>document.querySelector(s), icons={
play:'<path fill="currentColor" stroke="none" d="M6 4Q6 1 9 3L21 11Q22 12 21 13L9 21Q6 23 6 20Z"/>',
pause:'<path stroke-width="5" d="M8 5v14m8-14v14"/>',
seek:'<path d="M3 4v6h6M3 10a9 9 0 1 1 2 8"/>',
speed:'<path d="M3 19a10 10 0 1 1 18 0H3Zm8-5 6-6M5 13h1m6-8v1m6 7h1"/><circle cx="11" cy="15" r="1"/>',
repeat:'<path d="m15 2 4 4-4 4M19 6H7q-4 0-4 4v3m6 9-4-4 4-4m-4 4h12q4 0 4-4v-3"/>',
key:'<rect x="1" y="5" width="22" height="15" rx="3"/><path d="M5 9h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1M5 12h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1M8 16h8"/>'}
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24">'+icons[k]+'</svg>'
document.querySelectorAll('[data-i]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.i)))
$('#next').insertAdjacentHTML('beforeend',icon('seek').replace('<svg','<svg class="flip"'))
$('#help').onclick=()=>$('dialog').showModal()
const c=$('canvas'),ctx=c.getContext('2d');c.width=1500;c.height=844
let grad=ctx.createLinearGradient(0,0,1500,0)
;['#226797','#53f6e5','#4aa4e5','#9270ff','#464ac9'].forEach((v,i)=>grad.addColorStop(i/4,v))
ctx.strokeStyle=grad
for(let i=0;i<55;i++){
 let t=i/54;ctx.globalAlpha=.11+.46*Math.pow(Math.cos(t*6),6);ctx.lineWidth=1.35;ctx.beginPath()
 for(let x=0;x<=1500;x+=2){
 let a=x/1500,y=397+(80+105*Math.sin(a*3.14)**2)*Math.sin(a*15+t*3)*Math.cos(a*8-1.1+t*2)+65*(t-.5)+28*Math.sin(a*25+t*3)
 ctx.lineTo(x,y)}
 ctx.stroke()
}
const input=$('#url'),range=$('input[type=range]'),msg=s=>$('#msg').textContent=s
let player,ready=false,rate=1,A=null,B=null,loop=false,serial=0,pending=null,deadline=0,watchdog,api
function parse(s){
 const u=new URL(/^https?:\/\//i.test(s)?s:'https://'+s),h=u.hostname.replace(/^(www|m|music)\./,''),p=u.pathname.split('/')
 let id=h==='youtu.be'?p[1]:['youtube.com','youtube-nocookie.com'].includes(h)?(p[1]==='watch'?u.searchParams.get('v'):['shorts','live','embed'].includes(p[1])?p[2]:''):''
 if(!/^[\w-]{11}$/.test(id||''))throw Error()
 const t=u.searchParams.get('t')||u.searchParams.get('start')||u.hash.slice(3),m=/^(?:(\d+)h)?(?:(\d+)m)?(\d+)?s?$/.exec(t)||[]
 return {id,start:(+m[1]||0)*3600+(+m[2]||0)*60+(+m[3]||0)}
}
function getAPI(){
 if(window.YT?.Player)return Promise.resolve()
 if(!api)api=new Promise((ok,no)=>{window.onYouTubeIframeAPIReady=ok;let s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';s.onerror=no;document.head.append(s);setTimeout(no,12000)})
 return api
}
const speeds=[.25,.5,.75,1,1.25,1.5]
function setRate(v){
 if(ready&&!player.getAvailablePlaybackRates().includes(v)){msg('這部影片暫時不支援此速度。');return}
 rate=v;showRate();if(ready)player.setPlaybackRate(v)
}
function showRate(){[...$('#rates').children].forEach((el,i)=>{el.classList.toggle('on',rate===speeds[i]);el.setAttribute('aria-pressed',rate===speeds[i])})}
speeds.forEach(v=>{let el=document.createElement('button');el.textContent=v+'×';el.onclick=()=>setRate(v);$('#rates').append(el)});showRate()
function state(playing){$('#play').innerHTML=icon(playing?'pause':'play');$('#play').ariaLabel=playing?'暫停':'播放'}
$('form').onsubmit=async e=>{
 e.preventDefault();let info
 try{info=parse(input.value.trim())}catch{msg('請貼上有效的 YouTube 影片連結。');input.focus();return}
 input.blur();msg('');const n=++serial;clearTimeout(watchdog);ready=false;pending=null;player?.destroy();player=null;$('#mount').hidden=true;$('#hint').textContent='正在載入影片…';$('#reset').click();state(false);progress(0,0)
 try{await getAPI()}catch{api=null;if(n===serial){msg('無法連線至 YouTube，請檢查網路後重試。');$('#hint').textContent='載入失敗'}return}
 if(n!==serial)return
 const fail=()=>{if(n!==serial)return;clearTimeout(watchdog);ready=false;state(false);msg('影片無法載入，請確認連線，或換一部允許嵌入的公開影片。')}
 $('#mount').hidden=false;$('#mount').innerHTML='<div id="video"></div>';watchdog=setTimeout(fail,18000)
 player=new YT.Player('video',{width:'100%',height:'100%',videoId:info.id,playerVars:{playsinline:1,origin:location.origin,start:info.start,disablekb:1},events:{
 onReady:()=>{if(n!==serial)return;clearTimeout(watchdog);ready=true;msg('');player.setPlaybackRate(rate);player.playVideo()},
 onError:fail,onStateChange:e=>{if(n!==serial)return;state(e.data===1);if(e.data===1&&player.getPlaybackRate()!==rate)setRate(rate);if(e.data===0&&loop){seek(A);player.playVideo()}},
 onPlaybackRateChange:e=>{if(n===serial){rate=e.data;showRate()}}
 }})
}
function check(){if(ready)return true;input.focus();msg('請先載入 YouTube 影片。');return false}
$('#start').onclick=()=>input.value?$('form').requestSubmit():input.focus()
$('#play').onclick=()=>{if(check())player.getPlayerState()===1?player.pauseVideo():player.playVideo()}
const time=t=>t===null?'--:--':(t>=3600?Math.floor(t/3600)+':':'')+[Math.floor(t/60)%60,Math.floor(t)%60].map(x=>String(x).padStart(2,'0')).join(':')
function current(){let t=player.getCurrentTime()||0;if(Date.now()>deadline||Math.abs(t-pending)<.15)pending=null;return pending??t}
function seek(t){pending=Math.max(0,Math.min(t,player.getDuration()||Infinity));deadline=Date.now()+750;player.seekTo(pending,true)}
function jump(d){if(!check())return;let t=current()+d;if(loop&&(t<A||t>=B)){loop=false;marks()}seek(t)}
$('#back').onclick=()=>jump(-2);$('#next').onclick=()=>jump(2)
function marks(){
 for(const [k,v] of [['a',A],['b',B]])$('#'+k+' span').textContent=time(v)+(v===null?'':'.'+Math.floor(v*10)%10)
 $('#loop').classList.toggle('on',loop);$('#loop').innerHTML=icon('repeat')+(loop?'關閉循環':'開啟循環')
}
$('#reset').onclick=()=>{A=B=null;loop=false;marks();msg('')}
$('#a').onclick=()=>{if(check()){A=current();if(A>=B){B=null;loop=false}marks();msg('')}}
$('#b').onclick=()=>{if(!check())return;let t=current();if(t<=(A??0)){msg('請在起點之後設定 B 終點。');return}A??=0;B=t;marks();msg('')}
$('#loop').onclick=()=>{if(!check())return;if(B===null){msg('請先設定 A 起點和 B 終點。');return}loop=!loop;marks();msg('');if(loop){seek(A);player.playVideo()}}
range.oninput=()=>{if(ready){loop=false;marks();seek(+range.value)}}
function progress(t,d){range.disabled=!d;range.max=d||1;range.value=t;range.style.setProperty('--v',(d?100*t/d:0)+'%');$('#now').textContent=time(t);$('#end').textContent=time(d)}
setInterval(()=>{if(!ready)return;let t=current();if(loop&&t>=B&&player.getPlayerState()===1)seek(A);progress(t,player.getDuration())},80)
document.addEventListener('keydown',e=>{
 if(e.target===input||$('dialog').open||e.ctrlKey||e.altKey||e.metaKey)return
 const key=e.key.toLowerCase(),id={' ':'play',arrowleft:'back',arrowright:'next',a:'a',b:'b',l:'loop'}[key]
 if(id){e.preventDefault();if(!e.repeat||key.startsWith('arrow'))$('#'+id).click()}
 if(['[',']'].includes(key))setRate(speeds.find(v=>v>rate&&key===']')??(key==='['?speeds.filter(v=>v<rate).pop():null)??rate)
})
