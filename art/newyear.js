// Vector strokes keep the rounded greeting identical on every phone.
// The clock and playback lifecycle belong to Festival.
window.HomeNewYear=(canvas,year)=>{
  'use strict';
  const w=360,box=canvas.getBoundingClientRect();
  const h=Math.round(w*box.height/box.width),center=h*.50;
  const scale=Math.min(2,Math.max(1,box.width*devicePixelRatio/w));
  canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
  const c=canvas.getContext('2d');
  c.scale(canvas.width/w,canvas.height/h);
  const tau=Math.PI*2,sin=Math.sin,cos=Math.cos;
  const unit=v=>Math.max(0,Math.min(1,v));
  const ease=v=>{v=unit(v);return v*v*(3-2*v);};
  const gleam=new Path2D('M0 -1 Q.11 -.14 .65 0 Q.11 .14 0 1 Q-.11 .14 -.65 0 Q-.11 -.14 0 -1');
  const heart=new Path2D('M0 8C-3 5 -12 0 -8 -6Q-4 -11 0 -5Q4 -11 8 -6C12 0 3 5 0 8');
  let seed=2027;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
  const gold='#ffbc50',pink='#ff799e',peach='#ff9967',ice='#92e6ff',violet='#d9a2ff';
  const palette=[gold,pink,'#ffed9d',peach,'#ffcf80',ice];
  function star(x,y,size,fill='#fff7c3'){
    c.save();c.translate(x,y);c.scale(size,size);c.fillStyle=fill;c.fill(gleam);c.restore();
  }
  const lights=new Map();
  function glow(x,y,r,color,alpha){
    let lamp=lights.get(color);
    if(!lamp){
      lamp=document.createElement('canvas');lamp.width=lamp.height=96;
      const ctx=lamp.getContext('2d'),g=ctx.createRadialGradient(48,48,0,48,48,48);
      for(const [s,a] of [[0,'ff'],[.17,'9c'],[.45,'42'],[1,'00']])g.addColorStop(s,color+a);
      ctx.fillStyle=g;ctx.fillRect(0,0,96,96);lights.set(color,lamp);
    }
    const opacity=c.globalAlpha;
    c.globalAlpha*=alpha;
    c.drawImage(lamp,x-r,y-r,r*2,r*2);
    c.globalAlpha=opacity;
  }
  // Draw each character to its own small, reusable layer. Coordinates are
  // the centre lines of the strokes, with rounded caps and inset highlights.
  const outlines={
    0:'M36 11C3 11 5 86 36 86C67 86 69 11 36 11Z',
    1:'M17 29L36 12V86M17 86H56',
    2:'M12 29C20 0 63 7 59 34C57 51 16 61 12 85Q35 81 61 84',
    3:'M14 20C42 -5 82 23 41 45C80 54 54 103 11 77M40 45L30 46',
    4:'M46 84V11Q23 32 10 60H63',
    5:'M57 13H18L14 45C65 23 78 93 26 85Q17 84 11 78',
    6:'M49 11C1 27 1 86 36 86C68 86 70 40 37 40Q21 40 13 56',
    7:'M11 16Q36 10 61 15Q34 50 30 85',
    8:'M36 47C5 39 10 10 36 10C62 10 67 39 36 47C1 56 6 86 36 86C66 86 71 56 36 47Z',
    9:'M22 86C69 70 72 11 36 11C4 11 2 57 35 57Q51 57 59 41',
    新:'M25 8L29 14M9 22L49 21M16 31L20 39M42 30L36 40M7 45L51 44M10 59L47 58M29 46L29 85Q29 93 20 88M17 70L8 81M40 69L47 77M88 10Q77 15 62 17L62 46Q62 74 51 89M62 42L94 40M81 42L81 91',
    年:'M29 9Q23 24 10 35M24 21L86 19M23 43L83 42M29 44L29 67M8 68L93 66M58 22L58 92',
    快:'M13 31L8 52M25 9L25 91M36 30L40 42M48 28L82 26L82 54M40 55L94 54M63 9L63 38Q63 74 40 89M65 56Q74 78 92 88',
    乐:'M83 10Q60 18 25 20L16 50Q53 47 87 48M53 32L53 82Q53 95 36 86M29 63Q22 75 9 82M72 63Q85 70 92 81'
  };
  function glyph(ch){
    const digit=ch>='0'&&ch<='9';
    const tile=document.createElement('canvas');tile.width=tile.height=300;
    const g=tile.getContext('2d'),path=new Path2D(outlines[ch]);
    g.scale(2,2);g.translate(digit?39:25,25);g.lineCap=g.lineJoin='round';
    const stroke=(width,colour,dy=0)=>{
      g.save();g.translate(0,dy);g.strokeStyle=colour;g.lineWidth=width;g.stroke(path);g.restore();
    };
    const wide=digit?19:10;
    stroke(wide+18,'#491933',6);
    stroke(wide+15,'#9c3342',5);
    stroke(wide+14,'#632339');
    stroke(wide+10,'#fff1ad');
    stroke(wide+6,digit?'#b64b21':'#bd3641',2);
    const fill=g.createLinearGradient(0,6,0,92);
    const colors=digit?['#fffde6','#fff2a2','#ffce63','#ffae42']:['#fffdf5','#fff9db','#ffe7ce','#ff9fa6'];
    colors.forEach((color,i)=>fill.addColorStop([0,.45,.8,1][i],color));
    stroke(wide,fill,-1);
    stroke(wide*.3,'#ffffff68',-wide*.3);
    if(ch==='0'){
      g.translate(36,47);g.rotate(-.16);g.fillStyle='#ff697d';g.strokeStyle='#64223c';g.lineWidth=3;
      g.stroke(heart);g.fill(heart);
    }
    return tile;
  }
  const title=[...year,...'新年快乐'].map(glyph);
  function letter(tile,i,s){
    const digit=i<4,j=i%4;
    const age=s-(digit?1.36:2.55)-j*.16;
    if(age<0)return;
    const jump=1-Math.exp(-6.9*age)*cos(age*11.3);
    const end=ease((s-7.64-j*.04)/.8);
    const size=(digit ? .91 : .69)*jump*(1-end*.27);
    const x=180+(j-1.5)*(digit?68:79);
    const y=center+(digit?-45:56)+(Math.abs(j-1.5)-.5)*(digit?8:3)
      +sin(age*3)*1.5+(1-jump)*24-end*25;
    c.save();c.translate(x,y);
    c.rotate((j-1.5)*(digit ? .097 : .028)+sin(11*age)*.10*Math.exp(-3*age));
    c.globalAlpha*=unit(age*8)*(1-end);
    c.scale(size,size);c.drawImage(tile,-75,-75,150,150);
    const sweep=(s-3.85-j*.16-(digit?0:.65))/.48;
    if(sweep>0&&sweep<1)star(-35+sweep*64,-38+13*sin(sweep*4),sin(sweep*Math.PI)*18,'#fff');
    c.restore();
  }
  function ribbon(s){
    c.save();c.globalAlpha*=ease((s-3.25)/.5)*(1-ease((s-7.62)/.75));
    c.translate(180,center+122);
    c.fillStyle='#ff889b';c.strokeStyle='#ffdb8a';c.lineWidth=1.6;
    c.save();c.scale(1.1,1.1);c.stroke(heart);c.fill(heart);c.restore();
    for(const sign of [-1,1]){
      c.save();c.scale(sign,1);c.beginPath();
      c.moveTo(18,0);c.quadraticCurveTo(55,-9,100,-4);
      c.quadraticCurveTo(54,-6,18,0);c.fillStyle='#ffcf72';c.fill();
      star(14,0,4);star(100,-4,5);star(111,-5,2.8);c.restore();
    }
    c.restore();
  }
  // The first trails originate at the window. Each burst has its own launch
  // direction, fire time, drag, gravity and several rings of fading embers.
  function shell(x,y,when,r,color,count,form='ring',origin){
    const points=[];
    for(let i=0;i<count;i++){
      const a=tau*(i+random()*.32)/count;
      const k=form==='heart' ? .985+random()*.03 : (i%3===1 ? .59 : .86)+.22*random();
      const dx=form==='heart'?sin(a)**3:cos(a);
      const dy=form==='heart'?-(13*cos(a)-5*cos(2*a)-2*cos(3*a)-cos(4*a))/16:sin(a);
      points.push({x:dx*k*r,y:dy*k*r,life:1.25+.72*random(),phase:random()*tau,
        tint:i%4===1?'#ffed9c':color});
    }
    return {x,y,when,r,color,form,origin,points};
  }
  const top=center-163;
  const shells=[
    shell(69,center-234,.83,57,gold,45,'ring',[57,center-114]),
    shell(274,top-68,1.17,83,pink,51,'ring',[307,center+7]),
    shell(177,h*.164,1.56,116,peach,72,'ring',[81,center-134]),
    shell(40,center+112,2.04,74,pink,40),shell(327,center+86,2.5,69,gold,47),
    shell(38,h*.16,3.02,66,ice,41),shell(283,h*.20,3.45,93,gold,62),
    shell(117,h*.14,3.9,87,pink,59),shell(271,h*.79,4.36,75,violet,42),
    shell(82,h*.78,4.95,95,gold,53),
    shell(46,h*.22,5.46,49,peach,40),shell(318,h*.2,5.7,46,ice,38),
    shell(180,Math.min(top-35,h*.205),5.97,Math.min(83,h*.11),pink,98,'heart'),
    shell(180,Math.min(top-35,h*.205),6.19,Math.min(58,h*.079),gold,73,'heart'),
    shell(31,h*.75,6.6,74,pink,49),shell(327,h*.81,6.87,82,gold,54),
    shell(281,h*.126,7.33,67,pink,41),shell(56,h*.13,7.54,74,gold,42),
    shell(175,h*.78,7.68,111,gold,62,'willow',[208,h-20])
  ];
  const sparks=Array.from({length:100},(_,i)=>({
    x:random()*w,y:random()*h,drift:random()*26,phase:tau*random(),v:12+random()*28,
    size:.55+random()*1.5,color:palette[i%palette.length]
  }));
  const foil=Array.from({length:65},(_,i)=>({
    x:random()*w,y:random()*h*.47,phase:random()*tau,speed:60+random()*85,tint:palette[i%palette.length]
  }));
  const night=c.createLinearGradient(0,0,0,h);
  night.addColorStop(0,'#120d38d9');night.addColorStop(.42,'#3014369c');
  night.addColorStop(.68,'#43193198');night.addColorStop(1,'#220f29b0');
  function flight(b,s){
    const dt=s-b.when;
    if(dt<0){
      const u=(dt+.78)/.78;if(u<0)return;
      const [x0,y0]=b.origin||[b.x*.66+61,Math.min(h+10,b.y+h*.42)];
      c.save();c.globalAlpha*=unit(u*6);
      for(let i=18;i>=0;i--){
        const t=u-i*.016;if(t<0)continue;
        const x=x0+(b.x-x0)*t+sin(t*Math.PI)*8;
        const y=b.y+(y0-b.y)*(1-t)*(1-.7*t);
        if(i){
          c.fillStyle=i%3?b.color:'#fff6c2';
          const offset=sin(i*2.1+u*10)*i*.21;
          dot(x+offset,y,2.6-i*.105);
        }else{
          glow(x,y,19,b.color,.94);star(x,y,7,'#fffde1');
        }
      }
      c.restore();return;
    }
    if(dt>2.1)return;
    const drag=v=>1-Math.exp(-3*Math.max(0,v));
    const d=drag(dt),fall=b.form==='heart'?10:b.form==='willow'?46:21;
    const faint=1-ease((dt-.02)/.75);
    if(faint>0)glow(b.x,b.y,b.r*(.54+d),b.color,faint*.94);
    if(dt<.16)star(b.x,b.y,12*(1-dt/.16));
    const alpha=c.globalAlpha;
    for(let i=0;i<b.points.length;i++){
      const pt=b.points[i],q=dt/pt.life;
      if(q>=1)continue;
      const x=b.x+pt.x*d, y=b.y+pt.y*d+fall*dt*dt;
      // Trace the luminous tail back along the same trajectory, with the
      // oldest points falling away into scattered gold.
      if(b.form!=='heart'&&dt>.05&&i%3!==1){
        const age=Math.min(dt*.82,b.form==='willow' ? .64 : .42);
        const tail=dt-age,half=dt-age*.5;
        const u=b.x+pt.x*drag(tail),v=b.y+pt.y*drag(tail)+fall*tail*tail;
        c.globalAlpha=alpha*.56*(1-ease((q-.28)/.72));
        c.strokeStyle=pt.tint;
        c.lineWidth=.7+.5*(1-q);
        c.beginPath();c.moveTo(u,v);
        c.quadraticCurveTo(b.x+pt.x*drag(half),b.y+pt.y*drag(half)+fall*half*half,x,y);
        c.stroke();
        c.fillStyle='#fff0ac';
        dot(u+sin(pt.phase+dt)*2,v+2.5*sin(pt.phase),1.25);
        if(i%5===0)star(u,v,2.4+sin(s*7));
      }
      c.globalAlpha=alpha*(1-ease((q-.52)/.48))*(.86+.14*sin(s*12+pt.phase));
      c.fillStyle=pt.tint;
      for(let n=1;n<=4;n++){
        const k=dt-.028*n;
        if(k<0)break;
        c.globalAlpha*=.77;
        const f=drag(k);
        dot(b.x+pt.x*f,b.y+pt.y*f+fall*k*k,2-n*.21);
      }
      c.globalAlpha=alpha*(1-ease((q-.45)/.55));
      c.fillStyle=q<.23?'#fffadb':pt.tint;
      dot(x,y,1.9+.85*sin(14*s+pt.phase));
      if(i%7===0)star(x,y,3.6+1.7*sin(13*s+pt.phase));
      if(i%5===0||b.form==='heart')glow(x,y,7,pt.tint,.7);
    }
    c.globalAlpha=alpha;
  }
  function dot(x,y,d){c.fillRect(Math.round(x-d/2),Math.round(y-d/2),d,d);}
  return progress=>{
    const s=9*progress;
    c.clearRect(0,0,w,h);
    c.save();
    c.globalAlpha=ease(s/.68)*(1-ease((s-8.04)/.96));
    c.fillStyle=night;c.fillRect(0,0,w,h);
    c.save();c.globalCompositeOperation='lighter';
    for(const p of sparks){
      const x=p.x+sin(s*.93+p.phase)*p.drift,y=(p.y+s*p.v)%h;
      const k=(1+sin(s*3+p.phase))*.5;
      c.fillStyle=p.color;dot(x,y,p.size*k);
      if(p.size>1.65&&k>.68)star(x,y,15*(k-.68),p.color);
    }
    for(const b of shells)flight(b,s);
    c.restore();
    const titleFade=ease((s-1.25)/1.1)*(1-ease((s-7.95)/.7));
    glow(178,center,219,'#3b0827',titleFade*.84);
    for(let i=0;i<title.length;i++)letter(title[i],i,s);
    ribbon(s);
    c.save();
    c.globalAlpha*=ease((s-2.64)/.68);
    for(const p of foil){
      const t=s-2.64,f=sin(p.phase+t*4),x=p.x+sin(p.phase+t*2)*18;
      const y=(p.y+t*p.speed)%(h+90)-85;
      if(y<0||y>h||(Math.abs(y-center)<110&&s<7.9&&x>23&&x<w-23))continue;
      c.save();c.translate(x,y);c.rotate(.52*sin(t*3+p.phase));
      c.fillStyle=f<0?p.tint:'#ffe492';
      c.fillRect(-1.5*f,-3,3*f,6);c.restore();
    }
    c.restore();c.restore();
  };
};
