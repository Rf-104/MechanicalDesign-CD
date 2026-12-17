(function () {
  'use strict';
  const teal='#236858', gray='#59706c', ink='#223630', line='#d1dfd8';

  function canvasSetup(canvas) {
    const {width,height}=canvas.getBoundingClientRect();
    const scale=Math.min(2,window.devicePixelRatio||1);
    canvas.width=Math.max(1,Math.round(width*scale));
    canvas.height=Math.max(1,Math.round(height*scale));
    const c=canvas.getContext('2d');
    c.scale(scale,scale);
    c.lineWidth=1;
    c.font='12px system-ui';
    return {c,w:width,h:height};
  }

  function drawLine(c,x,y,x2,y2,color,width=1) {
    c.strokeStyle=color; c.lineWidth=width; c.beginPath(); c.moveTo(x,y); c.lineTo(x2,y2); c.stroke();
  }

  function text(c,value,x,y,color=ink,align='left') {
    c.fillStyle=color; c.textAlign=align; c.fillText(value,x,y);
  }

  function arrow(c,x,y,x2,y2,color) {
    drawLine(c,x,y,x2,y2,color,1.25);
    const angle=Math.atan2(y2-y,x2-x);
    for (const offset of [-.54,.54]) drawLine(c,x2,y2,x2-7*Math.cos(angle+offset),y2-7*Math.sin(angle+offset),color,1.25);
  }

  function circle(c,x,y,r) {
    c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.stroke();
  }

  function gearOutline(c,x,y,r,teeth,fade) {
    c.strokeStyle=fade; c.lineWidth=1.2;
    c.beginPath();
    for (let i=0;i<teeth*4;i++) {
      const angle=i/(teeth*4)*Math.PI*2;
      const radius=(i%4===1||i%4===2) ? r : r*.91;
      const x1=x+radius*Math.cos(angle), y1=y+radius*Math.sin(angle);
      if (!i) c.moveTo(x1,y1); else c.lineTo(x1,y1);
    }
    c.closePath(); c.stroke();
    c.strokeStyle='rgba(198,233,218,.39)'; circle(c,x,y,r*.73); circle(c,x,y,r*.22);
    c.setLineDash([4,5]); circle(c,x,y,r*.96); c.setLineDash([]);
  }

  function hero(canvas,result) {
    const {c,w,h}=canvasSetup(canvas);
    const a='#b5e4d0';
    for (let x=0;x<=w;x+=19) drawLine(c,x,0,x,h,'rgba(217,242,230,.10)');
    for (let y=5;y<h;y+=19) drawLine(c,0,y,w,y,'rgba(217,242,230,.10)');
    const large=Math.min(w*.28,h*.33), small=Math.min(w*.16,large*(result.gear ? Math.max(.47,result.gear.d1/result.gear.d2):.5));
    const x=w*.60,y=h*.45,x1=x-large-small+3;
    gearOutline(c,x,y,large,26,a);
    gearOutline(c,x1,y,small,14,a);
    c.setLineDash([8,5,2,5]); drawLine(c,0,y,w,y,'rgba(210,239,225,.55)'); c.setLineDash([]);
    const dimY=Math.min(h-23,y+large+19);
    for (const x2 of [x1,x]) drawLine(c,x2,y+5,x2,dimY+5,'rgba(210,239,225,.47)');
    arrow(c,x1+4,dimY,x-4,dimY,a);
    arrow(c,x-4,dimY,x1+4,dimY,a);
    c.font='11px ui-monospace, monospace';
    if (result.gear && w>180) text(c,`a = ${result.gear.a} mm`,(x+x1)/2,dimY+15,a,'center');
  }

  function drive(canvas) {
    const {c,w,h}=canvasSetup(canvas);
    const nodes=['电动机','输入联轴器','单级斜齿轮减速器','输出联轴器','运输机卷筒'];
    const y=h*.52, width=Math.min(135,(w-64)/5.7), distance=(w-width-28)/4;
    const x0=width/2+14;
    for (const [i,node] of nodes.entries()) {
      const x=x0+i*distance;
      c.fillStyle=i===2?'#dceee4':'#f2f7f3'; c.fillRect(x-width/2,y-21,width,42);
      c.strokeStyle=i===2?teal:line; c.strokeRect(x-width/2,y-21,width,42);
      c.font=w<550?'10px system-ui':'13px system-ui';
      const labels=w<550?['电机','联轴器','减速器','联轴器','卷筒']:nodes;
      text(c,labels[i],x,y+4,ink,'center');
      if (i<4) arrow(c,x+width/2+3,y,x+distance-width/2-4,y,teal);
    }
    c.font='11px system-ui';
    text(c,'功率流向',14,y-38,gray);
    text(c,'轴 0',x0,y+43,gray,'center');
    if(w>310) text(c,'轴 Ⅰ → 轴 Ⅱ',x0+2*distance,y+43,gray,'center');
    text(c,'轴 Ⅲ',x0+4*distance,y+43,gray,'center');
  }

  function shaft(canvas,s) {
    const {c,w,h}=canvasSetup(canvas);
    const left=26,right=w-25,y=h*.50,x=p=>left+p/s.length*(right-left);
    c.setLineDash([8,4,2,4]); drawLine(c,8,y,w-8,y,gray); c.setLineDash([]);
    const scale=Math.min(h*.67/Math.max(...s.segments.map(z=>z.d)),1.35);
    for (const seg of s.segments) {
      const height=scale*seg.d;
      c.globalAlpha=.84;
      c.fillStyle=seg.index===(s.isHigh?5:4)?'#bce0cd':([3,7].includes(seg.index)?'#e3eee6':'#f2f6f3');
      c.fillRect(x(seg.x),y-height/2,x(seg.end)-x(seg.x),height);
      c.strokeStyle=teal; c.strokeRect(x(seg.x),y-height/2,x(seg.end)-x(seg.x),height);
      c.globalAlpha=1;
      text(c,String(seg.index),x((seg.x+seg.end)/2),y+4,ink,'center');
    }
    for (const [p,label] of [[s.xA,'A'],[s.xB,'B']]) {
      const sx=x(p);
      arrow(c,sx,h-9,sx,y+28,gray);
      text(c,label,sx+5,h-4,gray);
    }
    const xd=x(s.sectionD.position);
    drawLine(c,xd,17,xd,y-6,'#9b541c',1.5);
    text(c,'D',xd,13,'#9b541c','center');
    text(c,'轴伸端',left,13,gray);
  }

  function forces(canvas,s) {
    const {c,w,h}=canvasSetup(canvas);
    const a=75,b=w-36,mid=a+(b-a)*s.center/s.span;
    const planes=[
      ['H 面',s.reactions.AH,s.load.FH,s.reactions.BH,teal],
      ['V 面',s.reactions.AV,s.load.FV,s.reactions.BV,'#317890'],
    ];
    for (const [index,[plane,A,F,B,color]] of planes.entries()) {
      const y=(index+.5)*h/2;
      text(c,plane,5,y+4,gray);
      drawLine(c,a,y,b,y,line,1.5);
      for (const [x,load,label] of [[a,A,'A'],[mid,-F,'C'],[b,B,'B']]) {
        if (Math.abs(load)>1e-8) {
          const d=Math.sign(load);
          arrow(c,x,y+23*d,x,y-7*d,color);
        }
        text(c,label,x+8,y+4,gray);
      }
    }
  }

  function beam(canvas,s) {
    const {c,w,h}=canvasSetup(canvas), left=w<500?42:53, right=w-25, span=s.span;
    const x=p=>left+(p+s.xA)/s.length*(right-left), xC=x(s.center);
    const rows=[
      ['水平弯矩 Mᴴ', 'MH', '#2d7165'], ['垂直弯矩 Mⱽ', 'MV', '#317890'],
      ['合成弯矩 M', 'M', teal], ['扭矩 T', 'torque', '#875889'], ['当量弯矩 Mₑ', 'Me', '#9b541c'],
    ];
    const chartHeight=(h-40)/rows.length;
    for (const [i,[label,key,color]] of rows.entries()) {
      const y=i*chartHeight+chartHeight*.60+12;
      const max=Math.max(1,...s.plot.map(p=>Math.abs(p[key])));
      const Y=value=>y-value/max*chartHeight*.27;
      drawLine(c,left,y,right,y,line);
      c.setLineDash([3,4]); drawLine(c,xC,y-chartHeight*.32,xC,y+chartHeight*.30,line); c.setLineDash([]);
      text(c,label,left,i*chartHeight+15,gray);
      c.beginPath(); c.moveTo(left,y);
      for (const p of s.plot) c.lineTo(x(p.x),Y(p[key]));
      c.lineTo(right,y); c.closePath();
      c.fillStyle=color+'22'; c.fill(); c.lineWidth=1.6; c.strokeStyle=color; c.stroke();
      text(c,`${(max/1000).toFixed(2)} N·m`,right,i*chartHeight+15,color,'right');
    }
    const xd=x(s.sectionD.x);
    c.setLineDash([3,4]); drawLine(c,xd,17,xd,h-26,'#9b541c'); c.setLineDash([]);
    text(c,'D',xd,13,'#9b541c','center');
    text(c,'A',x(0),h-7,gray,'center');
    text(c,`C  ${s.center.toFixed(1)} mm`,xC,h-7,gray,'center');
    text(c,`B  ${span.toFixed(1)} mm`,x(span),h-7,gray,'right');
  }

  window.renderReducerDiagrams=function (result) {
    document.querySelectorAll('canvas[data-plot]').forEach(el=>{
      const plot=el.dataset.plot;
      if (plot==='hero') hero(el,result);
      if (plot==='drive') drive(el);
      if (plot==='teethForces' && result.gear) {
        const {c,w,h}=canvasSetup(el);
        for (const [i,sign] of [[0,1],[1,-1]]) {
          const x=w*(i===0?.25:.75), y=h*.5;
          arrow(c,x,y,x,y+30*sign,teal);
          arrow(c,x,y,x+36*sign*result.options.rotation*(result.options.hand==='right'?1:-1),y,'#875889');
          text(c,'Fr',x+8,y+30*sign,ink);
          text(c,'Fa',x+36*sign*result.options.rotation*(result.options.hand==='right'?1:-1),y-7,ink,'center');
          text(c,(i===0)===(result.options.rotation===1)?'⊙ Ft':'⊗ Ft',x,y+5,ink,'center');
          text(c,i===0?'主动小齿轮':'从动大齿轮',x,h-8,ink,'center');
        }
      }
      if (plot==='shaft'||plot==='beam'||plot==='forces') {
        const s=result.shafts?.[Number(el.dataset.shaft)];
        if (s) ({shaft,beam,forces}[plot])(el,s);
      }
    });
  };
})();
