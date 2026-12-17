const test = require('node:test');
const assert = require('node:assert/strict');
const { tasks, design } = require('./engine.js');
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, `${a} != ${b}`);

test('题库准确录入第 10、41、42 号', () => {
  assert.equal(tasks.length, 42);
  assert.deepEqual(tasks[9], { F: 1600, D: 210, V: 2 });
  assert.deepEqual(tasks[40], { F: 1600, D: 230, V: 2.5 });
  assert.deepEqual(tasks[41], { F: 1650, D: 250, V: 2.6 });
});

test('全部题目有默认方案，动力、几何和力平衡一致', () => {
  for (const [index, task] of tasks.entries()) {
    const r = design(task, {});
    assert.ok(r.gear && r.shafts?.every(shaft => shaft.ok) && r.housing?.ok, `题号 ${index + 1}`);
    near(r.work.P, task.F * task.V / 1000);
    near(r.kinematics.at(-1).P * r.options.etaB * r.options.etaDrum, r.work.P);
    near(r.gear.d1 + r.gear.d2, 2 * r.gear.a);
    near(r.gear.force.Ft * r.gear.d1 / 2, r.kinematics[1].T * 1000);
    for (const s of r.shafts) {
      near(s.reactions.AH + s.reactions.BH, s.load.FH);
      near(s.reactions.AV + s.reactions.BV, s.load.FV);
      near(s.reactions.BV * s.span, s.load.FV * s.center - s.load.M0);
      assert.equal(s.segments.length, 7);
      assert.ok(s.segments.every(segment => segment.L > 0));
      assert.ok(s.bearingChecks.every(check => check.life >= 48000));
      assert.ok(s.keys.every(key => key.ok));
    }
  }
});

test('指定不可用电机需明确报错，修改齿轮策略可重新计算', () => {
  const r = design(tasks[9], {});
  assert.ok(design(tasks[9], {motor: 'invalid'}).error);
  const alternate = design(tasks[9], { ranking: 'compact', phi: 0.8, cover: 'embedded' });
  assert.ok(alternate.gear);
  assert.equal(alternate.options.phi, 0.8);
  assert.equal(alternate.housing.coverType, 'embedded');
});

test('验算第 10 号基准数据，且可锁定已查验的齿轮与轴系', () => {
  const r = design(tasks[9]);
  near(r.work.P, 3.2);
  near(r.work.n, 181.89136353359467);
  near(r.work.T, 168);
  assert.equal(r.motor.id, 'Y132M1-6');
  assert.deepEqual([r.gear.z1, r.gear.z2, r.gear.mn, r.gear.a], [32,169,2,208]);
  assert.deepEqual([r.housing.sideBolt,r.housing.caseBolt,r.housing.peek.openingL], [16,10,90]);
  const fixed = design(tasks[9], {motor:r.motor.id,gearChoice:r.gear.id,shaftHigh:r.shafts[0].id,shaftLow:r.shafts[1].id});
  assert.deepEqual(fixed.shafts.map(s=>s.id),r.shafts.map(s=>s.id));
});

test('润滑方式、低速轴定位和全轴载荷图联动', () => {
  for (const task of tasks) {
    for (const [bearingLub, expected] of [['grease',12],['oil',4]]) {
      const r=design(task,{bearingLub});
      for (const s of r.shafts) {
        assert.equal(s.inset,expected);
        near(s.span,s.bearing.B+2*(s.wallGap+expected)+s.space);
        near(s.plot[0].position,0);
        near(s.plot.at(-1).position,s.length);
        assert.ok(s.plot[0].torque>0 && s.plot.at(-1).torque===0);
      }
      const low=r.shafts[1];
      near(low.segments[3].L,r.gear.b2-2);
      near(low.segments[4].L,15);
      near(low.segments[4].d-low.segments[3].d,6);
      near(low.xA+low.center,low.segments[3].x-2+r.gear.b2/2);
    }
  }
});

