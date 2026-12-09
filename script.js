const $ = (s) => document.querySelector(s);
const canvas = $('#gameCanvas');
const ctx = canvas.getContext('2d');

const state = {
  screen:'welcome', player:null, animal:null, day:1, time:8,
  money:100, xp:0, care:0, level:1, grass:0, water:0,
  sound:true, tasks:[], grassPatches:[], animalPos:{x:420,y:310}, animalDir:1,
  outside:false, led:false, particles:[], toastTimer:null, lastSave:Date.now()
};
const world = {w:1200,h:720};
const camera = {x:0,y:0};
const keys = {};

function switchScreen(id){
  document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active','screen-enter'));
  const el=$('#'+id); el.classList.add('active','screen-enter'); state.screen=id;
}

$('#startBtn').addEventListener('click',()=>{switchScreen('creator')});

const appearance={gender:'nam',face:0,hair:'short',hairColor:'#241714',skin:'#d69a68',outfit:'#245a3a',accessory:'none'};
function bindChoices(id,callback){document.querySelectorAll('#'+id+' button').forEach(btn=>btn.addEventListener('click',()=>{document.querySelectorAll('#'+id+' button').forEach(b=>b.classList.remove('selected'));btn.classList.add('selected');callback(btn.dataset.value)}))}
bindChoices('genderOptions',v=>{appearance.gender=v;updatePreview()});
bindChoices('faceOptions',v=>{appearance.face=Number(v);updatePreview()});
bindChoices('hairOptions',v=>{appearance.hair=v;updatePreview()});
bindChoices('hairColors',v=>{appearance.hairColor=v;updatePreview()});
bindChoices('skinColors',v=>{appearance.skin=v;updatePreview()});
bindChoices('outfitColors',v=>{appearance.outfit=v;updatePreview()});
bindChoices('accessories',v=>{appearance.accessory=v;updatePreview()});
function updatePreview(){
  const a=$('#avatarPreview');a.style.setProperty('--hair',appearance.hairColor);a.style.setProperty('--skin',appearance.skin);a.style.setProperty('--outfit',appearance.outfit);
  const css=a.style;a.querySelector && null;
}
$('#confirmCharacter').addEventListener('click',()=>{
  const name=$('#playerName').value.trim()||'Nông dân';
  state.player={name,x:520,y:430,speed:2.8,action:'stand',facing:'down',...appearance};
  state.player.skin=appearance.skin; state.player.hairColor=appearance.hairColor; state.player.outfit=appearance.outfit;
  updatePreview();switchScreen('dialogue');
});

for(const btn of document.querySelectorAll('[data-animal]'))btn.addEventListener('click',()=>{
  const type=btn.dataset.animal; state.animal={type,name:type==='buffalo'?'Trâu vàng':'Bò sữa',full:82,thirst:78,health:92,happy:88,clean:80,state:'Đứng nghỉ'};
  state.animalPos={x:385,y:325};initTasks();
  $('#animalChoices').classList.add('hidden');$('#congrats').textContent='Chúc mừng Ní! Từ hôm nay, Ní chính thức trở thành nông dân. Hãy chăm sóc người bạn mới của mình thật tốt nhé!';$('#congrats').classList.remove('hidden');
  $('#dialogueText').textContent='Xin chào, '+state.player.name+'!';
  setTimeout(()=>{switchScreen('gameScreen');resizeCanvas();renderLoop()},1800);
});

function initTasks(){state.tasks=[
 {key:'grass',text:'Thu hoạch 5 bó cỏ',goal:5,progress:0,done:false,xp:30},
 {key:'feed',text:'Cho vật nuôi ăn',goal:1,progress:0,done:false,xp:25},
 {key:'water',text:'Lấy 1 xô nước',goal:1,progress:0,done:false,xp:25},
 {key:'drink',text:'Cho vật nuôi uống',goal:1,progress:0,done:false,xp:25},
 {key:'clean',text:'Dọn dẹp chuồng',goal:1,progress:0,done:false,xp:20},
 {key:'out',text:'Đưa vật nuôi ra đồng cỏ',goal:1,progress:0,done:false,xp:20},
 {key:'home',text:'Đưa vật nuôi về chuồng',goal:1,progress:0,done:false,xp:20}
]}
function taskProgress(key){const t=state.tasks.find(t=>t.key===key);if(!t||t.done)return;t.progress=Math.min(t.goal,t.progress+1);if(t.progress>=t.goal){t.done=true;state.xp+=t.xp;state.care+=15;state.money+=10;toast('Hoàn thành nhiệm vụ! +'+t.xp+' XP');}}

