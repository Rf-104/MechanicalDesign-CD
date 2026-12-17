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

  function symbol(c,base,sub,x,y,color) {
    c.save();
    c.font='italic 15px serif';
    const width=c.measureText(base).width;
    c.font='11px serif';
    const start=x-(width+c.measureText(sub).width)/2;
    text(c,sub,start+width,y+3,color);
    c.font='italic 15px serif';
    text(c,base,start,y,color);
    c.restore();
  }

  function forces(canvas,s) {
    const {c,w,h}=canvasSetup(canvas);
    const a=54,b=w-30,mid=a+(b-a)*s.center/s.span;
    const planes=[
      ['V',s.reactions.AV,s.load.FV,s.reactions.BV,'#317890'],
      ['H',s.reactions.AH,s.load.FH,s.reactions.BH,teal],
    ];
    for (const [index,[plane,A,F,B,color]] of planes.entries()) {
      const y=(index+.5)*h/2;
      text(c,plane+' 面',4,y+4,gray);
      drawLine(c,a-12,y,b+12,y,ink,1.5);
      const dX=a+(b-a)*s.sectionD.x/s.span;
      drawLine(c,dX,y-5,dX,y+5,'#9b541c',2);
      text(c,'D',dX+3,y+16,'#9b541c');
      for (const [x,load,label] of [[a,A,'A'],[mid,-F,'C'],[b,B,'B']]) {
        const d=Math.sign(load)||1;
        if (Math.abs(load)>1e-8) arrow(c,x,y+29*d,x,y,color);
        text(c,label,x-11,y-5,ink);
        symbol(c,'F',label==='C'?(index?'t':'r'):label+plane,x,y+41*d+4,color);
      }
      if (!index && s.load.M0) {
        const axial=Math.sign(s.load.FA);
        const offset=Math.min(57,(b-a)*.32);
        const contact=y+Math.sign(s.load.armV)*23;
        drawLine(c,mid,y,mid,contact,'#875889');
        arrow(c,mid,contact,mid+axial*offset,contact,'#875889');
        symbol(c,'F','a',mid+axial*offset,contact-6,'#875889');
      }
    }
  }

  const curves={
    MV:['垂直弯矩','#317890'], MH:['水平弯矩','#2d7165'], M:['合成弯矩',teal],
    torque:['扭矩','#875889'], Me:['当量弯矩','#9b541c'],
  };
  function beam(canvas,s,key) {
    const {c,w,h}=canvasSetup(canvas), left=24, right=w-15;
    const [label,color]=curves[key];
    const values=s.plot.map(p=>p[key]);
    const min=Math.min(0,...values), max=Math.max(0,...values);
    const x=pos=>left+pos/s.length*(right-left);
    const y=v=>h-30-(v-min)/(max-min||1)*(h-70);
    text(c,label,left,15,ink);
    symbol(c,key==='torque'?'T':'M',key==='torque'?'':key.slice(1),left+c.measureText(label).width+18,15,color);
    text(c,'峰值 '+Math.max(-min,max).toFixed(2)+' N·mm',right,15,color,'right');
    drawLine(c,left,y(0),right,y(0),gray);
    text(c,'0',left-5,y(0)+4,gray,'right');
    for (const [name,pos] of [['A',s.xA],['D',s.sectionD.position],['C',s.xA+s.center],['B',s.xB]]) {
      const shade=name==='D'?'#9b541c':gray;
      if(name==='D'||name==='C') c.setLineDash([3,4]);
      drawLine(c,x(pos),36,x(pos),h-25,name==='D'?shade:line);
      c.setLineDash([]);
      text(c,name==='C'?'C   C′':name,x(pos),name==='D'?31:h-7,shade,'center');
    }
    c.beginPath(); c.moveTo(left,y(0));
    for(const p of s.plot) c.lineTo(x(p.position),y(p[key]));
    c.lineTo(right,y(0)); c.closePath();
    c.fillStyle=color+'22'; c.fill(); c.lineWidth=1.8; c.strokeStyle=color; c.stroke();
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
      if (plot==='shaft'||Object.hasOwn(curves,plot)||plot==='forces') {
        const s=result.shafts?.[Number(el.dataset.shaft)];
        if (s) ({shaft,forces}[plot]||beam)(el,s,plot);
      }
    });
  };
})();