test('第 10 号表 5-1 预计算及两轴的七段长度',()=>{
  const {housing:h,shafts:[hi,lo]}=design(tasks[9]);
  assert.deepEqual([h.wallToFace,h.seatLength,h.bodyWidth],[50,58,95]);
  assert.deepEqual(hi.segments.map(x=>x.L),[58,67,19,22,75,22,19]);
  assert.deepEqual(lo.segments.map(x=>x.L),[82,65,49,65,15,11,21]);
  assert.deepEqual([hi.span,lo.span,hi.length,lo.length],[137,139,282,308]);
  assert.deepEqual([h.sideBolt,h.C1,h.C2,h.totalReach],[16,24,20,98]);
  const down=design(tasks[9],{boltRound:'down'});
  assert.deepEqual([down.housing.sideBolt,down.housing.seatLength],[14,54]);
  assert.deepEqual(down.shafts.map(s=>s.length),[278,304]);
});

test('42 题轴承座外伸影响密封段，缩短配合段不改变支点跨度',()=>{
  for (const task of tasks) {
    const base=design(task);
    const alt=design(task,{boss:8,layout:'ppt',assemblyGap:30,trim:2});
    for (const [i,s] of alt.shafts.entries()) {
      const prev=base.shafts[i];
      near(s.lx,alt.housing.seatLength-s.bearing.B-s.inset);
      near(s.segments[1].L,prev.segments[1].L+3);
      near(s.span,prev.span);
      near(s.center,s.span/2);
      near(s.segments[6].L,s.bearing.B-2);
      near(s.xB,s.segments[6].x+s.bearing.B/2);
    }
  }
});

test('例 10-1 中值选材与例 10-2 斜齿轮许用应力，保留原两组插值方案',()=>{
  for(const task of tasks){
    const g=design(task).gear;
    assert.deepEqual([g.mat1.name,g.mat1.hb,g.mat1.H,g.mat1.F],['45钢调质',240,585,445]);
    assert.deepEqual([g.mat2.name,g.mat2.hb,g.mat2.H,g.mat2.F],['45钢正火',190,375,310]);
    assert.deepEqual([g.zH0,g.H0],[2.4247345989698283,461.25]);
    assert.ok(g.d1>=g.dMin);
    assert.deepEqual([g.H1,g.H2,g.H,g.F1,g.F2],[585,375,461.25,356,248]);
    assert.ok(g.sigmaH<=g.H && g.sigmaF1<=g.F1 && g.sigmaF2<=g.F2);
    for(const [material,H,F1] of [['45',591.685393258427,373.9325842696629],['40Cr',651.3833251913369,484.8695652173913]]){
      const old=design(task,{material}).gear;
      assert.deepEqual([old.mat1.hb,old.mat2.hb,old.mat2.name],[270,230,'45钢调质']);
      near(old.H0,H);
      near(old.zH0,g.zH0);
      near(old.H,H);
      near(old.F1,F1);
      near(old.F2,348.76404494382024);
    }
  }
  near(design(tasks[9]).gear.dMin,49.612183959991775);
  near(design(tasks[9],{initial:'legacy'}).gear.dMin,58.12669350045169);
});

test('老师图 1 和图 2 · 两轴相反伸出，正反输入、旋向及手动分配',()=>{
  for(const [rotation,hand,loaded] of [[1,'right','B'],[-1,'right','A'],[1,'left','A'],[-1,'left','B']]){
    const r=design(tasks[9],{rotation,hand});
    const [hi,lo]=r.shafts;
    near(hi.load.globalFA,-lo.load.globalFA);
    for(const s of r.shafts){
      assert.equal(s.loaded,loaded);
      near(s.xA+s.center,s.segments[s.isHigh?4:3].x+s.space/2-(s.isHigh?0:2));
      for(const c of s.bearingChecks){
        near(c.axial,c.label===loaded?r.gear.force.Fa:0);
        near(c.R,Math.hypot(s.reactions[c.label+'H'],s.reactions[c.label+'V']));
      }
    }
  }
  assert.ok(design(tasks[9],{locate:'A'}).shafts.every(s=>s.loaded==='A'));
});

