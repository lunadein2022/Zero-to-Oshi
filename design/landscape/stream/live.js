const broadcastAsset = id => 'assets/broadcast/' + id + '.svg';
const $=s=>document.querySelector(s);
const mode=document.body.dataset.mode||'demo',demo=mode==='demo',motion=matchMedia('(prefers-reduced-motion:reduce)').matches;
const names=['귤껍질','새벽연필','낮은도','세이브냥','모서리','막차'],colors=['#ffb99b','#9bc9ff','#d7b2ff','#a4ddb6','#f8cf8e','#ffc0dd'];
const msgs=['오늘도 출석이요','이 노래 전주 진짜 좋다','ㅋㅋㅋㅋㅋ','방금 윙크 봤어?','별 브로치 반짝이는 거 귀엽다','첫 소절부터 좋다…','👏👏👏','마이크 오늘 잘 들려요','저번 클립 보고 왔어요','다음 곡도 신청해도 돼요?','루나 파이팅 💜','오늘 선곡 내 취향'];
const gameChat=['민트 떴다','첫 공연 에피소드구나','ㅋㅋㅋㅋㅋ','다음 대사 궁금해','이 장면 좋아해요','리허설 복선인가?','👏👏👏','루나 표정 봐 ㅋㅋ','이 게임 제목 뭐예요?','선택지 곧 나오나요?','민트 파이팅 💚','같이 읽으니까 재밌다'];
const messageAt=i=>(document.body.classList.contains('b')?gameChat:msgs)[i%msgs.length];
const labels=['ㅋㅋ','고마워','헐!','대답','차단','필살기'],icons=['laugh','heart','wow','chat','shield','bolt'];
$('#app').innerHTML='<section class="stage"><img class="avatar" src="assets/characters/luna-idol.png" alt="방송 중인 루나"><div class="sparkfield"></div><div class="top"><span class="tag">● LIVE</span><b>루나</b><b id="clock"></b></div><div class="score"><small>방송 점수</small><b>0</b><em></em></div><div class="pop"></div><div class="foot"><span>♫　노래 방송</span><button id="pause">Ⅱ　일시정지</button></div></section><section class="channel"><header><i></i>실시간 채팅<small id="viewers"></small></header><div class="log" role="log" aria-label="시청자 채팅"></div><div class="action"></div><div class="react"></div><div class="tray"><span>텐션</span><i class="meter"></i><button id="speed">1×</button><button id="auto">AUTO</button><button id="mini">리듬 도전</button></div></section>';
const gameScene=document.createElement('div');
gameScene.className='gamefeed';
gameScene.innerHTML='<img src="assets/characters/avatar_mint_neutral.webp" alt="게임 속 민트"><article><b>민트</b><p></p><button>다음 대사 ▸</button></article>';
$('.stage').prepend(gameScene);
const dialogue=['오늘 첫 공연이지? 네 몫의 응원봉도 챙겼어.','리허설 때 네 목소리, 맨 뒷줄까지 들리더라.','가자. 다들 널 기다리고 있어!'];
let beat=0;
const nextLine=()=>gameScene.querySelector('p').textContent=dialogue[beat%dialogue.length];
nextLine();gameScene.querySelector('button').onclick=()=>{beat++;nextLine()};
const switcher=document.createElement('button');
switcher.textContent=document.body.classList.contains('b')?'소통 방송':'게임 방송';
switcher.onclick=()=>{const game=document.body.classList.toggle('b');switcher.textContent=game?'소통 방송':'게임 방송'};
$('.foot').prepend(switcher);
let combo=0,maxCombo=0,score=0,shown=0,age=0,n=0,speed=1,auto=true,paused=false,expiry=0,raf=0,pending=false,last=performance.now(),finished=false;
const chatCounts=Array(6).fill(0),tipTotals=Array(6).fill(0);
function line(id,msg,kind=''){if(!kind)chatCounts[id%6]++;const box=$('.log'),follow=box.scrollTop+box.clientHeight>=box.scrollHeight-6;const row=document.createElement('div');row.className='line '+kind;row.innerHTML='<time>'+clock(age)+'</time><b style="color:'+colors[id%6]+'">'+(kind==='combo'?'방송':names[id%6])+'</b>';if(!kind && id%6<3){
  const badge=document.createElement('img');
  badge.className='chat-badge';
  badge.src=broadcastAsset(['chat-regular','chat-fanclub','chat-moderator'][id%6]);
  badge.alt=['애청자','팬클럽','모더레이터'][id%6];
  row.insertBefore(badge,row.querySelector('b'));
}row.append(msg);box.append(row);if(follow)box.scrollTop=box.scrollHeight}
function clock(t){const v=Math.floor(t);return Math.floor(v/60)+':'+String(v%60).padStart(2,'0')}
function timer(){const s=Math.floor(age);$('#clock').textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
function showOverlay(markup, life, effect=''){
  const stage=$('.stage');
  const panel=$('.pop');
  panel.innerHTML=markup;
  panel.dataset.effect=effect;
  expiry=age+life;
  const jackpot=effect==='tip-jackpot-frame';
  stage.classList.toggle('gold',jackpot);
  stage.classList.toggle('special',effect==='tip-special-frame');
  const field=$('.sparkfield');
  field.classList.toggle('jackpot',jackpot);
  field.innerHTML=jackpot&&!motion?Array.from({length:32},(_,i)=>
    '<i style="--x:'+((i*37)%92)+'%;--y:'+((i*23)%95)+'%;--s:'+(8+(i%6)*3)+'px;--d:-'+(i%10)/10+'s"></i>'
  ).join(''):'';
}
function pop(title,detail,life=3,effect=''){
  showOverlay('<small>루나의 라이브</small><strong>'+title+'</strong><span>'+detail+'</span>',life,effect);
}
function clearPop(){
  const panel=$('.pop');
  panel.replaceChildren();
  delete panel.dataset.effect;
  const field=$('.sparkfield');
  field.replaceChildren();
  field.classList.remove('jackpot');
  $('.stage').classList.remove('gold','special');
}
function points(v){score+=v;cancelAnimationFrame(raf);const from=shown,start=performance.now();function frame(now){const t=motion?1:Math.min(1,(now-start)/300);shown=Math.round(from+(score-from)*t);$('.score b').textContent=shown.toLocaleString();if(t<1)raf=requestAnimationFrame(frame)}raf=requestAnimationFrame(frame)}
function hit(){combo++;maxCombo=Math.max(maxCombo,combo);let p=10+2*Math.min(combo,10);points(p);$('.score em').textContent=combo+' COMBO　+'+p;if(combo>=3)line(2,combo+' 콤보　+'+p,'combo')}
let tipsTotal=0;
function donation(v){const sender=v>=50000?2:v>=20000?0:v>=10000?1:0;tipTotals[sender]+=v;tipsTotal+=v;const big=v>=50000;line(sender,'₩'+v.toLocaleString()+' 후원　오늘 무대 최고예요!','tip');if(v>=10000)pop('₩'+v.toLocaleString(),names[sender]+(v>=20000?' 님의 스페셜 응원 ✦':' 님이 후원했어요'),big?4:2,big?'tip-jackpot-frame':v>=20000?'tip-special-frame':'tip-cut-in')}
function choices(raid=false){pending=true;$('.action').innerHTML='<b>'+(raid?'레이드 손님에게 첫 인사':'귤껍질　목소리가 작아요')+'</b><br>';for(const str of (raid?['대표 장면 소개','평소 코너로 맞이']:['음량을 맞춘다','마계 통신 탓을 한다'])){const b=document.createElement('button');b.textContent=str;b.onclick=()=>{pending=false;$('.action').innerHTML='';line(0,'선택　'+str,'combo');setKeys()};$('.action').append(b)}setKeys()}
function setKeys(){document.querySelectorAll('.react button').forEach(b=>b.disabled=pending||finished)}
for(let i=0;i<6;i++){const b=document.createElement('button');b.innerHTML='<img src="assets/icons/'+icons[i]+'.svg">'+labels[i];b.onclick=()=>{if(paused||finished)return;if(i===5){points(50);pop('필살기 발동','타이밍 판정 예시　+50',2)}else hit()};$('.react').append(b)}
$('#pause').onclick=()=>{paused=!paused;$('#pause').textContent=paused?'▶　재개':'Ⅱ　일시정지'};$('#speed').onclick=()=>{$('#speed').textContent=(speed=3-speed)+'×'};$('#auto').onclick=()=>{$('#auto').textContent=(auto=!auto)?'AUTO':'수동'};$('#mini').onclick=()=>{if(!pending&&!finished)location.href='screens/27.html'};
function buffs(){
  const cards=[['buff-squad','응원단','경험치 +5%'],['buff-equipped','착용 룩','경험치 +8%']];
  const items=cards.map(([icon,label,value])=>'<div><img alt="" src="'+broadcastAsset(icon)+'"><small>'+label+'</small><b>'+value+'</b></div>').join('');
  showOverlay('<div class="buff-cards" aria-label="방송 시작 효과">'+items+'</div>',2.4,'buff-card-frame');
}
function recap(){
  if(finished)return;
  finished=true;
  cancelAnimationFrame(raf);
  const example=mode==='recap'||mode==='end';
  const result=document.createElement('section');
  result.className='result';
  const stats=[['최종 방송 품질','1.18배'],['평균 텐션','82 / 100'],['팔로워 변화','+7명'],['최고 동시 시청','12명'],['순 시청자','18명'],['재방문 시청자','4명']];
  const rows=stats.map(([label,value],i)=>'<div><dt>'+label+'</dt><dd class="'+(i===2?'accent':'')+'">'+value+'</dd></div>').join('');
  result.innerHTML='<img class="portrait" src="assets/characters/luna-idol.png" alt=""><article><small class="kicker">LUNA　 /　 AFTER LIVE</small><h1>오늘의 방송 결산</h1><div class="lead"><div class="rank" aria-label="방송 등급 A">A</div><div><label>최종 방송 점수</label><strong class="total">'+(example?2480:score).toLocaleString()+'</strong></div></div><dl>'+rows+'</dl><p class="tail">최대 콤보　'+(example?16:maxCombo)+'회　　 채팅 후원　₩'+(example?81000:tipsTotal).toLocaleString()+'</p><div class="actions"><span>루나의 방송 일지　·　시안용 예시</span><a href="screens/08.html">방송실로　→</a></div></article>';
  addResultTabs(result,growthReceipt(example));
  $('#app').replaceChildren(result);
}
function tick(v){line(n%6,messageAt(n++));if(auto&&v%2===0&&!pending)hit();if(v===8)donation(1000);if(v===12)donation(10000);if(v===16)donation(20000);if(v===20||v===45)donation(50000)}
const active=demo||mode==='start',empty=mode==='empty';age=active||empty?0:32;$('#viewers').textContent='시청 중 '+(empty?0:12)+'명';
if(!empty&&!active){for(let i=0;i<36;i++)line(i,messageAt(i));score=1200;points(0)}
if(active){
  buffs();
  const end=document.createElement('button');
  end.textContent='방종';
  end.onclick=recap;
  $('.foot').append(end);
}
if(mode==='combo'){combo=7;hit();pop('8 COMBO','반응 성공　+26',20,'live-combo-frame')}
if(mode==='event')choices();if(mode==='raid'){pop('RAID +3','모모세 리리 님의 시청자가 도착했어요',20);choices(true)}
if(mode==='tip')donation(50000);if(mode==='recap'||mode==='end')recap();if(mode==='pause')$('#pause').click();
if(!finished)timer();window.setInterval(()=>{const now=performance.now(),dt=Math.min(.5,(now-last)/1000);last=now;if(!active||paused||pending||finished||document.hidden)return;let prev=Math.floor(age);age=Math.min(75,age+dt*speed);timer();if(expiry&&age>=expiry){clearPop();expiry=0}if(Math.floor(age)>prev)tick(Math.floor(age));if(age===75)recap()},100);