const grassTemplates=[{x:720,y:390},{x:790,y:430},{x:870,y:360},{x:930,y:470},{x:760,y:520},{x:1050,y:390},{x:990,y:540},{x:680,y:560},{x:850,y:610},{x:1080,y:590},{x:620,y:500},{x:730,y:650}];
function initGrass(){state.grassPatches=grassTemplates.map((g,i)=>({...g,ready:true,cutTimer:0,scale:1}))}

function resizeCanvas(){canvas.width=Math.min(innerWidth,960);canvas.height=Math.min(innerHeight,540)}
window.addEventListener('resize',resizeCanvas);resizeCanvas();

addEventListener('keydown',e=>{const k=e.key.toLowerCase();keys[k]=true;if(['arrowup','arrowdown','arrowleft','arrowright',' ','w','a','s','d'].includes(k))e.preventDefault();if(k==='e'||k===' '){e.preventRepeat=true;interact()}});
addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false});

document.querySelectorAll('[data-key]').forEach(b=>{const k=b.dataset.key; b.addEventListener('pointerdown',()=>keys[k]=true);b.addEventListener('pointerup',()=>keys[k]=false);b.addEventListener('pointerleave',()=>keys[k]=false)});
$('#mobileAction').addEventListener('pointerdown',interact);

function isNear(x,y,tx,ty,r=42){return Math.hypot(x-tx,y-ty)<r}
function clamp(v,a,b){return Math.max(a,Math.min(b,v))}

function interact(){
  if(!state.player||state.screen!=='gameScreen')return;
  const p=state.player;
  p.action='interact';setTimeout(()=>{if(p.action==='interact')p.action='stand'},700);
  const nearGrass=state.grassPatches.find(g=>g.ready&&isNear(p.x,p.y,g.x,g.y,38));
  if(nearGrass){cutGrass(nearGrass);return}
  if(isNear(p.x,p.y,300,470,58)){fillWater();return}
  if(isNear(p.x,p.y,360,300,82)){feedOrDrink();return}
  if(isNear(p.x,p.y,state.animalPos.x,state.animalPos.y,60)){animalCare();return}
  if(isNear(p.x,p.y,530,220,75)){sleepAtHouse();return}
  if(isNear(p.x,p.y,760,430,70)){toggleOutside();return}
  if(isNear(p.x,p.y,470,530,70)){cleanPen();return}
  toast('Đến gần vật thể hơn để tương tác');
}

function cutGrass(g){
  if(state.grass>=30){toast('Túi cỏ đã đầy (tối đa 30 bó)');return}
  g.ready=false;g.cutTimer=18;g.scale=.25;state.player.action='cut';state.grass+=1;taskProgress('grass');toast('Đã thu hoạch 1 bó cỏ');
  state.particles.push({type:'grass',x:g.x,y:g.y,life:30});
}
function fillWater(){
  if(state.water>=8){toast('Xô nước đã đầy');return}
  state.player.action='carry';state.water=8;taskProgress('water');toast('Đã múc đầy xô nước từ giếng');
  state.particles.push({type:'water',x:300,y:470,life:35});
}
function feedOrDrink(){
  if(state.water>0){state.water-=1;state.animal.thirst=Math.min(100,state.animal.thirst+12);state.animal.happy=Math.min(100,state.animal.happy+3);state.animal.state='Uống nước';taskProgress('drink');toast('Đã đổ nước vào máng uống');state.particles.push({type:'water',x:360,y:300,life:30});setTimeout(()=>state.animal.state='Đứng nghỉ',1800);return}
  if(state.grass>0){state.grass-=1;state.animal.full=Math.min(100,state.animal.full+14);state.animal.happy=Math.min(100,state.animal.happy+4);state.animal.state='Đứng ăn cỏ';taskProgress('feed');toast('Đã cho vật nuôi ăn');state.particles.push({type:'eat',x:state.animalPos.x,y:state.animalPos.y,life:30});setTimeout(()=>state.animal.state='Đứng nghỉ',1800);return}
  toast('Cần cỏ trong túi hoặc nước trong xô');
}
function animalCare(){
  state.animal.happy=Math.min(100,state.animal.happy+8);state.animal.state='Vẫy đuôi';state.care+=5;state.xp+=5;toast('Đã vuốt ve - vật nuôi vui hơn');setTimeout(()=>state.animal.state='Đứng nghỉ',1600)
}
function cleanPen(){state.animal.clean=Math.min(100,state.animal.clean+18);state.animal.happy=Math.min(100,state.animal.happy+3);taskProgress('clean');toast('Chuồng đã được dọn sạch')}
function toggleOutside(){state.outside=!state.outside;if(state.outside){taskProgress('out');toast('Đưa vật nuôi ra đồng cỏ')}else{taskProgress('home');toast('Dắt vật nuôi về chuồng')}}
function sleepAtHouse(){if(state.time>=18||state.time<6){nextDay();return}toast('Chỉ nên nghỉ ngơi vào buổi tối')}