test('42 题 · 例 10-2、图示轴段、表 14-4、表 5-1 联合约束',()=>{
  for(const task of tasks){
    const {gear:g,housing:h,shafts:[a,b],options:o}=design(task);
    assert.equal(o.stepA,1);
    assert.ok(g.mn>=g.mnEstimate);
    near(g.sigmaF2,2*o.K*g.T*g.yF2*g.yS2/(o.phi*g.d1**2*g.mn));
    assert.ok(g.ratio2>g.ratio1);
    assert.ok(h.pinD>=.7*h.caseBolt && h.pinD<=.8*h.caseBolt);
    assert.ok(h.caseBolt>=.5*h.foot && h.caseBolt<=.6*h.foot);
    assert.ok(b.bearing.d-a.bearing.d>=5);
    near(h.totalReach,h.lid+h.C1+h.C2+6+2+h.endBolt+30);
    for(const s of [a,b]){
      near(s.segments[1].L+s.bearing.B+1+12,h.totalReach);
      near(s.segments[6].L,s.bearing.B+1);
      near(s.strength,650);
      near(s.sigmaAllow,60);
      near(s.xB-s.xA,s.bearing.B+h.bodyWidth+24);
      assert.ok(s.checks.every(c=>c.required<=c.d));
    }
    near(b.segments[2].L,b.bearing.B+1+12+h.axial+(g.b1-g.b2)/2+2);
  }
  const r=design(tasks[9],{stepA:5,material:'40Cr'});
  near(r.gear.a,210);
  near(r.shafts[0].sigmaAllow,70);
});

test('课件第 17 页用理论传动比初算，齿数确定后按实际速比校核',()=>{
  for(const task of tasks){
    const r=design(task);
    for(const j of [2,3]){
      const before=r.preliminary[j], after=r.kinematics[j];
      near(before.n,r.motor.n/r.motor.i0);
      near(before.n,r.work.n);
      near(before.T,9550*before.P/r.work.n);
      near(after.n,r.motor.n*r.gear.z1/r.gear.z2);
      near(after.P,before.P);
      near(after.T,9550*after.P/after.n);
    }
    near(r.shafts[1].n,r.kinematics[2].n);
    near(r.actualV,Math.PI*task.D*r.kinematics[3].n/60000);
    near(r.gear.speedError,(r.actualV/task.V-1)*100);
  }
  const r=design(tasks[9]);
  near(r.preliminary[2].n,181.89136353359467);
  near(r.kinematics[2].n,181.77514792899407);
  const noGear=design(tasks[9],{gearChoice:'invalid',motor:r.motor.id});
  assert.ok(noGear.error && !noGear.gear);
  assert.deepEqual(noGear.preliminary,r.preliminary);
});

test('例 14-1 D 截面按③段轴肩小径及实际轴承中心计算',()=>{
  for(const task of tasks){
    for(const options of [{},{layout:'ppt',rotation:-1}]){
      for(const s of design(task,options).shafts){
        const d=s.sectionD;
        assert.ok(s.checks.includes(d));
        near(d.d,s.bearing.d);
        const allowance=options.layout==='ppt'?0:1;
        near(d.x,s.isHigh?s.bearing.B/2:s.segments[2].L-allowance-s.bearing.B/2);
        near(d.position,s.segments[3].x);
        near(d.x,s.bearing.B/2+(s.isHigh?0:s.wallGap+s.inset+2));
        near(d.MH,s.reactions.AH*d.x);
        near(d.MV,s.reactions.AV*d.x);
        near(d.Me,Math.hypot(d.MH,d.MV,.6*s.T));
        near(d.sigma,32*d.Me/(Math.PI*d.d**3));
        assert.ok(d.sigma<=s.sigmaAllow);
      }
    }
  }
});

test('两轴 C 两侧与 D 的弯矩、扭矩及当量弯矩符合受力简图', () => {
  for (const task of tasks) for (const rotation of [1,-1]) {
    const r=design(task,{rotation});
    for (const s of r.shafts) {
      const [left,right]=s.sectionC, D=s.sectionD;
      const {AV,BV,AH}=s.reactions;
      near(left.MV,AV*s.center);
      near(right.MV,BV*(s.span-s.center));
      near(left.MV-right.MV,s.load.M0);
      near(left.MH,AH*s.center);
      near(right.MH,left.MH);

      assert.equal(left.label,'轮齿载荷截面 C');
      assert.equal(right.label,'轮齿载荷截面 C′');
      near(D.MV,AV*D.x);
      near(D.MH,AH*D.x);
      near(s.T,Math.max(9.55e6*s.P/s.n,r.gear.force.Ft*s.load.pitchD/2));
      near(left.torque,s.T);
      near(D.torque,s.T);
      near(right.torque,0);
      for (const p of [left,right,D]) {
        assert.ok(s.checks.includes(p));
        near(p.Me,Math.hypot(p.MV,p.MH,s.alpha*p.torque));
        near(p.sigma,32*p.Me/(Math.PI*p.d**3));
      }
    }
  }
});
