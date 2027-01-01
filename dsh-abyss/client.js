window.__ModuleLoader__.load({
  id: '@local/dsh-abyss',
  factory(require) {
    const React = require('react')
    const { createElement: el, useEffect, useRef } = React
    const artwork = 'plugins/@local/dsh-abyss/assets/maid-a55aea35b179.webp'

    // The same two cutouts and articulated poses as the approved Abyss Pulse 2.0 scene.
    function makeRenderer(canvas, original, mode, dark) {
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
      if (mode !== 'home') {
        const badge = canvas.getContext('2d')
        const smallMask = new Path2D('M1064 328 C1043 311 1006 323 1009 279 C1018 212 1131 190 1126 262 C1123 199 1023 224 1016 279 C1011 315 1045 309 1069 325 Q1069 300 1127 311 L1131 324 Q1182 308 1191 343 Q1248 355 1245 397 Q1267 415 1260 439 L1268 463 Q1301 445 1293 490 Q1320 515 1345 523 Q1320 551 1270 542 Q1359 603 1337 652 Q1339 708 1360 663 Q1371 697 1325 705 L1272 714 L1289 751 L910 751 Q820 736 833 666 Q846 700 860 685 Q830 647 882 607 L937 559 Q888 565 857 537 Q899 523 917 478 Q910 458 932 448 Q923 431 939 411 L953 395 Q964 367 1007 353 Q1002 331 1035 323 Q1048 314 1062 327Z')
        const held = mode === 'stopped' || mode === 'error'
        const waiting = () => ['question', 'approval', 'review'].includes(mode)
        const qHand=new Path2D('M966 702 Q943 681 940 646 L931 641 Q898 638 921 626 Q890 608 921 608 Q899 573 935 598 Q922 559 950 585 L961 600 Q972 568 976 609 L990 626 Q1021 639 1010 672 Q1004 704 966 702Z');
        const qRest=new Path2D('M0 0H1536V1024H0Z');qRest.addPath(qHand);
        const cheer=new Path2D('M1272 353L1295 299L1317 313L1282 357ZM1291 364L1335 347L1347 363L1299 374Z');
        const sleepy=new Path2D('M1072 569Q1101 553 1139 566Q1154 617 1115 621Q1070 628 1072 569Z');
        return function smallPortrait(t){
          const done=mode==='done',age=t;
          const pop=course(age,.93),hello=done?sin(12*age)*exp(-age*.94):sin(t*4)*(mode==='running'?.95:.3);
          const nod=held?.16:done?-.065:-.09*pop+.042*sin(t*3.1);
          const bounce=held?22:done?-41*pop:-8*sin(t*3)-19*pop;
          badge.setTransform(.311,0,0,.311,-251,-78);badge.clearRect(800,240,640,600);
          badge.save();withPivot(badge,1100,655,nod,0,bounce);
          badge.save();badge.clip(smallMask);ink(badge,qHand,'#294985');cutout(badge,qRest);badge.restore();
          eyes(badge,t,true,held||done?1:0,done?1:0,0,held?1:0);
          if(held){
            ink(badge,sleepy,'#ffdfce');
            badge.beginPath();badge.ellipse(1108,591,11,8,0,0,tau);badge.fillStyle='#ad5763';badge.fill()
          }
          badge.save();withPivot(badge,997,670,waiting()?.44+.5*sin(t*6):held?-.44:.33*hello+.12*pop);
          cutout(badge,qHand);badge.restore();badge.restore();
          if(done){
            badge.save();badge.translate(-9,22-22*pop);cutout(badge,cheer);badge.restore()
          }else if(waiting()){
            badge.save();badge.translate(-6,19-12*sin(t*5));cutout(badge,cheer);badge.restore()
          }else if(held){
            badge.fillStyle='#ffe3a0';badge.font='bold 128px system-ui';
            badge.fillText('z',1248,405);badge.font='bold 82px system-ui';badge.fillText('z',1322,333)
          }
        }
      }
      const c = canvas.getContext('2d'), bg = new OffscreenCanvas(1,1), cave = bg.getContext('2d')
      let w=0,h=0,dpr=1,frame,impulse=0,writing=0,penAt=-30,notesSince=0
      const quality=4, pointer={x:0,y:0}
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
        g.fillStyle=gradient(g,0,h,[[0,'#04152a'],[.12,'#073353'],[.3,'#031e3b'],[.6,'#030f23'],[1,'#020815']]);
        g.fillRect(0,0,w,h);
        glow(g,w*.46,50,w*.57,330,'#047bbea9');
        glow(g,w*.29,78,w*.37,240,'#0b99be99');
        glow(g,w*.73,230,w*.35,245,'#17359a67');
        g.globalCompositeOperation='screen';
        for(let i=0;i<134;i++){
          const u=rand(),x=w*(.11+.76*u),slope=(u-.57)*1.23-.13,dy=105+rand()*320;
          const b=rand()**3*19+.2,alpha=(.018+rand()*.09)*sin(u*PI)**2;
          g.save();g.translate(x,Y);g.transform(1,0,slope,1,0,0);
          g.fillStyle=gradient(g,0,dy,[[0,'rgba(75,224,255,'+alpha+')'],[1,'rgba(36,177,252,0)']]);
          g.beginPath();g.moveTo(-b,0);g.lineTo(b,0);g.lineTo(b*3,dy);g.lineTo(-b*3,dy);g.fill();g.restore()
        }
        glow(g,w*.46,Y+4,w*.31,64,dark?'#43d9ffb5':'#59e3ffce');
        for(let i=0;i<3900;i++){
          const a=rand(),xx=w*a,t=rand(),yy=Y-13+68*t*t+5*sin(xx*.026+t*4);
          const b=(2+rand()**2*62)*(1-t*.7);
          g.globalAlpha=(.035+.74*rand()**4)*sin(a*PI)**3*(1-t)**1.6;
          g.fillStyle=i%4?'#79dbff':'#e2ffff';
          g.beginPath();g.ellipse(xx,yy,b,.2+rand()**3*1.85,.04*sin(xx*.034),0,tau);g.fill()
        }
        g.globalAlpha=1;g.globalCompositeOperation='source-over';
        const shade=g.createLinearGradient(0,0,w,0);
        for(const [p,col] of [[0,'#010716c9'],[.23,'#0107160a'],[.58,'#04102000'],[1,'#010617b8']])shade.addColorStop(p,col);
        g.fillStyle=shade;g.fillRect(0,0,w,h);
        g.fillStyle=gradient(g,0,82,[[0,'#010914f2'],[.45,'#01091485'],[1,'#01091400']]);g.fillRect(0,0,w,82);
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
            c.save();c.translate(x,y);c.scale(f,f);c.rotate(.07+a*.17);c.fillStyle='#010c1da3';c.beginPath();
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
      const surface=range(11000,()=>{
        const u=rand(),x=round(681*(u<.74?u*.92:mix(.68,1,(u-.74)/.26))),angle=(rand()-.5)*PI;
        return [x,sin(angle),cos(angle),rand(),rand()]
      });
      const leading=range(230,()=>[rand(),rand(),rand(),rand()]);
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
        const flecks=range(kind==='flipper'?1380:560,()=>[floor(rand()*60),rand(),rand()]);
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
      const figure=new OffscreenCanvas(1,1),g=figure.getContext('2d');
      const edge=new OffscreenCanvas(1,1),edgeCtx=edge.getContext('2d');
      figure.width=edge.width=576;figure.height=edge.height=768;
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
        frame.pen=[tip.x/.75,tip.y/.75];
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
        edgeCtx.clearRect(0,0,576,768);edgeCtx.drawImage(figure,0,0);
        edgeCtx.globalCompositeOperation='source-in';edgeCtx.fillStyle='#67efff';edgeCtx.fillRect(0,0,576,768);
        edgeCtx.globalCompositeOperation='destination-out';edgeCtx.drawImage(figure,2.4,2.3);
        edgeCtx.globalCompositeOperation='source-over';
        g.save();g.globalCompositeOperation='source-atop';g.globalAlpha=.91;
        g.drawImage(edge,0,0,768,1024);g.restore()
      }
      const neck=new Path2D('M372 198L406 198L410 232L384 239L369 218Z');
      const waveTail=new Path2D('M545 525Q534 588 583 606M601 580C631 550 651 574 677 563');
      function figurePose(t,joy,brief){
        g.setTransform(.75,0,0,.75,0,0);g.clearRect(0,0,768,1024);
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
        const brief=course((t+3)%10,1.25);
        const burst=max(course(t-penAt+.27,1.23),joy,brief);
        figurePose(t,joy,brief);
        const left=ax-381*k,top=ay-10*k;
        const px=left+frame.pen[0]*k,py=top+frame.pen[1]*k;
        tether(t,wx+402*scale,wy-6*scale,px,py,max(joy,brief,writing*.65));
        c.save();c.translate(left,top);c.scale(k,k);
        c.shadowBlur=(7+burst*7)*dpr;c.shadowColor='#3ed5ff9c';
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
        c.save();c.globalCompositeOperation='screen';
        glow(c,ax,ay+height*.37,.59*height,.71*height,'#1780f246');
        glow(c,x,y,r*1.52,r*.236,'#0d8bff8c');
        glow(c,x,y,r*.81,r*.095,'#46e1ff8b');
        c.translate(x,y);c.scale(r,r*.127);
        for(let i=0;i<6;i++){
          const z=(t*.185+i/6)%1,rad=.26+.96*z;
          const a=sin(PI*z)**2;
          c.globalAlpha=a*.48;
          c.strokeStyle='#66edff';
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

      // The composer stays centered by DSH and owns input, dragging and focus.
      return function draw(t,width,heightPx,ratio,ceiling){
        if (w!==width || h!==heightPx || dpr!==ratio) {
          w=width; h=heightPx; dpr=ratio
          canvas.width=round(w*dpr); canvas.height=round(h*dpr)
          c.setTransform(dpr,0,0,dpr,0,0)
          landscape()
        }
        const top = min(32,h*.04)
        const floorY = min(ceiling-18, h*.39, top+364)
        const height = min(floorY-top,w*.63)
        const ax = w*.5 + height*.26, ay = floorY-height
        const span = min(w*.34,height*.85)
        frame = {height, ax, ay, floorY}
        const dt=t%10, joy=course(dt,1.92)
        impulse=exp(-2.4*dt)*sin(dt*5.5)
        notesSince=t-dt+3
        penAt=notesSince
        writing=smooth((dt-3)*2)*smooth((6.8-dt)*2)
        pointer.x=-.45+.45*sin(.83*t)
        pointer.y=.28*cos(.69*t)
        water(t)
        if (!dark) {
          c.fillStyle='rgba(219,246,255,.84)'
          c.fillRect(0,0,w,h)
        }
        if (height<68) return false
        const wx=ax-.70*height+span*.047*sin(t+.3)
        const wy=ay+height*(.47+.046*cos(t*1.33)-joy*.14)
        const scale=span/840
        pool(t,max(joy,writing*.45))
        glow(c,wx,wy,scale*606,scale*261,'#021a3c9e');
        glow(c,wx,wy,scale*419,scale*190,'#00deff4e');
        c.save();c.translate(wx,wy);
        c.scale(-scale,scale);c.rotate(.046*sin(t*1.12)+.15*joy*sin(dt*3.9));c.translate(-412,-7)
        whale(t);c.restore();
        if (!original.naturalWidth) return false
        maiden(t,joy,wx,wy,scale)
        return true
      }
    }
    let lightMap

    const Headline = React.createContext(null)

    function HeroTitle({ children }) {
      const anchor = React.useContext(Headline)
      return el('span', { ref: anchor }, children)
    }

    // Draw only while our own surface is visible. A motion preference change
    // cancels the outstanding frame, including when a session stays mounted.
    function Artwork({ mode, dark, description }) {
      const [illustrated, setIllustrated] = React.useState(false)
      const surface = useRef(null)
      const anchor = React.useContext(Headline)
      const home = mode === 'home'
      useEffect(() => {
        const canvas = surface.current
        const motion = matchMedia('(prefers-reduced-motion: reduce)')
        const image = new Image()
        let visible = true, disposed = false, draw, raf, last = -Infinity, start, painted
        const interval = 1000 / (home ? 24 : 12)

        function render(elapsed) {
          const time = motion.matches ? 1.62 : elapsed
          if (home) {
            const box = canvas.getBoundingClientRect()
            const title = anchor?.current?.getBoundingClientRect()
            const limit = title?.top > box.top ? title.top - box.top : box.height / 2 - 156
            const ratio = Math.min(devicePixelRatio, 1.25, 1700 / Math.max(1, box.width))
            const show = box.width > 0 && box.height > 0 && draw(time, box.width, box.height, ratio, limit)
            if (painted !== show) {
              painted = show
              setIllustrated(show)
            }
          } else {
            draw(time)
          }
        }

        function animate(now) {
          if (disposed || !visible || document.hidden || motion.matches) return
          if (now - last >= interval) {
            start ??= now
            render((now - start) / 1000)
            last = now - ((now - last) % interval)
          }
          raf = requestAnimationFrame(animate)
        }

        function refresh() {
          cancelAnimationFrame(raf)
          if (!draw || disposed || !visible || document.hidden) return
          if (motion.matches) render(0)
          else {
            last = performance.now() - interval
            raf = requestAnimationFrame(animate)
          }
        }

        // Paint the poster on decode even if the window is occluded. Only
        // subsequent animation needs a visible document and a running clock.
        image.onload = image.onerror = () => {
          if (disposed || (!home && !image.naturalWidth)) return
          draw = makeRenderer(canvas, image, mode, dark)
          render(0)
          refresh()
        }
        image.src = require.asset(artwork)
        const resize = new ResizeObserver(refresh)
        resize.observe(canvas)
        const observer = new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting
          refresh()
        })
        observer.observe(canvas)
        document.addEventListener('visibilitychange', refresh)
        motion.addEventListener('change', refresh)
        return () => {
          disposed = true
          cancelAnimationFrame(raf)
          image.onload = image.onerror = null
          observer.disconnect()
          resize.disconnect()
          document.removeEventListener('visibilitychange', refresh)
          motion.removeEventListener('change', refresh)
        }
      }, [mode, home, dark, anchor])

      return el('canvas', {
        ref: surface, width: 184, height: 166,
        role: illustrated ? 'img' : undefined,
        'aria-hidden': !illustrated, 'aria-label': illustrated ? description : undefined,
        style: home
          ? { position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: -1 }
          : { width: 32, height: 29, flex: '0 0 auto', pointerEvents: 'none' },
      })
    }

    function Sea({ hero, children, useTheme, t }) {
      const anchor = useRef(null)
      const dark = useTheme(s => s.active.colorScheme === 'dark')
      return el(Headline.Provider, { value: anchor }, el('style', null, statusStyles),
        hero ? el(Artwork, { mode: 'home', dark, description: t('scene') }) : null, children)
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

    function Spirit() {
      return el('svg', { className: 'abyss-spirit', viewBox: '0 0 36 24', width: 26, height: 18, 'aria-hidden': true },
        el('path', { fill: 'currentColor', d: 'M2 13C2 6 10 3 17 7Q26 13 29 7Q24 6 24 1Q29 1 30 5Q32 2 36 3Q35 7 31 8C27 23 2 23 2 13' }),
        el('path', { fill: 'var(--dsw-alias-label-primary)', opacity: .72, d: 'M2 14Q12 19 25 13Q8 26 2 14' }),
        el('circle', { cx: 8, cy: 11, r: 1.3, fill: 'var(--dsw-alias-bg-base)' }),
        el('circle', { cx: 5, cy: 4, r: 1.4, fill: 'currentColor' }))
    }

    function Badge({ mode, t }) {
      const label = t(mode)
      const companion = t('companion') + ' · ' + label
      return el('span', { className: 'abyss-status', 'data-phase': mode, title: companion, role: 'status', 'aria-label': companion },
        el(Artwork, { mode }), el(Spirit), el('span', { className: 'abyss-label' }, label))
    }

    function usePending(p) {
      return p.useSessionStatus(status => status.get(p.sessionId)?.pendingInteraction?.kind)
    }

    function Dock(p) {
      const pending = usePending(p)
      const running = p.useSession(s => s.running)
      const input = p.useInput(s => s.phase)
      const reason = p.useChat(latestReason)
      const promptError = p.useSession(s => Boolean(s.promptError))
      const mode = phaseFor(pending, running, input, reason, promptError)
      return el(Badge, { mode, t: p.t })
    }

    // Approval / question cards can temporarily replace the whole composer dock.
    function Attention(p) {
      const pending = usePending(p)
      if (!pending) return null
      const mode = phaseFor(pending)
      return mode === 'idle' ? null : el(Badge, { mode, t: p.t })
    }

    const actionStyles = `
      .abyss-action {
        --abyss-glint: var(--dsw-alias-state-business-primary);
        --abyss-edge: color-mix(in srgb, var(--abyss-glint) 32%, transparent);
        --dsw-alias-button-elevated-fill: var(--dsw-specific-sidebar-glass-fill);
        --dsw-alias-button-floating-hover: var(--dsw-specific-sidebar-glass-hover);
        position: relative; display: flex; flex: 1 1 auto; min-width: 0;
        border-radius: var(--dsw-radius-md);
        background: linear-gradient(114deg, var(--abyss-edge), transparent 86%);
        box-shadow: inset 0 0 0 1px var(--abyss-edge), inset 0 1px 0 var(--dsw-alias-border-l1);
        transition: box-shadow .22s;
      }
      .abyss-action[data-wide=false] { flex: 0 0 auto }
      .abyss-action:hover, .abyss-action:focus-within {
        box-shadow: inset 0 0 0 1px var(--abyss-glint), 0 0 15px var(--abyss-edge);
      }
      .abyss-action::after {
        content: ""; position: absolute; inset: 0; border-radius: inherit; pointer-events: none;
        background: linear-gradient(112deg, transparent 41%, var(--abyss-edge) 49%, transparent 57%) 100% 50% / 280% 100% no-repeat;
      }
      .abyss-action:hover::after, .abyss-action:focus-within::after { animation: abyss-tide .78s ease-out }
      .abyss-action:active::after { background: var(--abyss-edge) }
      @keyframes abyss-tide { to { background-position: 0% 50% } }
      @media(prefers-reduced-motion: reduce) {
        .abyss-action, .abyss-action::after { animation: none !important; transition: none }
      }
    `

    const statusStyles = `
      .abyss-status {
        --abyss-glint: var(--dsw-alias-state-business-primary);
        --abyss-edge: color-mix(in srgb, var(--abyss-glint) 32%, transparent);
        display: inline-flex; align-items: center; gap: 3px; min-width: 0; max-width: 148px;
        border-radius: 16px; padding-inline: 2px 8px; height: 26px;
        color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px;
        background: color-mix(in srgb, var(--abyss-glint) 9%, transparent);
        box-shadow: inset 0 0 0 1px var(--abyss-edge);
      }
      .abyss-label { min-width: 0; white-space: nowrap; text-overflow: ellipsis; overflow: hidden }
      .abyss-status:is([data-phase=approval],[data-phase=question],[data-phase=review],[data-phase=error]) {
        color: var(--dsw-alias-label-primary); font-weight: 600;
      }
      .abyss-spirit { color: var(--abyss-glint); animation: abyss-swim 3s ease-in-out infinite alternate }
      .abyss-status[data-phase=running] .abyss-spirit { animation-duration: .69s }
      .abyss-status:is([data-phase=stopped],[data-phase=error]) .abyss-spirit { animation: none; opacity: .6 }
      @keyframes abyss-swim {
        from { transform: translate(1px,2px) rotate(6deg) }
        to { transform: translate(-2px,-2px) rotate(-8deg) }
      }
      @media(max-width: 710px) {
        .abyss-spirit { display: none }
        .abyss-status { gap: 0; padding-inline: 0 5px }
      }
      @media(prefers-reduced-motion: reduce) {
        .abyss-spirit { animation: none !important }
      }
    `

    function NewSession({ wide, children }) {
      return el('div', { className: 'abyss-action', 'data-wide': wide },
        el('style', null, actionStyles), children)
    }

    const pair = (light, dark) => ({ light, dark })
    const palette = {
      '--dsw-alias-bg-base': pair('#eef8ff', '#071426'),
      '--dsw-alias-bg-layer-1': pair('#f8fcff', '#0a1b30'),
      '--dsw-alias-bg-layer-2': pair('#ffffff', '#10253e'),
      '--dsw-alias-bg-layer-3': pair('#e6f5ff', '#163451'),
      '--dsw-alias-bg-overlay': pair('#fafdff', '#0e223a'),
      '--dsw-alias-border-l1': pair('#16497725', '#89d7ff27'),
      '--dsw-alias-border-l2': pair('#16497740', '#82dcff45'),
      '--dsw-alias-label-primary': pair('#08283c', '#e8f6ff'),
      '--dsw-alias-label-secondary': pair('#305777', '#b3cee5'),
      '--dsw-alias-label-tertiary': pair('#506f87', '#91b2ce'),
      '--dsw-alias-interactive-bg-hover': pair('#1389bc16', '#54caff1d'),
      '--dsw-alias-interactive-bg-active': pair('#1389bc28', '#54caff2e'),
      '--dsw-alias-state-business-primary': pair('#066b99', '#66e6ff'),
      '--dsw-alias-button-primary-fill': pair('#075a99', '#76e7fb'),
      '--dsw-alias-button-primary-hover': pair('#044779', '#a1f3ff'),
      '--dsw-specific-input-major': pair('#fcfeff', '#0d223b'),
      '--dsw-specific-sidebar-fill': pair('#e1f2fd', '#061326'),
      '--dsw-specific-sidebar-nav-item-active': pair('#c4e8fc', '#143954'),
      '--dsw-specific-sidebar-glass-fill': pair('#f5fcff99', '#0c21387f'),
      '--dsw-specific-sidebar-glass-hover': pair('#cbeeffa0', '#123954a0'),
      '--dsw-specific-sidebar-tint': pair('#adeefc40', '#0c527433'),
      '--dsw-specific-sidebar-wash-top': pair('#d7f4ff', '#0a2842'),
      '--dsw-specific-sidebar-wash-bottom': pair('#e8f5ff', '#061222'),
    }

    const messages = {
      zh: { companion: '鲸鱼女仆', scene: '深海脉冲，鲸灵游在鲸鱼女仆身旁', idle: '待命', running: '运行中', approval: '待审批', question: '等你回答', review: '待审计划', done: '已完成', stopped: '已中断', error: '出错了' },
      en: { companion: 'Whale maid', scene: 'Abyss Pulse, a whale swimming beside the whale maid', idle: 'Ready', running: 'Working', approval: 'Approval', question: 'Reply needed', review: 'Review plan', done: 'Done', stopped: 'Stopped', error: 'Error' },
    }

    return {
      inject: ['slots', 'theme', 'locale', 'uiSession:sessionStatus', 'uiConversation'],
      apply(ctx) {
        ctx.effect(() => ctx.theme.overrideTokens('@local/dsh-abyss', palette), 'abyss: colors')
        ctx.effect(() => ctx.locale.register('abyss', messages), 'abyss: messages')
        function add(name, id, component, order = 5) {
          ctx.slots.inject(name, () => ctx.slots.register({ name, id, order, locale: 'abyss' }, component))
        }
        add('conversation.hero.frame', 'abyss-ocean', Sea)
        add('conversation.hero.headline', 'abyss-title', HeroTitle)
        add('sidebar.session.action', 'abyss-new', NewSession)
        add('conversation.composer.dock', 'abyss-companion', Dock, -1)
        add('conversation.session.header.utilities', 'abyss-attention', Attention)
      },
    }
  },
})