function nextDay(){state.day++;state.time=6;state.money+=15;initTasks();toast('Ngày '+state.day+' bắt đầu. Nhận 15 xu!')}

function update(dt){
  if(state.screen!=='gameScreen'||!state.player)return;
  const p=state.player;let dx=0,dy=0;
  if(keys.w||keys.arrowup)dy-=1;if(keys.s||keys.arrowdown)dy+=1;if(keys.a||keys.arrowleft)dx-=1;if(keys.d||keys.arrowright)dx+=1;
  if(dx||dy){const len=Math.hypot(dx,dy);dx/=len;dy/=len;const speed=keys['shift']?4.3:p.speed;
    p.x=clamp(p.x+dx*speed,20,world.w-20);p.y=clamp(p.y+dy*speed,190,world.h-20);p.action=keys['shift']?'run':'walk';p.facing=Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down')
  }else if(p.action==='walk'||p.action==='run')p.action='stand';

  // Keep character out of house walls and pen fence where possible.
  if(p.x>515&&p.x<755&&p.y>205&&p.y<330)p.y=332;

  if(state.led){state.animalPos.x+=(p.x-state.animalPos.x)*.012;state.animalPos.y+=(p.y-state.animalPos.y)*.012}
  else if(state.outside){state.animalPos.x=clamp(state.animalPos.x+Math.sin(Date.now()/900)*.45,650,1080);state.animalPos.y=clamp(state.animalPos.y+Math.cos(Date.now()/1200)*.35,350,650)}
  else {state.animalPos.x=clamp(state.animalPos.x+Math.sin(Date.now()/1500)*.18,320,500);state.animalPos.y=clamp(state.animalPos.y+Math.cos(Date.now()/1800)*.15,280,410)}

  state.grassPatches.forEach(g=>{if(!g.ready){g.cutTimer-=dt/60;if(g.cutTimer<=0){g.ready=true;g.scale=1}}});
  state.particles.forEach(pt=>pt.life-=dt);state.particles=state.particles.filter(pt=>pt.life>0);

  state.time+=dt/3600*0.95;
  if(state.time>=24){nextDay()}
  updateStats(dt);
  updateCamera();updateHUD();
}

let statTick=0;
function updateStats(dt){statTick+=dt;if(statTick<180)return;statTick=0;if(!state.animal)return;
 state.animal.full=Math.max(0,state.animal.full-1);state.animal.thirst=Math.max(0,state.animal.thirst-1.2);state.animal.clean=Math.max(0,state.animal.clean-.35);state.animal.happy=Math.max(0,state.animal.happy-.45);
 if(state.animal.full<20||state.animal.thirst<20||state.animal.clean<18)state.animal.health=Math.max(35,state.animal.health-.7);
 else state.animal.health=Math.min(100,state.animal.health+.15);
 state.animal.state=state.animal.health<50?'Mệt mỏi':state.animal.state;
}

function updateCamera(){if(!state.player)return;camera.x=clamp(state.player.x-canvas.width/2,0,world.w-canvas.width);camera.y=clamp(state.player.y-canvas.height/2,0,world.h-canvas.height)}

function draw(){
  ctx.save();ctx.clearRect(0,0,canvas.width,canvas.height);ctx.translate(-camera.x,-camera.y);
  drawWorld();drawGrass();drawHouse();drawPen();drawWell();drawPlayer();drawAnimal();drawParticles();ctx.restore();drawVignette();
}

