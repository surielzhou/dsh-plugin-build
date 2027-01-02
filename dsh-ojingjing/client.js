window.__ModuleLoader__.load({
  id: '@local/dsh-ojingjing',
  factory(require) {
    const React = require('react')
    const { createElement: el, useEffect, useRef } = React
    const artwork = 'plugins/@local/dsh-ojingjing/assets/maid-a55aea35b179.webp'

    // Reserve the title first. Use extra width for the whale's span and swimming lane.
    function homeGeometry(w,h,ceiling) {
      const wide=Math.max(0,Math.min(1,(w-720)/720))
      const top=Math.min(h*.035,28-20*wide)
      const floorY=Math.min(ceiling-14,h*.47,top+426+118*wide)
      const height=Math.max(0,Math.min(floorY-top,w*.62))
      const span=Math.min(w*.35,height*(.79+.26*wide))
      const ax=w*.5+span*.5-height*.065
      const lane=ax-height*(.36+.06*wide)-span*.5
      return {height,span,ax,lane,ay:floorY-height,floorY}
    }

    // The same two cutouts and articulated poses as the approved Deep Ocean Pulse 2.0 scene.
    function makeRenderer(canvas, original, mode, dark, tide) {
      const {sin,cos,pow,exp,abs,sqrt,min,max,PI,floor,round}=Math,tau=PI*2;
      const clamp=(n,a=0,b=1)=>min(b,max(a,n)),mix=(a,b,t)=>a+(b-a)*t;
      let seed=74515;
      const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
      const range=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
      function gradient(g,y0,y1,stops){
        const ramp=g.createLinearGradient(0,y0,0,y1);
        for(const [t,col] of stops)ramp.addColorStop(t,col);
        return ramp
      }
      const smooth=v=>{const x=clamp(v);return x*x*(3-2*x)};
      const course=(time,length)=>sin(PI*clamp(time/length))**2;
      const withPivot=(ctx,x,y,r,dx=0,dy=0)=>{ctx.translate(x+dx,y+dy);ctx.rotate(r);ctx.translate(-x,-y)};
      function cutout(ctx,path){
        ctx.save();ctx.clip(path,'evenodd');ctx.drawImage(original,0,0);ctx.restore()
      }
      function ink(ctx,path,fill,strokeColor,width=2){
        ctx.fillStyle=fill;ctx.fill(path);
        if(strokeColor){ctx.lineWidth=width;ctx.strokeStyle=strokeColor;ctx.stroke(path)}
      }
      // Closing lids follow the lash line, leaving the fringe and cheek highlights intact.
      function eyes(ctx,t,small,shut,wink,lookX,lookY){
        const blink=course((t+1.7)%4.1,.21);
        const points=small?[[1039,538,39,36],[1167,522,38,36]]:[[358,175,14,13],[410,169,14,13]];
        points.forEach(([x,y,rx,ry],i)=>{
          ctx.save();ctx.translate(x,y);ctx.rotate(-.103);
          const closed=max(shut,blink,i?0:wink);
          if(closed<.5){
            if(abs(lookX)+abs(lookY)>.15){
              ctx.beginPath();ctx.ellipse(0,2,rx*.82,ry*.78,0,0,tau);ctx.clip();
              ctx.rotate(.103);ctx.translate(-x,-y);
              ctx.drawImage(original,lookX*rx*.19,lookY*ry*.17)
            }
          }else{
            ctx.scale(rx,ry);
            const cheek=gradient(ctx,-1.2,1.2,[[0,'#ffd6c1'],[.6,'#fff0d9'],[1,'#ffe2ce']]);
            ctx.beginPath();ctx.moveTo(-1.15,.08);ctx.quadraticCurveTo(-.95,-1.72,.2,-1.25);
            ctx.quadraticCurveTo(1.1,-1,1.2,-.04);ctx.quadraticCurveTo(1.07,1.19,.03,1.12);
            ctx.quadraticCurveTo(-1.13,1.09,-1.15,.08);ctx.fillStyle=cheek;ctx.fill();
            ctx.strokeStyle='#222145';ctx.lineWidth=.18;ctx.lineCap='round';
            ctx.beginPath();ctx.moveTo(-.79,.29);ctx.quadraticCurveTo(0,wink>.3?-.54:.88,.79,.27);ctx.stroke();
            ctx.lineWidth=.08;ctx.beginPath();ctx.moveTo(i?.57:-.57,.37);ctx.lineTo(i?.9:-.9,.16);ctx.stroke()
          }
          ctx.restore()
        })
      }
      const compact = mode === 'spirit'
      if (mode !== 'home' && !compact) {
        const badge = canvas.getContext('2d')
        const smallMask = new Path2D('M1064 328 C1043 311 1006 323 1009 279 C1018 212 1131 190 1126 262 C1123 199 1023 224 1016 279 C1011 315 1045 309 1069 325 Q1069 300 1127 311 L1131 324 Q1182 308 1191 343 Q1248 355 1245 397 Q1267 415 1260 439 L1268 463 Q1301 445 1293 490 Q1320 515 1345 523 Q1320 551 1270 542 Q1359 603 1337 652 Q1339 708 1360 663 Q1371 697 1325 705 L1272 714 L1289 751 L910 751 Q820 736 833 666 Q846 700 860 685 Q830 647 882 607 L937 559 Q888 565 857 537 Q899 523 917 478 Q910 458 932 448 Q923 431 939 411 L953 395 Q964 367 1007 353 Q1002 331 1035 323 Q1048 314 1062 327Z')
        const qHand=new Path2D('M966 702 Q943 681 940 646 L931 641 Q898 638 921 626 Q890 608 921 608 Q899 573 935 598 Q922 559 950 585 L961 600 Q972 568 976 609 L990 626 Q1021 639 1010 672 Q1004 704 966 702Z');
        const qRest=new Path2D('M0 0H1536V1024H0Z');qRest.addPath(qHand);
        const cheer=new Path2D('M1272 353L1295 299L1317 313L1282 357ZM1291 364L1335 347L1347 363L1299 374Z');
        const sleepy=new Path2D('M1072 569Q1101 553 1139 566Q1154 617 1115 621Q1070 628 1072 569Z');
        return function smallPortrait(t, now){
          const {mode}=tide
          const held=mode==='stopped'||mode==='error', busy=mode==='running'
          const waiting=['question','approval','review'].includes(mode)
          const age=now-tide.cheer, done=mode==='done'&&age<1.65
          const greeting=course(now-tide.greet,1.25)
          const writing=(!waiting&&!busy&&!held&&!done)?smooth((tide.pen+1.55-now)*2.7)*smooth((now-tide.notes)*4):0
          const pop=done?course(age,1.04):0, breath=sin(t*(busy?4.7:2.35))
          const hello=done?sin(12*age)*exp(-age*.78):sin(t*3.6)*(busy?.65:.22)
          const nod=(held?.16:done?-.065:busy?-.09:.053*breath)-.18*greeting+.16*writing
          const bounce=(held?18:done?-40*pop:-11*breath)-26*greeting+writing*(27+5*sin(t*14))
          badge.setTransform(.311,0,0,.311,-251,-78);badge.clearRect(800,240,640,600);
          badge.save();withPivot(badge,1100,655,nod,0,bounce);
          badge.save();badge.clip(smallMask);ink(badge,qHand,'#294985');cutout(badge,qRest);badge.restore();
          eyes(badge,t,true,done&&age<1.15?1:0,done?1:greeting,busy?.75*sin(t*3.2):-.55*writing,held?1:writing);
          if(held||writing>.4){
            ink(badge,sleepy,'#ffdfce');
            badge.beginPath();badge.ellipse(1108,591,11,8,0,0,tau);badge.fillStyle='#ad5763';badge.fill()
          }
          badge.save();withPivot(badge,997,670,waiting?.44+.5*sin(t*6):held?-.44:.38*hello+.12*pop+greeting*.68*sin(t*11)-writing*(.53+.23*sin(t*15)));
          cutout(badge,qHand);badge.restore();badge.restore();
          if(writing>.05){
            // A little pencil follows the writing hand, separate from the face and hair masks.
            badge.save();badge.globalAlpha=writing;badge.translate(974+26*sin(t*8),711+8*sin(t*16))
            badge.lineCap='round';badge.strokeStyle='#113865';badge.lineWidth=35
            badge.beginPath();badge.moveTo(0,0);badge.lineTo(-72,-118);badge.stroke()
            badge.lineWidth=20;badge.strokeStyle='#91efff';badge.stroke()
            badge.fillStyle='#ffd78a';badge.fillRect(-8,4,20,19);badge.restore()
          }else if(done||greeting>.45){
            badge.save();badge.translate(-9,22-22*pop);cutout(badge,cheer);badge.restore()
          }else if(waiting){
            badge.save();badge.translate(-6,19-12*sin(t*5));cutout(badge,cheer);badge.restore()
          }else if(held){
            badge.fillStyle='#ffe3a0';badge.font='bold 128px system-ui';
            badge.fillText(mode==='error'?'!':'z',1248,405)
            if(mode==='stopped'){badge.font='bold 82px system-ui';badge.fillText('z',1322,333)}
          }
        }
      }
      const c = canvas.getContext('2d'), bg = new OffscreenCanvas(1,1), cave = bg.getContext('2d')
      let w=0,h=0,dpr=1,frame,impulse=0,writing=0,penAt=-30,notesSince=0
      const quality=compact?3:2, pointer={x:0,y:0}
      const dots=range(355,()=>[rand(),rand(),rand(),rand()*tau]);
      function glow(g,x,y,rx,ry,color){
        g.save();g.translate(x,y);g.scale(rx,ry);
        const light=g.createRadialGradient(0,0,0,0,0,1);
        light.addColorStop(0,color);light.addColorStop(1,color.slice(0,7)+'00');
        g.fillStyle=light;g.fillRect(-1,-1,2,2);g.restore();
      }
      function stroke(g,points,color,size=1,closed=false){
        if(!points.length)return;
        g.beginPath();g.moveTo(points[0][0],points[0][1]);
        for(let i=1;i<points.length;i++)g.lineTo(points[i][0],points[i][1]);
        if(closed)g.closePath();
        g.strokeStyle=color;g.lineWidth=size;g.stroke();
      }
      function landscape(){
        seed=12124;
        bg.width=canvas.width;bg.height=canvas.height;cave.setTransform(dpr,0,0,dpr,0,0);
        const g=cave,compact=w<580,Y=compact?35:43;
        g.fillStyle=gradient(g,0,h,dark
          ? [[0,'#04152a'],[.12,'#073353'],[.3,'#031e3b'],[.6,'#030f23'],[1,'#020815']]
          : [[0,'#ffe9cc'],[.065,'#aff2f3'],[.22,'#60c6de'],[.4,'#b3e9f3'],[.62,'#e9f9ff'],[1,'#b6e1f5']]);
        g.fillRect(0,0,w,h);
        const depth=min(h*.55,520);
        glow(g,w*.46,50,w*.57,depth,dark?'#047bbea9':'#fcfedaab');
        glow(g,w*.29,78,w*.37,depth*.72,dark?'#0b99be99':'#10a9c878');
        glow(g,w*.73,230,w*.35,depth*.75,dark?'#17359a67':'#388ddd4a');
        glow(g,w*.52,h+42,w*.44,h*.23,dark?'#0478bd45':'#fffbe490');
        g.globalCompositeOperation='screen';
        for(let i=0;i<134;i++){
          const u=rand(),x=w*(.11+.76*u),slope=(u-.57)*1.23-.13,dy=105+rand()*depth*.76;
          const b=rand()**3*19+.2,alpha=(.018+rand()*.09)*sin(u*PI)**2;
          g.save();g.translate(x,Y);g.transform(1,0,slope,1,0,0);
          g.fillStyle=gradient(g,0,dy,[[0,'rgba(75,224,255,'+alpha+')'],[1,'rgba(36,177,252,0)']]);
          g.beginPath();g.moveTo(-b,0);g.lineTo(b,0);g.lineTo(b*3,dy);g.lineTo(-b*3,dy);g.fill();g.restore()
        }
        glow(g,w*.46,Y+4,w*.31,64,dark?'#43d9ffb5':'#ffe098f2');
        for(let i=0;i<3900;i++){
          const a=rand(),xx=w*a,t=rand(),yy=Y-13+68*t*t+5*sin(xx*.026+t*4);
          const b=(2+rand()**2*62)*(1-t*.7);
          g.globalAlpha=(.035+.74*rand()**4)*sin(a*PI)**3*(1-t)**1.6;
          g.fillStyle=i%4?'#79dbff':'#e2ffff';
          g.beginPath();g.ellipse(xx,yy,b,.2+rand()**3*1.85,.04*sin(xx*.034),0,tau);g.fill()
        }
        g.globalAlpha=1;g.globalCompositeOperation='source-over';
        const shade=g.createLinearGradient(0,0,w,0);
        for(const [p,col] of (dark?[[0,'#010716c9'],[.23,'#0107160a'],[.58,'#04102000'],[1,'#010617b8']]
          :[[0,'#217fb757'],[.35,'#32bdd300'],[.67,'#37a8de00'],[1,'#4995d454']]))shade.addColorStop(p,col);
        g.fillStyle=shade;g.fillRect(0,0,w,h);
        g.fillStyle=gradient(g,0,82,dark?[[0,'#010914f2'],[.45,'#01091485'],[1,'#01091400']]
          :[[0,'#ffe2b7a8'],[.48,'#ffebca3a'],[1,'#ffeece00']]);g.fillRect(0,0,w,82);
        for(let i=0;i<21000;i++){
          g.fillStyle=i%2?'#d0f8ff08':'#01091817';
          g.fillRect(rand()*w,rand()*h,.5+rand()*.8,.4+rand()*.8)
        }
      }
      function water(t){
        c.drawImage(bg,0,0,w,h);
        c.save();c.globalCompositeOperation='screen';
        glow(c,w*(.43+.13*sin(t*.21)),64,w*.15,58,'#5fceff5d');
        for(let i=0;i<9;i++){
          const x=w*(.22+i*.067+.03*sin(t*.28+i*8)),dx=(x-w*.58)*.7;
          c.save();c.translate(x,45);c.transform(1,0,dx/260,1,0,0);
          c.fillStyle=gradient(c,0,310,[[0,'#7bffff22'],[1,'#02a9ff00']]);c.globalAlpha=.55+.44*sin(2*i+t*.77);
          c.beginPath();c.moveTo(-9,0);c.lineTo(5,0);c.lineTo(22,310);c.lineTo(-29,310);c.fill();c.restore()
        }
        for(const [u,v,z,ph] of dots){
          const x=(u*w+6*sin(ph+t*.39)+pointer.x*z*11+w)%w,y=43+(1+(v-5*t*(z+.23)/(h*.8))%1)*(h*.8)%(h*.8);
          const a=(.6+.4*sin(t*.76+ph))*clamp((470-y)/164);
          c.globalAlpha=a*(.26+z*.67);c.fillStyle=z>.6?'#74faff':'#94d7ff';
          const r=.4+z*z*1.2;c.fillRect(x,y,r,r);
          if(z>.91)glow(c,x,y,6,6,'#22bdff7e');
          if(z>.981){c.fillStyle='#aff4ffaa';c.fillRect(x-3,y+.4,7,.5);c.fillRect(x+.4,y-3,.5,7)}
        }
        c.restore();
        if(w>565){
          for(let i=0;i<30;i++){
            const side=i>14?1:-1,a=sin(64*i+1),b=sin(34*i+2);
            const f=1.2+(i%5)*.55,x=w*(side<0?.103:.894)+a*51-11*sin(.36*t+i*.03)+side*pointer.x*4;
            const y=(side>0?291:255)+b*23+a*14+sin(t+i)*2;
            c.save();c.translate(x,y);c.scale(f,f);c.rotate(.07+a*.17);c.fillStyle=dark?'#010c1da3':'#257ca05e';c.beginPath();
            c.moveTo(-2.6,0);c.quadraticCurveTo(-1,-1.35,1.4,-.12);c.lineTo(2.4,-.74);c.lineTo(2.4,.81);c.lineTo(1.4,.1);c.quadraticCurveTo(-.4,1.27,-2.6,0);c.fill();c.restore()
          }
        }
      }
      function spline(rows,u,j){
        const last=rows.length-1;
        if(u<=rows[0][0])return rows[0][j];
        if(u>=rows[last][0])return rows[last][j];
        let a=0;while(rows[a+1][0]<u)a++;
        const l=rows[max(0,a-1)],m=rows[a],n=rows[a+1],r=rows[min(last,a+2)];
        const step=n[0]-m[0],z=(u-m[0])/step;
        return m[j]+(n[j]-m[j])*z*z*(3-2*z)+step*z*(1-z)*((1-z)*(n[j]-l[j])/(n[0]-l[0])-z*(r[j]-m[j])/(r[0]-m[0]))
      }
      const profile=[[0,0,1,0],[4,-9,14,13],[14,-16,28,27],[39,-28,49,46],[87,-42,70,65],[127,-48,85,76],[168,-57,99,86],[228,-62,109,90],[287,-54,113,83],[350,-36,108,71],[416,-16,98,59],[478,2,85,47],[530,12,72,34],[576,12,56,26],[610,3,40,21],[641,-16,13,16],[663,-44,-16,13],[681,-72,-39,11]];
      const spine=range(682,x=>{
        const top=spline(profile,x,1),bottom=spline(profile,x,2);
        return {x,mid:(top+bottom)/2,r:(bottom-top)/2,z:spline(profile,x,3),f:x/681}
      });
      const surface=range(compact?1200:11000,()=>{
        const u=rand(),x=round(681*(u<.74?u*.92:mix(.68,1,(u-.74)/.26))),angle=(rand()-.5)*PI;
        return [x,sin(angle),cos(angle),rand(),rand()]
      });
      const leading=range(compact?18:230,()=>[rand(),rand(),rand(),rand()]);
      let yaw=.14,roll=.06,fin=0,sweep=0;
      function animateSpine(t){
        yaw=.154+.065*sin(.62*t)+.084*pointer.x;
        roll=-.021+.075*cos(.77*t)+pointer.y*.085;
        fin=.62*sin(t*1.11-.7)+pointer.y*.28;
        sweep=sin(t*1.29-3.4);
        let lastDy=0,offset=0;
        for(let i=0;i<spine.length;i++){
          const p=spine[i],f=p.f,dy=pow(f,2.6)*(32*sin(t*1.29-3.4*f)+impulse*30);
          const tilt=dy-lastDy;offset-=tilt*tilt*.44;lastDy=dy;
          p.ax=i+offset;p.ay=p.mid+dy;p.tilt=tilt
        }
      }
      function skin(x,s,k){
        const p=spine[clamp(round(x),0,681)],a=p.r*s,b=p.z*k;
        return [p.ax-yaw*b-p.tilt*a,p.ay+a*(1-roll*roll*.5)+roll*b]
      }
      const at=(x,angle)=>skin(x,sin(angle),cos(angle));
      function arc(a,from=0,to=681){
        const s=sin(a),k=cos(a),pts=[];
        for(let x=from;x<to;x+=x<40?2:5)pts.push(skin(x,s,k));
        pts.push(skin(to,s,k));return pts
      }
      function ribbon(one,two,fill){
        c.beginPath();c.moveTo(...one[0]);
        for(let i=1;i<one.length;i++)c.lineTo(...one[i]);
        for(let i=two.length-1;i>=0;i--)c.lineTo(...two[i]);
        c.closePath();c.fillStyle=fill;c.fill()
      }
      function rim(points,color='#8cfcff',alpha=.74){
        c.save();c.globalCompositeOperation='screen';
        for(const [size,a] of [[14,.045],[6,.11],[2.7,.33],[1.05,.95]]){
          c.globalAlpha=alpha*a;stroke(c,points,color,size*1.55)
        }
        c.restore()
      }
      const dorsal=[[0,426,-11,502,7],[.28,449,-15,477,-1],[.62,460,-22,474,-13],[1,477,-31,477,-31]];
      const leftFluke=[[0,651,-28,690,-78],[.23,626,-74,657,-109],[.6,605,-118,629,-124],[.85,584,-145,601,-151],[1,570,-167,570,-167]];
      const rightFluke=[[0,662,-19,690,-78],[.24,712,-31,728,-88],[.55,753,-41,774,-81],[.83,799,-58,801,-74],[1,832,-67,832,-67]];
      const nearFin=[[0,201,52,272,39],[.19,238,101,302,73],[.41,279,134,337,109],[.68,335,159,385,144],[.88,389,174,413,166],[1,443,183,443,183]];
      const farFin=[[0,223,72,261,75],[.27,220,122,256,120],[.66,229,150,253,146],[1,254,171,254,171]];
      function finMesh(data,pin,z1,z2,kind){
        const points=range(60,i=>[1,2,3,4].map(j=>spline(data,i/59,j)));
        const flecks=range(compact?48:kind==='flipper'?1380:560,()=>[floor(rand()*60),rand(),rand()]);
        return ()=>{
          const body=spine[pin],tail=kind==='tail',near=kind==='flipper';
          const angle=tail?.16*sweep-.09+pointer.y*.065:near?fin*.125:kind==='back'?-.12*fin:0;
          const ca=cos(angle),sa=sin(angle),hinge=tail?-53:near?49:80;
          const a=[],b=[];
          for(let i=0;i<60;i++){
            const f=i/59,row=points[i],z=mix(z1,z2,f);
            for(let j=0;j<2;j++){
              const dx=row[j*2]-pin,dy=row[j*2+1]-hinge;
              const x=body.ax+dx*ca-dy*sa-yaw*z;
              const y=hinge+body.ay-body.mid+dy*ca+dx*sa+roll*z+(near&&j===0?2*sin(f*71)*sin(f*PI):0);
              (j?b:a).push([x,y])
            }
          }
          const pt=(i,r)=>[mix(a[i][0],b[i][0],r),mix(a[i][1],b[i][1],r)];
          const grad=c.createLinearGradient(...a[0],...b[52]);
          grad.addColorStop(0,near?'#0d589b':'#073069');grad.addColorStop(.55,near?'#041c49':'#095c97');grad.addColorStop(1,near?'#1c76af':'#139ac8');
          ribbon(a,b,grad);
          for(let j=0;j<16;j++){
            const r=j/16;
            const line=a.map((_,i)=>pt(i,r+.14*sin(i*.05)*sin(r*PI)));
            stroke(c,line,near?'#76d7ff54':'#5eeaff54',j%3==0?1:.56)
          }
          c.fillStyle='#a2fcff';
          for(const [i,f,v] of flecks){
            const p=pt(i,f);c.globalAlpha=.13+v**3*.74;
            c.fillRect(p[0],p[1],v*1.52+.39,v*1.52+.39)
          }
          c.globalAlpha=1;rim(a,near?'#66ecff':'#508bff',.79);rim(b,'#78ffff',.87);
        }
      }
      const tailL=finMesh(leftFluke,677,3,-39,'tail'),tailR=finMesh(rightFluke,677,2,41,'tail'),dors=finMesh(dorsal,461,0,1,'dorsal'),fins=finMesh(nearFin,240,74,131,'flipper'),far=finMesh(farFin,239,-70,-158,'back');
      const shades=['#a8ffff','#5ef4ff','#37d8ff','#399ee8','#3c77cd','#335eb9','#2a51ad','#234299','#213789','#1c3072','#1a2a62','#172b62','#182c62','#1c346e','#20447d','#245a99','#417dae','#629fc5','#83bacc','#99d9e7','#b2e8f6','#99ecf4','#c7ffff'];
      // Refract a field of parallel rays through a rippled water surface once. Both materials sample this same moving light.
      const glassLight=new OffscreenCanvas(1,1);
      function makeLight(){
        const n=256,grid=new Uint16Array(n*n);
        glassLight.width=glassLight.height=n;
        const a=glassLight.getContext('2d'),map=a.createImageData(n,n);
        for(let i=0;i<n*3;i++){
          const u=i*tau/(n*3),x=i/3;
          for(let j=0;j<n*3;j++){
            const v=j*tau/(n*3);
            const d=sin(4*u+3*v)*5.3,e=cos(2*u-5*v)*3.6,f=sin(7*u-2*v)*2.1;
            const xx=round(x+sin(3*u+v)*9+d+e+f)&255;
            const yy=round(j/3+cos(4*v-u)*8.2+d-e*1.7-f*.43)&255;
            grid[yy*n+xx]++
          }
        }
        for(let i=0;i<grid.length;i++)map.data.set([98,226,255,clamp((grid[i]-6)/39)*240],i*4);
        a.putImageData(map,0,0)
      }
      if (!lightMap) {
        makeLight()
        lightMap = glassLight
      }
      function refraction(g,t,x,y,width,height,unit,opacity){

        g.save();g.globalAlpha*=opacity;
        const dx=(t*unit*.048)%unit,dy=(t*unit*.085)%unit;
        g.beginPath();g.rect(x,y,width,height);g.clip();
        for(let i=x-dx;i<x+width;i+=unit)
          for(let j=y+dy-unit;j<y+height;j+=unit)g.drawImage(lightMap,i,j,unit+.6,unit+.6);
        g.restore()
      }
      function whale(t){
        animateSpine(t);
        c.save();c.lineJoin='round';c.lineCap='round';
        glow(c,302,5,447,159,'#00b8ff38');glow(c,660,-51,215,151,'#236bff4b');
        c.globalAlpha=.71;far();c.globalAlpha=1;dors();
        const top=arc(-PI/2),bottom=arc(PI/2);
        ribbon(top,bottom,'#062348');
        let prev=top;
        for(let i=0;i<shades.length;i++){
          const next=arc(-PI/2+PI*(i+1)/shades.length);
          ribbon(prev,next,shades[i]);stroke(c,prev,shades[i],1.2);prev=next
        }
        c.save();c.globalCompositeOperation='screen';
        c.save();c.beginPath();c.moveTo(...top[0]);
        for(const p of top)c.lineTo(...p);
        for(let i=bottom.length-1;i>=0;i--)c.lineTo(...bottom[i]);
        c.clip();refraction(c,t,-5,-80,710,196,380,.47);
        c.restore();
        for(let i=0;i<47;i+=2){
          const a=i*PI/48-1.51,pts=[];
          for(let x=1;x<682;x+=5)pts.push(at(x,a+.043*cos(x*.031+i*.19+t*.25)*cos(a)));
          stroke(c,pts,i%4?'#63d5ff2d':'#6cdfff57',.58+i%4*.09);
        }
        for(let i=10;i<675;i+=14){
          const pts=range(39,k=>at(i+7*cos(k*.139+i*.007),k*.079-1.5));
          stroke(c,pts,'#a7fcff2e',.65)
        }
        for(let i=0;i<surface.length;i+=quality){
          const [x,s,k,z,r]=surface[i],p=skin(x,s,k);
          const m=.5+.5*cos(x*.019-t*1.8+s*3.7);
          c.globalAlpha=.09+pow(z,2)*(.32+.43*m);
          c.fillStyle=r>.5?'#a6f7ff':r>.18?'#46afff':'#6be7f8';
          const size=.48+z*z*1.46;c.fillRect(p[0],p[1],size,size);
        }
        c.globalAlpha=1;c.restore();
        rim(top.slice(0,-6));rim(bottom.slice(0,-3),'#70fcff',.89);tailL();tailR();
        const lip=x=>.13-.28*exp(-x/52)-.19*(x/205)**3;
        for(let j=0;j<19;j++){
          const pts=[],a=12+j*9,b=182+j*11;
          for(let i=0;i<=40;i++){
            const f=i/40,x=mix(a,b,f),angle=mix(lip(a)+.063,1.56-j*.033,f**.68);
            pts.push(at(x,angle))
          }
          stroke(c,pts,'#0a3267aa',2.6);stroke(c,pts,'#a1f4ffb2',1.05)
        }
        const mouth=range(78,i=>at(i*2.45,lip(i*2.45)));
        stroke(c,mouth,'#011330',6);stroke(c,mouth.map(p=>[p[0],p[1]+2]),'#4bc5f8',1.6);
        glow(c,...at(151,-.67),130,40,'#05ccfe53');
        for(let i=0;i<33;i++){
          const x=7+i*3.4,p=at(x,-.48+.33*sin(i*3.72));
          c.fillStyle='#b7f5ff';c.beginPath();c.ellipse(...p,1.7,.92,0,0,tau);c.fill()
        }
        const eye=at(183,-.067);glow(c,...eye,32,26,'#47e6ffcc');
        c.fillStyle='#0d2043';c.beginPath();c.ellipse(...eye,13,10,-.12,0,tau);c.fill();
        c.strokeStyle='#89efff';c.lineWidth=1.7;c.stroke();
        c.fillStyle='#4bb5f5';c.beginPath();c.ellipse(eye[0],eye[1]+4,8,4,0,0,tau);c.fill();
        c.fillStyle='#e6ffff';c.beginPath();c.arc(eye[0]+4,eye[1]-3,4.8,0,tau);c.fill();
        fins();
        c.globalCompositeOperation='screen';
        const streams=c.createLinearGradient(390,0,965,0);
        streams.addColorStop(0,'#64bbff00');streams.addColorStop(.5,'#38e1ff79');streams.addColorStop(1,'#3181ff00');
        for(let j=0;j<10;j++){
          const f=j/9,r=spine[607],lines=[];
          for(let i=0;i<=80;i++){
            const u=i/80,x=396+u*598;
            const y=r.ay+(-38+f*87)+sin(7*u-t*1.33+f*2.6)*u*36+sin(u*12+f*6+t*.4)*13;
            lines.push([x,y])
          }
          stroke(c,lines,streams,j%4===0?1.2:.56)
        }
        for(const [u,v,z,ph] of leading){
          const s=(z+t*.1)%1,x=round(2+u*673);
          const p=at(x,(v-.5)*PI),r=ph*ph*2.35+.4;
          c.globalAlpha=clamp(1-s)*(.33+.65*ph);
          const xx=p[0]+s*s*(30+u*150),yy=p[1]+(v-.5)*s*65-10*s;
          if(ph>.77)glow(c,xx,yy,7,7,'#35d9ffaf');
          c.fillStyle='#bafaff';c.fillRect(xx,yy,r,r)
        }
        c.restore()
      }
      // Miniature and traveling whales use the same spine, fins and light map.
      if (compact) return function spirit(t,x,y,span,angle) {
        c.save()
        c.translate(x,y)
        c.scale(-span/840,span/840)
        c.rotate(angle)
        c.translate(-412,-7)
        whale(t)
        c.restore()
      }
      const figure=new OffscreenCanvas(1,1),g=figure.getContext('2d');
      const edge=new OffscreenCanvas(1,1),edgeCtx=edge.getContext('2d');
      figure.width=edge.width=768;figure.height=edge.height=1024;
      const silhouette = new Path2D('M360 86 C343 67 317 93 313 65 C309 23 387 0 392 48 C384 6 310 32 316 66 C320 90 343 63 361 83 Q368 66 391 73 Q406 69 418 87 Q436 85 443 104 Q455 108 456 135 Q474 133 472 150 L467 157 Q490 177 507 185 Q492 201 468 195 L454 190 Q452 205 483 235 L474 235 L479 250 L502 262 L514 269 L515 280 Q579 298 548 325 Q536 330 535 340 Q590 373 576 339 Q586 365 551 365 Q585 413 538 426 Q514 439 540 428 Q535 439 515 441 Q514 471 538 451 Q534 485 504 470 L492 462 Q511 516 513 543 L549 645 Q575 636 583 606 Q530 587 547 525 C553 539 596 541 601 580 C631 550 651 574 677 563 Q653 618 604 614 Q598 672 568 699 L590 766 L581 778 Q621 821 592 826 Q582 836 563 845 L559 851 Q532 861 522 860 L506 867 Q467 878 431 882 L400 883 Q397 925 391 940 Q401 962 395 987 Q389 1004 368 1001 Q345 998 359 957 L362 938 L358 883 L305 882 Q302 899 300 922 Q357 981 344 996 Q323 1013 303 993 L291 962 Q283 948 290 927 L287 882 Q241 880 208 864 Q187 861 175 843 Q147 842 124 817 L97 798 Q90 791 109 765 L107 759 Q106 742 159 644 L198 561 L184 529 Q186 506 207 492 L195 473 L220 452 Q198 453 202 429 Q214 454 227 421 L217 389 L226 363 Q183 372 194 411 Q169 399 191 358 L181 363 L200 346 Q164 345 183 309 Q175 348 229 312 L253 295 L236 296 L237 281 L225 242 Q226 224 235 220 L236 207 L245 203 L235 172 L239 166 L254 204 L260 210 L264 229 L262 257 L270 263 Q271 247 289 235 Q302 219 306 202 Q286 205 271 194 Q296 182 311 156 L307 151 Q306 133 317 125 Q318 108 337 102 Q339 90 360 84 Z M511 289 Q545 298 545 320 L534 330 Q527 308 511 289 Z')
      // All pivots are in the supplied 1536 × 1024 artwork. Keep the hem and shoes grounded.
      const hairpin=new Path2D('M361 87 C341 66 319 94 313 66 C309 22 388 0 392 48 C384 7 311 33 316 66 C320 89 343 62 363 84Z');
      const face=new Path2D('M359 84 Q368 66 391 73 Q406 69 418 87 Q436 85 443 104 Q455 108 456 135 Q474 133 472 150 L467 157 Q490 177 507 185 Q492 201 468 195 L450 187 Q447 215 417 222 L409 213 Q392 235 358 211 L358 205 Q330 205 323 197 Q294 210 271 193 Q298 181 312 155 Q306 134 317 125 Q317 107 337 102 Q339 90 359 84Z');
      const underHair=new Path2D('M319 165 Q394 121 449 166 Q489 270 509 266 Q514 305 541 360 Q540 453 468 463 L303 402 Q214 425 210 351 Q226 285 267 272 Q300 247 319 165Z');
      const sideL=new Path2D('M320 182 L325 230 L292 288 L274 296 L282 339 L262 359 L291 381 L259 434 Q209 466 202 428 Q212 451 226 421 Q200 386 226 363 Q183 372 195 411 Q169 399 191 358 Q170 359 181 341 Q180 373 233 334 Q182 342 207 308 Q223 287 235 285 L238 298 Q190 332 218 338 Q245 303 277 278 L270 268 Q290 251 320 182Z');
      const sideR=new Path2D('M436 175 Q465 220 507 256 L483 240 L491 256 L466 250 L446 245 L430 220Z M517 272 Q580 299 537 340 Q590 373 576 339 Q586 365 551 365 Q585 413 538 426 Q572 388 530 370 Q558 408 522 429 Q498 458 520 460 Q535 465 538 450 Q534 485 504 470 L484 455 L466 412 Q527 389 499 342 Q516 321 504 304Z M512 289 Q545 298 545 320 L534 330 Q527 308 512 289Z');
      const tail=new Path2D('M524 659 Q571 640 583 606 Q531 587 547 525 C553 539 596 541 601 580 C631 550 651 574 677 563 Q653 618 604 614 Q598 672 568 699 L537 719Z');
      const skirt=new Path2D('M0 490 L233 446 L279 427 L296 378 L324 344 L426 346 L438 380 L483 448 L514 548 L572 709 H696 V1024 H0Z');
      const bodice=new Path2D('M310 232 L348 229 L354 206 L410 209 L466 246 L462 267 L438 335 L442 340 L433 379 L352 378 L299 390 L288 355 L292 284Z');
      const elbow=new Path2D('M332 239 Q295 253 291 296 Q293 329 268 338 L284 375 Q317 377 339 313 L344 285Z');
      const hand=new Path2D('M237 308 Q231 272 234 272 L240 265 Q229 252 227 236 Q226 224 235 220 L236 207 L245 203 L235 172 L239 166 L254 204 L260 210 L264 229 L262 257 Q266 254 273 278 Q294 288 300 320 C311 342 314 365 293 373 Q281 380 260 351 Q231 325 237 308Z');
      const book=new Path2D('M440 333 L466 252 L515 271 L502 305 Q509 321 496 339 C518 366 503 396 481 408 Q465 417 446 392 L452 361 L465 344Z');
      const calmMouth=new Path2D('M371 193 Q391 184 406 191 Q406 217 385 214 Q373 209 371 193Z');
      function head(t,joy,brief){
        const focus=writing,dx=pointer.x*(1-focus),dy=pointer.y*(1-focus);
        const r=.028*sin(t*1.58)+.07*dx+focus*.149-joy*.19+.13*brief;
        g.save();
        withPivot(g,388,222,r,-joy*4,dy*2+focus*7-3*joy);
        g.save();withPivot(g,358,83,.12*sin(t*2.15)-.34*joy+.06*dx);cutout(g,hairpin);g.restore();
        cutout(g,face);
        eyes(g,t,false,0,joy,dx+.59*focus-.96*joy,dy+.95*focus);
        if(focus>.52){
          ink(g,calmMouth,gradient(g,191,214,[[0,'#ffecd6'],[1,'#ffd1bd']]));
          g.beginPath();g.moveTo(382,199);g.quadraticCurveTo(389,204,398,197);
          g.lineWidth=2.2;g.strokeStyle='#a95156';g.stroke()
        }
        g.restore()
      }
      const shoulder=new Path2D('M447 246 C476 252 491 283 493 328 Q490 391 450 383 L439 364 L434 335 L459 267Z');
      function notebook(t,n){
        const r=-.37*n+.028*sin(t*1.7)*(1-n);
        const body=g.getTransform();
        g.save();withPivot(g,475,376,r,-12*n,16*n);
        cutout(g,book);
        g.translate(470,266);g.rotate(.334);g.lineCap='round';
        const progress=max(0,t-notesSince-.45)*2.15%3;
        const row=floor(progress),u=progress-row;
        const x=28*(u<.82?u/.82:1-smooth((u-.82)/.18));
        const inkAt=(i,j)=>7+j*10+1.8*sin(i*1.1+j);
        const tip=body.inverse().multiply(g.getTransform()).transformPoint({x,y:inkAt(x,row)});
        if(n>.8){
          g.strokeStyle='#3376b5';g.lineWidth=2.6;
          for(let j=0;j<3;j++){
            const reach=clamp((progress-j)/.82);
            g.beginPath();g.moveTo(0,7+j*10);
            for(let k=1;k<=28*reach;k++)g.lineTo(k,inkAt(k,j));
            g.stroke()
          }
        }
        g.restore();return tip
      }
      function penArm(t,n,joy,brief,mark){
        // Solve the elbow position for the nib, not the wrist. The original forearm and pen stay rigid.
        const mid=sin(n*PI),lift=9+4*sin(t*4.6);
        const across=mark.y-337-lift,run=sqrt(max(1,48*48+169*169-across*across));
        const dx=n*(mark.x-286-run)-mid*23,dy=n*lift+mid*46-joy*13;
        const aim=Math.atan2(across,run)-Math.atan2(-169,-48);
        const r=n*aim+(1-n)*(.052*sin(t*1.34)+.026*sin(t*2.2)-.34*joy-.21*brief);
        const x=286+dx,y=337+dy;
        if(n>.01||joy>.15){
          const sleeve=gradient(g,255,y+33,[[0,'#34528b'],[.38,'#1d3668'],[1,'#142149']]);
          g.beginPath();g.moveTo(332,242);g.quadraticCurveTo(x-24,288,x-28,y);
          g.bezierCurveTo(x-29,y+40,x+29,y+46,x+32,y+3);g.quadraticCurveTo(345,327,345,285);
          g.fillStyle=sleeve;g.fill();g.strokeStyle='#081a3d';g.lineWidth=2;g.stroke();
          g.lineWidth=5;g.strokeStyle='#476ca6';g.beginPath();g.moveTo(328,247);g.quadraticCurveTo(x-12,295,x-22,y-9);g.stroke()
        }
        g.save();withPivot(g,286,337,r,dx,dy);
        cutout(g,hand);
        const hot=clamp(1-(t-penAt)*.76)+joy+brief;
        glow(g,238,168,24+hot*17,28+hot*17,'#25caffae');
        g.fillStyle='#e2ffff';g.beginPath();g.arc(238,168,3+hot*2,0,tau);g.fill();
        const tip=g.getTransform().transformPoint({x:238,y:168});
        g.restore();
        frame.pen=[tip.x,tip.y];
      }
      // A single luminous pass, clipped to the current pose, keeps the rim, sparkles and caustics in register.
      const flecks=range(2450,()=>[rand(),rand(),rand(),rand()*tau]);
      let tint;
      function coat(t,strength){

        g.save();g.globalCompositeOperation='source-atop';
        g.globalAlpha=1;
        if(!tint)tint=gradient(g,61,1004,[[0,'#47dffd4f'],[.14,'#3abaf307'],[.38,'#0078bf28'],[.72,'#0077c647'],[.82,'#27ccee4d'],[.9,'#197de02e'],[1,'#2deaff5a']]);
        g.fillStyle=tint;g.fillRect(0,0,768,1024);
        g.globalAlpha=1;
        refraction(g,t,55,53,650,223,358,.24);
        refraction(g,t,55,276,650,710,358,.39+.16*strength);
        const y=((t*.26)%1)*1410-180;
        g.save();g.rotate(-.22);g.globalAlpha=(.43+strength*.35);
        g.fillStyle=gradient(g,y-80,y+76,[[0,'#51edff00'],[.43,'#20ddff41'],[.5,'#c9ffff77'],[.56,'#52dbff57'],[1,'#6fedff00']]);
        g.fillRect(-200,y-80,995,160);g.restore();
        for(let i=0;i<flecks.length;i+=quality>3?2:1){
          const [u,v,k,phase]=flecks[i],x=77+u*612+sin(.78*t+phase)*4,py=84+((v*895+895-(t*(k*8+3))%895)%895);
          if(x>319&&x<452&&py<241)continue;
          const pulse=(.5+.5*sin(t*(1.2+k*1.7)+phase))**2;
          const size=1.3+3*k*k;
          g.globalAlpha=(.12+.79*pulse);
          g.fillStyle=k>.75?'#c7ffff':'#5dddff';g.fillRect(x,py,size,size);
          if(k>.946&&pulse>.58){g.fillRect(x-5,py+1,14,1.55);g.fillRect(x+1,py-5,1.55,14)}
        }
        g.lineWidth=1.7;
        for(let i=0;i<9;i++){
          g.globalAlpha=(.1+.19*(.5+.5*sin(i*.8+t*1.7)));
          g.strokeStyle=i%3?'#70cdff':'#adfeff';
          const drift=i*10+14*sin(t*.82+i*.2);
          g.beginPath();g.moveTo(98,648+drift);g.bezierCurveTo(188,753+drift,476,824+drift,606,646+drift);g.stroke();
        }
        g.globalAlpha=1;
        glow(g,200,560+200*sin(.84*t),151,230,'#47cdff4b');
        glow(g,497,704+72*sin(t),139,164,'#2486ffa6');
        glow(g,383,890,275,61,'#37ebff70');
        g.restore();
        edgeCtx.clearRect(0,0,768,1024);edgeCtx.drawImage(figure,0,0);
        edgeCtx.globalCompositeOperation='source-in';edgeCtx.fillStyle='#67efff';edgeCtx.fillRect(0,0,768,1024);
        edgeCtx.globalCompositeOperation='destination-out';edgeCtx.drawImage(figure,2.4,2.3);
        edgeCtx.globalCompositeOperation='source-over';
        g.save();g.globalCompositeOperation='source-atop';g.globalAlpha=.91;
        g.drawImage(edge,0,0,768,1024);g.restore()
      }
      const neck=new Path2D('M372 198L406 198L410 232L384 239L369 218Z');
      const waveTail=new Path2D('M545 525Q534 588 583 606M601 580C631 550 651 574 677 563');
      function figurePose(t,joy,brief){
        g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,768,1024);
        g.lineJoin='round';g.lineCap='round';
        const flow=sin(t*1.19+.2),n=smooth(writing);
        g.save();withPivot(g,552,675,.14*flow+.06*sin(t*2.3)-joy*.29);
        cutout(g,tail);g.strokeStyle='#7bebffab';g.lineWidth=2.5;g.stroke(waveTail);g.restore();
        g.save();
        withPivot(g,389,371,.012*flow-.04*joy+.032*n,0,2.2*sin(t*1.63)+4*n);
        ink(g,underHair,gradient(g,190,459,[[0,'#0e2551'],[.48,'#1e3b7a'],[1,'#4686c7']]));
        g.save();withPivot(g,314,227,.038*sin(t*1.43)-.056*joy);cutout(g,sideL);g.restore();
        g.save();withPivot(g,435,223,.052*sin(t*1.22-.36)+.052*joy);cutout(g,sideR);g.restore();
        g.restore();
        g.save();g.clip(silhouette,'evenodd');cutout(g,skirt);g.restore();
        g.save();withPivot(g,389,371,.012*flow-.04*joy+.032*n,0,2.2*sin(t*1.63)+4*n);
        ink(g,shoulder,gradient(g,248,384,[[0,'#385287'],[.48,'#263b76'],[1,'#122750']]),'#0c153c');
        cutout(g,bodice);cutout(g,elbow);
        ink(g,neck,gradient(g,209,233,[[0,'#d6847b'],[1,'#fee0c7']]));
        head(t,joy,brief);
        const mark=notebook(t,n);
        penArm(t,n,joy,brief,mark);
        g.restore();
        coat(t,max(n,joy,brief));
      }
      function tether(t,x,y,px,py,energy){
        if(energy<=.01)return;
        const span=px-x;
        const pt=(u,i=0)=>[x+span*u,y+(py-y)*u+sin(u*PI)*(-24+9*sin(u*8-t*3+i*.38)+i*3)];
        c.save();c.globalCompositeOperation='screen';
        for(let i=0;i<5;i++){
          c.globalAlpha=energy*(i===2?.7:.22);
          stroke(c,range(41,j=>pt(j/40,i)),'#86faff',i===2?1.15:.7)
        }
        for(let i=0;i<38;i++){
          const u=(i*.618+t*.78)%1,[x1,y1]=pt(u,i%5);
          const v=sin(PI*u);
          shine(x1,y1+v*sin(19*i+t)*8,i%7===0?3.3:1.28,energy*v*v)
        }
        c.restore()
      }
      function maiden(t,joy,wx,wy,scale){
        const {height,ax,ay}=frame,k=height/1000;
        const brief=max(course(t-tide.notice,1.25),tide.hover?.52:0);
        const burst=max(course(t-penAt+.27,1.23),joy,brief);
        figurePose(t,joy,brief);
        const left=ax-381*k,top=ay-10*k;
        const px=left+frame.pen[0]*k,py=top+frame.pen[1]*k;
        tether(t,wx+402*scale,wy-6*scale,px,py,max(joy,brief,writing*.65));
        c.save();c.translate(left,top);c.scale(k,k);
        c.shadowBlur=(7+burst*7)*dpr;c.shadowColor=dark?'#3ed5ff9c':'#1976b972';
        c.drawImage(figure,0,0,768,1024);c.shadowBlur=0;
          c.globalCompositeOperation='screen';
          for(const [x,y,p] of [[400,248,0],[455,151,1],[213,771,2],[482,801,3],[321,818,4],[590,591,5]]){
            shine(x,y,9+5*burst,(.5+.5*sin(t*2.69-p*2.41))**6*.84)
          }
          const [tx,ty]=frame.pen;
          shine(tx,ty,(11+13*burst)*(1-.48*writing),.78+.2*sin(t*3));
          if(joy>.1||brief>.25){
            shine(530,121,18,max(joy,brief));shine(562,163,10,max(joy,brief));
          }
        c.restore()
      }
      function shine(x,y,r,alpha){
        if(alpha<.025)return;
        c.save();c.globalAlpha*=alpha;
        glow(c,x,y,3*r,3*r,'#48e7ff85');
        c.translate(x,y);c.scale(r,r);c.fillStyle='#e3ffff';c.beginPath();
        c.moveTo(-1,0);c.quadraticCurveTo(0,.04,0,-1.35);c.quadraticCurveTo(.05,0,1,0);
        c.quadraticCurveTo(0,.06,0,1.35);c.quadraticCurveTo(-.04,0,-1,0);c.fill();c.restore()
      }
      function pool(t,power){
        const {ax,ay,height,floorY}=frame;
        const x=ax-.036*height,y=floorY-.016*height,r=min(.44*height,w*.33);
        c.save();
        if(dark)c.globalCompositeOperation='screen';
        glow(c,ax,ay+height*.37,.59*height,.71*height,dark?'#1780f246':'#fff7d891');
        glow(c,x,y,r*1.52,r*.236,dark?'#0d8bff8c':'#2589bf85');
        glow(c,x,y,r*.81,r*.095,dark?'#46e1ff8b':'#defdfaeb');
        c.translate(x,y);c.scale(r,r*.127);
        for(let i=0;i<6;i++){
          const z=(t*.185+i/6)%1,rad=.26+.96*z;
          const a=sin(PI*z)**2;
          c.globalAlpha=a*.48;
          c.strokeStyle=dark?'#66edff':'#f6fffe';
          c.lineWidth=.007;
          c.beginPath();c.ellipse(0,0,rad,rad,0,0,tau);c.stroke();
        }
        c.restore();
        c.save();c.globalCompositeOperation='screen';
        for(let i=0;i<32;i++){
          const a=t*(.16+.005*i)+i*4.178,r0=r*(.63+.31*sin(i*2));
          const dy=12*((t*.28+i*.215)%1);
          shine(x+cos(a)*r0,y+sin(a)*r0*.115-dy,1.2+1.3*power,(.5+.5*sin(t*1.57+i))**3*.68)
        }
        c.restore()
      }

      let previous = 0
      return function draw(t,width,heightPx,ratio,ceiling) {
        if (w!==width || h!==heightPx || dpr!==ratio) {
          w=width; h=heightPx; dpr=ratio
          canvas.width=round(w*dpr); canvas.height=round(h*dpr)
          c.setTransform(dpr,0,0,dpr,0,0)
          landscape()
        }
        const seconds=clamp(t-previous,0,.06)
        previous=t
        const age=t-tide.splash, joy=course(age,1.92)
        impulse=exp(-2.4*age)*sin(age*5.5)
        notesSince=tide.notes
        penAt=tide.pen
        const writingNow=t-penAt<1.74 && age>1.42
        writing=clamp(writing+seconds*(writingNow?2.12:-2.7))
        const follow=1-exp(-seconds*9)
        pointer.x+=((tide.x??0)-pointer.x)*follow
        pointer.y+=((tide.y??0)-pointer.y)*follow
        water(t)
        frame=homeGeometry(w,h,ceiling)
        const {height,ax,ay,span,lane}=frame
        if (height>=68) {
          const wx=lane+span*(.04*sin(t*.88)+.05*pointer.x+.025*joy)
          const wy=ay+height*(.45+.038*cos(t*1.33)-joy*.15-.05*writing+.063*pointer.y)
          const angle=.046*sin(t*1.12)+.105*pointer.y+.15*joy*sin(age*3.9)
          const scale=span/840
          pool(t,max(joy,writing*.45))
          const pulse=.5+.5*sin(t*1.3)
          glow(c,(ax+wx)*.5,wy-height*.14,span,span*.58,dark?'#00aaf037':'#fff2be63')
          glow(c,wx,wy,span*.78,span*.37,dark?'#062c5c75':'#459dd142')
          glow(c,wx,wy,span*(.52+.045*pulse),span*.23,dark?'#00deff65':'#ddffffbf')
          c.save();c.translate(wx,wy)
          c.scale(-scale,scale);c.rotate(angle);c.translate(-412,-7)
          whale(t);c.restore()
          if (original.naturalWidth) maiden(t,joy,wx,wy,scale)
          tide.pose={figure,ax,ay,height,lane,wx,wy,span,angle,t,left:tide.box.left,top:tide.box.top}
        } else tide.pose=null
        c.save()
        c.globalCompositeOperation='screen'
        for(let i=tide.trail.length-1;i>=0;i--){
          const [x,y,born,dx,dy]=tide.trail[i], a=(t-born)/.82
          if(a>=1){tide.trail.splice(i,1);continue}
          c.globalAlpha=(1-a)**2
          const px=x+dx*a,py=y+dy*a
          glow(c,px,py,8,8,'#59dcff82')
          c.fillStyle='#c5faff';c.fillRect(px,py,1.9,1.9)
        }
        for(let i=tide.rings.length-1;i>=0;i--){
          const [x,y,born]=tide.rings[i], a=t-born
          if(a>=1){tide.rings.splice(i,1);continue}
          c.globalAlpha=(1-a)**2*.9
          c.strokeStyle='#8af9ff';c.beginPath()
          c.ellipse(x,y,136*sqrt(a),98*sqrt(a),0,0,tau);c.stroke()
          glow(c,x,y,70,53,'#3ed7fe8f')
        }
        c.restore()
        return height>=68 && !!original.naturalWidth
      }
    }

    let lightMap
    const Tide = React.createContext(null)
    const { useLayoutEffect, useState } = React
    const reduceQuery = '(prefers-reduced-motion: reduce)'
    const reduced = () => matchMedia(reduceQuery).matches
    const clamp01 = x => Math.min(1, Math.max(0,x))
    const secondsNow = () => performance.now()/1000

    // One clock for the portrait, mini whale and report. Only celebrate a transition we observed.
    function makeCrew() {
      return {mode:'idle',greet:-30,cheer:-30,pen:-30,notes:-30,surface:-30,compact:false}
    }

    function updateCrew(crew,session,turn,mode,compact,now) {
      if (session!==crew.session) Object.assign(crew, makeCrew(), {session,turn,celebrated:undefined})
      if (mode==='done' && turn!==undefined && turn!==crew.celebrated) {
        if (crew.turn===turn && ['running','review','approval','question'].includes(crew.mode)) crew.cheer=now
        crew.celebrated=turn
      }
      if (mode!=='done') crew.cheer=-30
      if (!compact && crew.compact) crew.surface=now
      Object.assign(crew,{mode,turn,compact})
    }

    function beginNotes(tide) {
      if (tide.time - tide.pen >= 1.74) tide.notes = tide.time
      tide.pen = tide.time
      tide.splash = -30
    }

    function splash(tide, x, y) {
      if (reduced()) return
      tide.splash = tide.time
      tide.pen = -30
      if (tide.rings.length >= 4) tide.rings.shift()
      tide.rings.push([x,y,tide.time])
      if (tide.trail.length > 60) tide.trail.splice(0, tide.trail.length - 60)
      for (let i=0;i<21;i++) {
        tide.trail.push([x,y,tide.time,Math.cos(i*3)*83*Math.random(),Math.sin(i*3)*69*Math.random()])
      }
    }

    function HeroTitle({children}) {
      const tide = React.useContext(Tide)
      return el('span', {ref: tide?.title}, children)
    }

    // Read only revision counters. The skin never retains text, filenames or clipboard contents.
    function InputLight(p) {
      const tide = React.useContext(Tide)
      const line = useRef(null)
      const revision = p.useInput(s => s.draftRev)
      const links = p.useInput(s => s.occurrences.length + s.attachmentIds.length)
      const phase = p.useInput(s => s.phase)
      const hasDraft = p.useInput(s => !!s.draft.length)
      const running = p.useSession(s => s.running)
      const pending = usePending(p)
      const previous = useRef({ id:p.sessionId, revision, links })
      useLayoutEffect(() => {
        if (!tide) return
        // DSH's input overlay is a zero-height anchor at the top of the card.
        const card = line.current?.closest('[data-composer-card]')
        const entry = { actions:p.inputActions, phase, hasDraft, line:line.current, card }
        tide.entry = entry
        return () => { if (tide.entry === entry) tide.entry = null }
      }, [tide,p.inputActions,phase,hasDraft])
      useLayoutEffect(() => {
        const old = previous.current
        previous.current = {id:p.sessionId, revision, links}
        if (!tide || old.id !== p.sessionId || phase !== 'plain') return
        if (old.revision !== revision || old.links !== links) {
          if (hasDraft || links) {
            beginNotes(tide)
            const crew=tide.crew, now=secondsNow()
            if (now-crew.pen>=1.55) crew.notes=now
            crew.pen=now
          } else tide.crew.pen=-30
          if (links > old.links) tide.notice = tide.time
        }
      }, [tide,p.sessionId,revision,links,phase,hasDraft])
      return el('span', { ref:line, className:'ojingjing-input', 'aria-hidden':true,
        'data-state':pending ? 'waiting' : running || phase === 'sending' ? 'busy' : hasDraft ? 'draft' : 'idle' })
    }

    // Preserve any selected range. The public insertion API checks the draft revision.
    function insertPrompt(entry, prompt) {
      if (!entry) return 'workspace'
      if (entry.phase !== 'plain') return 'locked'
      const span = entry.actions.captureInsertion()
      const ok = entry.actions.insertText((entry.hasDraft?'\n':'')+prompt, {...span, start:span.end})
      return ok ? 'inserted' : 'locked'
    }

    // A short-lived pose bridges a keyed Session switch. No session data crosses that boundary.
    let leaving, releasePose
    function clearPose() {
      clearTimeout(releasePose)
      leaving = undefined
    }

    function Flight() {
      const tide=React.useContext(Tide)
      const layer=useRef(null)
      const [finished,setFinished]=useState(false)
      useEffect(() => {
        const pose=leaving
        if (!pose || reduced() || document.hidden || !layer.current) {
          setFinished(true)
          return
        }
        clearPose()
        const canvas=layer.current, box=canvas.getBoundingClientRect()
        if (!box.width || !box.height) {setFinished(true);return}
        const ratio=Math.min(devicePixelRatio,1.5)
        canvas.width=Math.round(box.width*ratio);canvas.height=Math.round(box.height*ratio)
        const ctx=canvas.getContext('2d')
        ctx.scale(ratio,ratio)
        const whale=makeRenderer(canvas,null,'spirit',true,tide)
        const x=pose.left-box.left,y=pose.top-box.top
        const start=performance.now()
        const destination=tide.pet
        const arrival=destination?.animate([{opacity:0},{opacity:0,offset:.74},{opacity:1}],{duration:910})
        let raf
        const fly=now=>{
          const u=clamp01((now-start)/910)
          if(u>=1 || document.hidden || reduced()){arrival?.cancel();setFinished(true);return}
          const seat=tide.pet?.getBoundingClientRect()
          const tx=seat?.width ? seat.left-box.left+seat.width*.5 : box.width*.42
          const ty=seat?.height ? seat.top-box.top+seat.height*.5 : box.height-27
          const s=u*u*(3-2*u), arc=Math.sin(Math.PI*s)
          ctx.clearRect(0,0,box.width,box.height)
          const k=pose.height/1000, left=x+pose.ax-381*k, top=y+pose.ay-10*k
          const depth=clamp01(1-1.36*u)
          if(depth>0) {
            ctx.save()
            ctx.translate(left,top);ctx.scale(k,k)
            ctx.globalAlpha=1-u
            const source=1024*depth
            ctx.drawImage(pose.figure,0,0,768,source,0,0,768,source)
            ctx.globalCompositeOperation='destination-in'
            const fade=ctx.createLinearGradient(0,source-95,0,source)
            fade.addColorStop(0,'white');fade.addColorStop(1,'transparent')
            ctx.fillStyle=fade;ctx.fillRect(0,0,768,source)
            ctx.restore()
          }
          ctx.save()
          ctx.globalAlpha=arc
          ctx.shadowColor='#48ecff';ctx.shadowBlur=8
          for(let i=0;i<88;i++) {
            const f=clamp01((u-i%11*.018)*1.26)
            const px=x+pose.ax+Math.sin(i*77)*pose.height*.24
            const py=top+pose.height*(.28+.7*(i%13)/13)
            const r=1+(i%4)*.48
            ctx.fillStyle=i%3?'#76edff':'#f2ffff'
            ctx.fillRect(px+(tx-34-px)*f+Math.sin(f*9+i)*28,py+(ty-py)*f-arc*40,r,r)
          }
          ctx.restore()
          ctx.globalAlpha=clamp01((1-u)*5)
          whale(pose.t+u, (x+pose.wx)*(1-s)+tx*s-arc*60, (y+pose.wy)*(1-s)+ty*s-arc*30,
            pose.span*(1-s)+48*s,pose.angle*(1-s)+arc*.48)
          ctx.globalAlpha=1
          raf=requestAnimationFrame(fly)
        }
        raf=requestAnimationFrame(fly)
        return ()=>{cancelAnimationFrame(raf);arrival?.cancel()}
      },[tide])
      return finished ? null : el('canvas',{ref:layer,className:'ojingjing-flight','aria-hidden':true})
    }

    function Artwork({ mode, dark, description, onLayout, state, large=false, phase }) {
      const home=mode==='home', small=mode==='spirit'
      const context=React.useContext(Tide)
      const tide=state || context
      const surface=useRef(null)
      const [illustrated,setIllustrated]=useState(false)
      useLayoutEffect(()=>{
        if(!home)return
        clearPose()
        return ()=>{
          if(!tide.pose || reduced() || document.hidden)return
          clearPose()
          leaving=tide.pose
          releasePose=setTimeout(clearPose,1400)
          tide.pose=null
        }
      },[home,tide])
      useEffect(()=>{
        const canvas=surface.current
        const media=matchMedia(reduceQuery)
        const original=new Image()
        let visible=true,disposed=false,draw,raf,last=-Infinity,elapsed=0,previous,geometry,painted,clipBottom=Infinity
        const interval=1000/(home?30:small?(large?24:20):24)
        const render=()=>{
          const time=media.matches?1.62:elapsed
          const now=media.matches?1e10:secondsNow()
          if(home) {
            const box=canvas.getBoundingClientRect()
            if(!box.width || !box.height)return
            if (time < tide.time) {
              tide.notice=tide.pen=tide.splash=-30
              tide.hover=false
              tide.trail.length=tide.rings.length=0
            }
            tide.time=time
            tide.box=box
            const title=tide.title.current?.getBoundingClientRect()
            const limit=title?.top>box.top ? title.top-box.top : box.height/2-156
            const card=tide.entry?.card?.getBoundingClientRect()
            const viewport=window.visualViewport
            const bottom=Math.min(box.bottom,clipBottom,viewport?viewport.offsetTop+viewport.height:window.innerHeight)
            const dock=card?.height>0 ? dockGeometry(box.width,box.bottom-bottom,bottom-card.bottom) : null
            const ratio=Math.min(devicePixelRatio,2,Math.sqrt(6000000/(box.width*box.height)))
            const show=draw(time,box.width,box.height,ratio,limit)
            if(painted!==show){painted=show;setIllustrated(show)}
            const size=[box.width,box.height,Math.round(limit),show,dock?.bottom,dock?.compact].join('/')
            if(geometry!==size){
              geometry=size
              onLayout({dock, pose:show ? tide.pose : null})
            }
          } else if(small) {
            const c=canvas.getContext('2d')
            c.clearRect(0,0,canvas.width,canvas.height)
            const t=time*(state.mode==='running'?1.88:1)
            const age=now-Math.max(state.greet,state.cheer,state.surface)
            const jump=Math.sin(Math.PI*clamp01(age/1.6))**2
            const dive=state.compact?1:0
            if(large) {
              draw(t,257+9*Math.sin(t*.78),119+6*Math.cos(t*.95)+29*dive-28*jump,420,
                .075+.036*Math.sin(t*1.6)+jump*.18-dive*.24)
            } else {
              draw(t,84+5*Math.sin(t*1.4),53+6*Math.cos(t*1.7)+11*dive-15*jump,142,.1*Math.sin(t*1.52)+jump*.35-dive*.29)
            }
            if(age>=0&&age<1.12) drawWake(c,age,large)
          } else {
            draw(time,now)
          }
        }
        function animate(now){
          if(disposed||!visible||document.hidden||media.matches)return
          if(now-last>=interval){
            if(previous!==undefined)elapsed+=Math.min(.12,(now-previous)/1000)
            previous=now
            render()
            last=now-((now-last)%interval)
          }
          raf=requestAnimationFrame(animate)
        }
        function refresh(){
          cancelAnimationFrame(raf)
          previous=undefined
          if(!draw||disposed||!visible||document.hidden)return
          if(media.matches)render()
          else{
            last=performance.now()-interval
            raf=requestAnimationFrame(animate)
          }
        }
        function start(){
          if(disposed||(!home&&!small&&!original.naturalWidth))return
          draw=makeRenderer(canvas,original,mode,dark,tide)
          render()
          refresh()
        }
        if(small)start()
        else {
          original.onload=original.onerror=start
          original.src=require.asset(artwork)
        }
        const resize=new ResizeObserver(refresh)
        resize.observe(canvas)
        if(home&&tide.title.current)resize.observe(tide.title.current)
        if(home&&tide.entry?.card)resize.observe(tide.entry.card)
        const observer=new IntersectionObserver(([entry])=>{
          visible=entry.isIntersecting
          // Viewport clipping is recomputed above, even when the intersection ratio stays below one.
          const edge=entry.intersectionRect.bottom
          clipBottom=edge<Math.min(entry.boundingClientRect.bottom,entry.rootBounds?.bottom??Infinity)-1?edge:Infinity
          refresh()
        },{threshold:[0,1]})
        observer.observe(canvas)
        if(home)window.visualViewport?.addEventListener('resize',refresh)
        document.addEventListener('visibilitychange',refresh)
        media.addEventListener('change',refresh)
        return ()=>{
          disposed=true
          cancelAnimationFrame(raf)
          original.onload=original.onerror=null
          resize.disconnect()
          observer.disconnect()
          if(home)window.visualViewport?.removeEventListener('resize',refresh)
          document.removeEventListener('visibilitychange',refresh)
          media.removeEventListener('change',refresh)
        }
      },[mode,dark,home,small,onLayout,tide,state,large,phase])
      return el('canvas',{ref:surface, width:large?500:small?168:184,height:large?232:small?102:166,
        className:home?'ojingjing-sea':small?'ojingjing-spirit':'ojingjing-chibi',
        role:illustrated?'img':undefined,'aria-hidden':!illustrated,'aria-label':illustrated?description:undefined})
    }

    function drawWake(c,age,large) {
      const u=age/1.12
      c.save()
      c.translate(large?257:84,large?179:77)
      if(!large)c.scale(.4,.4)
      c.globalAlpha=(1-u)**1.45
      c.lineWidth=3
      c.strokeStyle='#73eaff'
      c.fillStyle='#dbfbff'
      c.beginPath()
      c.ellipse(0,0,208*Math.sqrt(u),32*Math.sqrt(u),0,0,Math.PI*2)
      c.stroke()
      for(let i=0;i<16;i++){
        const x=Math.sin(47*i)*(68+159*u), y=-(58+i%6*21)*Math.sin(Math.PI*u)
        c.beginPath();c.arc(x,y,1.8+i%3,0,Math.PI*2);c.fill()
      }
      c.restore()
    }

    const glyphProps = { viewBox:'0 0 48 48', 'aria-hidden':true, strokeLinecap:'round', strokeLinejoin:'round' }
    const taskIcons = [
      el('svg', glyphProps,
        el('circle', {"cx":"24","cy":"24","r":"20.5","fill":"#008aff","stroke":"#e9ffff","strokeWidth":"1.8"}),
        el('circle', {"cx":"24","cy":"24","r":"17","fill":"none","stroke":"#cbffff","strokeWidth":"2.7","strokeDasharray":".9 1.77"}),
        el('path', {"d":"M24 3 19 24 29 24Z","fill":"#ff4c45","transform":"rotate(36 24 24)"}),
        el('path', {"d":"M24 3 24 24 29 24Z","fill":"#cc1832","transform":"rotate(36 24 24)"}),
        el('path', {"d":"M24 45 19 24 29 24Z","fill":"#fff","transform":"rotate(36 24 24)"}),
        el('path', {"d":"M24 45 24 24 29 24Z","fill":"#c3e9ff","transform":"rotate(36 24 24)"})),
      el('svg', glyphProps,
        el('path', {"d":"m15 15-10 9 10 9m18-18 10 9-10 9","stroke":"#fafaff","strokeWidth":"5","fill":"none"}),
        el('path', {"d":"m28 9-8 30","stroke":"#a8faff","strokeWidth":"4.6","fill":"none"})),
      el('svg', glyphProps,
        el('rect', {"x":"4","y":"6","width":"40","height":"36","rx":"7","stroke":"#b9cdf666","strokeWidth":"1.2","fill":"none"}),
        el('path', {"d":"m12 16 9 8-9 8m13 0h11","stroke":"#83ffcc","strokeWidth":"3.7","fill":"none"})),
      el('svg', glyphProps,
        el('path', {"d":"M5 15Q5 9 10 9H19L24 14H38Q43 14 43 20V34H5Z","fill":"#ff8301"}),
        el('rect', {"x":"8","y":"14","width":"32","height":"19","rx":"3","fill":"#fff4aa","transform":"rotate(-10 24 24)"}),
        el('rect', {"x":"7","y":"17","width":"34","height":"19","rx":"3","fill":"#fff"}),
        el('path', {"d":"M4 23Q4 20 8 20H40Q44 20 44 23L42 35Q42 39 38 39H10Q6 39 6 35Z","fill":"#ffca44","stroke":"#fff296","strokeWidth":"1.3"})),
      el('svg', glyphProps,
        el('path', {"d":"M22 5C24 19 26 21 40 23C26 25 24 28 22 42C20 28 18 25 4 23C18 21 20 19 22 5","fill":"#fff"}),
        el('path', {"d":"M36 4Q36 11 43 11Q36 11 36 18Q36 11 29 11Q36 11 36 4","fill":"#fff8cd"}))
    ]
    const tasks=['browse','reviewCode','test','organize','design']

    function taskScale(distance) {
      return Math.exp(-distance*distance*.91)
    }

    function dockGeometry(width,clipped,gap) {
      // Keep the magnified icon, its tooltip and the whole tray below the composer.
      if(width<255 || gap<116)return null
      const compact=gap<152 || width<380
      const reserve=compact?104:136
      const inset=Math.min(compact?36:84,Math.round(gap*.23),Math.floor(gap-reserve))
      return {width,compact,bottom:Math.ceil(clipped)+inset}
    }

    function QuickDock({t, tide, layout}) {
      const icons=useRef([]), tray=useRef(null)
      const [result, setResult]=useState(null)
      const timer=useRef()
      useEffect(()=>()=>clearTimeout(timer.current),[])
      function aim(position) {
        const strength=layout.compact ? .32 : Math.max(.36,clamp01((layout.width-285)/135))
        const weights=tasks.map((_,i)=>position===null||reduced()?0:strength*taskScale(position-i))
        let shift=-8*weights.reduce((a,b)=>a+b,0)
        if(tray.current)tray.current.style.setProperty('--spread',1-2*shift/Math.max(1,tray.current.offsetWidth))
        icons.current.forEach((node,i)=>{
          if(!node)return
          const m=weights[i]
          node.style.transform='translate('+(shift+m*8)+'px,'+(-m*8)+'px) scale('+(1+m*.43)+')'
          shift+=m*16
        })
      }
      function select(i,event) {
        const status=insertPrompt(tide.entry,t(tasks[i]+'Prompt'))
        if(status==='inserted') {
          beginNotes(tide)
          if(!reduced())event.currentTarget.animate(
            [{scale:'1'},{scale:'.86',offset:.26},{scale:'1.09',offset:.67},{scale:'1'}],{duration:400})
        }
        clearTimeout(timer.current)
        setResult(status)
        timer.current=setTimeout(()=>setResult(null),2200)
      }
      return el('div',{ref:tray,className:'ojingjing-quick','data-compact':layout.compact,
        style:{bottom:layout.bottom,'--task-width':Math.min(layout.compact?48:64, (layout.width-38)/5)+'px'},role:'group','aria-label':t('tasks'),
        onPointerMove:e=>{
          if(e.pointerType==='touch')return
          const box=e.currentTarget.getBoundingClientRect()
          const gap=icons.current[0]?.offsetWidth||52
          aim(2+(e.clientX-box.left-box.width/2)/gap)
        },
        onPointerLeave:()=>aim(null),onBlur:()=>aim(null)},
        tasks.map((task,i)=>el('button',{type:'button',key:task,className:'ojingjing-tool',
          'aria-label':t(task), title:t(task)+' · '+t('hint'), onFocus:()=>aim(i),
          onMouseDown:e=>e.preventDefault(),onClick:e=>select(i,e)},
          el('span',{className:'ojingjing-icon-box',ref:node=>{icons.current[i]=node}},
            el('span',{className:'ojingjing-app ojingjing-'+task},taskIcons[i])),
          el('span',{className:'ojingjing-tip','aria-hidden':true},t(task)))),
        result&&el('span',{role:'status',className:'ojingjing-result'},t(result)))
    }

    function Gallery({small,t,close}) {
      const dialog=useRef(null)
      useLayoutEffect(()=>{
        const node=dialog.current
        node.showModal()
        return ()=>{ if(node.open)node.close() }
      },[])
      return el('dialog',{ref:dialog,className:'ojingjing-gallery','aria-label':t('companion'),
        onClose:close,onClick:close},
        el('img',{src:require.asset(artwork),alt:t('companion'),style:{marginLeft:small?'-100%':0}}),
        el('button',{type:'button','aria-label':t('close')},'×'))
    }

    function WhaleButton({t,state,tide,pose,large=false,petRef}) {
      const [reply,setReply]=useState(false)
      useEffect(()=>{
        if(!reply)return
        const id=setTimeout(()=>setReply(false),1600)
        return ()=>clearTimeout(id)
      },[reply])
      function greet(event){
        if(reduced())return setReply(true)
        if(state)state.greet=secondsNow()
        // Pointer presses already ripple at the contact point. Keyboard clicks use the whale's center.
        else if(!event.detail && tide.pose)splash(tide,tide.pose.wx,tide.pose.wy)
      }
      return el('button',{ref:petRef,type:'button',className:pose?'ojingjing-hit':large?'ojingjing-report':'ojingjing-pet',
        'aria-label':large?t('report')+' · '+t('play'):t('summon'),title:t('summon'),onClick:greet,
        style:pose && {left:pose.lane-pose.span*.55,top:pose.ay+.45*pose.height-pose.span*.26,width:pose.span*1.1,height:pose.span*.52}},
        large&&el('svg',{className:'ojingjing-sound',viewBox:'0 0 500 100',preserveAspectRatio:'none','aria-hidden':true},
          [0,1,2,3,4,5,6].map(i=>el('path',{key:i,style:{animationDelay:(-.65*i)+'s'},
            d:'M-20 '+(78+i*4)+' Q110 '+(45-i*5)+' 220 '+(72+i*2)+' T540 '+(46+i*5)}))),
        large&&el('span',{className:'ojingjing-caption'},el('strong',null,t('report')),el('span',null,t('play'),' ↗')),
        state&&el(Artwork,{mode:'spirit',state,large}),
        el('span',{role:'status',className:'ojingjing-reply'},reply?t('hello'):''))
    }

    function isLastSuccess(snapshot,turn) {
      return turn!==undefined && snapshot.timeline.turnOrder.at(-1)===turn &&
        snapshot.timeline.turns.get(turn)?.end?.data.reason.kind==='completed'
    }

    function TurnWhale(p) {
      const tide=React.useContext(Tide)
      const latest=p.useChat(s=>isLastSuccess(s,p.turn.turn))
      return latest && tide ? el(WhaleButton,{key:p.seq,t:p.t,state:tide.crew,large:true}) : null
    }

    function Scene({tide,t,dark}) {
      const [layout,setLayout]=useState(null)
      const [open,setOpen]=useState(false)
      const pose=layout?.pose
      const notice=()=>{tide.notice=tide.time;tide.hover=true}
      const leave=()=>{tide.hover=false}
      return el(React.Fragment,null,
        el(Artwork,{mode:'home',dark,description:t('scene'),onLayout:setLayout}),
        el('div',{className:'ojingjing-hotspots'},
          pose&&el(WhaleButton,{t,tide,pose}),
          pose&&el('button',{type:'button',className:'ojingjing-hit','aria-label':t('portrait'),title:t('portrait'),
            style:{left:pose.ax-pose.height*.28,top:pose.ay,width:pose.height*.57,height:pose.height},
            'aria-haspopup':'dialog',onPointerEnter:notice,onPointerLeave:leave,onFocus:notice,onBlur:leave,
            onClick:()=>{leave();setOpen(true)}}),
          layout?.dock&&el(QuickDock,{key:String(layout.dock.compact),t,tide,layout:layout.dock})),
        open&&el(Gallery,{t,small:false,close:()=>setOpen(false)}))
    }

    function moveOnSkin(e) {
      if(reduced())return
      const node=e.currentTarget, rect=node.getBoundingClientRect()
      node.style.setProperty('--ax',e.clientX-rect.left+'px')
      node.style.setProperty('--ay',e.clientY-rect.top+'px')
    }

    function Sea({hero,children,useTheme,t}) {
      const tide=React.useMemo(()=>({
        title:React.createRef(),time:0,notice:-30,pen:-30,splash:-30,notes:0,trail:[],rings:[],crew:makeCrew(),
      }),[])
      // The host preference may differ. Read our own marker from the same published layer.
      const dark=useTheme(s=>s.active.tokens['--dsw-ojingjing-scheme']!=='light')
      function aim(e){
        if(reduced())return
        const line=tide.entry?.line
        if(line){
          const r=line.getBoundingClientRect()
          line.style.setProperty('--ax',e.clientX-r.left+'px')
          line.style.setProperty('--hot',e.clientY>r.top-14&&e.clientY<r.top+190&&e.clientX>=r.left&&e.clientX<=r.right?'1':'0')
        }
        const box=tide.box
        if(!hero||!box)return
        const x=e.clientX-box.left,y=e.clientY-box.top
        tide.x=clamp01(x/box.width)*2-1
        tide.y=clamp01(y/box.height)*2-1
        if(y<(tide.pose?.ay+tide.pose?.height+12)&&tide.trail.length<66)
          tide.trail.push([x,y,tide.time,Math.random()*28-14,-15-Math.random()*30])
      }
      function touch(e){
        if(!hero||!tide.box||!tide.pose||e.button!==0)return
        const x=e.clientX-tide.box.left, y=e.clientY-tide.box.top
        if(y<tide.pose.ay+tide.pose.height+14) splash(tide,x,y)
      }
      function release(){
        tide.x=0;tide.y=0
        tide.entry?.line?.style.setProperty('--hot','0')
      }
      // Capture inside this HOC only. Forward the same children in the same seat in both phases.
      return el(Tide.Provider,{value:tide}, el('div',{style:{display:'contents'},
        onPointerMoveCapture:aim,onPointerDownCapture:touch,onPointerLeave:release,
        onFocusCapture:()=>tide.entry?.line?.style.setProperty('--focused','1'),
        onBlurCapture:()=>tide.entry?.line?.style.setProperty('--focused','0')},
        el('style',null,sceneStyles),
        hero ? el(Scene,{tide,dark,t}) : el(React.Fragment,null,
          el('div',{className:'ojingjing-depth','aria-hidden':true,ref:node=>{tide.depth=node}},el('i'),el('i'),el('i')),
          el(Flight)), children))
    }

    function latestReason({ timeline }) {
      const id = timeline.turnOrder.at(-1)
      return timeline.turns.get(id)?.end?.data.reason.kind
    }

    // Only a recorded completed Turn is a success. A stop or disconnect is not.
    function phaseFor(pending, running, input, reason, promptError) {
      if (pending === 'approval') return 'approval'
      if (pending === 'question') return 'question'
      if (pending === 'plan-review') return 'review'
      if (running || ['submitting', 'sending', 'adjudicating'].includes(input)) return 'running'
      if (promptError) return 'error'
      if (reason === 'completed') return 'done'
      if (reason === 'aborted' || reason === 'interrupted') return 'stopped'
      if (reason === 'error') return 'error'
      return 'idle'
    }

    function usePending(p) {
      return p.useSessionStatus(status => status.get(p.sessionId)?.pendingInteraction?.kind)
    }

    // The header sits outside hero.frame. Share visibility only for this mounted Session.
    const visibleDocks=new Map(), listeners=new Set()
    function subscribeDocks(listener) {
      listeners.add(listener)
      return ()=>listeners.delete(listener)
    }

    function publishDock(node,id,visible) {
      if(visibleDocks.has(node)===visible)return
      if(visible)visibleDocks.set(node,id)
      else visibleDocks.delete(node)
      for(const notify of listeners)notify()
    }

    function useDockSeat(ref,id,tide) {
      useLayoutEffect(()=>{
        const node=ref.current
        if(!node)return
        let inView=true
        function sync() {
          const visible=inView && node.offsetWidth>0 && node.offsetHeight>0 &&
            node.checkVisibility?.({visibilityProperty:true})!==false
          publishDock(node,id,visible)
          const width=tide?.entry?.line?.offsetWidth
          node.dataset.size=width && width<480?'mini':width && width<640?'small':'wide'
        }
        const resize=new ResizeObserver(sync)
        const view=new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;sync()})
        resize.observe(node)
        if(tide?.entry?.line)resize.observe(tide.entry.line)
        view.observe(node)
        sync()
        return ()=>{resize.disconnect();view.disconnect();publishDock(node,id,false)}
      },[id,ref,tide])
    }

    const noCompaction={subscribe:()=>()=>{},getSnapshot:()=>[]}
    function Companion(p) {
      const {t,sessionId,header}=p
      const tide=React.useContext(Tide)
      const state=React.useMemo(()=>tide?.crew??makeCrew(),[tide,sessionId])
      const [show,setShow]=useState(false)
      const ref=useRef(null)
      useDockSeat(ref,sessionId,tide)

      const pending = usePending(p)
      const running = p.useSession(s => s.running)
      const input = p.useInput(s => s.phase)
      const reason = p.useChat(latestReason)
      const turn=p.useChat(s=>s.timeline.turnOrder.at(-1))
      const compaction=p.useChat(s=>turn===undefined?noCompaction:s.nodes.turnDataSource(turn,'compaction'))
      const compact=React.useSyncExternalStore(compaction.subscribe,
        ()=>compaction.getSnapshot().some(item=>item.kind==='compaction-progress'&&item.status==='running'))
      const promptError = p.useSession(s => Boolean(s.promptError))
      const mode = phaseFor(pending, running, input, reason, promptError)
      useLayoutEffect(()=>{
        updateCrew(state,sessionId,turn,mode,compact,secondsNow())
        if(tide?.depth)tide.depth.dataset.phase=mode
      },[state,sessionId,turn,mode,compact,tide])
      const petRef=React.useCallback(node=>{if(tide)tide.pet=node},[tide])
      const greet=()=>{if(!reduced())state.greet=secondsNow()}
      const label=t(compact&&mode==='running'?'compact':mode)
      return el('span',{ref:header?undefined:ref,className:'ojingjing-status','data-phase':mode,'data-header':!!header,
        'aria-label':t('companion')+' · '+label,role:'group'},
        el('button',{type:'button','aria-label':t('smallPortrait'),title:t('smallPortrait'),
          className:'ojingjing-buddy','aria-haspopup':'dialog',onPointerEnter:greet,onFocus:greet,
          onClick:()=>setShow(true)},el(Artwork,{mode:'portrait',phase:mode,state})),
        el(WhaleButton,{t,state,petRef}),
        el('span',{className:'ojingjing-label',role:'status'},label),
        show&&el(Gallery,{t,small:true,close:()=>setShow(false)}))
    }

    function Attention(p) {
      const dock=React.useSyncExternalStore(subscribeDocks,()=>Array.from(visibleDocks.values()).includes(p.sessionId))
      const blank=p.useSession(s=>s.blank&&!s.running)
      return blank||dock?null:el(Companion,{...p,header:true})
    }

    function NewSession({wide,children}) {
      const wave=useRef(null)
      function ripple(e) {
        if(reduced()||!wave.current)return
        if(e.detail)moveOnSkin(e)
        else {
          e.currentTarget.style.setProperty('--ax','50%')
          e.currentTarget.style.setProperty('--ay','50%')
        }
        wave.current.animate([{transform:'translate(-50%,-50%) scale(.05)',opacity:.85},
          {transform:'translate(-50%,-50%) scale(1)',opacity:0}],{duration:680,easing:'ease-out'})
      }
      return el('div',{className:'ojingjing-action','data-wide':wide,onPointerMove:moveOnSkin,onClickCapture:ripple},
        el('style', null, actionStyles),
        el('span',{className:'ojingjing-lens','aria-hidden':true}, el('i',{ref:wave})),children)
    }

    // The shell supplies one input-transparent layer across all columns. Never measure,
    // classify by class name, or change a host control. Use the pointer's own viewport point.
    function actionOnPath(path) {
      for(const node of path){
        if(node.localName==='button' || ['button','tab','menuitem','option','switch','treeitem','menuitemradio','menuitemcheckbox'].includes(node.role))
          return node.disabled||node.ariaDisabled==='true'?null:node
      }
      return null
    }

    function SurfaceLight() {
      const lights=useRef(null)
      const [hidden,setHidden]=useState(document.hidden)
      useEffect(()=>{
        const layer=lights.current
        const media=matchMedia(reduceQuery)
        let last, next=0
        function flash(e) {
          if(document.hidden||media.matches||!e.isPrimary)return
          const hover=e.type==='pointerover'
          if(hover?e.pointerType==='touch'||e.buttons:e.button!==0)return
          const control=actionOnPath(e.composedPath())
          if(!control){last=undefined;return}
          if(hover && last?.deref()===control)return
          last=new WeakRef(control)
          const mark=layer.children[hover?0:1+(next++%3)]
          for(const a of mark.getAnimations())a.cancel()
          mark.style.left=e.clientX+'px'
          mark.style.top=e.clientY+'px'
          mark.animate(hover?[
            {opacity:0,transform:'translate(-62%,-50%) scale(.2,.65)'},
            {opacity:.87,offset:.28},
            {opacity:0,transform:'translate(-40%,-50%) scale(1.06,1)'}
          ]:[
            {opacity:.96,transform:'translate(-50%,-50%) scale(.12)'},
            {opacity:.72,offset:.25},
            {opacity:0,transform:'translate(-50%,-50%) scale(1)'}
          ],{duration:hover?510:620,easing:'cubic-bezier(.16,.75,.28,1)'})
        }
        function clear() {
          last=undefined
          for(const a of layer.getAnimations({subtree:true}))a.cancel()
        }
        function visibility(){setHidden(document.hidden);clear()}
        const options={capture:true,passive:true}
        window.addEventListener('pointerover',flash,options)
        window.addEventListener('pointerdown',flash,options)
        window.addEventListener('blur',clear)
        document.addEventListener('visibilitychange',visibility)
        media.addEventListener('change',clear)
        return ()=>{
          window.removeEventListener('pointerover',flash,true)
          window.removeEventListener('pointerdown',flash,true)
          window.removeEventListener('blur',clear)
          document.removeEventListener('visibilitychange',visibility)
          media.removeEventListener('change',clear)
          clear()
        }
      },[])
      return el(React.Fragment,null,
        el('style',null,hidden?surfaceStyles+pausedStyles:surfaceStyles),
        el('div',{ref:lights,className:'ojingjing-spray','aria-hidden':true,style:{pointerEvents:'none'}},
          el('i'),el('b'),el('b'),el('b')))
    }

    function RowBeam({sessionId,useSessions}) {
      const active=useSessions(list=>(list.byId[sessionId]?.retainedBy?.mainView??0)>0)
      return active?el('span',{'aria-hidden':true,className:'ojingjing-beam'}):null
    }

    function WorkspaceMark() {
      return el('span',{className:'ojingjing-mark','aria-hidden':true},
        el('svg',{viewBox:'0 0 21 15',width:19,height:15,fill:'none',stroke:'currentColor',strokeWidth:1.45,
          strokeLinecap:'round'},[4,8,12].map(y=>el('path',{key:y,d:'M1 '+y+'q3 -3 6 0t6 0 6 0'}))))
    }

    const surfaceStyles = `
      .ojingjing-spray {
        --foam:var(--dsw-alias-state-business-primary);
        --rim:color-mix(in srgb,var(--foam) 36%,transparent);
        --haze:color-mix(in srgb,var(--foam) 13%,transparent);
      }
      .ojingjing-spray {position:fixed;inset:0;z-index:1;overflow:clip;pointer-events:none!important;contain:strict}
      .ojingjing-spray>* {position:absolute;pointer-events:none;opacity:0;color:var(--foam);box-sizing:border-box}
      .ojingjing-spray i {width:80px;height:28px;border-radius:50%;
        background:radial-gradient(ellipse at 50% 52%,var(--rim),transparent 68%)}
      .ojingjing-spray i::before {content:'';position:absolute;inset:68% 6% auto;height:1.5px;
        background:linear-gradient(90deg,transparent,currentColor,transparent);filter:drop-shadow(0 0 4px currentColor)}
      .ojingjing-spray b {width:76px;height:76px;border-radius:50%;border:1.5px solid currentColor;
        box-shadow:0 0 9px var(--rim),inset 0 0 13px var(--rim);background:radial-gradient(transparent 36%,var(--haze))}
      .ojingjing-spray b::before {content:'';position:absolute;inset:9px;border-radius:50%;border:1px solid var(--rim)}
      .ojingjing-spray b::after {content:'';position:absolute;left:49%;top:49%;width:3px;height:3px;border-radius:50%;
        box-shadow:34px 24px,11px -40px,-32px 32px,45px -15px,-25px -32px,-40px 2px,3px 47px,28px -41px}
    `
    const pausedStyles = `
      .ojingjing-depth,.ojingjing-depth::before,.ojingjing-depth i,.ojingjing-sound path,.ojingjing-status::after,
      .ojingjing-mark path,.ojingjing-input:after,.ojingjing-lens:before,.ojingjing-beam:after {animation-play-state:paused!important}
    `
    const actionStyles = `
      .ojingjing-action,.ojingjing-beam,.ojingjing-mark,.ojingjing-quick,.ojingjing-status,.ojingjing-hit,.ojingjing-input {
        --foam:var(--dsw-alias-state-business-primary);
        --rim:color-mix(in srgb,var(--foam) 36%,transparent);
        --haze:color-mix(in srgb,var(--foam) 13%,transparent);
      }
      .ojingjing-action {
        --dsw-alias-button-elevated-fill:var(--dsw-specific-sidebar-glass-fill);
        --dsw-alias-button-floating-hover:var(--dsw-specific-sidebar-glass-hover);
        position:relative; display:flex; flex:1 1 auto; min-width:0;
        border-radius:var(--dsw-radius-md);
        background:linear-gradient(114deg,var(--rim),var(--haze) 75%);
        box-shadow:inset 0 0 0 1px var(--rim),0 4px 16px var(--haze);
        transition:box-shadow .24s, scale .3s cubic-bezier(.15,1.7,.32,1);
      }
      .ojingjing-action[data-wide=false] {flex:0 0 auto}
      .ojingjing-action:is(:hover,:focus-within) {box-shadow:0 0 17px var(--rim),inset 0 0 0 1px var(--foam)}
      .ojingjing-action:active {scale:.962}
      .ojingjing-lens {
        pointer-events:none; position:absolute; inset:0; border-radius:inherit; overflow:hidden;
        z-index:1; box-shadow:inset 0 1px 0 var(--rim),inset 0 -6px 17px var(--haze);
        background:linear-gradient(167deg,var(--haze),transparent 58%);
      }
      .ojingjing-lens::before {
        content:''; position:absolute; left:-16%; width:132%; height:230%; top:66%;
        border:1px solid var(--rim); border-radius:47% 54% 30% 50%; background:var(--haze);
        animation:ojingjing-drift 7s ease-in-out infinite alternate;
      }
      .ojingjing-lens::after {
        content:'';position:absolute;inset:0;opacity:0;
        background:radial-gradient(ellipse 84px 45px at var(--ax,50%) var(--ay,50%),var(--rim),transparent),
          linear-gradient(112deg,transparent 41%,var(--rim) 49%,transparent 57%) 100% 50%/280% 100% no-repeat;
        transition:opacity .22s;
      }
      .ojingjing-action:is(:hover,:focus-within) .ojingjing-lens::after {animation:ojingjing-tide .8s ease-out;opacity:1}
      .ojingjing-lens i {position:absolute;left:var(--ax,50%);top:var(--ay,50%);opacity:0;
        width:180%;aspect-ratio:1;border-radius:50%;border:2px solid var(--foam);background:var(--rim)}
      .ojingjing-beam {display:inline-block;pointer-events:none;width:3px;height:18px;border-radius:3px;
        background:var(--foam);box-shadow:0 0 8px var(--foam);animation:ojingjing-lift .36s cubic-bezier(.16,1.7,.3,1)}
      .ojingjing-beam {position:relative;height:21px;background:linear-gradient(var(--rim),var(--foam) 40%,var(--foam) 68%,var(--rim))}
      .ojingjing-beam:after {content:'';position:absolute;left:-1px;top:0;width:5px;height:5px;border-radius:50%;
        box-shadow:0 0 5px var(--foam),0 0 9px var(--foam);background:var(--dsw-alias-label-primary);
        animation:ojingjing-ray 2.7s ease-in-out infinite}
      @keyframes ojingjing-ray {0%,100%{opacity:.16}45%{opacity:1}80%,100%{transform:translateY(16px);opacity:0}}
      .ojingjing-mark {display:inline-flex;min-width:0;flex-shrink:100;overflow:hidden;align-items:center;gap:3px;color:var(--foam);margin-inline-end:5px}
      .ojingjing-mark path {animation:ojingjing-waves 2.7s ease-in-out infinite}
      .ojingjing-mark path:nth-child(2) {animation-delay:-.45s}
      .ojingjing-mark path:nth-child(3) {animation-delay:-.9s}
      .ojingjing-mark:hover {filter:drop-shadow(0 0 5px var(--foam))}
      @keyframes ojingjing-drift {from{transform:translate(-4%,-1%) rotate(3deg)}to{transform:translate(4%,-10%) rotate(-4deg)}}
      @keyframes ojingjing-waves {50%{opacity:.38;transform:translateY(1.5px)}}
      @keyframes ojingjing-tide {to {background-position:0 50%,0 50%}}
      @keyframes ojingjing-lift {from {opacity:0;scale:.6;translate:0 5px}}
      @media(prefers-reduced-motion:reduce){
        .ojingjing-action,.ojingjing-lens::before,.ojingjing-lens::after,.ojingjing-beam,.ojingjing-beam:after,.ojingjing-mark path {
          animation:none!important;transition:none!important;scale:1!important}
      }

    `
    const sceneStyles = `
      .ojingjing-report,.ojingjing-depth,.ojingjing-action,.ojingjing-beam,.ojingjing-mark,.ojingjing-quick,.ojingjing-status,.ojingjing-hit,.ojingjing-input {
        --foam:var(--dsw-alias-state-business-primary);
        --rim:color-mix(in srgb,var(--foam) 36%,transparent);
        --haze:color-mix(in srgb,var(--foam) 13%,transparent);
      }
      .ojingjing-depth {position:absolute;inset:0;overflow:clip;pointer-events:none!important;contain:strict;
        background:radial-gradient(ellipse 74% 32% at 43% -14%,var(--rim),transparent),
          radial-gradient(ellipse 32% 64% at -20% 78%,var(--haze),transparent),
          radial-gradient(ellipse 33% 55% at 118% 36%,var(--haze),transparent)}
      .ojingjing-depth:before {content:'';position:absolute;inset:-30px -10% auto;height:min(32%,270px);
        background:linear-gradient(106deg,transparent 22%,var(--haze) 26%,transparent 29%,var(--haze) 34%,
          transparent 35%,transparent 48%,var(--haze) 51%,transparent 56%,var(--haze) 59%,transparent 65%);
        mask-image:linear-gradient(black,transparent);animation:ojingjing-light 14s ease-in-out alternate infinite}
      .ojingjing-depth i {position:absolute;inset:0;opacity:0;animation:ojingjing-up 14s linear infinite;
        background:radial-gradient(circle at 3% 30%,var(--foam) 1px,transparent 1.8px),
          radial-gradient(circle at 9% 60%,var(--foam) 1px,transparent 2px),
          radial-gradient(circle at 96% 74%,var(--foam) 1px,transparent 1.7px),
          radial-gradient(circle at 91% 50%,var(--foam) 1.2px,transparent 2px)}
      .ojingjing-depth i:nth-child(2) {animation-delay:-4.6s;inset:-15% 2%}
      .ojingjing-depth i:nth-child(3) {animation-delay:-9.3s;inset:0 -1.5%}
      .ojingjing-depth[data-phase=running]:before {animation-duration:4s}
      @keyframes ojingjing-up {0%{transform:translateY(28%)}33%,62%{opacity:.46}100%{transform:translate(1%,-36%)}}
      @keyframes ojingjing-light {from{opacity:.48;transform:translateX(-3%) skew(-4deg)}to{opacity:.97;transform:translateX(4%) skew(6deg)}}
      .ojingjing-report {position:relative;display:flex;isolation:isolate;align-items:center;justify-content:space-between;
        overflow:hidden;cursor:pointer;appearance:none;text-align:left;width:100%;height:105px;gap:4px;box-sizing:border-box;
        padding:0 clamp(8px,4%,32px);border-radius:18px;border:1px solid var(--rim);outline-offset:3px;
        color:var(--dsw-alias-label-primary);font:inherit;
        background:radial-gradient(ellipse 37% 124% at 76% 0%,var(--rim),transparent 93%),
          linear-gradient(115deg,var(--dsw-alias-bg-layer-2),var(--haze)),var(--dsw-alias-bg-layer-1);
        box-shadow:inset 0 1px var(--haze);transition:box-shadow .32s,border-color .32s,scale .24s}
      .ojingjing-report:is(:hover,:focus-visible){box-shadow:0 4px 22px var(--haze),inset 0 1px var(--rim);border-color:var(--foam)}
      .ojingjing-report:focus-visible{outline:2px solid var(--foam)}
      .ojingjing-report:active {scale:.988}
      .ojingjing-report .ojingjing-spirit {width:min(53%,238px);height:auto;max-height:106px;object-fit:contain;
        filter:drop-shadow(0 0 11px var(--rim));transition:transform .42s cubic-bezier(.14,1.5,.36,1)}
      .ojingjing-report:is(:hover,:focus-visible) .ojingjing-spirit {transform:translate(-4px,-2px) rotate(-4deg) scale(1.055)}
      .ojingjing-sound {position:absolute;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none;fill:none;
        stroke:var(--foam);stroke-width:.65;mask-image:linear-gradient(90deg,transparent,var(--foam) 56%)}
      .ojingjing-sound path {animation:ojingjing-swell 4.5s infinite alternate ease-in-out;opacity:.35}
      @keyframes ojingjing-swell {0%{transform:translateY(9px);opacity:.22}to{transform:translateY(-17px);opacity:.6}}
      .ojingjing-caption {display:grid;gap:6px;line-height:1.35;min-width:0}
      .ojingjing-caption strong {font-weight:600;font-size:15px}
      .ojingjing-caption span {color:var(--foam);font-size:12px}
      .ojingjing-report .ojingjing-reply {right:10%;bottom:8px}
      .ojingjing-sea,.ojingjing-flight,.ojingjing-hotspots {position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
      .ojingjing-sea {z-index:-1;animation:ojingjing-reveal .6s ease-out}
      .ojingjing-flight {z-index:12}
      .ojingjing-hotspots {z-index:2;overflow:clip}
      .ojingjing-hit,.ojingjing-tool,.ojingjing-buddy,.ojingjing-pet {
        appearance:none;pointer-events:auto;cursor:pointer;position:relative;
        display:inline-flex;align-items:center;justify-content:center;
        border:0;padding:0;margin:0;overflow:visible;outline-offset:3px;
        color:inherit;background:transparent;border-radius:14px;line-height:1;
      }
      .ojingjing-hit {position:absolute;border-radius:45%;color:var(--foam)}
      .ojingjing-hit:focus-visible,.ojingjing-tool:focus-visible,.ojingjing-status button:focus-visible {outline:2px solid var(--foam)}
      .ojingjing-quick {
        position:absolute;left:50%;translate:-50% 0;padding:8px 11px;
        display:flex;align-items:center;justify-content:center;pointer-events:auto;isolation:isolate;
        border-radius:24px;animation:ojingjing-bloom .5s cubic-bezier(.18,1.48,.42,1) both;
      }
      .ojingjing-quick:before {
        content:'';position:absolute;inset:0;z-index:-1;border-radius:inherit;pointer-events:none;
        transform:scaleX(var(--spread,1));transition:transform .36s cubic-bezier(.18,1.55,.34,1);
        border:1px solid var(--rim);
        background:radial-gradient(ellipse 70% 80% at 38% -12%,var(--rim),transparent),
          linear-gradient(153deg,var(--rim),transparent 65%),color-mix(in srgb,var(--dsw-alias-bg-layer-1) 72%,transparent);
        box-shadow:inset 0 0 0 1px var(--rim),inset 0 1px 2px var(--rim),0 9px 34px var(--haze);
        backdrop-filter:blur(16px);
      }
      .ojingjing-tool {width:var(--task-width);height:52px;flex:none;}
      .ojingjing-icon-box {position:relative;display:flex;align-items:center;justify-content:center;
        width:100%;height:100%;transform-origin:50% 90%;
        transition:transform .36s cubic-bezier(.18,1.55,.34,1)}
      .ojingjing-app {display:grid;place-items:center;position:relative;overflow:hidden;
        width:min(42px,78%);aspect-ratio:1;border-radius:28%;
        box-shadow:inset 0 2px 3px #fff9,inset 0 -2px 7px #090b4c50,0 2px #142445,0 4px 1px #92baff52,0 7px 9px #00051c9e;
        transition:rotate .4s cubic-bezier(.15,1.7,.3,1),filter .28s,translate .2s}
      .ojingjing-app svg {width:100%;height:100%}
      .ojingjing-app:before {content:'';position:absolute;inset:2px 7% 60%;border-radius:11px 11px 42% 42%;background:linear-gradient(#ffffff65,#ffffff05)}
      .ojingjing-app:after {content:'';position:absolute;inset:0;border-radius:inherit;background:linear-gradient(145deg,#ffffff30,transparent 43%,#170a5c14);border:1px solid #f5feff63}
      .ojingjing-browse {background:linear-gradient(135deg,#64edff,#1171dd)}
      .ojingjing-reviewCode {background:linear-gradient(150deg,#78deff,#3269df 43%,#343794)}
      .ojingjing-test {background:linear-gradient(148deg,#434c70,#121b33 70%)}
      .ojingjing-organize {background:linear-gradient(163deg,#88dbff,#3378df 75%)}
      .ojingjing-design {background:linear-gradient(142deg,#ffb373,#ec5aa9 39%,#9559ee 73%,#49bbff)}
      .ojingjing-tool:is(:hover,:focus-visible){z-index:2}
      .ojingjing-tool:is(:hover,:focus-visible) .ojingjing-app {rotate:-5deg;filter:brightness(1.13) drop-shadow(0 0 10px #77edff55)}
      .ojingjing-tool:nth-child(even):is(:hover,:focus-visible) .ojingjing-app {rotate:5deg}
      .ojingjing-tool:active .ojingjing-app {translate:0 3px}
      .ojingjing-tip,.ojingjing-result {pointer-events:none;position:absolute;white-space:nowrap;padding:7px 10px;
        border-radius:11px;border:1px solid var(--rim);background:var(--dsw-alias-bg-overlay);
        color:var(--dsw-alias-label-primary);font:500 12px/1.4 system-ui}
      .ojingjing-tip {bottom:calc(100% + 27px);opacity:0;translate:0 6px;transition:.2s opacity,.2s translate}
      .ojingjing-tool:is(:hover,:focus-visible) .ojingjing-tip {opacity:1;translate:0 0}
      .ojingjing-result {bottom:calc(100% + 24px);z-index:4;max-width:95%;overflow:hidden;text-overflow:ellipsis}
      .ojingjing-quick[data-compact=true] {padding:6px 10px;border-radius:19px}
      .ojingjing-quick[data-compact=true] .ojingjing-tool {height:40px;position:static}
      .ojingjing-quick[data-compact=true] .ojingjing-app {width:32px}
      .ojingjing-quick[data-compact=true] :is(.ojingjing-tip,.ojingjing-result) {bottom:calc(100% + 12px);left:50%;translate:-50% 0}
      .ojingjing-quick:has(.ojingjing-result) .ojingjing-tip {display:none}
      .ojingjing-input {
        position:absolute;z-index:1;top:0;left:2%;width:96%;height:1.5px;pointer-events:none;
        opacity:calc(.3 + max(var(--focused,0),var(--hot,0))*.67);transition:opacity .2s;
        background:radial-gradient(ellipse 171px 4px at var(--ax,50%) 50%,var(--foam),transparent),linear-gradient(90deg,transparent,var(--rim),transparent);
        filter:drop-shadow(0 0 5px var(--rim));
      }
      .ojingjing-input:before {content:'';position:absolute;inset:-1px 0 auto;height:30px;pointer-events:none;
        opacity:max(var(--focused,0),var(--hot,0));transition:opacity .32s;
        background:radial-gradient(ellipse 220px 35px at var(--ax,50%) 0%,var(--haze),transparent)}
      .ojingjing-input:after {content:'';position:absolute;inset:0;background:linear-gradient(90deg,transparent 34%,var(--foam) 52%,transparent 68%) 130% 0/260% 100%;opacity:0}
      .ojingjing-input[data-state=busy] {opacity:.92}
      .ojingjing-input[data-state=busy]:after {opacity:1;animation:ojingjing-stream 1.65s linear infinite}
      .ojingjing-input[data-state=waiting] {opacity:1;--foam:var(--dsw-alias-label-primary)}
      .ojingjing-input[data-state=draft]{box-shadow:0 3px 13px var(--haze)}
      .ojingjing-input[data-state=draft]:after{opacity:.75;animation:ojingjing-stream 3.4s ease-in-out infinite}
      .ojingjing-status {
        position:relative;display:inline-flex;align-items:center;gap:1px;min-width:0;max-width:190px;
        border-radius:20px;padding:0 10px 0 2px;height:36px;font:500 12px/18px system-ui;
        color:var(--dsw-alias-label-primary);background:linear-gradient(115deg,var(--haze),transparent);
        box-shadow:inset 0 0 0 1px var(--rim),inset 0 1px 1px var(--rim),0 0 12px var(--haze);
        animation:ojingjing-bloom .52s cubic-bezier(.2,1.5,.35,1);
      }
      .ojingjing-label {min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-left:3px}
      .ojingjing-buddy {width:48px;height:36px;flex:none}
      .ojingjing-chibi {width:48px;height:43px;pointer-events:none;filter:drop-shadow(0 0 3px var(--rim))}
      .ojingjing-pet {flex:none;width:46px;height:33px}
      .ojingjing-spirit {width:51px;height:31px;pointer-events:none}
      .ojingjing-status button {transition:transform .3s cubic-bezier(.18,1.6,.35,1)}
      .ojingjing-status button:hover {transform:scale(1.12) translateY(-2px)}
      .ojingjing-status button:active {transform:scale(.94)}
      .ojingjing-status:is([data-phase=approval],[data-phase=question],[data-phase=review],[data-phase=error]){
        --foam:var(--dsw-alias-state-warn-primary,var(--dsw-alias-state-business-primary));font-weight:600}
      .ojingjing-status[data-phase=done]{--foam:var(--dsw-alias-state-success-primary,var(--dsw-alias-state-business-primary))}
      .ojingjing-status[data-phase=running]:after {content:'';position:absolute;bottom:0;left:10%;width:80%;height:1.5px;
        background:linear-gradient(90deg,transparent 32%,var(--foam),transparent 69%) 130% 0/260% 100%;animation:ojingjing-stream 1.5s infinite linear}
      .ojingjing-status[data-size=wide] {height:41px;border-radius:26px;padding-right:14px}
      .ojingjing-status[data-size=wide] .ojingjing-buddy {width:57px;height:41px}
      .ojingjing-status[data-size=wide] .ojingjing-chibi {width:59px;height:53px;max-width:none}
      .ojingjing-status[data-size=wide] .ojingjing-pet {width:55px;height:37px}
      .ojingjing-status[data-size=wide] .ojingjing-spirit {width:60px;height:37px;max-width:none}
      .ojingjing-status:is([data-header=true],[data-size=mini]) {height:30px;gap:0;max-width:142px;padding-right:8px}
      .ojingjing-status:is([data-header=true],[data-size=mini]) :is(.ojingjing-buddy,.ojingjing-pet){width:36px;height:30px}
      .ojingjing-status:is([data-header=true],[data-size=mini]) :is(.ojingjing-chibi,.ojingjing-spirit){width:38px;height:auto}
      .ojingjing-status[data-size=mini] .ojingjing-label {display:none}
      @container (max-width:520px) {.ojingjing-status[data-header=true] .ojingjing-label{display:none}}
      .ojingjing-status[data-header=true] .ojingjing-reply {top:6px;bottom:auto;right:100%;z-index:1}
      .ojingjing-reply {pointer-events:none;position:absolute;white-space:nowrap}
      .ojingjing-reply:not(:empty) {padding:5px 9px;border-radius:10px;color:var(--dsw-alias-label-primary);
        border:1px solid var(--foam);background:var(--dsw-alias-bg-overlay);font:500 12px/1.4 system-ui}
      .ojingjing-pet .ojingjing-reply {bottom:100%}
      .ojingjing-gallery {position:fixed;inset:0;margin:auto;padding:0;width:min(76vw,59vh,600px);max-width:90vw;
        overflow:hidden;border:1px solid var(--dsw-alias-border-l2);border-radius:24px;box-shadow:0 20px 80px var(--dsw-alias-bg-base)}
      .ojingjing-gallery::backdrop {background:color-mix(in srgb,var(--dsw-alias-bg-base) 70%,transparent);backdrop-filter:blur(6px)}
      .ojingjing-gallery img {display:block;width:200%;max-width:none;height:auto}
      .ojingjing-gallery button {position:absolute;top:14px;right:14px;cursor:pointer;color:var(--dsw-alias-label-primary);
        background:var(--dsw-alias-bg-overlay);border-radius:50%;width:34px;height:34px;border:none;font-size:22px}
      @keyframes ojingjing-stream {to{background-position:-35% 0}}
      @keyframes ojingjing-bloom {from{opacity:0;transform:translateY(11px) scale(.84)}}
      @keyframes ojingjing-reveal {from{opacity:.15}}
      @media(max-width:850px){
        .ojingjing-status {height:29px;padding-right:6px;gap:0}
        .ojingjing-buddy,.ojingjing-pet {width:32px;height:28px}
        .ojingjing-chibi,.ojingjing-spirit {width:34px;height:auto}
      }
      @media(prefers-reduced-motion:reduce) {
        .ojingjing-depth,.ojingjing-depth:before,.ojingjing-depth i,.ojingjing-sound path,.ojingjing-report,.ojingjing-report .ojingjing-spirit,
        .ojingjing-input:before {animation:none!important;transition:none!important;transform:none!important;scale:1!important}
        .ojingjing-sea,.ojingjing-quick,.ojingjing-quick:before,.ojingjing-app,.ojingjing-icon-box,.ojingjing-input,.ojingjing-input:after,.ojingjing-status,
        .ojingjing-status:after,.ojingjing-status button,.ojingjing-tip {animation:none!important;transition:none!important;transform:none!important;rotate:none!important}
      }

    `

    const pair = (light, dark) => ({ light, dark })
    const palette = {
      '--dsw-ojingjing-scheme': pair('light', 'dark'),
      '--dsw-alias-bg-base': pair('#eef8ff', '#071426'),
      '--dsw-alias-bg-layer-1': pair('#f8fcff', '#0a1b30'),
      '--dsw-alias-bg-layer-2': pair('#ffffff', '#10253e'),
      '--dsw-alias-bg-layer-3': pair('#e6f5ff', '#163451'),
      '--dsw-alias-bg-overlay': pair('#fafdff', '#0e223a'),
      '--dsw-alias-bg-module-platform': pair('#e1f2fd', '#0a1b30'),
      '--dsw-alias-bg-multi-select': pair('#dbf1fc', '#112e46'),
      '--dsw-alias-border-l1': pair('#16497725', '#89d7ff27'),
      '--dsw-alias-border-l2': pair('#16497740', '#82dcff45'),
      '--dsw-alias-border-l3': pair('#16497755', '#82dcff60'),
      '--dsw-alias-border-l4': pair('#16497770', '#82dcff80'),
      '--dsw-alias-label-primary': pair('#08283c', '#e8f6ff'),
      '--dsw-alias-label-primary-dimmed': pair('#133952', '#d6edff'),
      '--dsw-alias-label-primary-bluish': pair('#173c64', '#d7f2ff'),
      '--dsw-alias-label-primary-foreground': pair('#ffffff', '#041930'),
      '--dsw-alias-label-primary-inverted': pair('#ffffff', '#071426'),
      '--dsw-alias-label-caption': pair('#4f6a80', '#96b4d0'),
      '--dsw-alias-label-dimmed': pair('#6c899f', '#7094b5'),
      '--dsw-alias-label-secondary': pair('#305777', '#b3cee5'),
      '--dsw-alias-label-tertiary': pair('#506f87', '#91b2ce'),
      '--dsw-alias-brand-primary': pair('#08283c', '#e8f6ff'),
      '--dsw-alias-brand-primary-invert': pair('#08283c', '#e8f6ff'),
      '--dsw-alias-brand-text': pair('#08283c', '#e8f6ff'),
      '--dsw-alias-link': pair('#005e91', '#86deff'),
      '--dsw-alias-menu-icon': pair('#133952', '#d6edff'),
      '--dsw-alias-menu-group-header-fill': pair('#e6f5ff', '#163451'),
      '--dsw-alias-card-fill': pair('#f8fcff', '#10253e'),
      '--dsw-alias-card-fill-hover': pair('#e1f2fd', '#173853'),
      '--dsw-alias-card-tile-fill': pair('#ffffff', '#10253e'),
      '--dsw-alias-markdown-citation': pair('#d7edf9', '#18334c'),
      '--dsw-alias-markdown-inline-code': pair('#e1f2fd', '#153451'),
      '--dsw-alias-markdown-tag': pair('#e1f2fd', '#153451'),
      '--dsw-alias-markdown-code-block-banner': pair('#e1f2fd', '#10253e'),
      // Commands, terminal text, syntax highlighting and the attachment close glyph
      // must travel with their surfaces when DSH is set to the opposite scheme.
      '--dsw-alias-markdown-code-block': pair('#f5fbff', '#091c30'),
      '--dsw-alias-markdown-code-segment-selected': pair('#ffffff', '#193651'),
      '--dsw-alias-markdown-code-segment-unselected': pair('#eef8ff', '#091c30'),
      '--dsw-alias-button-contrast-fill': pair('#174464', '#d6efff'),
      '--shiki-foreground': pair('#08283c', '#e8f6ff'),
      '--shiki-background': pair('#f5fbff', '#091c30'),
      '--shiki-token-constant': pair('#1157a2', '#77c8ff'),
      '--shiki-token-string': pair('#006348', '#68e2b6'),
      '--shiki-token-comment': pair('#4e6b82', '#9db8cd'),
      '--shiki-token-keyword': pair('#9b225d', '#ffa2c6'),
      '--shiki-token-parameter': pair('#954209', '#ffbb75'),
      '--shiki-token-function': pair('#6040a8', '#c1a7ff'),
      '--shiki-token-string-expression': pair('#126143', '#95e8b8'),
      '--shiki-token-punctuation': pair('#365369', '#c6dfef'),
      '--shiki-token-link': pair('#005e91', '#86deff'),
      '--dsw-alias-json-tree-icon': pair('#4e6b82', '#9db8cd'),
      '--dsw-alias-json-tree-keyword': pair('#1157a2', '#77c8ff'),
      '--dsw-alias-json-tree-number': pair('#1157a2', '#77c8ff'),
      '--dsw-alias-json-tree-property': pair('#6040a8', '#c1a7ff'),
      '--dsw-alias-json-tree-punctuation': pair('#365369', '#c6dfef'),
      '--dsw-alias-json-tree-string': pair('#006348', '#68e2b6'),
      '--dsw-alias-interactive-bg-hover': pair('#1389bc16', '#54caff1d'),
      '--dsw-alias-interactive-bg-hover-solid': pair('#d7edf9', '#173853'),
      '--dsw-alias-interactive-bg-active': pair('#1389bc28', '#54caff2e'),
      '--dsw-alias-state-business-primary': pair('#066b99', '#66e6ff'),
      '--dsw-alias-state-business-tertiary': pair('#d1effd', '#103855'),
      '--dsw-alias-appearance-selected-fill': pair('#d1effd', '#103855'),
      '--dsw-alias-appearance-selected-border': pair('#066b99', '#66e6ff'),
      '--dsw-alias-button-info-fill': pair('#09679a', '#08699c'),
      '--dsw-alias-button-info-hover': pair('#065783', '#06769e'),
      '--dsw-alias-button-elevated-fill': pair('#ffffff', '#163451'),
      '--dsw-alias-button-floating-fill': pair('#f8fcff', '#10253e'),
      '--dsw-alias-button-floating-hover': pair('#cfebfa', '#193e5c'),
      '--dsw-alias-button-ghost-active-fill': pair('#d7edf9', '#18334c'),
      '--dsw-alias-button-ghost-active-hover': pair('#bde8fc', '#1e4866'),
      '--dsw-alias-interactive-bg-hover-accent': pair('#126da72c', '#64dfff40'),
      '--dsw-alias-button-primary-fill': pair('#075a99', '#76e7fb'),
      '--dsw-alias-button-primary-hover': pair('#044779', '#a1f3ff'),
      '--dsw-specific-input-major': pair('#fcfeff', '#0d223b'),
      '--dsw-specific-bubble': pair('#d7edf9', '#132f4d'),
      '--dsw-specific-bubble-highlight': pair('#bde8fc', '#194466'),
      '--dsw-specific-menu': pair('#fafdfff5', '#0e223af5'),
      '--dsw-menu-surface-fill': pair('#fafdfff5', '#0e223af5'),
      '--dsw-specific-tip': pair('#e1f2fd', '#163451'),
      '--dsw-specific-selector': pair('#e6f5ff', '#163451'),
      '--dsw-specific-sidebar-nav-item-active-accent': pair('#caedff', '#174663'),
      '--dsw-specific-sidebar-fill': pair('#e1f2fd', '#061326'),
      '--dsw-specific-sidebar-nav-item-active': pair('#c4e8fc', '#143954'),
      '--dsw-specific-sidebar-glass-fill': pair('#f5fcff99', '#0c21387f'),
      '--dsw-specific-sidebar-glass-hover': pair('#cbeeffa0', '#123954a0'),
      '--dsw-specific-sidebar-tint': pair('#adeefc40', '#0c527433'),
      '--dsw-specific-sidebar-wash-top': pair('#d7f4ff', '#0a2842'),
      '--dsw-specific-sidebar-wash-bottom': pair('#e8f5ff', '#061222'),
    }

    const appearances = ['deep','dawn','system']

    function skinScheme(mode, systemDark) {
      return mode==='dawn' || (mode==='system' && !systemDark) ? 'light' : 'dark'
    }

    function followAppearance(theme,form) {
      const media=matchMedia('(prefers-color-scheme: dark)')
      let applied, remove
      function sync(){
        const scheme=skinScheme(form.getSnapshot().value?.appearance, media.matches)
        if(applied===scheme)return
        // Pin both sides of each override. Replacing our layer never writes ui-theme.
        const tokens=Object.fromEntries(Object.entries(palette).map(([key,colors])=>
          [key,pair(colors[scheme],colors[scheme])]))
        remove=theme.overrideTokens('@local/dsh-ojingjing',tokens)
        applied=scheme
      }
      sync()
      const unsubscribe=form.subscribe(sync)
      media.addEventListener('change',sync)
      return ()=>{
        media.removeEventListener('change',sync)
        unsubscribe()
        remove()
      }
    }

    function Appearance({t,form}) {
      const snapshot=React.useSyncExternalStore(fn=>form.subscribe(fn),()=>form.getSnapshot())
      const [saving,setSaving]=useState(false)
      const [failed,setFailed]=useState(false)
      const selected=snapshot.value?.appearance ?? 'deep'
      const ready=snapshot.status==='ready' && snapshot.writable
      async function choose(mode){
        if(!ready || saving || mode===selected)return
        setSaving(true)
        setFailed(false)
        try { setFailed(!await form.set('appearance',mode)) }
        catch { setFailed(true) }
        finally { setSaving(false) }
      }
      return el('div',{className:'ojingjing-settings',role:'group','aria-label':t('appearance')},
        el('style',null,`
          .ojingjing-settings {container-type:inline-size;padding:16px 0;border-bottom:1px solid var(--dsw-alias-border-l2);
            color:var(--dsw-alias-label-primary);font-size:14px;line-height:22px}
          .ojingjing-settings section {display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:9px 0}
          .ojingjing-settings button {display:flex;align-items:center;justify-content:center;gap:7px;min-height:50px;padding:7px;
            font:inherit;font-size:13px;cursor:pointer;border-radius:12px;color:inherit;border:1px solid var(--dsw-alias-border-l2);
            background:var(--dsw-alias-bg-layer-1);transition:background .2s,border-color .2s}
          .ojingjing-settings button:hover {background:var(--dsw-alias-interactive-bg-hover)}
          .ojingjing-settings button[aria-pressed=true] {border-color:var(--dsw-alias-appearance-selected-border);
            background:var(--dsw-alias-appearance-selected-fill);font-weight:600}
          .ojingjing-settings button:focus-visible {outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:2px}
          .ojingjing-settings button:disabled {cursor:default;opacity:.72}
          @media(prefers-reduced-motion:reduce){.ojingjing-settings button{transition:none}}
          .ojingjing-settings small {display:block;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px}
          @container (max-width:390px){.ojingjing-settings section{grid-template-columns:1fr}}
        `),
        t('appearance'),
        el('section',null,appearances.map((mode,i)=>el('button',{type:'button',key:mode,
          disabled:!ready || saving,'aria-pressed':selected===mode,onClick:()=>choose(mode)},
          el('svg',{'aria-hidden':true,width:24,height:24,viewBox:'0 0 24 24'},
            el('circle',{cx:12,cy:12,r:11,fill:i===1?'#a0edff':'#064072'}),
            i===2&&el('path',{d:'M12 1a11 11 0 0 1 0 22Z',fill:'#a0edff'}),
            el('circle',{cx:12,cy:10,r:4,fill:i===1?'#fff0b3':'#efffff'}),
            el('path',{d:'M2 14Q7 11 12 14T22 14Q18 23 12 23T2 14',fill:'#1278a6'}),
            el('path',{d:'M2 14Q7 11 12 14T22 14',stroke:'#c3ffff',fill:'none'})),
          t(mode),selected===mode&&el('span',{'aria-hidden':true},'✓')))),
        el('small',{role:'status'},t(failed?'unsaved':snapshot.status==='loading'?'loading':!ready?'readonly':'skinHint')))
    }

    const messages = {
      zh: {
        appearance:'深海脉冲 · 皮肤外观', deep:'经典深海', dawn:'浅海晨曦', system:'跟随系统',
        skinHint:'皮肤独立于上方的外观设置。停用时恢复 DSH 配色。', loading:'正在读取皮肤设置…',
        unsaved:'未能保存，已保留原配色。请重试。', readonly:'当前无法修改皮肤设置。',
        report:'本轮已完成', play:'与鲸灵互动', compact:'压缩中',
        tasks: '快捷任务', hint: '插入草稿，确认后发送', browse: '浏览网页', reviewCode: '检查代码', test: '运行测试', organize: '整理项目', design: '设计主题',
        browsePrompt: '请浏览以下网页，提炼关键内容并标明来源。网址为 ',
        reviewCodePrompt: '请审查当前项目的代码改动，按严重程度列出问题和复现方法。',
        testPrompt: '请查找项目的测试说明，运行相关测试并汇总结果。',
        organizePrompt: '请梳理当前项目的目录、模块和入口，给出整理建议。',
        designPrompt: '请为当前项目设计一套界面主题，给出配色、按钮材质和动效建议。',
        workspace: '请先选择工作区', locked: '当前无法编辑，请稍后重试', inserted: '已插入草稿，未发送',
        summon: '逗一逗鲸灵', hello: '鲸灵向你问好', portrait: '查看鲸鱼女仆立绘', smallPortrait: '查看 Q 版鲸鱼女仆立绘', close: '关闭立绘',
        companion: '鲸鱼女仆', scene: '深海脉冲，鲸灵游在鲸鱼女仆身旁', idle: '待命', running: '运行中', approval: '待审批', question: '等你回答', review: '待审计划', done: '已完成', stopped: '已中断', error: '出错了' },
      en: {
        appearance:'Deep Ocean Pulse · Skin', deep:'Classic Deep Ocean', dawn:'Morning Tide', system:'System',
        skinHint:'The skin has its own palette. Disable it to restore the DSH colors.', loading:'Loading skin settings…',
        unsaved:'Could not save your choice. Please try again.', readonly:'Skin settings are read-only.',
        report:'Turn complete', play:'Play with the whale', compact:'Compacting',
        tasks: 'Quick tasks', hint: 'Insert into your draft for review', browse: 'Browse a page', reviewCode: 'Review code', test: 'Run tests', organize: 'Organize project', design: 'Design a theme',
        browsePrompt: 'Please summarize this page and cite the sources. URL ',
        reviewCodePrompt: 'Review the current code changes. List issues by severity and give reproduction steps.',
        testPrompt: 'Find the project test instructions, run the relevant tests and summarize the results.',
        organizePrompt: 'Map the project directories, modules and entry points. Suggest ways to organize them.',
        designPrompt: 'Propose a UI theme for this project with colors, button finishes and motion.',
        workspace: 'Choose a workspace first', locked: 'Draft unavailable. Try again shortly.', inserted: 'Added to your draft. Nothing sent.',
        summon: 'Play with the whale', hello: 'The whale says hello', portrait: 'View whale maid artwork', smallPortrait: 'View mini whale maid artwork', close: 'Close artwork',
        companion: 'Whale maid', scene: 'Deep Ocean Pulse, a whale swimming beside the whale maid', idle: 'Ready', running: 'Working', approval: 'Approval', question: 'Reply needed', review: 'Review plan', done: 'Done', stopped: 'Stopped', error: 'Error' },
    }

    return {
      inject: ['slots', 'theme', 'locale', 'configForms', 'uiSession:sessionStatus', 'uiConversation'],
      apply(ctx) {
        ctx.effect(() => clearPose, 'ojingjing: release transition')
        const form=ctx.configForms.get('dsh-ojingjing')
        ctx.effect(() => followAppearance(ctx.theme,form), 'ojingjing: colors')
        ctx.effect(() => ctx.locale.register('ojingjing', messages), 'ojingjing: messages')
        function add(name, id, component, order = 5) {
          ctx.slots.inject(name, () => ctx.slots.register({ name, id, order, locale: 'ojingjing' }, component))
        }
        add('shell.overlay', 'ojingjing-surface', SurfaceLight)
        add('settings.general.item', 'ojingjing-appearance', props=>el(Appearance,{t:props.t,form}), 10.5)
        add('conversation.hero.frame', 'ojingjing-ocean', Sea)
        add('conversation.hero.headline', 'ojingjing-title', HeroTitle)
        add('sidebar.session.action', 'ojingjing-new', NewSession)
        add('sidebar.session.row.leading', 'ojingjing-beam', RowBeam, -10)
        add('conversation.hero.workspace.mark', 'ojingjing-watermark', WorkspaceMark)
        add('conversation.input.overlay', 'ojingjing-rim', InputLight)
        add('conversation.composer.dock', 'ojingjing-companion', Companion, -1)
        add('conversation.chat.turnTail', 'ojingjing-turn-whale', TurnWhale)
        add('conversation.session.header.utilities', 'ojingjing-attention', Attention)
      },
    }
  },
})
