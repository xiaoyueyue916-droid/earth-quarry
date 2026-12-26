// 矿谷营地。模拟坐标与屏幕尺寸解耦，矿袋和研究点分别记账。
const DEPOT={x:270,y:106};
const mineral={stone:['岩石','#b2c5c4','#5d7484'],coal:['煤块','#8896ab','#354158'],copper:['铜矿','#ffae6d','#ab4e39'],gold:['金矿','#ffe884','#ca8328'],crystal:['晶簇','#bca9ff','#61509c']};
const tracks=[['pick','矿镐','每击多采一块'],['pack','矿袋','容量增加四格'],['boots','矿靴','加快行走'],['swing','握柄','加快挥镐']];
let camp=S.camp??true,aim=null,prevTick=0,mark=0;
const Q={save:S.mineSave||defaultSave(),stack:S.oreBag||[],player:{x:185,y:175,swing:0},chips:[],sparks:[],floats:[],pings:[],rocks:[]};
Q.save.contract??=nextContract(0,0);
const strata=['stone','coal','stone','copper','stone','coal','coal','gold','copper','crystal','stone','copper'];
function initCamp(){
 const jitter=(i,k)=>((Math.sin(S.seed+i*125+k)*17633)%1)*.5+.5;
 Q.rocks=strata.map((ore,i)=>({id:i,ore,x:95+i%3*175+Math.floor(jitter(i,12)*50)-25,y:240+Math.floor(i/3)*131+Math.floor(jitter(i,14)*32),hp:ORES[ore].hp,respawn:0,wobble:0}));
 if(S.veins)Q.rocks.forEach((r,i)=>Object.assign(r,S.veins[i]));
 if(S.miner)Object.assign(Q.player,S.miner);
}
function stash(){
 S.mineSave=Q.save;S.oreBag=Q.stack;S.camp=camp;S.miner={x:Q.player.x,y:Q.player.y};S.veins=Q.rocks.map(({hp,respawn})=>({hp,respawn}));save()
}
function switchCamp(on){
 camp=on;aim=null;stop();closePanel();$('controls').hidden=on;$('controls').style.display=on?'none':'grid';
 $('campBar').style.display=on?'flex':'none';$('stats').style.display=on?'none':'flex';
 stash();refresh();resize();if(on)campHUD()
}
function campHUD(){
 let k=Q.save.contract;
 $('where').innerHTML='挖土 · 矿谷营地 ▾<em>地球档案　/　矿区</em>';
 $('cash').textContent=S.pts;
 $('sum').textContent='矿袋 '+Q.stack.length+'/'+capacity(Q)+'　矿币 '+Q.save.coins;
 $('goal').textContent= mineral[k.ore][0]+' '+k.done+'/'+k.need+' 奖 '+k.reward+' 币';
 $('toast').textContent=performance.now()<mark?msg:Q.stack.length===capacity(Q)?'矿袋已满 · 点下方回站交货':Q.stack.length?'点矿脉继续采集，或回站换矿币':'点矿脉自动开采 · 收集矿币换研究点';
 $('bagN').textContent=bagN()?' '+bagN():''
}
function campPanel(){
 stop();aim=null;mode='forge';$('shade').hidden=false;$('head').textContent='矿谷工坊';
 let k=Q.save.contract;
 $('body').innerHTML='<p>矿币 <b>'+Q.save.coins+'</b>　研究点 <b>'+S.pts+'</b></p><p>本次委托 · 交付 '+mineral[k.ore][0]+' '+k.done+' / '+k.need+'，额外奖励 '+k.reward+' 矿币。矿袋装有 '+Q.stack.length+' 块矿石。</p><button class="gold" '+(Q.save.coins<10?'disabled':'')+' onclick="trade()">10 矿币换 20 研究点</button><p class="note">60 研究点可在商店兑换潜水套装。矿币和研究点只在游戏中使用。</p>'+tracks.map(([id,note,why])=>{let lv=Q.save.upgrades[id],cost=upgradePrice(id,lv),full=lv>=upgradeMax(id,1);return '<div class="line"><div>'+note+' · Lv.'+lv+'<em>'+why+'</em></div><button '+(full||cost>Q.save.coins?'disabled':'')+' onclick="upgrade(\''+id+'\')">'+(full?'已满级':cost+' 币升级')+'</button></div>'}).join('')+'<button onclick="panel(\'shop\')">研究装备商店</button> <button onclick="credits()">开源许可</button>';
}
function credits(){mode='credits';$('shade').hidden=false;$('head').textContent='开源许可';$('body').innerHTML='<p>矿谷采集与升级算法改编自 Roy Ashbrook 的 Quarry。本版采用独立绘制的场景和地球档案系统。</p><pre style="white-space:pre-wrap;font:12px/1.6 monospace"></pre>';document.querySelector('pre').textContent=$('license').textContent}
function upgrade(id){if(buyUpgrade(Q,id))tone(760,.25,1040);stash();campPanel();campHUD()}
function trade(){if(Q.save.coins>=10){Q.save.coins-=10;S.pts+=20;tone(480,.2,810);stash()}campPanel();campHUD()}
function backBase(){aim={...DEPOT};tone(340,.1,650)}
function screenXY(){let scale=Math.min(224/540,(H-35)/730);return [scale,112-270*scale,Math.max(0,(H-35-730*scale)/2)]}
function pointCamp(e){
 if(!camp||mode)return;
 const b=c.getBoundingClientRect(),[s,x,y]=screenXY(),q={x:Math.min(510,Math.max(30,((e.clientX-b.left)*224/b.width-x)/s)),y:Math.min(705,Math.max(70,((e.clientY-b.top)*H/b.height-y)/s))};
 let r=Q.rocks.find(o=>distance(q,o)<69&&!o.respawn);
 aim=r?{x:r.x,y:r.y+32}:q.y<150?{...DEPOT}:q
}
function workCamp(dt,now){
 if(mode)return;
 let p=Q.player;
 if(aim){let dist=distance(p,aim),v=Math.min(dist,dt*walkSpeed(Q)*1.95);
 if(dist<1)aim=null;else {p.x+=(aim.x-p.x)*v/dist;p.y+=(aim.y-p.y)*v/dist}}
 for(let r of Q.rocks){r.wobble=Math.max(0,r.wobble-dt*5);if(r.respawn>0){r.respawn=Math.max(0,r.respawn-dt);if(!r.respawn)r.hp=ORES[r.ore].hp}}
 if(!aim){if(Q.player.y>180)mine(Q,dt);sell(Q,dt)}else p.swing=0;
 updateChips(Q,dt);Q.floats=Q.floats.filter(f=>(f.age+=dt)<.85);Q.sparks=Q.sparks.filter(f=>(f.age+=dt)<.32);
 if(Q.pings.length){
 if(Q.pings.includes('contract')){msg='委托完成 · 奖励已到账';mark=now+1700;tone(550,.33,1200)}
 else if(Q.pings.includes('coin'))tone(640,.1,920);else tone(215);
 Q.pings.length=0;stash()
 }
}
function campDraw(now){
 workCamp(Math.min(.06,(now-prevTick)/1000),now);prevTick=now;campHUD();
 let [s,ox,oy]=screenXY(),t=now/1000,p=Q.player;
 sky(0,H,'#193c43','#102329');
 g.save();g.translate(ox,oy);g.scale(s,s);
 function ellipse(x,y,w,h,col){g.fillStyle=col;g.beginPath();g.ellipse(x,y,w,h,0,0,7);g.fill()}
 function label(v,x,y,color='#fff2cb',size=19){g.fillStyle=color;g.font='bold '+size+'px Microsoft YaHei';g.textAlign='center';g.fillText(v,x,y)}
 ellipse(270,390,260,369,'#4d382e');ellipse(270,379,260,364,'#be8454');ellipse(270,370,254,360,'#d4a066');
 for(let i=0;i<150;i++){let x=rand(i,42)*500+20,y=rand(19,i)*700;if(((x-270)/250)**2+((y-370)/350)**2<1)box(x,y,rand(74,i)*9+3,3,'#93523755')}
 for(let i=0;i<39;i++){let a=i*6.283/39,x=270+Math.cos(a)*252,y=372+Math.sin(a)*349;
 ellipse(x,y,34,22,'#432e2d');ellipse(x,y-10,33,22,'#81543e');ellipse(x-5,y-17,25,14,'#ab7650');if(i%3===0){g.save();g.translate(x,y-18);g.scale(2,2);tree(0,0,32);g.restore()}}
 for(let i=0;i<15;i++){box(239,150+i*35,62,9,'#966139');box(252,150+i*35,4,35,'#58483b');box(284,150+i*35,4,35,'#58483b')}
 ellipse(270,120,100,28,'#61393188');box(201,58,138,67,'#754328');box(209,68,122,55,'#ae6a3b');box(244,78,52,45,'#392932');
 poly('#703c28',172,69,205,21,335,21,368,69);poly('#288176',172,59,205,14,335,14,368,59);box(194,47,152,9,'#43ae92');box(213,19,114,34,'#173c37');label('交货站',270,44,'#ffda89',24);
 for(let x of [219,305]){box(x,80,16,21,'#ffcc57');box(x+6,80,4,21,'#b67937')}
 for(let r of Q.rocks){
 let [n,lit,mid]=mineral[r.ore],x=r.x+Math.sin(t*50)*r.wobble*5,y=r.y;
 ellipse(x,y+8,54,19,'#6b452f70');
 if(r.respawn){label(Math.ceil(r.respawn)+'s',x,y+13);continue}
 for(let j=-1;j<=1;j++){let a=x+j*24,b=y+(j?9:-7),h=j?35:58;
 poly('#423c3c',a-22,b,a-19,b-h*.66,a,b-h-5,a+20,b-h*.76,a+23,b,a,b+12);
 poly(mid,a-18,b,a-15,b-h*.66,a,b-h,a+16,b-h*.72,a+19,b,a,b+7);
 poly(lit,a-15,b-h*.66,a,b-h,a+16,b-h*.72,a,b-h*.44);
 poly('#ffffff42',a-15,b-h*.66,a,b-h*.44,a,b+7,a-18,b)}
 box(x-40,y+13,80,29,'#362421e8');label(n,x,y+34);box(x-36,y+41,72*r.hp/ORES[r.ore].hp,4,lit);
 if(r.ore===Q.save.contract.ore){let u=y-85+Math.sin(t*4)*4;poly('#fff393',x-10,u,x+10,u,x,u+11)}
 }
 if(aim){g.strokeStyle='#fffab5';g.lineWidth=4;g.beginPath();g.arc(aim.x,aim.y,15+4*Math.sin(t*8),0,7);g.stroke()}
 ellipse(p.x,p.y,26,9,'#492c2688');g.save();g.translate(p.x,p.y);g.scale(2.35,2.35);last=p.swing>.17?now:0;miner(0,0,t);g.restore();
 for(let z of Q.sparks)box(z.x+z.vx*z.age,z.y+z.vy*z.age,6,6,'#fff597');
 for(let z of Q.chips)box(z.x,z.y,10,10,mineral[z.ore][1]);
 for(let f of Q.floats)label(f.text,f.x,Math.max(32,f.y-f.age*60),'white',25);
 g.restore();
}