function drawWorld(){
  ctx.fillStyle='#78a94d';ctx.fillRect(0,0,world.w,world.h);
  ctx.fillStyle='#d8c17a';ctx.fillRect(0,610,1200,110);ctx.fillRect(520,190,280,350);ctx.fillRect(80,520,520,55);
  ctx.fillStyle='#6c9d42';ctx.fillRect(620,330,580,390);
  ctx.fillStyle='#b8aa6d';ctx.fillRect(300,450,70,70);
  // grass texture
  for(let y=210;y<world.h;y+=24)for(let x=(y%48);x<world.w;x+=36){ctx.fillStyle=(x+y)%3?'#699b40':'#82b458';ctx.fillRect(x,y,3,8)}
  drawRoadDashes();drawFlowers();drawTrees();drawFence();
}
function drawRoadDashes(){ctx.fillStyle='#c5ad6c';for(let x=140;x<520;x+=32){ctx.fillRect(x,545,18,4)}}
function drawFlowers(){
  const colors=['#fff4a3','#ef7d73','#a9b8e8','#fff'];
  for(let i=0;i<36;i++){
    const x=(i*97+50)%1180;
    const y=200+(i*61)%400;
    if((x>620&&y>330)||i%4===0){
      ctx.fillStyle=colors[i%colors.length];ctx.fillRect(x,y,4,4);
      ctx.fillStyle='#5c8e3c';ctx.fillRect(x+1,y+4,2,5);
    }
  }
}
function drawTrees(){[[80,240],[150,210],[1090,220],[1050,280],[900,210],[90,460],[1120,500]].forEach((p,i)=>drawTree(p[0],p[1],i%2))}
function drawTree(x,y,kind){ctx.fillStyle='rgba(40,60,30,.18)';ctx.beginPath();ctx.ellipse(x+8,y+65,38,10,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#7a5230';ctx.fillRect(x-7,y+18,14,55);ctx.fillStyle=kind?'#4d8938':'#397432';for(let i=0;i<5;i++){ctx.beginPath();ctx.arc(x+(i%3)*18-18,y+(i%2)*17,28-i%2*5,0,Math.PI*2);ctx.fill()} }
function drawFence(){ctx.fillStyle='#805a32';ctx.fillRect(250,270,10,150);ctx.fillRect(250,300,260,8);ctx.fillRect(250,350,260,8);for(let x=250;x<510;x+=50){ctx.fillRect(x,260,8,150)}}
function drawHouse(){ctx.fillStyle='rgba(40,60,30,.22)';ctx.fillRect(558,250,210,100);ctx.fillStyle='#9d6635';ctx.beginPath();ctx.moveTo(530,230);ctx.lineTo(660,145);ctx.lineTo(780,230);ctx.closePath();ctx.fill();ctx.fillStyle='#70442a';ctx.beginPath();ctx.moveTo(530,230);ctx.lineTo(660,145);ctx.lineTo(780,230);ctx.lineTo(760,240);ctx.lineTo(660,172);ctx.lineTo(550,240);ctx.closePath();ctx.fill();ctx.fillStyle='#cfaf73';ctx.fillRect(550,230,210,115);ctx.fillStyle='#6c482c';ctx.fillRect(635,270,65,75);ctx.fillStyle=state.time>=18?'#dca43d':'#79a7a0';ctx.fillRect(575,252,38,38)}
function drawPen(){ctx.fillStyle='rgba(40,60,30,.18)';ctx.fillRect(300,270,260,180);ctx.strokeStyle='#71502f';ctx.lineWidth=7;ctx.strokeRect(300,275,260,165);ctx.fillStyle='#8a6339';ctx.fillRect(350,275,12,165);ctx.fillRect(448,275,12,165);ctx.fillStyle='#7c5834';ctx.fillRect(320,310,80,28);ctx.fillRect(405,300,80,38);ctx.fillStyle='#79a1a1';ctx.fillRect(408,304,74,26);ctx.fillStyle='rgba(255,255,255,.5)';ctx.fillRect(414,306,62,5)}
function drawWell(){ctx.fillStyle='rgba(40,60,30,.2)';ctx.beginPath();ctx.ellipse(300,510,48,15,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#7e8d86';ctx.beginPath();ctx.ellipse(300,485,54,30,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#557e80';ctx.beginPath();ctx.ellipse(300,485,38,18,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='rgba(220,245,240,.8)';ctx.beginPath();ctx.ellipse(300,485,25,9,0,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#8a5d32';ctx.fillRect(260,420,8,65);ctx.fillRect(332,420,8,65);ctx.fillRect(252,415,96,10)}

function drawGrass(){state.grassPatches.forEach(g=>{if(!g.ready)return;ctx.save();ctx.translate(g.x,g.y);const sway=Math.sin(Date.now()/500+g.x)*2;ctx.fillStyle='#47792f';for(let i=-12;i<=12;i+=6){ctx.beginPath();ctx.moveTo(i,12);ctx.quadraticCurveTo(i+sway,0,i+sway*1.5,-14-(i%12));ctx.lineTo(i+3,-10);ctx.closePath();ctx.fill()}ctx.restore()})}

function drawPlayer(){const p=state.player;if(!p)return;ctx.save();ctx.translate(p.x,p.y);ctx.fillStyle='rgba(30,40,20,.25)';ctx.beginPath();ctx.ellipse(0,18,18,7,0,0,Math.PI*2);ctx.fill();const walk=p.action==='walk'||p.action==='run';const phase=walk?Math.sin(Date.now()/100):0;ctx.fillStyle=p.outfit||'#245a3a';ctx.fillRect(-14,1,28,32);ctx.fillStyle=p.skin||'#d69a68';ctx.fillRect(-11,-28,22,24);ctx.fillStyle=p.hairColor||'#241714';ctx.fillRect(-12,-30,24,7);if(p.accessory==='hat'){ctx.fillStyle='#d8bb52';ctx.beginPath();ctx.ellipse(0,-31,25,7,0,0,Math.PI*2);ctx.fill();ctx.fillRect(-14,-38,28,8)}if(p.accessory==='scarf'){ctx.fillStyle='#b43e32';ctx.fillRect(-13,2,26,6)}ctx.fillStyle='#553b25';ctx.fillRect(-12+(phase>0?phase:0),32,9,12);ctx.fillRect(3-(phase>0?phase:0),32,9,12);if(p.action==='cut'||p.action==='interact'){ctx.fillStyle='#b99a51';ctx.save();ctx.translate(16,5);ctx.rotate(-.8);ctx.fillRect(0,0,4,28);ctx.restore()}if(p.action==='carry'){ctx.fillStyle='#b7a477';ctx.beginPath();ctx.ellipse(18,18,10,13,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#8aa2b0';ctx.fillRect(10,15,16,10)}ctx.fillStyle='#fff';ctx.font='bold 13px Trebuchet MS';ctx.textAlign='center';ctx.fillText(p.name,0,-46);ctx.restore()}

function drawAnimal(){if(!state.animal)return;const a=state.animalPos;ctx.save();ctx.translate(a.x,a.y);ctx.fillStyle='rgba(30,40,20,.25)';ctx.beginPath();ctx.ellipse(0,25,38,10,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=state.animal.type==='buffalo'?'#5b4a35':'#d7d0b4';ctx.beginPath();ctx.ellipse(0,5,38,23,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#3e3328';ctx.beginPath();ctx.arc(32,0,18,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#2b251f';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(22,-10);ctx.quadraticCurveTo(5,-35,-4,-16);ctx.moveTo(42,-8);ctx.quadraticCurveTo(55,-32,62,-15);ctx.stroke();ctx.fillStyle='#f4efe1';ctx.fillRect(-9,-4,20,28);ctx.fillStyle='#765e42';ctx.fillRect(-32,20,8,18);ctx.fillRect(22,20,8,18);ctx.fillStyle='#2b251f';ctx.fillRect(-34,-12,7,7);ctx.fillStyle='#fff';ctx.fillRect(37,-5,4,4);if(state.animal.state==='Vẫy đuôi'||state.animal.state==='Đứng nghỉ'){ctx.save();ctx.translate(-36,2);ctx.rotate(Math.sin(Date.now()/180)*.5);ctx.fillRect(-18,-3,20,6);ctx.restore()}ctx.fillStyle='#fff';ctx.font='bold 12px Trebuchet MS';ctx.textAlign='center';ctx.fillText(state.animal.state,0,-38);ctx.restore();state.animalDir=state.animalPos.x>500?1:-1}

function drawParticles(){state.particles.forEach(pt=>{ctx.globalAlpha=Math.max(0,pt.life/30);if(pt.type==='grass'){ctx.fillStyle='#7cc45a';for(let i=0;i<8;i++)ctx.fillRect(pt.x+(i-4)*5,pt.y-Math.sin(i)*12,5,13)}else if(pt.type==='water'){ctx.fillStyle='#78d1e3';for(let i=0;i<10;i++)ctx.beginPath();ctx.arc(pt.x+(i-5)*7,pt.y-10+Math.sin(i)*8,3,0,Math.PI*2);ctx.fill()}else{ctx.fillStyle='#c49b55';for(let i=0;i<7;i++)ctx.fillRect(pt.x+(i-3)*8,pt.y-15+i%3*5,4,4)}ctx.globalAlpha=1})}

function drawVignette(){const period=state.time;let overlay='rgba(0,0,0,0)';if(period>=18&&period<21)overlay='rgba(240,155,70,.12)';else if(period>=21||period<6)overlay='rgba(34,52,92,.38)';ctx.fillStyle=overlay;ctx.fillRect(0,0,canvas.width,canvas.height);if(period>=21||period<6){ctx.fillStyle='rgba(255,235,160,.8)';ctx.beginPath();ctx.arc(canvas.width-100,90,18,0,Math.PI*2);ctx.fill()}}

function updateHUD(){const period=state.time<11?'Sáng':state.time<14?'Trưa':state.time<18?'Chiều':'Tối';$('#hudName').textContent=state.player.name;state.level=1+Math.floor(state.xp/100);$('#hudLevel').textContent='Cấp '+state.level;$('#hudDay').textContent='Ngày '+state.day+' - '+period;$('#hudMoney').textContent='💰 '+state.money;$('#hudXp').textContent='⭐ '+state.xp+' XP';$('#weather').textContent=state.time>18||state.time<6?'🌙 Mát':'☀ Nắng';$('#grassCount').textContent=state.grass;$('#waterCount').textContent=state.water+'/8';$('#careScore').textContent=state.care;
 $('#taskList').innerHTML=state.tasks.map(t=>`<div class="task ${t.done?'done':''}"><b>${t.done?'✓':'○'}</b><span>${t.text}<br>${t.progress}/${t.goal}</span></div>`).join('');
 const a=state.animal;$('#animalStats').innerHTML=['full','thirst','health','happy','clean'].map(k=>{const labels={full:'Độ no',thirst:'Khát nước',health:'Sức khỏe',happy:'Vui vẻ',clean:'Sạch sẽ'};return `<div class="stat"><span>${labels[k]}</span><div class="stat-track"><div class="stat-fill" style="width:${a[k]}%;background:${a[k]<25?'#bd4939':'#70a84d'}"></div></div><b>${Math.round(a[k])}</b></div>`}).join('')+`<div class="stat"><span>Trạng thái</span><b style="grid-column:2/4">${a.state}</b></div>`;
}

function toast(msg){const el=$('#toast');el.textContent=msg;el.classList.add('show');clearTimeout(state.toastTimer);state.toastTimer=setTimeout(()=>el.classList.remove('show'),2400)}

function saveGame(){if(!state.player||!state.animal)return;const data={...state,keys:undefined,particles:undefined,toastTimer:undefined,led:false,player:state.player,animal:state.animal,grassPatches:state.grassPatches};localStorage.setItem('noLeTuBanSave',JSON.stringify(data));toast('Đã lưu tiến trình')}
$('#saveBtn').addEventListener('click',saveGame);
$('#resetBtn').addEventListener('click',()=>{if(confirm('Chơi lại từ đầu sẽ xóa tiến trình hiện tại?')){localStorage.removeItem('noLeTuBanSave');location.reload()}});
$('#soundBtn').addEventListener('click',()=>{state.sound=!state.sound;$('#soundBtn').textContent=state.sound?'🔊':'🔇';if(state.sound)playTone(440,.08)});

function playTone(freq,duration){if(!state.sound)return;try{const ac=new (window.AudioContext||window.webkitAudioContext)();const o=ac.createOscillator();const g=ac.createGain();o.frequency.value=freq;o.type='sine';g.gain.value=.03;o.connect(g);g.connect(ac.destination);o.start();o.stop(ac.currentTime+duration)}catch(e){}}
setInterval(()=>{if(state.screen==='gameScreen'&&state.sound){playTone(state.animal?.type==='buffalo'?140:260,.12)}},12000);

function loadGame(){try{const raw=localStorage.getItem('noLeTuBanSave');if(!raw)return;const data=JSON.parse(raw);Object.assign(state,data);if(!state.player||!state.animal)return;if(!state.tasks||state.tasks.length===0)initTasks();if(!state.grassPatches||!state.grassPatches.length)initGrass();$('#hudName').textContent=state.player.name;switchScreen('gameScreen');resizeCanvas();renderLoop();toast('Đã tiếp tục tiến trình') }catch(e){localStorage.removeItem('noLeTuBanSave')}}

let last=performance.now();let rafId;
function renderLoop(now=performance.now()){const dt=Math.min(2,(now-last)/16.67);last=now;update(dt);draw();rafId=requestAnimationFrame(renderLoop)}

initGrass();loadGame();
window.addEventListener('beforeunload',()=>{});
