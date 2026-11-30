const growthKey='oshi-recap-demo-v1';
const squadName='루나 응원단';
function freshGrowth(){return {self:{level:4,xp:9},club:{level:2,xp:48},fans:{}}}
function loadGrowth(){try{return JSON.parse(localStorage.getItem(growthKey))||freshGrowth()}catch{return freshGrowth()}}
function applyGain(track,gain,need){
  const before=track.level;
  track.xp+=gain;
  while(track.xp>=need(track.level)){track.xp-=need(track.level);track.level++}
  return {...track,before,gain,need:need(track.level)};
}
function growthReceipt(example){
  const state=example?freshGrowth():loadGrowth();
  const chat=example?[6,4,3,1,2,2]:chatCounts;
  const tips=example?[21000,10000,50000,0,0,0]:tipTotals;
  const ranking=names.map((name,id)=>({name,won:tips[id]})).filter(x=>x.won>0).sort((a,b)=>b.won-a.won);
  const fans=[];
  names.forEach((name,id)=>{
    if(!chat[id]&&!tips[id])return;
    const track=state.fans[name]||{level:1,xp:0};
    const entry=applyGain(track,5+Math.min(chat[id],10)*2,l=>20*l);
    state.fans[name]=track;
    fans.push({name,...entry});
  });
  fans.sort((a,b)=>b.gain-a.gain);
  const self=applyGain(state.self,example?85:Math.round(30+score*.12),l=>10+Math.floor(l*.5));
  const club=applyGain(state.club,fans.length*5,l=>30*l);
  if(!example){try{localStorage.setItem(growthKey,JSON.stringify(state))}catch{}}
  return {self,club,fans,ranking};
}
function growthLine(name,x,kind){
  const levelUp=x.level>x.before;
  const cue=levelUp?'<img class="level-cue" src="'+broadcastAsset('recap-level-up')+'" alt="레벨 상승">':'';
  const ratio=Math.min(100,Math.max(0,100*x.xp/x.need));
  return '<div class="growthline" data-xp="'+kind+'"><div><img class="xp-kind" alt="" src="'+broadcastAsset('xp-'+kind)+'"><b>'+name+'</b><span>Lv.'+x.before+(levelUp?' → '+x.level:'')+'</span>'+cue+'<em>+'+x.gain+' EXP</em></div><div class="track" role="progressbar" aria-label="'+name+' 경험치" aria-valuemin="0" aria-valuenow="'+x.xp+'" aria-valuemax="'+x.need+'"><i style="width:'+ratio+'%"></i></div><small>'+x.xp+' / '+x.need+' EXP</small></div>';
}
function addResultTabs(result,data){
  const article=result.querySelector('article');
  const summary=document.createElement('div');
  const actions=article.querySelector('.actions');
  for(const selector of ['.lead','dl','.tail'])summary.append(article.querySelector(selector));
  summary.insertAdjacentHTML('beforeend',growthLine('내 방송',data.self,'stream'));
  const area=document.createElement('div');area.className='tabbody';
  const tabs=document.createElement('nav');tabs.className='resulttabs';
  const contents=[summary.outerHTML,
    '<ol class="ranks">'+data.ranking.map(x=>{
      const rank=data.ranking.findIndex(v=>v.won===x.won)+1;
      return '<li data-rank="'+rank+'"><small>'+String(rank).padStart(2,'0')+'</small><b>'+x.name+'</b><em>₩'+x.won.toLocaleString()+'</em></li>';
    }).join('')+'</ol>'+(data.ranking.length?'':'<p>이번 방송에는 후원이 없었어요.</p>'),
    growthLine(squadName,data.club,'fanclub')+data.fans.map(x=>growthLine('애청자 · '+x.name,x,'regular')).join('')+(data.fans.length?'':'<p>이번 방송의 애청자 참여 기록이 없어요.</p>')];
  function open(i){area.innerHTML=contents[i];area.scrollTop=0;[...tabs.children].forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)))}
  ['방송 성적','후원 랭킹','팬 성장'].forEach((title,i)=>{const b=document.createElement('button');b.textContent=title;b.onclick=()=>open(i);tabs.append(b)});
  article.insertBefore(tabs,actions);article.insertBefore(area,actions);open(0);
}
