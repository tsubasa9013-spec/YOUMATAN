import { W, H, DIFFICULTIES, ABILITIES, STAGES, SAVE_KEY } from './config.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rand=(a,b)=>a+Math.random()*(b-a);
const dist2=(a,b)=>{const x=a.x-b.x,y=a.y-b.y;return x*x+y*y;};
const SAVE_DEFAULT={best:0,unlockedExtra:false,clears:0,last:'—',records:[]};

export class Game{
  constructor(canvas){
    this.canvas=canvas;this.ctx=canvas.getContext('2d');
    this.state='title';this.keys=new Set();this.virtualKeys=new Set();
    this.difficulty=1;this.ability=0;this.stage=0;this.score=0;this.graze=0;
    this.soundEnabled=true;this.lastTime=0;this.elapsed=0;this.menuPulse=0;
    this.player=null;this.playerShots=[];this.abilityShots=[];this.enemyBullets=[];this.enemies=[];this.effects=[];this.items=[];
    this.boss=null;this.stageTime=0;this.spawnClock=0;this.wave=0;this.stageBanner=0;this.pauseSelection=0;
    this.save=this.loadSave();this.audio=null;this.frame=0;
    this.bindInput();this.updateSidePanel();
  }
  loadSave(){try{return {...SAVE_DEFAULT,...JSON.parse(localStorage.getItem(SAVE_KEY)||'{}')};}catch{return {...SAVE_DEFAULT};}}
  saveData(){try{localStorage.setItem(SAVE_KEY,JSON.stringify(this.save));}catch{}this.updateSidePanel();}
  updateSidePanel(){
    const best=document.querySelector('#best-score'),unlock=document.querySelector('#unlock-label'),last=document.querySelector('#last-result');
    if(best)best.textContent=String(this.save.best||0).padStart(9,'0');
    if(unlock)unlock.textContent=this.save.unlockedExtra?'EXTRA OPEN':'STAGE 1–6';
    if(last)last.textContent=this.save.last||'—';
  }
  bindInput(){
    window.addEventListener('keydown',e=>{
      const k=e.key.length===1?e.key.toLowerCase():e.key;
      if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' ','Shift'].includes(e.key))e.preventDefault();
      this.keys.add(k);
      if(e.repeat)return;
      if(k==='Escape'){if(this.state==='playing')this.state='paused';else if(this.state==='paused')this.state='playing';else if(['difficulty','ability','records'].includes(this.state))this.state='title';return;}
      if(this.state==='title'){
        if(k==='Enter'||k==='z'){this.state='difficulty';this.beep(520,.06);}
        else if(k==='r')this.state='records';
      }else if(this.state==='difficulty'){
        if(k==='ArrowLeft'||k==='ArrowUp')this.difficulty=(this.difficulty+4)%5;
        if(k==='ArrowRight'||k==='ArrowDown')this.difficulty=(this.difficulty+1)%5;
        if(k==='Enter'||k==='z'){this.state='ability';this.beep(620,.06);}
      }else if(this.state==='ability'){
        if(k==='ArrowLeft'||k==='ArrowUp')this.ability=(this.ability+2)%3;
        if(k==='ArrowRight'||k==='ArrowDown')this.ability=(this.ability+1)%3;
        if(k==='Enter'||k==='z')this.beginRun();
      }else if(this.state==='paused'){
        if(k==='ArrowUp'||k==='ArrowDown')this.pauseSelection=1-this.pauseSelection;
        if(k==='Enter'||k==='z'){if(this.pauseSelection===0)this.state='playing';else this.toTitle();}
      }else if(this.state==='gameover'||this.state==='clear'){
        if(k==='Enter'||k==='z')this.state='title';
      }else if(this.state==='records'&&(k==='Enter'||k==='z'))this.state='title';
    });
    window.addEventListener('keyup',e=>{const k=e.key.length===1?e.key.toLowerCase():e.key;this.keys.delete(k);});
    window.addEventListener('blur',()=>{this.keys.clear();this.virtualKeys.clear();if(this.state==='playing')this.state='paused';});
  }
  setVirtualKey(key,on){if(on)this.virtualKeys.add(key);else this.virtualKeys.delete(key);}
  down(...keys){return keys.some(k=>this.keys.has(k)||this.virtualKeys.has(k));}
  start(){requestAnimationFrame(t=>this.loop(t));}
  loop(t){
    const dt=Math.min(.033,(t-this.lastTime)/1000||0);this.lastTime=t;this.elapsed+=dt;this.menuPulse+=dt;this.frame++;
    if(this.state==='playing')this.update(dt);
    this.draw();requestAnimationFrame(n=>this.loop(n));
  }
  beep(freq=440,duration=.05,type='sine'){
    if(!this.soundEnabled)return;
    try{this.audio??=new (window.AudioContext||window.webkitAudioContext)();if(this.audio.state==='suspended')this.audio.resume();const o=this.audio.createOscillator(),g=this.audio.createGain();o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(.045,this.audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,this.audio.currentTime+duration);o.connect(g);g.connect(this.audio.destination);o.start();o.stop(this.audio.currentTime+duration);}catch{}
  }
  beginRun(){
    this.score=0;this.graze=0;this.stage=0;this.lives=3;this.bombs=3;this.stageTime=0;this.spawnClock=0;this.wave=0;
    this.player={x:W/2,y:H-92,r:5,speed:260,invuln:2.2,shotClock:0,bombClock:0};
    this.playerShots=[];this.abilityShots=[];this.enemyBullets=[];this.enemies=[];this.effects=[];this.items=[];this.boss=null;
    this.state='playing';this.startStage(0);
  }
  startStage(index){
    this.stage=index;this.stageTime=0;this.spawnClock=.7;this.wave=0;this.boss=null;
    this.enemyBullets.length=0;this.enemies.length=0;this.items.length=0;
    this.stageBanner=2.8;this.player.invuln=Math.max(this.player.invuln,1.2);
    this.beep(260,.18,'triangle');
  }
  get diff(){return DIFFICULTIES[this.difficulty];}
  update(dt){
    const p=this.player;if(!p)return;
    this.stageTime+=dt;this.stageBanner=Math.max(0,this.stageBanner-dt);
    const focused=this.down('Shift');
    const speed=p.speed*(focused?.48:1);
    let dx=(this.down('ArrowRight','d')?1:0)-(this.down('ArrowLeft','a')?1:0);
    let dy=(this.down('ArrowDown','s')?1:0)-(this.down('ArrowUp','w')?1:0);
    if(dx&&dy){dx*=.7071;dy*=.7071;}
    p.x=clamp(p.x+dx*speed*dt,22,W-22);p.y=clamp(p.y+dy*speed*dt,34,H-28);
    p.invuln=Math.max(0,p.invuln-dt);
    p.shotClock-=dt;
    if(this.down('z',' ')){
      if(p.shotClock<=0){this.firePlayer();p.shotClock=focused?.105:.14;}
    }
    if(this.down('x')&&p.bombClock<=0&&this.bombs>0)this.useBomb();
    p.bombClock=Math.max(0,p.bombClock-dt);
    this.updateSpawns(dt);this.updatePlayerShots(dt);this.updateAbilityShots(dt);this.updateEnemies(dt);this.updateEnemyBullets(dt);this.updateItems(dt);this.updateEffects(dt);
    this.checkCollisions();
    if(this.boss&&this.boss.hp<=0)this.defeatBoss();
  }
  firePlayer(){
    const p=this.player;
    this.playerShots.push({x:p.x-8,y:p.y-16,vx:0,vy:-560,r:3,damage:1.0},{x:p.x+8,y:p.y-16,vx:0,vy:-560,r:3,damage:1.0});
    const a=ABILITIES[this.ability];
    if(a.id==='homing'){
      this.abilityShots.push({x:p.x,y:p.y-10,vx:rand(-12,12),vy:-260,r:5,damage:.65,life:2.8,homing:true,color:a.color});
    }else if(a.id==='focus'){
      this.abilityShots.push({x:p.x,y:p.y-17,vx:0,vy:-650,r:6,damage:2.8,life:1.3,color:a.color,pierce:true});
    }else{
      for(const angle of [-.42,-.21,0,.21,.42])this.abilityShots.push({x:p.x,y:p.y-12,vx:Math.sin(angle)*260,vy:-Math.cos(angle)*340,r:4,damage:.68,life:1.5,color:a.color});
    }
    if(this.frame%5===0)this.beep(720,.018,'square');
  }
  useBomb(){
    this.bombs--;this.player.bombClock=1.2;this.enemyBullets.length=0;
    for(const e of this.enemies)e.hp-=22;
    if(this.boss)this.boss.hp-=Math.max(30,this.boss.maxHp*.075);
    this.effects.push({x:this.player.x,y:this.player.y,r:10,max:Math.max(W,H)*.9,life:.75,maxLife:.75,bomb:true});
    this.player.invuln=Math.max(this.player.invuln,.9);this.score+=500;
    this.beep(110,.45,'sawtooth');
  }
  updateSpawns(dt){
    if(this.boss)return;
    this.spawnClock-=dt;
    if(this.stageTime>46){this.spawnBoss();return;}
    if(this.spawnClock<=0){
      this.wave++;
      const count=2+Math.min(4,Math.floor(this.stageTime/12));
      const pattern=this.wave%4;
      for(let i=0;i<count;i++){
        let x=pattern===0?70+i*(400/Math.max(1,count-1)):rand(45,W-45);
        this.enemies.push({x,y:-35-rand(0,90),baseX:x,hp:(3+this.stage*1.2)*this.diff.hp,vy:70+this.stage*5,vx:pattern===1?(i%2?45:-45):0,r:13,fire:rand(.7,1.8),age:0,type:pattern,color:STAGES[this.stage].color,score:100+this.stage*20});
      }
      this.spawnClock=Math.max(.8,2.25-this.stageTime*.012)/this.diff.density;
    }
  }
  spawnBoss(){
    if(this.boss)return;
    this.enemies.length=0;this.enemyBullets.length=0;
    const st=STAGES[this.stage],hp=(this.stage===6?1250:760+this.stage*120)*this.diff.hp;
    this.boss={x:W/2,y:130,targetY:130,hp,maxHp:hp,r:34,age:0,fire:1.1,phase:0,name:st.boss,color:st.color,move:0};
    this.stageBanner=3.5;this.beep(180,.35,'triangle');
  }
  updatePlayerShots(dt){
    for(const a of this.playerShots){a.x+=a.vx*dt;a.y+=a.vy*dt;}
    this.playerShots=this.playerShots.filter(a=>a.y>-20);
    for(const a of this.abilityShots){
      a.life-=dt;
      if(a.homing){
        let target=this.boss;
        if(!target&&this.enemies.length)target=this.enemies.reduce((best,e)=>dist2(a,e)<dist2(a,best)?e:best,this.enemies[0]);
        if(target){const ang=Math.atan2(target.y-a.y,target.x-a.x);a.vx+=(Math.cos(ang)*320-a.vx)*Math.min(1,dt*2.8);a.vy+=(Math.sin(ang)*320-a.vy)*Math.min(1,dt*2.8);}
      }
      a.x+=a.vx*dt;a.y+=a.vy*dt;
    }
    this.abilityShots=this.abilityShots.filter(a=>a.life>0&&a.y>-30&&a.x>-30&&a.x<W+30);
  }
  updateEnemies(dt){
    for(const e of this.enemies){
      e.age+=dt;e.x+=e.vx*dt+Math.sin(e.age*2.2)*18*dt;e.y+=e.vy*dt;
      e.fire-=dt;
      if(e.fire<=0&&e.y>10&&e.y<H*.72){this.enemyFan(e.x,e.y,3+Math.floor(this.difficulty/2),Math.PI/2+Math.sin(e.age)*.2,100+this.difficulty*20);e.fire=rand(1.2,2.1)/this.diff.density;}
    }
    this.enemies=this.enemies.filter(e=>e.y<H+60&&e.hp>0);
    if(this.boss){
      const b=this.boss;b.age+=dt;b.move+=dt;
      b.x=W/2+Math.sin(b.move*(this.stage===6?1.15:.72))*145;
      b.y=b.targetY+Math.sin(b.move*1.7)*13;
      b.fire-=dt;
      if(b.fire<=0){this.bossPattern(b);b.fire=Math.max(.28,1.02-this.difficulty*.12)/this.diff.density;}
    }
  }
  enemyFan(x,y,count,angle,speed){
    const spread=count>=5?.22:.3;
    for(let i=0;i<count;i++){const a=angle+(i-(count-1)/2)*spread;this.enemyBullets.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,r:5,color:'#f2a2c5'});}
  }
  bossPattern(b){
    const nightmare=this.difficulty===4;
    if(this.stage===6){
      const n=nightmare?19:14,rot=b.age*.42;
      for(let i=0;i<n;i++){const a=rot+i*Math.PI*2/n;const speed=100+this.difficulty*18;this.enemyBullets.push({x:b.x,y:b.y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,r:5,color:'#d7dfff'});}
      if(nightmare)for(let i=0;i<7;i++){const a=rot*.7+i*Math.PI*2/7;this.enemyBullets.push({x:b.x,y:b.y,vx:Math.cos(a)*190,vy:Math.sin(a)*190,r:4,color:'#b9a0ff'});}
      return;
    }
    const pattern=Math.floor(b.age/5)%3;
    if(pattern===0){
      const n=nightmare?15:9;
      for(let i=0;i<n;i++){const a=Math.PI/2+(i-(n-1)/2)*.13+Math.sin(b.age)*.15;this.enemyBullets.push({x:b.x,y:b.y+18,vx:Math.cos(a)*(110+this.difficulty*20),vy:Math.sin(a)*(110+this.difficulty*20),r:5,color:b.color});}
    }else if(pattern===1){
      const n=nightmare?16:11,rot=b.age*1.4;
      for(let i=0;i<n;i++){const a=rot+i*Math.PI*2/n;this.enemyBullets.push({x:b.x,y:b.y,vx:Math.cos(a)*115,vy:Math.sin(a)*115,r:5,color:'#f1c5a4'});}
    }else{
      for(let i=0;i<5;i++){const x=65+i*102;const a=Math.atan2(this.player.y-b.y,this.player.x-x);this.enemyBullets.push({x,y:b.y+20,vx:Math.cos(a)*(145+this.difficulty*15),vy:Math.sin(a)*(145+this.difficulty*15),r:6,color:'#a7e1ed'});}
    }
  }
  updateEnemyBullets(dt){
    const p=this.player;
    for(const b of this.enemyBullets){b.x+=b.vx*dt;b.y+=b.vy*dt;if(p&&p.invuln<=0&&dist2(b,p)<(b.r+p.r+13)**2&&dist2(b,p)>100)this.graze++;}
    this.enemyBullets=this.enemyBullets.filter(b=>b.x>-40&&b.x<W+40&&b.y>-40&&b.y<H+40);
  }
  updateItems(dt){for(const i of this.items){i.y+=i.vy*dt;i.x+=Math.sin(i.y*.025)*20*dt;}this.items=this.items.filter(i=>i.y<H+30);}
  updateEffects(dt){for(const e of this.effects){e.life-=dt;e.r+=(e.max-e.r)*Math.min(1,dt*7);}this.effects=this.effects.filter(e=>e.life>0);}
  checkCollisions(){
    const p=this.player;
    for(const shot of this.playerShots){for(const e of this.enemies){if(dist2(shot,e)<(shot.r+e.r)**2){e.hp-=shot.damage;shot.dead=true;this.effects.push({x:shot.x,y:shot.y,r:2,max:10,life:.16,maxLife:.16});break;}}if(this.boss&&dist2(shot,this.boss)<(shot.r+this.boss.r)**2){this.boss.hp-=shot.damage;shot.dead=true;}}
    this.playerShots=this.playerShots.filter(s=>!s.dead);
    for(const shot of this.abilityShots){let hit=false;for(const e of this.enemies){if(dist2(shot,e)<(shot.r+e.r)**2){e.hp-=shot.damage;hit=true;if(!shot.pierce)break;}}if(this.boss&&dist2(shot,this.boss)<(shot.r+this.boss.r)**2){this.boss.hp-=shot.damage;hit=true;}if(hit&&!shot.pierce)shot.dead=true;}
    this.abilityShots=this.abilityShots.filter(s=>!s.dead);
    for(const e of [...this.enemies])if(e.hp<=0){this.score+=e.score*this.diff.score;this.items.push({x:e.x,y:e.y,vy:95,type:'point'});this.burst(e.x,e.y,e.color);}
    this.enemies=this.enemies.filter(e=>e.hp>0);
    if(p.invuln<=0){
      for(const b of this.enemyBullets){if(dist2(b,p)<(b.r+p.r)**2){this.hitPlayer();break;}}
      for(const e of this.enemies){if(dist2(e,p)<(e.r+p.r)**2){this.hitPlayer();e.hp=0;break;}}
    }
    for(const i of this.items)if(dist2(i,p)<24**2){i.dead=true;this.score+=250;}
    this.items=this.items.filter(i=>!i.dead);
  }
  hitPlayer(){
    this.lives--;this.player.invuln=2.1;this.enemyBullets=this.enemyBullets.filter(b=>b.y<H*.35);this.bombs=Math.min(5,this.bombs+1);
    this.burst(this.player.x,this.player.y,'#9be8ee');this.beep(130,.24,'sawtooth');
    if(this.lives<0)this.finishRun(false);
  }
  burst(x,y,color){for(let i=0;i<9;i++){const a=Math.random()*Math.PI*2,s=rand(30,150);this.effects.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,r:rand(2,4),life:rand(.2,.55),maxLife:.55,color});}}
  defeatBoss(){
    const x=this.boss.x,y=this.boss.y;this.burst(x,y,'#fff0c7');this.burst(x-12,y,'#e9c98b');this.boss=null;this.enemyBullets.length=0;this.score+=5000*this.diff.score;
    if(this.stage===6){this.finishRun(true);return;}
    if(this.stage===5){
      if(this.difficulty>=2||this.save.unlockedExtra){this.save.unlockedExtra=true;this.saveData();}
      else{this.finishRun(true);return;}
    }
    this.save.clears++;this.saveData();
    this.stageTime=-5;this.stageBanner=2.4;this.pendingNext=true;this.beep(880,.3,'triangle');
  }
  finishRun(clear){
    this.state=clear?'clear':'gameover';this.pendingNext=false;
    this.save.best=Math.max(this.save.best,this.score);this.save.last=clear?'CLEAR':'GAME OVER';
    if(clear){this.save.clears++;}
    this.save.records=[{score:this.score,difficulty:DIFFICULTIES[this.difficulty].name,stage:this.stage+1,date:new Date().toLocaleDateString('ja-JP')},...(this.save.records||[])].slice(0,8);
    this.saveData();this.beep(clear?990:90,.5,clear?'triangle':'sawtooth');
  }
  toTitle(){this.state='title';this.player=null;this.updateSidePanel();}
  update(dt){
    if(this.pendingNext){this.stageTime+=dt;if(this.stageTime>=-2.5){this.pendingNext=false;this.startStage(this.stage+1);}return;}
    this.updateGame(dt);
  }
  updateGame(dt){
    const p=this.player;if(!p)return;
    const focused=this.down('Shift'),speed=p.speed*(focused?.48:1);
    let dx=(this.down('ArrowRight','d')?1:0)-(this.down('ArrowLeft','a')?1:0);
    let dy=(this.down('ArrowDown','s')?1:0)-(this.down('ArrowUp','w')?1:0);
    if(dx&&dy){dx*=.7071;dy*=.7071;}
    p.x=clamp(p.x+dx*speed*dt,22,W-22);p.y=clamp(p.y+dy*speed*dt,34,H-28);
    p.invuln=Math.max(0,p.invuln-dt);p.shotClock-=dt;
    if(this.down('z',' ')){if(p.shotClock<=0){this.firePlayer();p.shotClock=focused?.105:.14;}}
    if(this.down('x')&&p.bombClock<=0&&this.bombs>0)this.useBomb();
    p.bombClock=Math.max(0,p.bombClock-dt);
    this.stageTime+=dt;this.stageBanner=Math.max(0,this.stageBanner-dt);
    this.updateSpawns(dt);this.updatePlayerShots(dt);this.updateEnemies(dt);this.updateEnemyBullets(dt);this.updateItems(dt);this.updateEffects(dt);
    this.checkCollisions();
    if(this.boss&&this.boss.hp<=0)this.defeatBoss();
  }
  draw(){
    const c=this.ctx;c.clearRect(0,0,W,H);this.drawBackground();
    if(this.state==='title')this.drawTitle();
    else if(this.state==='difficulty')this.drawDifficulty();
    else if(this.state==='ability')this.drawAbility();
    else if(this.state==='records')this.drawRecords();
    else if(this.state==='playing'||this.state==='paused'||this.state==='gameover'||this.state==='clear'){
      this.drawGame();
      if(this.state==='paused')this.drawPause();
      if(this.state==='gameover'||this.state==='clear')this.drawEnd();
    }
  }
  drawBackground(){
    const c=this.ctx,st=STAGES[this.stage]||STAGES[0];c.fillStyle=(this.state==='title'||this.state==='difficulty'||this.state==='ability'||this.state==='records')?'#0d0a1c':st.bg;c.fillRect(0,0,W,H);
    const t=this.elapsed;
    for(let i=0;i<95;i++){const x=(i*97+Math.sin(i*8.3)*28)%W,y=(i*137+t*(12+i%4)*((i%3)+1))%H;c.globalAlpha=.22+(i%5)*.1;c.fillStyle=i%9===0?'#e9c98b':'#d9d5ef';c.fillRect(x,y,i%9===0?2:1,i%9===0?2:1);}
    c.globalAlpha=1;
    c.strokeStyle='#ffffff0c';c.lineWidth=1;
    for(let y=(t*24)%80;y<H;y+=80){c.beginPath();c.moveTo(0,y);c.lineTo(W,y);c.stroke();}
    const grd=c.createRadialGradient(W/2,H*.45,10,W/2,H*.45,390);grd.addColorStop(0,st.color+'18');grd.addColorStop(1,'#00000000');c.fillStyle=grd;c.fillRect(0,0,W,H);
  }
  text(str,x,y,size=16,color='#f4f0ff',align='center',font='serif'){
    const c=this.ctx;c.fillStyle=color;c.textAlign=align;c.font=font==='mono'?size+'px IBM Plex Mono, monospace':size+'px Noto Serif JP, serif';c.fillText(str,x,y);
  }
  panel(x,y,w,h){const c=this.ctx;c.fillStyle='#0b0919d9';c.fillRect(x,y,w,h);c.strokeStyle='#b7a6d755';c.strokeRect(x+.5,y+.5,w-1,h-1);}
  drawTitle(){
    const c=this.ctx;c.save();c.translate(W/2,245);
    c.shadowColor='#a99be9';c.shadowBlur=24;this.text('妖 魔 譚',0,0,57,'#f3e8ff');c.shadowBlur=0;
    this.text('Y O M A T A N',0,42,13,'#d7c6f0','center','mono');this.text('— THE TALE OF THE UNNAMED —',0,68,9,'#9e91b9','center','mono');c.restore();
    this.drawSigil(W/2,390,78);
    this.text('境界の向こうから、名もなき影が訪れる。',W/2,515,13,'#c4b8d8');
    const pulse=.65+Math.sin(this.menuPulse*3)*.35;this.text('▶  PRESS ENTER / Z',W/2,595,15,'#e9c98b', 'center','mono');c.globalAlpha=pulse;this.text('START',W/2,625,10,'#b8abc9','center','mono');c.globalAlpha=1;
    this.text('R : RECORDS',W/2,675,10,'#817995','center','mono');
    this.text('ORIGINAL BULLET-HELL SHOOTING GAME',W/2,704,8,'#655e78','center','mono');
  }
  drawSigil(x,y,r){
    const c=this.ctx;c.save();c.translate(x,y);c.rotate(this.menuPulse*.13);c.strokeStyle='#d7c4f0aa';c.lineWidth=1;
    for(let i=0;i<3;i++){c.rotate(Math.PI/3);c.beginPath();c.ellipse(0,0,r,r*.38,0,0,Math.PI*2);c.stroke();}
    c.beginPath();c.arc(0,0,r*.68,0,Math.PI*2);c.stroke();c.fillStyle='#e9c98b';c.beginPath();c.arc(0,0,4,0,Math.PI*2);c.fill();c.restore();
  }
  drawDifficulty(){
    this.text('難易度選択',W/2,150,28);this.text('SELECT DIFFICULTY',W/2,178,10,'#9f95b6','center','mono');
    DIFFICULTIES.forEach((d,i)=>{const y=250+i*76,active=i===this.difficulty;this.panel(82,y-32,376,55);if(active){this.ctx.fillStyle='#e9c98b12';this.ctx.fillRect(83,y-31,374,53);}this.text((active?'◆ ':'')+d.name,112,y+5,18,active?d.color:'#a49bb8','left','mono');this.text(d.jp,425,y+5,14,active?'#f2dfbd':'#7c748d');});
    this.text('← → SELECT     ENTER CONFIRM',W/2,665,10,'#b9adc9','center','mono');this.text('ESC : BACK',W/2,690,9,'#716982','center','mono');
  }
  drawAbility(){
    this.text('追加能力選択',W/2,135,28);this.text('CHOOSE ONE EXTRA ATTACK',W/2,163,10,'#9f95b6','center','mono');
    ABILITIES.forEach((a,i)=>{const x=24+i*174,active=i===this.ability;this.panel(x,235,160,250);if(active){this.ctx.strokeStyle=a.color;this.ctx.strokeRect(x+2,237,156,246);}this.drawAbilityIcon(a.id,x+80,320,a.color);this.text(a.name,x+80,395,21,active?a.color:'#b5acc6');this.text(a.en,x+80,420,9,'#958aa9','center','mono');this.text(a.desc,x+80,455,10,'#c2b8d3');});
    this.text('通常ショット ＋ 選択能力が同時に発射される',W/2,555,12,'#cfc3dd');
    this.text('← → SELECT     ENTER START',W/2,650,10,'#e9c98b','center','mono');
  }
  drawAbilityIcon(id,x,y,color){
    const c=this.ctx;c.save();c.translate(x,y);c.strokeStyle=color;c.fillStyle=color;c.lineWidth=2;
    if(id==='homing'){c.beginPath();c.arc(0,0,12,0,Math.PI*2);c.stroke();c.beginPath();c.moveTo(-18,12);c.quadraticCurveTo(-25,-15,0,-22);c.quadraticCurveTo(25,-15,18,12);c.stroke();}
    if(id==='focus'){c.beginPath();c.moveTo(0,-25);c.lineTo(-13,20);c.lineTo(0,13);c.lineTo(13,20);c.closePath();c.stroke();c.beginPath();c.moveTo(0,-17);c.lineTo(0,24);c.stroke();}
    if(id==='spread'){for(let a=-.8;a<=.81;a+=.4){c.save();c.rotate(a);c.beginPath();c.moveTo(0,18);c.lineTo(0,-20);c.stroke();c.restore();}}
    c.restore();
  }
  drawRecords(){
    this.text('戦績記録',W/2,120,28);this.text('PILOT RECORDS',W/2,148,10,'#9f95b6','center','mono');
    this.panel(45,190,450,390);const records=this.save.records||[];
    if(!records.length)this.text('まだ記録がありません',W/2,370,14,'#8e849f');
    records.forEach((r,i)=>{const y=235+i*40;this.text(String(i+1).padStart(2,'0'),78,y,12,'#9c91b4','left','mono');this.text(String(r.score).padStart(9,'0'),145,y,14,'#e9c98b','left','mono');this.text(r.difficulty,335,y,11,'#c7bdd8','left','mono');this.text('ST.'+r.stage,455,y,10,'#9e94b2','right','mono');});
    this.text('BEST  '+String(this.save.best||0).padStart(9,'0'),W/2,625,13,'#e9c98b','center','mono');this.text('ENTER : BACK',W/2,680,10,'#9288a6','center','mono');
  }
  drawGame(){
    const c=this.ctx,p=this.player;if(!p)return;
    for(const e of this.effects){c.globalAlpha=Math.max(0,e.life/e.maxLife);c.strokeStyle=e.color||'#fff0c7';c.lineWidth=e.bomb?3:2;c.beginPath();c.arc(e.x,e.y,e.r,0,Math.PI*2);c.stroke();}c.globalAlpha=1;
    for(const i of this.items){c.fillStyle='#e9c98b';c.beginPath();c.moveTo(i.x,i.y-7);c.lineTo(i.x+6,i.y);c.lineTo(i.x,i.y+7);c.lineTo(i.x-6,i.y);c.closePath();c.fill();}
    for(const e of this.enemies)this.drawEnemy(e);
    if(this.boss)this.drawBoss(this.boss);
    for(const s of this.playerShots){c.fillStyle='#d8f8ff';c.fillRect(s.x-2,s.y-8,4,13);c.fillStyle='#8be8f1';c.fillRect(s.x-1,s.y-12,2,5);}
    for(const s of this.abilityShots){c.fillStyle=s.color;c.shadowColor=s.color;c.shadowBlur=10;c.beginPath();c.arc(s.x,s.y,s.r,0,Math.PI*2);c.fill();c.shadowBlur=0;}
    for(const b of this.enemyBullets){c.fillStyle=b.color;c.shadowColor=b.color;c.shadowBlur=7;c.beginPath();c.arc(b.x,b.y,b.r,0,Math.PI*2);c.fill();c.shadowBlur=0;c.strokeStyle='#ffffff88';c.stroke();}
    if(p.invuln<=0||Math.floor(this.elapsed*12)%2===0)this.drawPlayer(p);
    this.drawHUD();
    if(this.stageBanner>0){c.globalAlpha=Math.min(1,this.stageBanner);this.text('STAGE '+String(this.stage+1).padStart(2,'0'),W/2,300,28,'#f4e8ff');this.text(STAGES[this.stage].name,W/2,332,17,STAGES[this.stage].color);this.text(STAGES[this.stage].sub,W/2,355,9,'#b5a8c9','center','mono');c.globalAlpha=1;}
  }
  drawPlayer(p){
    const c=this.ctx;c.save();c.translate(p.x,p.y);
    c.shadowColor='#a8efff';c.shadowBlur=14;c.fillStyle='#e7f5ff';c.beginPath();c.moveTo(0,-18);c.lineTo(12,8);c.lineTo(0,4);c.lineTo(-12,8);c.closePath();c.fill();c.shadowBlur=0;
    c.fillStyle='#78cbdc';c.beginPath();c.moveTo(-7,2);c.lineTo(-18,13);c.lineTo(-5,10);c.closePath();c.fill();c.beginPath();c.moveTo(7,2);c.lineTo(18,13);c.lineTo(5,10);c.closePath();c.fill();
    c.fillStyle='#f3d9a0';c.beginPath();c.arc(0,1,3,0,Math.PI*2);c.fill();
    if(this.down('Shift')){c.strokeStyle='#fff2b7';c.lineWidth=1;c.beginPath();c.arc(0,0,10,0,Math.PI*2);c.stroke();c.fillStyle='#fff';c.beginPath();c.arc(0,0,2,0,Math.PI*2);c.fill();}
    c.restore();
  }
  drawEnemy(e){
    const c=this.ctx;c.save();c.translate(e.x,e.y);c.fillStyle=e.color;c.shadowColor=e.color;c.shadowBlur=12;c.beginPath();
    if(e.type===2){c.moveTo(0,-e.r);c.lineTo(e.r,0);c.lineTo(0,e.r);c.lineTo(-e.r,0);}else{c.arc(0,0,e.r,0,Math.PI*2);}
    c.fill();c.shadowBlur=0;c.fillStyle='#21152d';c.beginPath();c.arc(-4,-2,2,0,Math.PI*2);c.arc(4,-2,2,0,Math.PI*2);c.fill();c.restore();
  }
  drawBoss(b){
    const c=this.ctx;c.save();c.translate(b.x,b.y);c.shadowColor=b.color;c.shadowBlur=24;c.fillStyle=b.color+'bb';c.beginPath();c.moveTo(0,-b.r-8);c.lineTo(b.r+15,0);c.lineTo(0,b.r+8);c.lineTo(-b.r-15,0);c.closePath();c.fill();c.shadowBlur=0;c.strokeStyle='#fff1e5';c.lineWidth=2;c.stroke();c.fillStyle='#20132d';c.beginPath();c.arc(-9,-3,4,0,Math.PI*2);c.arc(9,-3,4,0,Math.PI*2);c.fill();c.restore();
    c.fillStyle='#ffffff22';c.fillRect(60,26,420,7);c.fillStyle=b.color;c.fillRect(60,26,420*clamp(b.hp/b.maxHp,0,1),7);this.text(b.name,W/2,18,11,'#e9dfef');
  }
  drawHUD(){
    const c=this.ctx;c.fillStyle='#080714c9';c.fillRect(0,0,W,48);this.text('SCORE',14,18,9,'#9288a8','left','mono');this.text(String(Math.floor(this.score)).padStart(9,'0'),14,37,16,'#f2e4c5','left','mono');
    this.text('STAGE '+(this.stage+1),W/2,18,9,'#9d93b1','center','mono');this.text(DIFFICULTIES[this.difficulty].name,W/2,37,12,this.diff.color,'center','mono');
    this.text('♥ '.repeat(Math.max(0,this.lives+1))+'  ◆ '.repeat(this.bombs),W-14,30,12,'#e7c9a8','right','mono');
    c.strokeStyle='#ffffff33';c.beginPath();c.moveTo(0,H-1);c.lineTo(W,H-1);c.stroke();
  }
  drawPause(){
    const c=this.ctx;c.fillStyle='#080611d9';c.fillRect(0,0,W,H);this.text('PAUSED',W/2,280,34);this.text('一時停止中',W/2,310,12,'#a79bb9');
    this.text((this.pauseSelection===0?'▶ ':'　')+'CONTINUE',W/2,405,15,this.pauseSelection===0?'#e9c98b':'#aaa0b9','center','mono');
    this.text((this.pauseSelection===1?'▶ ':'　')+'TITLE',W/2,450,15,this.pauseSelection===1?'#e9c98b':'#aaa0b9','center','mono');this.text('↑ ↓ SELECT / ENTER CONFIRM',W/2,520,9,'#8f859f','center','mono');
  }
  drawEnd(){
    const clear=this.state==='clear',c=this.ctx;c.fillStyle='#080611e8';c.fillRect(0,0,W,H);this.text(clear?'STAGE COMPLETE':'GAME OVER',W/2,250,30,clear?'#e9c98b':'#e9a1b4','center','mono');this.text(clear?'妖の気配は、静かに遠のいた。':'境界は、まだ閉じない。',W/2,292,13,'#d3c8df');
    this.panel(90,345,360,125);this.text('FINAL SCORE',W/2,380,10,'#9d93b1','center','mono');this.text(String(Math.floor(this.score)).padStart(9,'0'),W/2,420,27,'#f1dfb8','center','mono');
    this.text('BEST  '+String(this.save.best).padStart(9,'0'),W/2,455,10,'#9c91ae','center','mono');this.text('PRESS ENTER TO RETURN',W/2,555,11,'#e9c98b','center','mono');
  }
}
