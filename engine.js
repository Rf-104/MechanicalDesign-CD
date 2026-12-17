(function (root) {
  'use strict';
  const data = typeof module !== 'undefined' ? require('./data.js') : root.ReducerData;
  const { tasks, motors, bearings, bearingFactors, couplings, teethFactors, materials, keySections, keyLengths } = data;
  const rad = value => value * Math.PI / 180;
  const deg = value => value * 180 / Math.PI;
  const roundUp = (value, step = 1) => Math.ceil((value - 1e-9) / step) * step;
  const defaults = Object.freeze({
    etaC:.99,etaB:.99,etaG:.97,etaDrum:.96, hoursShift:8, motor:'auto',
    ranking:'course', material:'textbook', K:1.5, phi:1, beta0:15, minA:150, stepA:1, initial:'helical', rotation:1,
    teeth:0, module:0, extraWidth:8, grade:8, errorLimit:3,
    pinion:'integral', hand:'right', locate:'auto', shaftPref:'compact', couplingFactor:1.5,
    bearingFactor:1.5, bearingLub:'grease', keyType:'A', capRatio:.85, cover:'flanged',
    boss:6, clearance:10, layout:"teacher", trim:1, collar:15, assemblyGap:30, keyFactor:1.04, boltRound:"up",
    drumBore:0, oilGoal:.5, hubFactor:0, seal:'skeleton', gearChoice:'auto', shaftHigh:'auto', shaftLow:'auto',
  });

  function interp(table, x) {
    const upper = table.findIndex(row => row[0] >= x);
    if (upper === 0) return table[0].slice(1);
    if (upper < 0) return table.at(-1).slice(1);
    const a = table[upper - 1], b = table[upper];
    return a.slice(1).map((value,i) => value + (b[i+1] - value) * (x-a[0])/(b[0]-a[0]));
  }

  function materialValues(type, hardness, midpoint=false) {
    const m = materials[type];
    const t = midpoint ? 0.5 : (hardness-m.hardness[0])/(m.hardness[1]-m.hardness[0]);
    return { name:m.name, hb:hardness, ranges:m, midpoint, H:m.H[0]+(m.H[1]-m.H[0])*t, F:m.F[0]+(m.F[1]-m.F[0])*t };
  }

  function region(beta) {
    const at = Math.atan(Math.tan(rad(20))/Math.cos(beta));
    const bb = Math.asin(Math.sin(beta)*Math.cos(rad(20)));
    return Math.sqrt(2*Math.cos(bb)/(Math.sin(at)*Math.cos(at)));
  }

  function toothFactors(zv) {
    return zv <= 200 ? interp(teethFactors,zv) : interp([[0,2.06,1.97],[1/200,2.12,1.865]],1/zv);
  }

  function motorOrder(a,b) {
    return a.P-b.P || a.H-b.H || Math.abs(a.n-960)-Math.abs(b.n-960);
  }

  function gearCandidates(motor, work, opt) {
    const i0 = motor.n/work.n;
    const T = 9.55e6*work.Pd*opt.etaC/motor.n;
    const K = opt.K, phi = opt.phi, beta0 = rad(opt.beta0), ZE = 189.8;
    // 例 10-1、10-2 分别选定近中值硬度和疲劳极限中值。
    const [mat1,mat2] = opt.material==='textbook'
      ? [materialValues('45',240,true),materialValues('45N',190,true)]
      : [materialValues(opt.material,270),materialValues('45',230)];
    const SH = 1, SF = 1.25;
    const H1 = mat1.H/SH, H2 = mat2.H/SH;
    const H = Math.min((H1+H2)/2,1.23*H2), F1 = mat1.F/SF, F2 = mat2.F/SF;
    // 例10-2 表10-10、式(10-17)。旧版选项仅改变初算，不改变斜齿校核。
    const legacy=opt.initial==='legacy';
    const H0=legacy?Math.min(H1,H2):H, zH0=legacy?2.5:region(beta0), zB0=Math.sqrt(Math.cos(beta0));
    const dMin = Math.cbrt(2*K*T/phi*(i0+1)/i0*(ZE*zH0*zB0/H0)**2);
    const candidates = [];
    const counts = { examined:0, angle:0, velocity:0, contact:0, bending:0, geometry:0, passed:0 };
    const minTeeth = opt.teeth || 20, maxTeeth = opt.teeth || 40;
    const standardModules = opt.module ? [opt.module] : [2,2.5,3,4,5];
    for (let z1=minTeeth; z1<=maxTeeth; z1++) {
      const z2 = Math.round(z1*i0), i = z2/z1;
      const speedError = (i0/i-1)*100;
      for (const mn of standardModules) {
        if (mn*z1 < dMin*Math.cos(beta0)-1e-9) continue;
        const aInit = mn*(z1+z2)/(2*Math.cos(beta0));
        const base = mn*(z1+z2)/2, first = roundUp(Math.max(opt.minA,base/Math.cos(rad(8))),opt.stepA);
        const last = base/Math.cos(rad(20));
        if (first > last+1e-8) counts.angle++;
        for (let a=first; a<=last+1e-8; a+=opt.stepA) {
          counts.examined++;
          const beta = Math.acos(base/a), angle = deg(beta);
          const d1 = mn*z1/Math.cos(beta), d2 = mn*z2/Math.cos(beta);
          const ha = mn, hf = 1.25*mn, da1 = d1+2*ha, da2 = d2+2*ha, df1 = d1-2*hf, df2 = d2-2*hf;
          if (d1+1e-9<dMin) { counts.contact++; continue; }
          const width=phi*d1;
          const b2 = roundUp(width), b1 = b2+opt.extraWidth;
          const v = Math.PI*d1*motor.n/60000, vLimit = {7:15,8:10,9:4}[opt.grade];
          if (Math.abs(speedError)>opt.errorLimit || v>vLimit) { counts.velocity++; continue; }
          const zH = region(beta), zB = Math.sqrt(Math.cos(beta));
          const meshing = 2*K*T/(b2*d1);
          const sigmaH = ZE*zH*zB*Math.sqrt(meshing/d1*(i+1)/i);
          if (sigmaH>H) { counts.contact++; continue; }
          const zv1=z1/Math.cos(beta)**3, zv2=z2/Math.cos(beta)**3;
          const [yF1,yS1] = toothFactors(zv1), [yF2,yS2] = toothFactors(zv2);
          const ratio1=yF1*yS1/F1, ratio2=yF2*yS2/F2;
          const bending=2*K*T/(width*d1*mn);
          const sigmaF1 = bending*yF1*yS1, sigmaF2 = bending*yF2*yS2;
          if (sigmaF1>F1 || sigmaF2>F2) { counts.bending++; continue; }
          const at = Math.atan(Math.tan(rad(20))/Math.cos(beta));
          const db1 = d1*Math.cos(at), db2 = d2*Math.cos(at);
          const transverse = (Math.sqrt(da1**2-db1**2)/2 + Math.sqrt(da2**2-db2**2)/2-a*Math.sin(at))/(Math.PI*mn/Math.cos(beta)*Math.cos(at));
          const overlap = b2*Math.sin(beta)/(Math.PI*mn);
          if (transverse<1 || df1<=0 || !(transverse+overlap>=1)) { counts.geometry++; continue; }
          const Ft = 2*T/d1, Fr = Ft*Math.tan(rad(20))/Math.cos(beta), Fa = Ft*Math.tan(beta);
          candidates.push({
            id:`${motor.id}-${z1}-${z2}-${mn}-${a}`, z1,z2,i,speedError,mn,a,aInit,beta,angle,d1,d2,da1,da2,df1,df2,ha,hf,
            b1,b2,width,ratio1,ratio2,v,vLimit,zH,zB,ZE,sigmaH,sigmaF1,sigmaF2,zv1,zv2,yF1,yF2,yS1,yS2,db1,db2,at,
            transverse,overlap, mat1,mat2,H1,H2,H0,H,F1,F2,SH,SF, T,dMin,mnEstimate:dMin*Math.cos(beta0)/z1,zH0,zB0,
            margin:Math.min(H/sigmaH,F1/sigmaF1,F2/sigmaF2), force:{Ft,Fr,Fa,Fn:Ft/(Math.cos(rad(20))*Math.cos(beta))},
          });
        }
      }
    }
    const byCourse = (a,b) => Math.abs(a.z1-32)-Math.abs(b.z1-32) || a.mn-b.mn
      || Math.abs(a.a-a.aInit)-Math.abs(b.a-b.aInit) || Math.abs(a.speedError)-Math.abs(b.speedError) || a.a-b.a;
    const byCompact = (a,b) => a.a-b.a || (a.b1-b.b1) || Math.abs(a.angle-opt.beta0)-Math.abs(b.angle-opt.beta0);
    const byMargin = (a,b) => b.margin-a.margin || a.a-b.a;
    candidates.sort(({course:byCourse,compact:byCompact,margin:byMargin})[opt.ranking]);
    counts.passed = candidates.length;
    return { candidates, counts };
  }

  function shaftPowers(motor, work, ratio, opt) {
    const n2 = motor.n/ratio;
    return [
      ['电动机轴',motor.n,work.Pd], ['Ⅰ 高速轴',motor.n,work.Pd*opt.etaC],
      ['Ⅱ 低速轴',n2,work.Pd*opt.etaC*opt.etaB*opt.etaG],
      ['Ⅲ 卷筒轴',n2,work.Pd*opt.etaC**2*opt.etaB**2*opt.etaG],
    ].map(([name,n,P]) => ({name,n,P,T:9550*P/n}));
  }

  function keyCheck(name, d, usable, torque, type) {
    const entry = keySections.find(([lo,hi]) => d>lo && d<=hi);
    if (!entry) return {ok:false,name,d,usable,reason:'轴径缺少平键查表记录'};
    const [lo,hi,b,h,t1,t2,Lmin,Lmax] = entry;
    const allowP=100, allowTau=60, T = torque * 1000;
    const needP=4*T/(d*h*allowP), needTau=2*T/(d*b*allowTau);
    const L = keyLengths.find(value => value>=Lmin && value<=Math.min(usable,Lmax) && value-(type==='A'?b:0)>=Math.max(needP,needTau));
    if (!L) return {ok:false,name,d,b,h,usable,reason:'轮毂有效长度内无满足强度的标准键长'};
    const l = type==='A' ? L-b : L;
    return {ok:true,name,d,usable,type,lo,hi,b,h,t1,t2,L,l,needP,needTau,
      pressure:4*T/(d*h*l),shear:2*T/(d*b*l),allowP,allowTau,T};
  }

  function bearingCheck(label, bearing, R, axial, n, lifeRequired, opt) {
    const ratioC=axial/bearing.C0, ratioR=axial/R;
    const [e,yTable]=interp(bearingFactors,ratioC);
    const X=ratioR<=e ? 1 : .56, Y=ratioR<=e ? 0 : yTable;
    const P=opt.bearingFactor*(X*R+Y*axial);
    const P0=Math.max(R,.6*R+.5*axial), s0=bearing.C0/P0;
    const life=1e6/(60*n)*(bearing.C/P)**3;
    const Cneed=P*Math.cbrt(60*n*lifeRequired/1e6), nLimit=bearing[opt.bearingLub];
    const ok = ratioC<=.56 && life>=lifeRequired && s0>=1.5 && n<=nLimit;
    return {label,R,axial,n,ratioC,ratioR,e,X,Y,P,P0,s0,life,Cneed,nLimit,ok};
  }

  function shaftLayouts(isHigh, kinematics, gear, motor, work, opt) {
    const {P,n,T} = kinematics[isHigh ? 1 : 2];
    const Tcoupling = kinematics[isHigh ? 0 : 2].T;
    const dMin = 110*Math.cbrt(P/n), dKey = dMin*opt.keyFactor;
    const layouts = [];
    for (const coupling of couplings) {
      const Tcalc = opt.couplingFactor*Tcoupling;
      if (Tcalc>coupling.T || n>coupling.n) continue;
      for (const bore of coupling.bores) {
        const mate = isHigh ? motor.d : opt.drumBore || bore.d;
        const mateBore = coupling.bores.find(x => x.d===mate);
        if (!mateBore || bore.d<dKey || (isHigh && (bore.d<.8*mate || bore.d>1.2*mate || mateBore.Y<motor.E || coupling.D/2+5>motor.H))) continue;
        for (const bearing of bearings) {
          const sealSizes = opt.seal==='skeleton' ? [60,55,50,45,42,40,38,35,32,30] : [60,55,50,45,40,35,30];
          const dSeal = sealSizes.find(d => d-bore.d>=5 && d-bore.d<=10 && bearing.d-d>0 && bearing.d-d<=5);
          if (!dSeal) continue;
          const integral = isHigh && opt.pinion==='integral';
          const dGear = integral ? gear.df1 : (isHigh ? bearing.da : bearing.d+4);
          const dShoulder = integral ? bearing.da : dGear+6;
          const space = integral ? gear.b1 : Math.max(isHigh ? gear.b1 : gear.b2,roundUp(opt.hubFactor*dGear));
          const hubD = integral ? null : roundUp(1.6*dGear);
          if (integral ? dGear<dShoulder+2 : (isHigh ? gear.df1 : gear.df2)<=hubD+2*gear.mn) continue;
          const key1 = keyCheck('联轴器平键',bore.d,bore.J-4,T,opt.keyType);
          const key2 = integral ? null : keyCheck('齿轮平键',dGear,space-2,T,opt.keyType);
          if (!key1.ok || (key2 && !key2.ok)) continue;
          const ring = key2 ? ((isHigh ? gear.df1 : gear.df2)-dGear)/2-key2.t2 : null;
          if (key2 && ring<2.5*gear.mn) continue;
          const layout = {
            id:`${coupling.id}-${bore.d}-${bearing.id}`,name:isHigh?'高速轴':'低速轴', isHigh,P,n,T,Tcoupling,
            coupling,bore,mate,mateBore,Tcalc,dMin,dKey,dSeal,bearing,integral,dGear,dShoulder,space,hubD,ring,
            keys:key2 ? [key1,key2] : [key1],
          };
          layouts.push(layout);
        }
      }
    }
    return layouts;
  }

  function sizeHousing(gear, hi, lo, opt) {
    const a=gear.a;
    const baseRaw=.025*a+1, base=Math.max(8,roundUp(baseRaw));
    const lidRaw=opt.capRatio*base, lid=Math.max(8,roundUp(lidRaw));
    const flanges=[1.5*base,1.5*lid,2.5*base].map(v=>roundUp(v));
    const ribs=[roundUp(.85*base),roundUp(.85*lid)];
    const floorBolts=[[100,12,4,15,32,22,20],[200,16,4,20,45,25,23],[250,20,4,25,48,30,25],
      [350,24,6,30,60,35,30],[450,30,6,40,85,50,50]];
    const fastener=floorBolts.find(row=>a<=row[0]);
    if (!fastener) return null;
    const [,foot,footCount,footHole,footSpot,footC1,footC2]=fastener;
    const nominal=[6,8,10,12,14,16,20];
    const sideBolt=opt.boltRound==="up" ? (nominal.find(d=>d>=.75*foot) ?? nominal.at(-1)) : nominal.findLast(d=>d<=.75*foot);
    // 表5-1 同时满足箱体螺栓和定位销的两个区间。
    const pins=[4,5,6,8,10,12,14];
    const pinFor=d=>pins.find(p=>p>=.7*d && p<=.8*d);
    const caseBolt=nominal.findLast(d=>d>=.5*foot && d<=.6*foot && pinFor(d));
    if(!caseBolt) return null;
    const hardware={6:[7,13,12,10],8:[9,18,15,12],10:[11,22,18,14],12:[13.5,26,20,16],
      14:[15.5,30,22,18],16:[17.5,33,24,20],20:[22,40,28,24]};
    const [sideHole,sideSpot,C1,C2]=hardware[sideBolt];
    const [caseHole,caseSpot,c1,c2]=hardware[caseBolt];
    const pinD=pinFor(caseBolt);
    const endBolt=[6,8,10,12,16].find(d=>d>=.4*foot && d>=(Math.max(hi.bearing.D,lo.bearing.D)>100?10:8));
    // 表 14-4 单级窥视孔盖，尺寸顺序 l1、b1、l2、b2、l3、b3、δ、R。
    const peeks=[
      [150,90,70,75,55,60,40,4,5,7,4],[250,120,90,105,75,90,60,4,5,7,4],
      [350,180,140,165,125,150,110,4,5,7,8],[450,200,180,180,160,160,140,4,10,11,8],
    ];
    const [, coverL,coverB,holeL,holeB,openingL,openingB,peekThick,peekR,peekHole,peekCount]=peeks.find(row=>a<=row[0]);
    const peek={coverL,coverB,holeL,holeB,openingL,openingB,peekThick,peekR,peekHole,peekCount,bolt:peekHole===7?6:10};
    const endD = s => opt.cover==='flanged'?s.bearing.D+5*endBolt:roundUp(1.25*s.bearing.D+10,5);
    const covers=[endD(hi),endD(lo)], coverGap=a-(covers[0]+covers[1])/2;
    const wallToFace=C1+C2+opt.boss, radial=roundUp(1.2*base), axial=Math.max(opt.clearance,base);
    const seatLength=lid+wallToFace;
    // 嵌入盖暂按外端面齐平，不外加凸缘或调整垫片。
    const projection=opt.cover==='flanged'?endBolt:0, shim=opt.cover==='flanged'?2:0;
    const totalReach=seatLength+shim+projection+opt.assemblyGap;
    const bodyWidth=Math.max(hi.space,lo.space)+2*axial;
    const R1=gear.da1/2, R2=gear.da2/2;
    const length=roundUp(a+R1+R2+2*radial,5);
    const depth=roundUp(gear.v>=1.2?1.5*(gear.ha+gear.hf):Math.max(.7*(gear.ha+gear.hf),10));
    const fillMin=opt.oilGoal*hi.P;
    const segment=(R,h)=>R**2*Math.acos((R-h)/R)-(R-h)*Math.sqrt(2*R*h-h*h);
    const displaced=segment(R2,depth)*gear.b2/1e6;
    // 教学尺寸链采用矩形油池的90%作可用平面，便于给凸台和斜面留出余量。
    const oilPlan=.9*length*bodyWidth;
    const sump=roundUp(Math.max(40,(fillMin+displaced)*1e6/oilPlan-depth),5);
    const oilVolume=oilPlan*(sump+depth)/1e6-displaced;
    const down=R2+sump, up=R2+radial, caseLength=length+2*base;
    const coverSeparate=coverGap>=3;
    const pinL = [25,30,35,40,45,50,55,60,70].find(L=>L>=flanges[0]+flanges[1]+6);
    const liftEye = [roundUp(2*lid),roundUp(2*lid),roundUp(1.8*lid),2*lid];
    const hookB = flanges[0]+flanges[1];
    const liftHook = [hookB,roundUp(.8*hookB),roundUp(.4*hookB),roundUp(.25*hookB),2*base];
    const viscosityTable=[[.5,266],[1,177],[2.5,118],[5,82],[12.5,59],[25,44],[Infinity,32]];
    const viscosity=viscosityTable.find(([limit])=>gear.v<=limit)[1];
    const lubricant=[[68,37.1,44.4],[100,52.4,63],[150,75.9,91.2],[220,108,129],
      [320,151,182],[460,210,252],[680,300,360]];
    const [oilGrade,viscLow,viscHigh]=lubricant.find(([,low,high])=>viscosity>=low&&viscosity<=high)
      || lubricant.find(([,low])=>viscosity<=low) || lubricant.at(-1);
    return {ok:coverSeparate && oilVolume+1e-9>=fillMin,baseRaw,base,lidRaw,lid,flanges,ribs,foot,footCount,footHole,footSpot,
      footC1,footC2,sideBolt,sideHole,sideSpot,C1,C2,caseBolt,caseHole,caseSpot,c1,c2,pinD,endBolt,peek,
      covers,coverGap,totalReach,seatLength,projection,shim,wallToFace,radial,axial,bodyWidth,length,caseLength,coverType:opt.cover,depth,fillMin,
      displaced,oilPlan,sump,oilVolume,down,up,coverSeparate,pinL,liftEye,liftHook,viscosity,oilGrade,viscLow,viscHigh,
      overall:[caseLength+2*footC1,bodyWidth+2*(base+wallToFace),roundUp(up+down+lid+flanges[2],5)],
    };
  }

  function analyzeShaft(s, gear, housing, work, opt) {
    const { bearing } = s;
    const wallGap = (housing.bodyWidth-s.space)/2, inset=opt.bearingLub==='grease'?12:4;
    const teacher=opt.layout==='teacher';
    const l4=wallGap+inset, l6=l4, l3=bearing.B+(teacher?1:-opt.trim), l7=l3;
    const seat=teacher?l3:bearing.B;
    const l1=s.bore.J-2;
    const lx=housing.seatLength-seat-inset;
    const l2=housing.totalReach-seat-inset;
    const sections = s.isHigh ? [
      ['联轴器轴伸',s.bore.d,l1],['密封及过渡段',s.dSeal,l2],['左轴承配合段',bearing.d,l3],
      ['左挡肩 / 套筒段',s.integral?s.dShoulder:bearing.da,l4],['齿轮段',s.dGear,s.space],
      ['右挡肩段',s.dShoulder,l6],['右轴承配合段',bearing.d,l7],
    ] : [
      ['联轴器轴伸',s.bore.d,l1],['密封及过渡段',s.dSeal,l2],
      ['左轴承及套筒段',bearing.d,seat+l4+2],
      ['大齿轮安装段',s.dGear,s.space-2],['定位轴环',s.dShoulder,opt.collar],
      ['右轴承定位肩',bearing.da,l6-opt.collar],['右轴承配合段',bearing.d,l7],
    ];
    let length=0;
    const segments=sections.map(([name,d,L],index) => {
      const x=length;
      length+=L;
      return {index:index+1,name,d,L,x,end:length};
    });
    // 高速轴第③段从内侧定位肩反推支点，外端预留不改变跨距。
    const xA=s.isHigh?segments[2].end-bearing.B/2:segments[3].x-2-l4-bearing.B/2, xB=segments[6].x+bearing.B/2;
    const span=xB-xA, center=(s.isHigh?segments[4].x:segments[3].x-2)+s.space/2-xA;
    const sign=s.isHigh ? 1 : -1;
    // 老师图2轴伸分居两侧。统一装配坐标以高速轴 A→B 为正，各轴局部均从轴伸端 A 向 B。
    const globalSign=sign*(opt.hand==='right'?1:-1)*opt.rotation;
    const axialSign=globalSign*sign;
    const loaded=opt.locate==='auto'?(axialSign>0?'B':'A'):opt.locate;
    const { Ft,Fr,Fa }=gear.force;
    const FH=sign*Ft*opt.rotation, FV=sign*Fr, FA=axialSign*Fa;
    const pitchD=s.isHigh?gear.d1:gear.d2, armV=sign*pitchD/2, M0=FA*armV;
    const BH=FH*center/span, AH=FH-BH, BV=(FV*center-M0)/span, AV=FV-BV;
    const alloy=s.integral && opt.material==='40Cr';
    const strength=alloy?(gear.da1<=100?750:700):650;
    const limits=alloy?[[700,65],[800,75]]:[[600,55],[700,65]];
    const [sigmaAllow]=interp(limits,strength);
    const alpha=.6, T=Math.max(s.T*1000,Ft*pitchD/2);
    function at(position, d, side) {
      const x=position-xA, right=x>center+1e-8 || (Math.abs(x-center)<1e-8 && side==='右');
      const MH=AH*Math.max(x,0)+BH*Math.max(x-span,0)-FH*Math.max(x-center,0);
      const MV=AV*Math.max(x,0)+BV*Math.max(x-span,0)-FV*Math.max(x-center,0)-(right?M0:0);
      const torque=right?0:T;
      const M=Math.hypot(MH,MV), Me=Math.hypot(M,alpha*torque);
      const W=Math.PI*d**3/32;
      const sigma=Me/W, required=Math.cbrt(32*Me/(Math.PI*sigmaAllow));
      return {x,position,side,d,MH,MV,M,Me,torque,W,sigma,required};
    }
    const checks = segments.flatMap(seg=>[
      {...at(seg.x,seg.d,'右'),label:`${seg.index} 段左端`},
      {...at(seg.end,seg.d,'左'),label:`${seg.index} 段右端`},
    ]);
    const sectionC=[{...at(xA+center,s.dGear,'左'),label:'轮齿载荷截面 C−'}, {...at(xA+center,s.dGear,'右'),label:'轮齿载荷截面 C+'}];
    checks.push(...sectionC);
    checks.sort((a,b)=>a.position-b.position);
    // 表14-4下方键槽修正。安装段按有键槽的截面保守计算。
    for(const check of checks){
      const idx=check.label.startsWith('轮')?(s.isHigh?5:4):Number(check.label[0]);
      check.keyed=idx===1 || (!s.integral && idx===(s.isHigh?5:4));
      if(check.keyed) check.required*=opt.keyFactor;
    }
    // 例14-1图14-12的 D：③与④交界，取③侧。复用全轴校核数据。
    const sectionD=checks.find(c=>c.position===segments[2].end && c.side==='左');
    sectionD.label='D（③段右端）';
    const worst=checks.reduce((a,b)=>a.required/a.d>=b.required/b.d?a:b);
    const plot=[at(0,s.bore.d,'右')];
    for (let j=0;j<=12;j++) plot.push(at(xA+center*j/12,s.dGear,'左'));
    for (let j=0;j<=12;j++) plot.push(at(xA+center+(span-center)*j/12,s.dGear,'右'));
    plot.push(at(length,bearing.d,'左'));
    const bearingChecks=[
      bearingCheck('A',bearing,Math.hypot(AH,AV),loaded==='A'? Fa:0,s.n,work.life,opt),
      bearingCheck('B',bearing,Math.hypot(BH,BV),loaded==='B'? Fa:0,s.n,work.life,opt),
    ];
    const sealSpeed=Math.PI*s.dSeal*s.n/60000;
    const dn=bearing.d*s.n;
    return {...s,loaded,strength,limits,seat,lx,length,segments,xA,xB,span,center,load:{FH,FV,FA,globalFA:globalSign*Fa,M0,pitchD,armV},
      reactions:{AH,BH,AV,BV},alpha,sigmaAllow,sectionC,sectionD,checks,worst,plot,bearingChecks,wallGap,inset,T,sealSpeed,dn,
      ok:lx>=0 && segments.every(seg=>seg.L>0) && worst.required<=worst.d && bearingChecks.every(check=>check.ok) && sealSpeed<=(opt.seal==='felt'?4:10)};
  }

  function packages(gear, kinetic, motor, work, opt) {
    const high=shaftLayouts(true,kinetic,gear,motor,work,opt);
    const low=shaftLayouts(false,kinetic,gear,motor,work,opt);
    const result=[];
    for (const hi of high) {
      for (const lo of low) {
        if(lo.bearing.d-hi.bearing.d<5) continue;
        const housing=sizeHousing(gear,hi,lo,opt);
        if (!housing?.ok) continue;
        const h=analyzeShaft(hi,gear,housing,work,opt), l=analyzeShaft(lo,gear,housing,work,opt);
        if (h.ok && l.ok) result.push({shafts:[h,l],housing});
      }
    }
    const bearingScore = p => Math.min(...p.shafts.flatMap(s=>s.bearingChecks.map(c=>c.life)));
    result.sort((a,b) => {
      const exceptions=p=>p.shafts.filter(s=>s.bearing.d-s.dSeal>3).length;
      if(exceptions(a)!==exceptions(b)) return exceptions(a)-exceptions(b);
      const size=p=>p.shafts.reduce((sum,s)=>sum+s.bearing.d+s.bore.d,0);
      return opt.shaftPref==='life' ? bearingScore(b)-bearingScore(a) || size(a)-size(b) : size(a)-size(b);
    });
    return result;
  }

  function design(task, overrides = {}) {
    const options={...defaults,...overrides};
    if(options.layout==='ppt'){
      options.collar=overrides.collar??6;
      options.assemblyGap=overrides.assemblyGap??25;
    }
    const {F,D,V}=task;
    const eta=options.etaC**2*options.etaB**3*options.etaG*options.etaDrum;
    const work={F,D,V,eta,P:F*V/1000,n:60000*V/(Math.PI*D),life:10*300*2*options.hoursShift,T:F*D/2000};
    work.Pd=work.P/eta;
    if (![F,D,V,eta,work.Pd].every(x=>Number.isFinite(x)&&x>0)) return {work,options,error:'请填写正数且有效的工况参数。'};
    const motorRows=motors.map(m=>({...m,i0:m.n/work.n,ok:m.P>=work.Pd && m.n/work.n>=3 && m.n/work.n<=6})).sort(motorOrder);
    const available=motorRows.filter(m=>m.ok);
    const testing=options.motor==='auto' ? available : available.filter(m=>m.id===options.motor);
    const partial={work,options,motorRows};
    if (!testing.length) return {...partial,error:'当前电机选项无解。需要同时满足额定功率及课件推荐传动比 3～6。'};
    let fallback;
    for (const motor of testing) {
      // 课件第 17 页：选定电机即可列出初算表，无需预先确定齿数。
      const preliminary=shaftPowers(motor,work,motor.i0,options);
      const {candidates,counts}=gearCandidates(motor,work,options);
      fallback??={...partial,motor,preliminary,candidates,counts};
      const trial=options.gearChoice==='auto'?candidates:candidates.filter(g=>g.id===options.gearChoice);
      let firstGear;
      for (const gear of trial) {
        const kinematics=shaftPowers(motor,work,gear.i,options);
        const actualV=Math.PI*D*kinematics[3].n/60000;
        const choices=packages(gear,kinematics,motor,work,options);
        firstGear??={gear,kinematics,actualV,choices};
        const chosen=choices.find(p=>(options.shaftHigh==='auto'||p.shafts[0].id===options.shaftHigh) &&
          (options.shaftLow==='auto'||p.shafts[1].id===options.shaftLow));
        if (!chosen) continue;
        const {housing,shafts}=chosen;
        return {...partial,motor,preliminary,gear,kinematics,actualV,shafts,housing,candidates,counts,choices,
          gearBody:gear.da2>=160 && gear.da2<=500?'腹板式':gear.da2<160?'实心式':'轮体结构按装配图确定'};
      }
      if (firstGear && !fallback.gear) fallback={...fallback,motor,preliminary,candidates,counts,...firstGear};
    }
    return {...fallback,error:fallback.gear
      ? '齿轮已算出。当前轴系、联轴器或端盖组合无满足条件的方案，可切换齿轮方案、轴系选型或端盖型式。'
      : '当前齿轮约束下无可用方案，可改用自动齿数/模数、调整中心距步长或切换电机。'};
  }

  const api={tasks,design,defaults,data};
  if (typeof module!=='undefined') module.exports=api;
  else root.Reducer=api;
})(globalThis);
