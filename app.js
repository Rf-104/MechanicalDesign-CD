(function () {
  'use strict';

  const { tasks, defaults, design }=window.Reducer;
  const chapters=[
    ['brief','设计任务'],['scheme','传动系统方案'],['power','电动机与运动动力参数'],
    ['gears','齿轮设计与轮齿受力'],['shafts','高速轴与低速轴'],['bearings','滚动轴承寿命'],
    ['keys','普通平键选择及校核'],['housing','减速器箱体及附件'],['review','设计小结'],['sources','参考文献'],
  ];
  const num = (value,digits=2) => Number.isFinite(value) ? Number(value.toFixed(digits)).toString().replace(/^-/,'−') : '—';
  const report=document.getElementById('report');
  const taskSelect=document.getElementById('task');
  let taskNo=10, custom={...tasks[9]}, options={...defaults}, current;
  const n=num;
  const dims=(...values)=>values.map(value=>n(value)).join(' × ');
  const ok=(condition,yes='通过',no='需调整')=>`<span class="badge${condition?'':' warn'}">${condition?yes:no}</span>`;
  const table=(headers,rows,active=-1)=>`<div class="table-wrap"><table><thead><tr>${headers.map(h=>`<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map((row,i)=>`<tr${i===active?' class="selected"':''}>${row.map(cell=>`<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const eq=rows=>`<div class="equations">${rows.map(([label,formula])=>`<div class="eq"><b>${label}</b><div class="math-work">${courseFormula(formula)}</div></div>`).join('')}</div>`;
  const heading=(index,body,source='')=>`<section class="chapter" id="${chapters[index][0]}"><header class="chapter-header"><span class="number">${index+1<9?String(index+1).padStart(2,'0'):''}</span><h2>${chapters[index][1]}</h2></header>${source?`<p class="source">${source}</p>`:''}${body}</section>`;
  const block=(title,fields)=>`<div class="decision-panel"><h3>${title}</h3><div class="options">${fields.join('')}</div></div>`;
  const values=(...choices)=>choices.map(x=>[x,x]);
  function sourceFor(key){
    const teacher=options.layout==='teacher';
    return ({
      hoursShift:'工作制假设 · 默认 8 小时', motor:'设计书表 16-1、16-2',
      etaC:'课件第 13～17 页 · 选取',etaB:'课件第 13～17 页 · 选取',
      etaG:'课件第 13～17 页 · 选取',etaDrum:'卷筒效率估值',
      ranking:'程序排序规则',material:options.material==='textbook'?'例 10-1、10-2':'表 10-1 · 原方案插值',
      initial:options.initial==='helical'?'第 170 页 · 式（10-17）':'原方案对照值',K:'表 10-4 · 例 10-2',
      phi:'表 10-8 · 对称布置',beta0:'例 10-2 · 初选 15°',minA:'程序筛选下限',
      stepA:options.stepA===1?'例 10-2 · 第 171 页':options.stepA===5?'课件第 22 页':'自选圆整规则',
      teeth:'例 10-2、课件第 22 页',module:'课件第 22 页 · ≥ 2 mm',extraWidth:'式（10-14）· 5～10 mm',
      grade:'表 10-7 · 按速度验算',errorLimit:'程序筛选限值',hand:'装配方向假设',rotation:'按实际输入方向选取',gearChoice:'计算及校核结果',
      layout:teacher?'老师图 2':'课件第 34、39 页',keyFactor:options.keyFactor===1.04?'例 14-1 · 第 263 页':'课件第 29 页',
      capRatio:'设计书表 5-1',cover:'设计书表 14-1、14-2',bearingLub:'设计书第 27 页、老师图 2',
      seal:'设计书第 15 章',boltRound:'表 5-1 · 圆整方向自选',boss:'设计书第 26 页 · 5～8 mm',clearance:'设计书表 5-1',
      assemblyGap:teacher?'老师图 2 · 标注 30 mm':'课件第 34、39 页',trim:'课件第 34、39 页',
      collar:teacher?'老师图 2 · 15～20 mm':'课件第 39 页 · 5～10 mm',
      pinion:'结构方案自选',locate:options.locate==='auto'?'老师图 1':'手动指定固定端',
      shaftPref:'程序排序规则',shaftHigh:'设计书表 12-5、13-7',shaftLow:'设计书表 12-5、13-7',
      couplingFactor:'设计书表 13-1 · 选取',drumBore:'按卷筒实物复核',hubFactor:'结构假设 · 默认齐平',
      bearingFactor:'工况估值 · 按载荷选取',keyType:'设计书表 11-28',oilGoal:'油量估算参数',
    })[key];
  }
  const select=(label,key,choices)=>`<label class="field" for="opt-${key}">${label}<select id="opt-${key}" data-option="${key}">${choices.map(([value,text])=>`<option value="${value}"${String(options[key])===String(value)?' selected':''}>${text}</option>`).join('')}</select><small class="choice-source">${sourceFor(key)}</small></label>`;
  const input=(label,key,value,min,max,step)=>`<label class="field" for="custom-${key}">${label}<input type="number" id="custom-${key}" data-custom="${key}" min="${min}" max="${max}" step="${step}" value="${value}" required></label>`;
  const incomplete=text=>`<p class="banner warn">${text}</p>`;
  const plot=(kind,caption,index)=>`<figure><canvas role="img" aria-label="${caption}" class="${kind}-plot" data-plot="${kind}"${index===undefined?'':` data-shaft="${index}"`}></canvas><figcaption>${caption}</figcaption></figure>`;

  taskSelect.innerHTML=tasks.map((task,index)=>`<option value="${index+1}">第 ${String(index+1).padStart(2,'0')} 号</option>`).join('')+'<option value="0">自定义数据</option>';
  taskSelect.value=String(taskNo);
  document.getElementById('chapters').innerHTML=chapters.map(([id,label],index)=>`<a href="#${id}"><span class="nav-num">${index+1<9?String(index+1).padStart(2,'0'):'·'}</span>${label}</a>`).join('');

  function overview(r) {
    const {work,motor,gear,shafts,error}=r;
    const label=taskNo?`任务书第 ${String(taskNo).padStart(2,'0')} 号`:'自定义工况';
    const minLife=shafts?Math.min(...shafts.flatMap(s=>s.bearingChecks.map(c=>c.life))):null;
    const stepWarn=shafts?.some(s=>s.bearing.d-s.dSeal>3);
    const metrics=[
      ['工作机功率',n(work.P,3),'kW'],
      ['电动机',motor?.id||'待选',motor?`${motor.P} kW · ${motor.n} r/min`:'型号与满载转速'],
      ['齿轮中心距',gear?n(gear.a):'—',gear?`mm · mₙ ${gear.mn} mm`:'mm'],
      ['最短轴承额定寿命',minLife?Math.round(minLife).toLocaleString('zh-CN'):'—','h'],
    ];
    return `<div class="hero"><div class="hero-copy"><p class="hero-meta">${label} / ${taskNo?'42 题':'试算'}</p><h1 id="title">单级斜齿圆柱齿轮<br>减速器计算</h1><p>胶带运输机 · 10 年 · 两班制 · 中等冲击</p></div><canvas aria-hidden="true" data-plot="hero"></canvas></div>
      <div class="kpis">${metrics.map(([name,value,unit])=>`<div class="kpi"><span>${name}</span><strong>${value}</strong><small>${unit}</small></div>`).join('')}</div>
      <div class="banner${error||stepWarn?' warn':''}"><span>${error || (stepWarn?'强度与寿命初算通过，轴径台阶超出课件建议范围。详见第 5 章。':'当前方案通过程序列出的校核。装配图复核项见设计小结。')}</span><a href="#review">查看小结</a></div>`;
  }

  function brief(r) {
    const {work,options:o}=r;
    const customFields = taskNo ? '' : block('自定义原始数据',[
      input('卷筒周向力 F / N','F',work.F,1,20000,1),
      input('卷筒直径 D / mm','D',work.D,20,1000,1),
      input('目标带速 V / m/s','V',work.V,.1,20,.01),
    ]);
    return heading(0,`<p>设计一台胶带运输机用标准渐开线斜齿圆柱齿轮减速器。工作方向不变，载荷有中等冲击，每年工作 300 天。</p>
      ${customFields}${table(['原始条件','符号','取值','依据'],[
        ['卷筒圆周力','F',`${work.F} N`,taskNo?`任务书第 ${taskNo} 号`:'用户输入'],
        ['卷筒直径','D',`${work.D} mm`,taskNo?'任务书附表':'用户输入'],
        ['目标运输带速度','V',`${work.V} m/s`,taskNo?'任务书附表':'用户输入'],
        ['年限 × 天数 × 班次 × 班时','Lʰ',`10 × 300 × 2 × ${o.hoursShift}`,'每班默认按 8 h 计'],
      ])}
      ${block('工作制', [select('每班工时 / h','hoursShift',values(6,7,8,9,10,12))])}
      ${eq([['设计工作时间',`Lʰ = 10 × 300 × 2 × ${o.hoursShift} = ${work.life} h`]])}
      <p class="muted">任务书交付清单包括 A1 装配图、低速轴与大齿轮各一张 A2 零件图、计算说明书及计算草稿。此页可作为计算说明书的计算部分。</p>`);
  }

  function scheme() {
    return heading(1,`<p>电动机和减速器通过输入联轴器连接，斜齿轮副作单级减速。输出轴由联轴器直接连接卷筒，卷筒载荷由卷筒自身支承承担。两根减速器轴均按齿轮居中、双轴承支承建模。</p>
      ${plot('drive','胶带运输机传动简图与功率流向。')}
      ${table(['链路','损耗模型','结构选择'],[
        ['电动机 → 高速轴','输入弹性联轴器 ηc','Y 系列 B3 三相异步电动机'],
        ['高速轴 → 低速轴','轴承一对 ηb × 斜齿轮 ηg','平行轴、外啮合、标准法向齿形'],
        ['低速轴 → 卷筒轴','轴承一对 ηb × 输出弹性联轴器 ηc','卷筒由独立支座承载'],
        ['卷筒轴 → 运输带','卷筒轴承一对 ηb × 滚筒 ηd','计入传到输送带的有效功率'],
      ])}`, '任务书传动简图与教师课件第 13–17 页。');
  }

  function power(r) {
    const {work:w,options:o,motor:m,preliminary:k}=r;
    const controls=block('电机与效率选择',[
      select('电动机','motor',[['auto','自动 · 功率与机座优先'],...r.motorRows.map(row=>[row.id,`${row.id} · ${row.P} kW${row.ok?'':'（条件不符）'}`])]),
      select('联轴器 ηc','etaC',values(.98,.99,.995)),
      select('滚动轴承一对 ηb','etaB',values(.98,.99,.995)),
      select('斜齿轮副 ηg','etaG',values(.96,.97,.98,.99)),
      select('卷筒效率 ηd','etaDrum',values(.94,.95,.96,.97,.98)),
    ]);
    let body=controls+eq([
      ['工作机功率',`P𝑤 = FV / 1000 = ${w.F} × ${w.V} / 1000 = ${n(w.P,3)} kW`],
      ['卷筒目标转速',`n𝑤 = 60000V / (πD) = 60000 × ${w.V} / (π × ${w.D}) = ${n(w.n,3)} r/min`],
      ['卷筒目标转矩',`T𝑤 = FD / 2000 = ${w.F} × ${w.D} / 2000 = ${n(w.T,3)} N·m`],
      ['总效率',`η = ηc²ηb³ηgηd = ${o.etaC}² × ${o.etaB}³ × ${o.etaG} × ${o.etaDrum} = ${n(w.eta,6)}`],
      ['电机所需功率',`P𝑑 = P𝑤 / η = ${n(w.P,3)} / ${n(w.eta,6)} = ${n(w.Pd,3)} kW`],
      ['满载转速范围',`nₘ ∈ [3n𝑤, 6n𝑤] = [${n(3*w.n)}, ${n(6*w.n)}] r/min`],
    ]);
    body+=`<h3>电机候选</h3>${table(['型号','额定功率 / kW','满载转速 / (r/min)','理论 i₀','功率与速比'],r.motorRows.map(row=>[
      row.id,row.P,row.n,n(row.i0,4),row.ok?ok(true,m?.id===row.id?'已选':'可选'):ok(false,'','不满足'),
    ]),r.motorRows.findIndex(row=>row.id===m?.id))}`;
    if(m) {
      body+=`<h3>选定电机与安装尺寸</h3>`;
      body+=eq([
        ['理论传动比',`i₀ = nₘ / n𝑤 = ${m.n} / ${n(w.n,3)} = ${n(m.i0,6)}`],
        ['额定功率余量',`Pₙ − P𝑑 = ${m.P} − ${n(w.Pd,3)} = ${n(m.P-w.Pd,3)} kW`],
      ]);
      body+=table(['轴伸 d × E / mm','中心高 H / mm','底脚孔距 A × B / mm','轴肩到孔线 C / mm','安装孔直径 / mm','总长 / mm'],
        [[dims(m.d,m.E),m.H,dims(m.A,m.B),m.C,m.hole,m.L]]);
    }
    if(k) {
      body+=`<h3>各轴运动与动力参数</h3>
      <p class="muted">按课件第 16～17 页，采用理论传动比 i₀ 初算转速与转矩。第 4 章确定齿数后再验算实际带速。</p>
      ${eq([
        ['各轴转速计算',`nⅠ = nₘ = ${m.n} r/min；nⅡ = nⅠ / i₀ = ${m.n} / ${n(m.i0,6)} = ${n(k[2].n,3)} r/min；nⅢ = nⅡ = ${n(k[3].n,3)} r/min`],
        ['高速轴功率',`PⅠ = P𝑑ηc = ${n(w.Pd,5)} × ${o.etaC} = ${n(k[1].P,4)} kW`],
        ['低速轴功率',`PⅡ = PⅠηbηg = ${n(k[1].P,5)} × ${o.etaB} × ${o.etaG} = ${n(k[2].P,4)} kW`],
        ['卷筒轴功率',`PⅢ = PⅡηbηc = ${n(k[2].P,5)} × ${o.etaB} × ${o.etaC} = ${n(k[3].P,4)} kW`],
        ['有效功率回算',`PⅢηbηd = ${n(k[3].P,5)} × ${o.etaB} × ${o.etaDrum} = ${n(w.P,4)} kW`],
      ])}${table(['轴号','转速 / (r/min)','输入功率 / kW','T = 9550P/n / (N·m)'],k.map(row=>[
        row.name,n(row.n,3),n(row.P,4),`9550 × ${n(row.P,5)} / ${n(row.n,3)} = ${n(row.T,3)}`,
      ]))}`;
    } else body+=incomplete('选定电动机后即可按理论传动比计算各轴参数。');
    return heading(2,body,'教师课件第 13–17 页与《机械设计课程设计》第 5 版表 2-1、2-2、16-1、16-2。');
  }

  function gears(r) {
    const {gear:g,options:o,motor:m,counts}=r;
    const choices=r.candidates||[];
    const chosen=choices.some(x=>x.id===o.gearChoice);
    const choiceList=[['auto','自动 · 按当前排序'],...(!chosen&&o.gearChoice!=='auto'?[[o.gearChoice,'当前指定方案不可用']]:[]),...choices.map(x=>[
      x.id,`${x.z1}/${x.z2} 齿 · mₙ ${x.mn} · a ${x.a} · β ${n(x.angle,1)}°`,
    ])];
    let body=block('齿轮设计选择',[
      select('方案优先项','ranking',[['course','例 10-2 · 优先 32 齿、按初算选模数'],['compact','中心距较小'],['margin','齿轮强度余量较大']]),
      select('齿轮选材（小轮 / 大轮）','material',[
        ['textbook','课程 · 45 钢调质 / 45 钢正火'],
        ['45','原方案 · 双轮 45 钢调质'],
        ['40Cr','原方案 · 40Cr 调质 / 45 钢调质'],
      ]),
      select('接触初算方法','initial',[['helical','例 10-2 · 斜齿轮'],['legacy','旧版对照 · 区域系数 2.5、取较小值']]),
      select('载荷系数 K','K',values(1.2,1.3,1.4,1.5,1.6)),
      select('齿宽系数 φd','phi',values(.8,.9,1,1.1,1.2,1.3,1.4)),
      select('初选螺旋角 β₀','beta0',values(8,10,12,15,18,20)),
      select('最小中心距 / mm','minA',values(125,140,150,160,180)),
      select('中心距圆整步长 / mm','stepA',values(1,2,5,10)),
      select('小齿轮齿数 z₁','teeth',[[0,'自动 · 20～40'],...values(...Array.from({length:21},(_,i)=>20+i))]),
      select('法向模数 mₙ / mm','module',[[0,'自动 · 标准系列'],...values(2,2.5,3,4,5)]),
      select('小齿轮加宽 / mm','extraWidth',values(5,6,7,8,9,10)),
      select('精度等级','grade',values(7,8,9)),
      select('带速偏差限值 / %','errorLimit',values(1,2,3,5)),
      select('小齿轮旋向','hand',[['right','右旋'],['left','左旋']]),
      select('输入转向（按小轮受力图）','rotation',[[1,'图示方向 · 圆周力向外 ⊙'],[-1,'反向 · 圆周力向内 ⊗']]),
      select('齿轮候选方案','gearChoice',choiceList),
    ]);
    if(counts) body+=`<p class="muted">当前电机 ${m.id}。检查 ${counts.examined} 组圆整中心距与齿数/模数组合，齿轮校核通过 ${counts.passed} 组。另有 ${counts.angle} 个齿数/模数组合在指定中心距步长下找不到 8°～20° 的螺旋角。自动选型继续检查轴系、端盖与装配尺寸链。</p>`;
    if(!g) return heading(3,body+incomplete('当前条件下无齿轮方案。请调整相关选项。'));
    const force=g.force;
    body+=`<h3>4.1 材料、许用应力与初算</h3>
      <p>${g.mat1.midpoint?'课程方案按《机械设计基础》例 10-1（第 164～165 页）选取接近区间中值的硬度，接触和弯曲疲劳极限分别取区间中值。例 10-2（第 170 页）沿用这组数据，用于斜齿轮设计。':'原方案保留 270 / 230 HBS 的硬度组合，疲劳极限按表 10-1 的硬度区间作线性插值估算。'}</p>
      ${table(['齿轮','材料与热处理','硬度范围 → 选取 / HBS','接触疲劳极限 / MPa','弯曲疲劳极限 / MPa'],[g.mat1,g.mat2].map((mat,i)=>{
        const {hardness,H,F}=mat.ranges;
        const limit=(range,result)=>mat.midpoint?`(${range.join(' + ')}) / 2 = ${n(result)}`:`${range.join('～')} → ${n(result)}`;
        return [i?'大齿轮':'小齿轮',mat.name,`${hardness.join('～')} → ${mat.hb}`,limit(H,mat.H),limit(F,mat.F)];
      }))}
      <p class="muted">硬度差为 ${g.mat1.hb} − ${g.mat2.hb} = ${g.mat1.hb-g.mat2.hb} HBS，符合 20～50 HBS 的推荐范围。按表 10-3 一般可靠度取 Sʜ = ${g.SH}，Sꜰ = ${g.SF}。循环数用于记录工况。</p>
      <h3>初算参数与取值来源</h3><p class="muted">本节表号与例题出自陶平《机械设计基础》第 2 版。当前值随选择更新，例题原值供对照。</p>
      ${table(['参数','本题取值','取值依据及默认规则'],[
        ['载荷系数 K',o.K,'表 10-4、例 10-2 · 中等冲击，例题取 1.5'],
        ['齿宽系数 φd',o.phi,'表 10-8 · 对称布置，例题取 1.0'],
        ['精度等级',o.grade+' 级','表 10-7 · 初选 8 级，按圆周速度验算'],
        ['弹性系数 Zᴇ',g.ZE,'表 10-5 · 钢与钢配对'],
        ['初选螺旋角 β₀',o.beta0+'°','例 10-2 · 初选 15°，取整中心距后反算实际角度'],
        ['初算区域系数 Zʜ',n(g.zH0,4),o.initial==='legacy'?'旧版对照取值，非例 10-2':'图 10-9 · 按初选角用几何式计算，15° 时约 2.425'],
        ['小齿轮齿数',g.z1,o.teeth?'手动指定':'例 10-2 初选 32，程序在 20～40 齿内筛选'],
        ['中心距限制',`≥ ${o.minA} mm，步长 ${o.stepA} mm`,'下限为程序选项，例 10-2 取整到毫米，课件另列 5 mm 步长'],
        ['旋向与输入方向',`${o.hand==='right'?'右旋':'左旋'} · ${o.rotation===1?'⊙':'⊗'}`,'装配假设，可按实际输入方向切换'],
      ])}
      <p class="muted">${o.initial==='legacy'?'旧版仅用于对照，按表 10-9 的区域系数和较小许用值，保留螺旋角系数。':'例 10-2，表 10-10 第（2）步。按式（10-17）初算分度圆直径。'}</p>
      ${eq([
        ['小齿轮转矩',`T₁ = 9.55 × 10⁶ × ${n(r.work.Pd*o.etaC,5)} / ${m.n} = ${n(g.T)} N·mm`],
        ['许用接触应力',`[σH₁] = ${n(g.mat1.H)} / ${g.SH} = ${n(g.H1)}；[σH₂] = ${n(g.mat2.H)} / ${g.SH} = ${n(g.H2)} MPa`],
        ['初选系数',`Zʜ = ${n(g.zH0,4)}；Zᵦ = √(cos ${o.beta0}°) = ${n(g.zB0,4)}；Zᴇ = ${g.ZE} √MPa`],
        o.initial==='legacy'?['旧版初算对照',`[σH] = min{${n(g.H1)}, ${n(g.H2)}} = ${n(g.H0)} MPa`]:
          ['例 10-2 初算',`[σH] = min{(${n(g.H1)} + ${n(g.H2)})/2, 1.23 × ${n(g.H2)}} = min{${n((g.H1+g.H2)/2)}, ${n(1.23*g.H2)}} = ${n(g.H0)} MPa`],
        ['许用弯曲应力',`[σF₁] = ${n(g.mat1.F)} / ${g.SF} = ${n(g.F1)}；[σF₂] = ${n(g.mat2.F)} / ${g.SF} = ${n(g.F2)} MPa`],
        ['接触强度初算直径',`d₁ₘᵢₙ = ∛{(2KT₁/φd) × (i₀+1)/i₀ × (ZᴇZʜZᵦ/[σH])²} = ∛{(2×${o.K}×${n(g.T)}/${o.phi}) × (${n(m.i0,6)}+1)/${n(m.i0,6)} × (${g.ZE}×${n(g.zH0,4)}×${n(g.zB0,4)}/${n(g.H0)})²} = ${n(g.dMin,3)} mm`],
        ['整数齿数与实际速比',`z₂ = round(i₀z₁) = round(${n(m.i0,6)} × ${g.z1}) = ${g.z2}；i = z₂ / z₁ = ${g.z2} / ${g.z1} = ${n(g.i,6)}`],
      ])}
      <h3>齿数圆整后的转速与带速验算</h3>
      ${eq([
        ['实际输出转速',`nⅡ = nⅢ = nⅠ / i = ${m.n} / ${n(g.i,6)} = ${n(r.kinematics[2].n,3)} r/min`],
        ['实际带速',`Vₐ = πDnⅢ / 60000 = π × ${r.work.D} × ${n(r.kinematics[3].n,3)} / 60000 = ${n(r.actualV,5)} m/s`],
        ['带速相对偏差',`δᵥ = (Vₐ / V − 1) × 100% = (${n(r.actualV,5)} / ${r.work.V} − 1) × 100% = ${n(g.speedError,4)}%；|δᵥ| ≤ ${o.errorLimit}%`],
        ['循环数 N₁、N₂',`N₁ = 60 × ${m.n} × ${r.work.life} = ${n(60*m.n*r.work.life,0)}；N₂ = N₁ / ${n(g.i,6)} = ${n(60*m.n*r.work.life/g.i,0)}`],
      ])}
      <p class="muted">功率沿用第 3 章的传动效率计算结果。低速轴和卷筒轴按实际传动比 i 修正转速与转矩，后续轴系校核采用修正值。</p>
      ${table(['轴号','初算转速 / (r/min)','实际转速 / (r/min)','初算转矩 / (N·m)','修正转矩 9550P/n / (N·m)'],[2,3].map(j=>{
        const before=r.preliminary[j], after=r.kinematics[j];
        return [after.name,n(before.n,3),n(after.n,3),n(before.T,3),`9550 × ${n(after.P,5)} / ${n(after.n,3)} = ${n(after.T,3)}`];
      }))}
      <h3>法向模数、中心距与基本几何</h3>
      ${eq([
        ['法向模数初算',`mₙ₀ = d₁ₘᵢₙ cos β₀ / z₁ = ${n(g.dMin,3)} × cos ${o.beta0}° / ${g.z1} = ${n(g.mnEstimate,3)} mm；按课件 mₙ ≥ 2 mm，从标准系列选 ${g.mn} mm`],
        ['中心距',`a₀ = mₙ(z₁+z₂)/(2cos β₀) = ${g.mn} × (${g.z1}+${g.z2})/(2cos ${o.beta0}°) = ${n(g.aInit,3)} mm；按 ${o.stepA} mm 步长筛得 a = ${g.a} mm`],
        ['工作螺旋角',`β = arccos[mₙ(z₁+z₂)/(2a)] = arccos[${g.mn}×(${g.z1}+${g.z2})/(2×${g.a})] = ${n(g.angle,4)}°`],
        ['实际分度圆直径',`d₁ = ${g.mn}×${g.z1}/cos ${n(g.angle,4)}° = ${n(g.d1,4)}；d₂ = ${g.mn}×${g.z2}/cos ${n(g.angle,4)}° = ${n(g.d2,4)} mm`],
        ['直径下限复核',`d₁ = ${n(g.d1,4)} ≥ ${n(g.dMin,4)} mm`],
        ['齿顶高与齿根高',`hₐ = mₙ = ${g.ha} mm；hf = 1.25mₙ = 1.25 × ${g.mn} = ${g.hf} mm`],
        ['端面压力角与基圆',`αₜ = atan(tan 20°/cos β) = ${n(g.at*180/Math.PI,4)}°；dᵦ = d cos αₜ`],
      ])}
      <h3>接触、弯曲与圆周速度校核</h3>
      ${eq([
        ['当量齿数',`zᵥ₁ = z₁ / cos³β = ${n(g.zv1,4)}；zᵥ₂ = z₂ / cos³β = ${n(g.zv2,4)}`],
        ['齿形与应力修正',`表10-6 插值 (YFa₁,YSa₁) = (${n(g.yF1,4)},${n(g.yS1,4)})；(YFa₂,YSa₂) = (${n(g.yF2,4)},${n(g.yS2,4)})`],
        ['区域与螺旋角系数',`βᵦ = asin(sin β cos αₙ)；Zʜ = √[2cos βᵦ/(sin αₜ cos αₜ)] = ${n(g.zH,4)}；Zᵦ = √cos β = ${n(g.zB,4)}；Zᴇ = ${g.ZE} √MPa`],
        ['校核许用接触应力',`[σH] = min{(${n(g.H1)} + ${n(g.H2)})/2, 1.23 × ${n(g.H2)}} = min{${n((g.H1+g.H2)/2)}, ${n(1.23*g.H2)}} = ${n(g.H)} MPa`],
        ['齿面接触应力',`σH = ${g.ZE}×${n(g.zH,4)}×${n(g.zB,4)} × √{2×${o.K}×${n(g.T)}/(${g.b2}×${n(g.d1,4)}²) × (${n(g.i,6)}+1)/${n(g.i,6)} } = ${n(g.sigmaH)} ≤ ${n(g.H)} MPa`],
        ['式（10-18）啮合宽度',`b = φd × d₁ = ${o.phi} × ${n(g.d1,4)} = ${n(g.width,4)} mm`],
        ['比较弯曲强度',`YFa₁YSa₁/[σF₁] = ${n(g.ratio1,6)}；YFa₂YSa₂/[σF₂] = ${n(g.ratio2,6)}；${g.ratio1>g.ratio2?'小':'大'}齿轮比值较大，重点校核`],
        ['小齿轮弯曲应力',`σF₁ = 2×${o.K}×${n(g.T)}×${n(g.yF1,4)}×${n(g.yS1,4)} / (${n(g.width,4)}×${n(g.d1,4)}×${g.mn}) = ${n(g.sigmaF1)} ≤ ${n(g.F1)} MPa`],
        ['大齿轮弯曲应力',`σF₂ = 2×${o.K}×${n(g.T)}×${n(g.yF2,4)}×${n(g.yS2,4)} / (${n(g.width,4)}×${n(g.d1,4)}×${g.mn}) = ${n(g.sigmaF2)} ≤ ${n(g.F2)} MPa`],
        ['圆周速度',`v = πd₁nⅠ/60000 = π×${n(g.d1,4)}×${m.n}/60000 = ${n(g.v,3)} ≤ ${g.vLimit} m/s（${o.grade} 级斜齿轮）`],
      ])}
      <h3>确定齿宽与几何尺寸</h3>
      <p class="muted">例 10-2 第 171 页，式（10-14）。弯曲校核采用未圆整的啮合宽度，实际大齿轮齿宽向上圆整，小齿轮加宽 5～10 mm。另按实际齿宽补充接触校核与重合度计算。</p>
      ${eq([
        ['实际齿宽',`b₂ = ⌈${n(g.width,4)}⌉ = ${g.b2} mm；b₁ = ${g.b2} + ${o.extraWidth} = ${g.b1} mm`],
        ['几何重合度',`εα = [√(dₐ₁²−dᵦ₁²)/2 + √(dₐ₂²−dᵦ₂²)/2 − a·sin αₜ] / [πmₙ·cos αₜ/cos β] = ${n(g.transverse,3)}；εβ = b₂ sin β/(πmₙ) = ${n(g.overlap,3)}；εγ = ${n(g.transverse+g.overlap,3)}`],
      ])}
      ${table(['参数','符号','小齿轮','大齿轮'],[
        ['齿数','z',g.z1,g.z2],['法向模数 / mm','mₙ',g.mn,g.mn],['旋向','β',o.hand==='right'?'右旋':'左旋',o.hand==='right'?'左旋':'右旋'],
        ['分度圆 / mm','d',n(g.d1,4),n(g.d2,4)],['齿顶圆 / mm','dₐ = d + 2hₐ',n(g.da1,4),n(g.da2,4)],
        ['齿根圆 / mm','df = d − 2hf',n(g.df1,4),n(g.df2,4)],['基圆 / mm','dᵦ',n(g.db1,4),n(g.db2,4)],['齿宽 / mm','b',g.b1,g.b2],
      ])}
      <h3>4.2 轮齿受力分析</h3>
      ${plot('teethForces','啮合节点三向力。两轮采用同一坐标系，⊙ 指向观察者，⊗ 指向纸内。')}
      <p class="muted">齿宽中心处以节点集中载荷建模。两轮上各力大小相等、方向相反。图中向右为高速轴 A 至 B。两轴的轴伸端相反，第 5 章各自从轴伸端 A 向 B 计量。</p>
      ${eq([
        ['圆周力',`Fₜ = 2TⅠ / d₁ = 2×${n(g.T)} / ${n(g.d1,4)} = ${n(force.Ft)} N`],
        ['径向力',`Fᵣ = Fₜ tan αₙ / cos β = ${n(force.Ft)}×tan 20° / cos ${n(g.angle,4)}° = ${n(force.Fr)} N`],
        ['轴向力',`Fₐ = Fₜ tan β = ${n(force.Ft)}×tan ${n(g.angle,4)}° = ${n(force.Fa)} N`],
        ['法向力',`Fₙ = Fₜ/(cos αₙ cos β) = ${n(force.Fn)} N`],
      ])}
      <details class="no-print"><summary>查看排序前 30 组齿轮候选</summary>${table(['方案','齿数','mₙ / mm','a / mm','β / °','带速偏差 / %','最小强度比'],choices.slice(0,30).map(x=>[
        x.id===g.id?'当前选定':'候选',`${x.z1}/${x.z2}`,x.mn,x.a,n(x.angle,3),n(x.speedError,3),n(x.margin,3),
      ]),choices.slice(0,30).findIndex(x=>x.id===g.id))}</details>`;
    return heading(3,body,'教师课件第 21–23 页与《机械设计基础》第 2 版 例 10-1、10-2（第 164～171 页），表 10-1 至 10-10。');
  }

  function strengthSteps(s,index,g,o){
    const {load:f,reactions:R,sectionD:D,sectionC:[left,right],worst}=s;
    const points=[['C′',right],['C',left],['D',D]];
    const pitch=s.isHigh?'d₁':'d₂';
    const allowance=!s.isHigh && s.seat>s.bearing.B?s.seat-s.bearing.B:0;
    const deduction=allowance?` − ${allowance}`:'';
    const distance=s.isHigh?'B/2':`(L_{③}${deduction} − B/2)`;
    const momentSign=s.isHigh?'−':'+';
    const step=(i,title)=>`<h5 class="strength-step" id="strength-${index}-${i}"><span>${i}</span>${title}</h5>`;
    const chart=(key,title)=>plot(key,`${s.name} · ${title}。横坐标从轴伸端起，虚线标示 D 与 C，纵坐标单位 N·mm。`,index);
    const arm=(reaction,x,result)=>`(${n(reaction,4)}) × ${n(x)} = ${n(result)} N·mm`;
    const cases=points.slice();
    if(!cases.some(([,p])=>p===worst)) cases.push([worst.label,worst]);
    return `
      <p class="source">《机械设计基础》第 259～260 页式（14-5）、（14-6）及第 262～266 页例 14-1，课件第 35～36 页。</p>
      ${step(1,'绘制轴的受力简图')}
      <p>参照例 14-1 图 14-12、14-13。本图将轴伸端画在左侧，A 为轴伸侧支承，B 为另一支承。齿轮中心靠 A 侧记为 C，靠 B 侧记为 C′。D 取③、④段交界的③段小径侧。</p>
      ${plot('forces',`${s.name}受力简图。支反力向上为正，径向力和圆周力向下为正，轴向力从 A 指向 B 为正。箭头表示实际方向。`,index)}
      ${eq([
        ['支承跨度',`AB = L = ${s.span} mm；AC = CB = L/2 = ${s.center} mm`],
        ['力臂 AD',`AD = ${distance} = ${s.isHigh?'':s.segments[2].L+deduction+' − '}${s.bearing.B}/2 = ${n(D.x)} mm`],
        ['齿轮受力',`Fᵣ = ${n(f.FV,4)} N；Fₜ = ${n(f.FH,4)} N；Fₐ = ${n(f.FA,4)} N；${pitch} = ${n(f.pitchD,4)} mm`],
      ])}
      ${allowance?`<p class="muted">老师图 2 的第③段包含 ${allowance} mm 预留量。求 AD 时先扣除预留量，再减去轴承宽度的一半。</p>`:''}
      ${step(2,'计算垂直面支反力及垂直弯矩')}
      <p>两轮啮合点相对各自轴线的偏距方向相反。按图中坐标对 A 取矩，轴向力项在高速轴取减号，在低速轴取加号。负反力表示与假设方向相反。</p>
      ${eq([
        ['对 A 取矩',`F_{BV} = (Fᵣ × L/2 ${momentSign} Fₐ × ${pitch}/2) / L = [(${n(f.FV,4)}) × ${s.span}/2 ${momentSign} (${n(f.FA,4)}) × ${n(f.pitchD,4)}/2] / ${s.span} = ${n(R.BV,4)} N`],
        ['垂直力平衡',`F_{AV} = Fᵣ − F_{BV} = ${n(f.FV,4)} − (${n(R.BV,4)}) = ${n(R.AV,4)} N`],
        ['垂直弯矩分段（x 自 A 起）','AC 段：M_V(x) = F_{AV} × x；CB 段：M_V(x) = F_{BV} × (L − x)'],
        ['C′ 截面垂直弯矩',`M_{C′V} = F_{BV} × L/2 = ${arm(R.BV,s.span-s.center,right.MV)}`],
        ['C 截面垂直弯矩',`M_{CV} = F_{AV} × L/2 = ${arm(R.AV,s.center,left.MV)}`],
        ['D 截面垂直弯矩',`M_{DV} = F_{AV} × ${distance} = ${arm(R.AV,D.x,D.MV)}`],
      ])}
      ${chart('MV','垂直弯矩图，C 与 C′ 之间的突变由轴向力引起')}
      ${step(3,'计算水平面支反力及水平弯矩')}
      ${eq([
        ['水平支反力',`F_{BH} = F_{AH} = Fₜ / 2 = (${n(f.FH,4)}) / 2 = ${n(R.BH,4)} N`],
        ['水平弯矩分段（x 自 A 起）','AC 段：M_H(x) = F_{AH} × x；CB 段：M_H(x) = F_{BH} × (L − x)'],
        ['C 两侧水平弯矩',`M_{CH} = F_{BH} × L/2 = ${arm(R.BH,s.center,left.MH)}`],
        ['D 截面水平弯矩',`M_{DH} = F_{AH} × ${distance} = ${arm(R.AH,D.x,D.MH)}`],
      ])}
      ${chart('MH','水平弯矩图')}
      ${step(4,'计算合成弯矩')}
      ${eq(points.map(([label,p])=>[label+' 合成弯矩',`M_{${label}} = √(M_{${label==="D"?"D":"C"}H}² + M_{${label}V}²) = √[(${n(p.MH)})² + (${n(p.MV)})²] = ${n(p.M)} N·mm`]))}
      ${chart('M','合成弯矩图')}
      ${step(5,'计算扭矩')}
      <p>按第 4 章修正后的轴速计算。例 14-1 用圆周力求扭矩，程序同时按功率复算并取两者较大值。按集中载荷模型，轴伸端至 C 传递扭矩，C′ 至轴末端取零。</p>
      ${eq([
        ['按功率与转速',`T = 9.55 × 10⁶ × ${n(s.P,6)} / ${n(s.n,5)} = ${n(9.55e6*s.P/s.n)} N·mm`],
        ['按齿轮圆周力',`T = |Fₜ| × ${pitch} / 2 = ${n(g.force.Ft,4)} × ${n(f.pitchD,4)} / 2 = ${n(g.force.Ft*f.pitchD/2)} N·mm`],
        ['校核扭矩',`T = ${n(s.T)} N·mm`],
      ])}
      ${chart('torque','扭矩图')}
      ${step(6,'计算当量弯矩')}
      <p>按教材第 260 页及例 14-1，扭转切应力按脉动循环处理，取折合系数 α = ${s.alpha}。</p>
      ${eq(points.map(([label,p])=>[label+' 当量弯矩',`M_{${label==="C′"?"":label}e} = √[M_{${label}}² + (αT)²] = √[${n(p.M)}² + (${s.alpha} × ${n(p.torque)})²] = ${n(p.Me)} N·mm`]))}
      ${chart('Me','当量弯矩图')}
      ${step(7,'确定危险截面')}
      <p>按例 14-1 重点检查 C 和 D，并逐段检查台阶两侧。以所需轴径与实际轴径的比值排序，计入键槽修正后，<strong>${worst.label}</strong> 的比值最大，为 ${n(worst.required/worst.d,4)}。相同比值时列出首个截面。</p>
      ${table(['截面','距 A / mm','轴径 / mm','合成弯矩 / N·mm','扭矩 / N·mm','当量弯矩 / N·mm','所需径 / 实际径'],cases.map(([name,p])=>[
        name,n(p.x),n(p.d,3),n(p.M),n(p.torque),n(p.Me),n(p.required/p.d,4)
      ]),cases.findIndex(([,p])=>p===worst))}
      ${step(8,'校核危险截面的强度')}
      <p>由表 14-4 得许用弯曲应力 ${s.sigmaAllow} MPa。教材采用近似截面系数 0.1d³，程序按实心圆轴精确截面系数判定。有键槽的安装段将所需直径增大 ${n((o.keyFactor-1)*100)}%。</p>
      ${cases.map(([name,p])=>{
        const sub=p===left||p===D?name:'';
        const approx=p.Me/(.1*p.d**3);
        const diameter=sub?'d_'+sub:'d';
        return `
        <p class="check-title"><strong>${s.name} ${name} 截面</strong> · d = ${n(p.d,4)} mm${p.keyed?' · 有键槽':''} ${ok(p.required<=p.d)}</p>
        ${eq([
          ['教材近似式（14-5）',`σ_{${sub}e} = M_{${sub}e} / (0.1${diameter}³) = ${n(p.Me)} / (0.1 × ${n(p.d,4)}³) = ${n(approx,3)} MPa ${approx<s.sigmaAllow?"<":approx>s.sigmaAllow?">":"="} [σ_{−1b}]`],
          ['精确截面复核',`W = π × ${n(p.d,4)}³ / 32 = ${n(p.W)} mm³；σ_{${sub}e} = ${n(p.Me)} / ${n(p.W)} = ${n(p.sigma,3)} ${p.sigma<=s.sigmaAllow?"≤":">"} ${s.sigmaAllow} MPa`],
          ['所需轴径',`d = ${p.keyed?o.keyFactor+' × ':''}∛{32 × ${n(p.Me)} / (π × ${s.sigmaAllow})} = ${n(p.required,3)} ${p.required<=p.d?"≤":">"} ${n(p.d,4)} mm`],
        ])}`}).join('')}
      <p><strong>全轴截面复核</strong> · 以 A 为坐标原点，朝 B 为正，弯矩单位为 N·mm。</p>
      ${table(['截面','x / mm','d / mm','M<sub>H</sub>','M<sub>V</sub>','M<sub>e</sub>','σ<sub>e</sub> / MPa','所需直径 / mm'],s.checks.map(p=>[
        p.label,n(p.x),n(p.d,3),n(p.MH,1),n(p.MV,1),n(p.Me,1),n(p.sigma,3),n(p.required,3)
      ]),s.checks.indexOf(worst))}
      <p>${ok(s.checks.every(p=>p.required<=p.d))} ${s.name}共校核 ${s.checks.length} 处，控制截面为${worst.label}，计算应力 ${n(worst.sigma,3)} MPa，所需直径 ${n(worst.required,3)} mm，实际直径 ${n(worst.d,3)} mm。</p>`;
  }

  function shaftDimensions(s,pair,h,g,o,sub){
    const {bearing:b,coupling:c,segments,isHigh:high}=s;
    const teacher=o.layout==='teacher';
    const dia=['①','②','③','④','⑤','⑥','⑦'];
    const reason=[
      `${c.id} 的 J 型轴孔`,
      `按密封规格，轴伸加 5～10，取 ${s.bore.d} + ${s.dSeal-s.bore.d}`,
      `${b.id} 内径，${s.dSeal} + ${b.d-s.dSeal}`,
      ...(high?[
        '按轴承最小定位轴肩直径',
        s.integral?'整体齿轮轴，按小齿轮齿根圆校核':'分体小齿轮安装段取轴承定位轴肩直径',
        s.integral?'与④段对称':`⑤段加 6，${s.dGear} + 6`,
      ]:[
        `大齿轮安装段，③段加 4，${b.d} + 4`,
        `定位轴环，④段加 6，${s.dGear} + 6`,
        '按轴承最小定位轴肩直径',
      ]),
      '与③段采用相同轴承内径',
    ];
    const bearingLength=teacher?`B + 1 = ${b.B} + 1`:`B − ${o.trim} = ${b.B} − ${o.trim}`;
    const gap=s.wallGap+s.inset;
    const wheel=high?'小齿轮':'大齿轮';
    const width=high?g.b1:g.b2;
    const otherWidth=pair[high?1:0].space;
    const wheelGap=otherWidth<=s.space?'Δ₂':`Δ₂ + (${otherWidth} − ${s.space}) / 2 = ${h.axial} + (${otherWidth} − ${s.space}) / 2`;
    const formulas=[
      `联轴器孔长 − 2 = ${s.bore.J} − 2`,
      `L_{总} − ${teacher?'(B + 1)':'B'} − C = ${h.totalReach} − ${s.seat} − ${s.inset}`,
      ...(high?[
        bearingLength,
        `轮体端面间隙 + C = ${s.wallGap} + ${s.inset}`,
        s.integral?'b₁':'小齿轮轮毂长',
        'l₄',
        'l₃',
      ]:[
        `${teacher?'(B + 1)':'B'} + C + 轮体端面间隙 + 2 = ${s.seat} + ${s.inset} + ${s.wallGap} + 2`,
        `大齿轮轮毂长 − 2 = ${s.space} − 2`,
        '定位轴环宽度',
        `C + 轮体端面间隙 − l₅ = ${s.inset} + ${s.wallGap} − ${o.collar}`,
        bearingLength,
      ]),
    ];
    return `
      <h4>${sub}.2 选择联轴器，确定轴伸直径</h4>
      ${eq([
        ['联轴器计算转矩',`T_c = K_A T = ${o.couplingFactor} × ${n(s.Tcoupling,3)} = ${n(s.Tcalc,3)} N·m`],
        [`表 13-7 · ${c.id}`,`${n(s.Tcalc,3)} ≤ ${c.T} N·m；n = ${n(s.n,3)} ≤ ${c.n} r/min`],
      ])}
      <p>${c.id} 的标准孔径有 ${c.bores.map(x=>x.d).join('、')} mm。按修正下限 ${n(s.dKey,3)} mm，结合两端轴孔、密封、轴承及平键校核，选减速器侧 J 型孔 Φ${s.bore.d} × ${s.bore.J} mm，确定 d<sub>①</sub> = ${s.bore.d} mm。${high?'电机侧 Y':'卷筒侧 J'} 型孔为 Φ${s.mate} × ${high?s.mateBore.Y:s.mateBore.J} mm。</p>
      <h4>${sub}.3 确定各段轴径，再换算绘图半径</h4>
      <p>从联轴器端向内编号。由轴伸选择密封段，再按密封段及轴承配合选 ${b.id}。查表 12-5 得 d × D × B = ${dims(b.d,b.D,b.B)} mm，最小定位轴肩直径 ${b.da} mm，允许的轴肩圆角半径上限 ${b.r} mm。</p>
      ${!high?`<p>老师图 2 要求低速轴轴承内径至少比高速轴大 5 mm。本方案 ${b.d} − ${pair[0].bearing.d} = ${b.d-pair[0].bearing.d} mm ≥ 5 mm。</p>`:''}
      ${table(['轴段','用途','直径依据 / mm','轴径 / mm','绘图半径 / mm'],segments.map((seg,i)=>[
        dia[i],seg.name,reason[i],`d<sub>${dia[i]}</sub> = ${n(seg.d,4)}`,`${n(seg.d,4)} ÷ 2 = ${n(seg.d/2,4)}`,
      ]))}
      <p class="muted">${high?(s.integral?'':'轴环加 6 为程序采用的结构尺寸。'):'安装段加 4、轴环加 6 为程序采用的结构尺寸。'}绘图半径从轴线量至表面。${s.integral?'⑤段所列为齿根圆半径，齿顶圆另按第 4 章绘制。':`齿根剩余厚度 ${n(s.ring)} mm，要求 ≥ 2.5 倍法向模数。`}</p>
      ${b.d-s.dSeal>3?incomplete(`轴径台阶为 ${b.d-s.dSeal} mm，超过课件建议的 1～3 mm。需复核密封圈和轴承配对。`):''}
      <h4>${sub}.4 由箱体与标准件确定各段长度</h4>
      <h5 class="dimension-step">第一步　确定已知尺寸和装配余量</h5>
      ${table(['项目','取值 / mm','取值依据'],[
        ['箱盖壁厚 δ₁、扳手空间 c₁、c₂',`${h.lid}、${h.C1}、${h.C2}`,'前表 5-1'],
        ['凸台外伸',o.boss,'设计书第 26 页，5～8'],
        ['垫片厚度、端盖外伸 e',`${h.shim}、${h.projection}`,h.shim?'老师图 2，端盖凸缘按表 14-1 初取螺钉直径':'嵌入式端面暂按齐平，需复核槽深'],
        ['联轴器安装距离',o.assemblyGap,teacher?'老师图 2 标注 30，可调':'课件第 34、39 页约 25，可调'],
        ['轴孔长度、轴承宽度 B',`${s.bore.J}、${b.B}`,`${c.id} 的 J 型孔、${b.id} 轴承`],
        ['轴承至内壁 C',s.inset,o.bearingLub==='grease'?'设计书第 27 页，脂润滑 10～15':'设计书第 27 页，油润滑 3～5'],
        ['压紧余量',2,high?'联轴器孔长减 1～2，取 2':'联轴器及大齿轮各取 2，轮毂伸出的 2 计入③段'],
        ...(high?[]:[['定位轴环宽度',o.collar,teacher?'老师图 2，15～20':'课件第 39 页，5～10']]),
      ])}
      ${eq([
        ['轴承在安装距离内的占长',teacher?`${bearingLength} = ${s.seat} mm`:`B = ${b.B} mm`],
        [wheel+'占宽',!s.integral&&o.hubFactor?`max(${width},⌈${o.hubFactor} × ${s.dGear}⌉) = ${s.space} mm`:`b${high?'₁':'₂'} = ${s.space} mm`],
        ['轮体端面间隙',`${wheelGap} = (${h.bodyWidth} − ${s.space}) / 2 = ${s.wallGap} mm`],
        ...(high?[]:[['套筒长度',`${s.inset} + ${s.wallGap} = ${gap} mm`]]),
      ])}
      <p class="muted">两轮居中布置，较窄轮的端面间隙等于 Δ₂ 加上两轮占宽之差的一半。${high?'':`套筒内径 ${b.d} mm，外径初取 ${b.da} mm。`}</p>
      <h5 class="dimension-step">第二步　计算座孔长度和两轴共用的安装距离</h5>
      ${eq([
        ['轴承座孔长度',`L = δ₁ + c₁ + c₂ + ${o.boss} = ${h.lid} + ${h.C1} + ${h.C2} + ${o.boss} = ${h.seatLength} mm`],
        ['内壁至联轴器定位面',`L_{总} = L + 垫片厚度 + e + 安装距离 = ${h.seatLength} + ${h.shim} + ${h.projection} + ${o.assemblyGap} = ${h.totalReach} mm`],
      ])}
      <h5 class="dimension-step">第三步　从联轴器端依次计算七段长度</h5>
      <p>${teacher?'按老师图 2，先用 B + 1 计算第二段。':'按课件第 34、39 页，第二段扣除完整轴承宽度，配合段另行缩短。'}${high?'轴承与挡肩对称布置。':'③段还包含套筒和压紧余量，⑥段需扣除轴环宽度。'}</p>
      ${eq(segments.map((seg,i)=>[dia[i]+' '+seg.name,`l${'₁₂₃₄₅₆₇'[i]} = ${formulas[i]} = ${n(seg.L)} mm`]))}
      <h5 class="dimension-step">第四步　合计轴长，确定强度计算的支点</h5>
      ${eq([
        ['七段长度合计',`l₁ + l₂ + l₃ + l₄ + l₅ + l₆ + l₇ = ${segments.map(seg=>seg.L).join(' + ')} = ${s.length} mm`],
        ['两轴承中心距',`AB = B + 2 × (${s.wallGap} + ${s.inset}) + ${s.space} = ${b.B} + 2 × ${gap} + ${s.space} = ${s.span} mm；AC = CB = ${n(s.center)} mm`],
      ])}
      <p>从轴伸端量起，支点 A 位于 ${n(s.xA)} mm，B 位于 ${n(s.xB)} mm。下节受力计算的 L 表示支承跨度 AB。</p>
      ${plot('shaft',`${s.name}七段式轴系示意。A、B 为轴承支点，D 为③段靠④段的轴肩截面。`,s.isHigh?0:1)}
    `;
  }

  function shafts(r) {
    const {shafts:pair,choices,options:o,housing:h}=r;
    const candidateList=(index,key)=>{
      const preferred=choices?.[0]?.shafts[index]?.id;
      const found=new Map();
      for (const item of choices||[]) {
        const shaft=item.shafts[index];
        found.set(shaft.id,`${shaft.coupling.id} · φ${shaft.bore.d} · ${shaft.bearing.id}`);
      }
      if(o[key]!=='auto'&&!found.has(o[key])) found.set(o[key],'当前指定组合不可用');
      return [['auto',`自动${preferred?' · '+preferred:''}`],...found];
    };
    const teacher=o.layout==='teacher';
    const setup=block('轴长计算前 · 箱体与装配参数',[
      select('轴段尺寸依据','layout',[['teacher','老师图 2 · B + 1'],['ppt','原课件方案 · B − 1～2']]),
      select('键槽直径修正','keyFactor',[[1.04,'例 14-1 · 增大 4%'],[1.05,'课件 · 增大 5%']]),
      select('箱盖壁厚系数','capRatio',values(.8,.825,.85)),
      select('端盖结构','cover',[['flanged','凸缘式轴承端盖'],['embedded','嵌入式轴承端盖']]),
      select('轴承润滑','bearingLub',[['grease','脂润滑 · 配挡油件'],['oil','油润滑 · 配导油结构']]),
      select('轴伸密封形式','seal',[['skeleton','B 型骨架油封'],['lip','J 形橡胶油封'],['felt','毡圈密封 · 清洁环境']]),
      select('轴承旁螺栓圆整','boltRound',[['down','向下选表列规格'],['up','向上选表列规格']]),
      select('凸台外伸 / mm','boss',values(5,6,7,8)),
      select('端面间隙 Δ₂ 下限 / mm','clearance',values(10,11,12,13,14,15)),
      select('联轴器安装距离 / mm','assemblyGap',values(20,25,30,35,40,45,50,55,60,65,70)),
      ...(teacher?[]:[select('轴承配合段缩短量 / mm','trim',values(1,2))]),
      select('低速轴轴环宽 / mm','collar',teacher?values(15,16,17,18,19,20):values(5,6,7,8,9,10)),
    ]);
    const controls=block('轴系与联轴器选型',[
      select('小齿轮结构','pinion',[['integral','一体式齿轮轴'],['separate','分体式小齿轮 + 平键']]),
      select('轴向载荷分配','locate',[['auto','老师图 1 · 按力的方向'],['A','A 支承固定 · B 游动'],['B','B 支承固定 · A 游动']]),
      select('轴系选型优先项','shaftPref',[['compact','较小轴径与标准件'],['life','较长轴承寿命']]),
      select('高速轴方案','shaftHigh',candidateList(0,'shaftHigh')),
      select('低速轴方案','shaftLow',candidateList(1,'shaftLow')),
      select('联轴器工况系数 Kₐ','couplingFactor',values(1.3,1.5,1.75,2)),
      select('卷筒侧联轴器轴孔 / mm','drumBore',[[0,'暂同低速轴轴伸'],...values(32,35,38,40,42,45,48,50,55,56,60,63)]),
      select('齿轮轮毂长系数','hubFactor',[[0,'轮毂与齿宽齐平'],...values(1.2,1.3,1.35,1.4,1.5)]),
    ]);
    if(!pair) return heading(4,setup+controls+incomplete('当前组合无可行轴系。先检查低速轴第⑥段是否有剩余长度，尤其是油润滑时可减小轴环宽度或增大端面间隙，再检查轴承内径差及寿命。'));
    const g=r.gear;
    const prep=`<h3>确定轴长所需的箱体尺寸</h3>
      <p>由第 4 章中心距、齿宽和齿顶圆确定内壁位置，再按表 5-1 确定轴承座外端面。第 8 章沿用同一组参数，完成箱体与附件设计。</p>
      <div class="kpis">${[['中心距 a',g.a],['内腔宽度',h.bodyWidth],['座孔总长 L',h.seatLength],['端面间隙 Δ₂',h.axial]].map(([title,value])=>`<div class="kpi"><span>${title}</span><strong>${value} mm</strong></div>`).join('')}</div>
      ${setup}
      <h3>《机械设计课程设计》第 24 页表 5-1 · 轴系布置所需尺寸</h3>
      ${table(['项目','计算依据','代入与选取','结果 / mm'],[
        ['箱座壁厚 δ','单级软齿面，最小 8',`0.025 × ${g.a} + 1 = ${n(h.baseRaw,3)}`,h.base],
        ['箱盖壁厚 δ₁','系数 0.80～0.85，最小 8',`${o.capRatio} × ${h.base} = ${n(h.lidRaw,3)}`,h.lid],
        ['地脚螺钉','单级减速器中心距分档',`a = ${g.a}，查表`,`${h.footCount} × M${h.foot}`],
        ['轴承旁螺栓','按表列规格圆整',`0.75 × ${h.foot} = ${.75*h.foot}，向${o.boltRound==='up'?'上':'下'}选`,`M${h.sideBolt}`],
        ['扳手空间 c₁、c₂','查连接螺栓凸缘尺寸',`M${h.sideBolt} 对应最小值`,`${h.C1}、${h.C2}`],
        ['外壁至座端面','凸台外伸 5～8',`${h.C1} + ${h.C2} + ${o.boss}`,h.wallToFace],
        ['轴承座孔总长 L','箱盖壁厚 + 外壁至座端面',`${h.lid} + ${h.wallToFace}`,h.seatLength],
        ['箱体连接螺栓','表 5-1 · 与定位销联合选型',`(0.5～0.6) × ${h.foot}`,`M${h.caseBolt}`],
        ['定位销','表 5-1 · 取区间内标准值',`(0.7～0.8) × ${h.caseBolt} = ${n(.7*h.caseBolt)}～${n(.8*h.caseBolt)}`,h.pinD],
        ['径向间隙 Δ₁','不小于 1.2δ',`1.2 × ${h.base}，向上取整`,h.radial],
        ['端面间隙 Δ₂','不小于壁厚和所选下限',`max(${h.base}, ${o.clearance})`,h.axial],
        ['内腔宽度','较宽轮体 + 2Δ₂',`max(${pair[0].space}, ${pair[1].space}) + 2 × ${h.axial}`,h.bodyWidth],
        ['内腔长度','按齿顶圆及 Δ₁，向上圆整至 5',`${g.a} + (${n(g.da1)} + ${n(g.da2)}) / 2 + 2 × ${h.radial}`,h.length],
      ],6)}
`;
    const body=pair.map((s,index)=>{
      const sub='5.'+(index+1);
      return `<h3 id="shaft-${index}">${sub} ${s.name}设计计算</h3>
        <h4>${sub}.1 估算轴的最小直径</h4>
        ${eq([
          ['表 14-1、表 14-4',`σ_b = ${s.strength} MPa；[σ_{−1b}] = ${s.limits[0][1]} + (${s.strength} − ${s.limits[0][0]}) / 100 × (${s.limits[1][1]} − ${s.limits[0][1]}) = ${s.sigmaAllow} MPa`],
          ['最小轴径估算',`dₘᵢₙ = 110(P/n)^(1/3) = 110(${n(s.P,4)}/${n(s.n,3)})^(1/3) = ${n(s.dMin,3)} mm`],
          ['轴伸键槽修正',`d ≥ ${o.keyFactor} × dₘᵢₙ = ${o.keyFactor} × ${n(s.dMin,3)} = ${n(s.dKey,3)} mm`],
        ])}
        <p class="muted">《机械设计基础》第 253、260 页。按${s.integral&&o.material==='40Cr'?'40Cr 调质、齿顶圆估算毛坯直径，C = 110 沿用课程保守初估':'45 钢调质，例 14-1 取 C = 110'}。键槽修正按${o.keyFactor===1.04?'第 260 页与例 14-1 取 4%':'课件单键槽取 5%'}，有键安装段也按此修正所需直径。</p>
        ${shaftDimensions(s,pair,h,g,o,sub)}
        <h4>${sub}.5 按弯扭组合进行强度设计</h4>
        ${strengthSteps(s,index,g,o)}
        <h4>${sub}.6 确定轴的结构</h4>
        ${table(['轴段','用途','直径 / mm','半径 / mm','长度 / mm','自轴伸起点 / mm'],s.segments.map(seg=>[
          seg.index,seg.name,n(seg.d,4),n(seg.d/2,4),n(seg.L),`${n(seg.x)}～${n(seg.end)}`,
        ]))}
        <p>轴总长为 <strong>${n(s.length)} mm</strong>。${s.integral?'整体齿轮轴随小齿轮选用'+r.gear.mat1.name:'轴采用 45 钢调质'}，按课程许用弯曲应力法完成初步强度校核。</p>`;
    }).join('');
    return heading(4,prep+controls+body,'教师课件第 25–40 页、《机械设计基础》第 2 版表 14-1、14-3、14-4 及例 14-1，老师图 2 与《机械设计课程设计》第 5 版表 5-1、第 25～27 页及表 13-7。');
  }

  function bearings(r) {
    const {shafts,options:o,work}=r;
    const controls=block('轴承工况选择',[
      select('动载工况系数 fₚ','bearingFactor',values(1.2,1.3,1.5,1.7,1.8)),
    ]);
    if(!shafts) return heading(5,controls+incomplete('请完成第 5 章的轴承与轴径联合选型。'));
    const body=shafts.map((s,index)=>`<h3>6.${index+1} ${s.name}轴承 ${s.bearing.id}</h3>
      <p>深沟球轴承，C = ${s.bearing.C} N、C₀ = ${s.bearing.C0} N。${o.locate==='auto'?'按老师图 1，轴向力指向的支承承担全部轴向力。':'手动指定固定端承担轴向力。'}额定寿命按球轴承指数 3 计算，常温系数 fₜ = 1。</p>
      <p>老师图 2 两轴伸出方向相反。沿装配图统一方向 Fₐ = ${n(s.load.globalFA)} N，换算到本轴 A → B 为 ${n(s.load.FA)} N。</p>
      <div class="axial-load"><strong>A · ${n(s.bearingChecks[0].axial)} N</strong><span>${s.load.FA<0?'← ':''}Fₐ = ${n(Math.abs(s.load.FA))} N${s.load.FA>0?' →':''}</span><strong>B · ${n(s.bearingChecks[1].axial)} N</strong></div>
      <p class="muted">${s.loaded} 支承受轴向载荷。径向载荷按老师图 1 合成，轴承数据见设计书表 12-5。</p>
      ${s.bearingChecks.map(c=>`<h4>${c.label} 支承</h4>${eq([
        ['径向载荷',`Fᵣ = √(F_{${c.label}H}²+F_{${c.label}V}²) = √[(${n(s.reactions[c.label+'H'])})²+(${n(s.reactions[c.label+'V'])})²] = ${n(c.R)} N；Fₐ = ${n(c.axial)} N`],
        ['e、X、Y 的查取',`Fₐ/C₀ = ${n(c.axial)}/${s.bearing.C0} = ${n(c.ratioC,5)}；分段插值得 e = ${n(c.e,4)}；Fₐ/Fᵣ = ${n(c.ratioR,4)} ${c.X===1?'≤':'>'} e，X = ${c.X}，Y = ${n(c.Y,4)}`],
        ['当量动、静载荷',`P = fₚ(XFᵣ+YFₐ) = ${o.bearingFactor}×(${c.X}×${n(c.R)}+${n(c.Y,4)}×${n(c.axial)}) = ${n(c.P)} N；P₀ = max(Fᵣ,0.6Fᵣ+0.5Fₐ) = ${n(c.P0)} N`],
        ['基本额定寿命',`L₁₀ₕ = 10⁶/(60n) × (fₜC/P)³ = 10⁶/(60×${n(c.n,3)}) × (${s.bearing.C}/${n(c.P)})³ = ${n(c.life,0)} ≥ ${work.life} h`],
        ['动额定载荷下限',`Cmin = P(60nLʰ/10⁶)^(1/3) = ${n(c.P)}×(60×${n(c.n,3)}×${work.life}/10⁶)^(1/3) = ${n(c.Cneed)} ≤ ${s.bearing.C} N`],
        ['静安全与转速',`s₀ = C₀/P₀ = ${s.bearing.C0}/${n(c.P0)} = ${n(c.s0,3)} ≥ 1.5；n = ${n(c.n)} ≤ ${c.nLimit} r/min`],
      ])}`).join('')}`).join('');
    return heading(5,controls+body,'《机械设计基础》第 2 版第 13 章与《机械设计课程设计》第 5 版表 12-5。');
  }

  function keys(r) {
    const {shafts}=r;
    const controls=block('键端部形式',[select('普通平键','keyType',[['A','A 型 · 双圆头'],['B','B 型 · 双平头']])]);
    if(!shafts) return heading(6,controls+incomplete('平键规格取决于轴径、联轴器和轮毂长度。'));
    const body=shafts.map((s,index)=>`<h3>7.${index+1} ${s.name}平键</h3>
      ${s.integral?'<p>小齿轮与高速轴做成一体，高速轴仅配置联轴器平键。</p>':''}
      ${s.keys.map(key=>`<h4>${key.name}（${key.type} 型 ${dims(key.b,key.h,key.L)} mm）</h4>${eq([
        ['截面与键槽',`d = ${key.d} mm 落在 (${key.lo}, ${key.hi}]；b × h = ${dims(key.b,key.h)} mm；轴槽深 t₁ = ${key.t1} mm，毂槽深 t₂ = ${key.t2} mm`],
        ['所需工作长度',`lₚ = 4T/(dh[σₚ]) = ${n(key.needP,3)} mm；lτ = 2T/(db[τ]) = ${n(key.needTau,3)} mm；标准 L ≤ ${key.usable} mm，取 L = ${key.L} mm`],
        ['有效工作长度',`l = ${key.type==='A'?`L−b = ${key.L}−${key.b}`:`L = ${key.L}`} = ${key.l} mm`],
        ['挤压强度',`σₚ = 4T/(dhl) = 4×${n(key.T)}/(${key.d}×${key.h}×${key.l}) = ${n(key.pressure,3)} ≤ ${key.allowP} MPa`],
        ['剪切强度',`τ = 2T/(dbl) = 2×${n(key.T)}/(${key.d}×${key.b}×${key.l}) = ${n(key.shear,3)} ≤ ${key.allowTau} MPa`],
      ])}`).join('')}`).join('');
    return heading(6,controls+body,'教师课件第 41 页、《机械设计基础》第 2 版 §9.9 与《机械设计课程设计》第 5 版表 11-28。许用值取 [σₚ] = 100 MPa，[τ] = 60 MPa，按 45 钢普通平键的课程设计取值。');
  }

  function housing(r) {
    const {housing:h,shafts:pair,gear:g,options:o}=r;
    const controls=block('箱体油量选择',[
      select('油量指标 / (L/kW)','oilGoal',values(.35,.45,.5,.6,.7)),
    ]);
    if(!h) return heading(7,controls+incomplete('箱座尺寸由齿轮中心距与已校核轴系确定。'));
    const lo=pair[1],hub=lo.space,R=g.da2/2;
    const coverRule=o.cover==='flanged'?'D + 5d₃':'向上圆整至 5 mm 的 1.25D + 10';
    const coverRows=pair.map((s,i)=>{
      const D=s.bearing.D, screw=Math.max(8,h.endBolt), circle=D+2.5*screw;
      return [s.name,D,h.covers[i],o.cover==='flanged'?n(circle):'—',o.cover==='flanged'?screw+1:'—',
        o.cover==='flanged'?`4×M${screw}`:'槽内定位',o.cover==='flanged'?n(screw):'10 / 6'];
    });
    const felt={
      30:[45,29,7,44,31,6],35:[49,34,7,48,36,6],40:[53,39,7,52,41,6],
      45:[61,44,8,60,46,7],50:[69,49,8,68,51,7],55:[74,53,8,72,56,7],60:[80,58,8,78,61,7],
    };
    const oil=o.oilGoal*pair[0].P;
    return heading(7,controls+`
      <h3>8.1 轮体结构</h3>
      <p>小齿轮采用${pair[0].integral?'齿轮轴':'分体式带键轮体'}。大齿轮齿顶圆直径 ${n(g.da2,3)} mm，按本课程结构模板选用 <strong>${r.gearBody}</strong>。</p>
      ${eq([
        ['轮毂直径',`D毂 = ⌈1.6d孔⌉ = ⌈1.6×${lo.dGear}⌉ = ${lo.hubD} mm`],
        ['轮毂长度',o.hubFactor===0?`轮毂与大齿轮两端面齐平，L毂 = b₂ = ${hub} mm`:`L毂 = max(b₂,⌈${o.hubFactor}d孔⌉) = max(${g.b2},⌈${o.hubFactor}×${lo.dGear}⌉) = ${hub} mm`],
        ['齿根与键槽间距',`s = (df₂−d孔)/2−t₂ = (${n(g.df2,4)}−${lo.dGear})/2−${lo.keys[1].t2} = ${n(lo.ring,3)} ≥ 2.5mₙ = ${2.5*g.mn} mm`],
        ...(r.gearBody==='腹板式' ? [
          ['轮缘与腹板',`轮缘径向厚度 t = ⌈3mₙ⌉ = ${Math.ceil(3*g.mn)} mm；轮缘内径 Dᵣ = df₂−2t = ${n(g.df2-2*Math.ceil(3*g.mn),3)} mm；腹板厚 c = ⌈0.3b₂⌉ = ${Math.ceil(.3*g.b2)} mm`],
          ['减重孔初值',`分布圆 Dₚ = (Dᵣ+D毂)/2 = ${n((g.df2-2*Math.ceil(3*g.mn)+lo.hubD)/2,3)} mm；4 孔，试取孔径 floor[(Dᵣ−D毂)/4] = ${Math.floor((g.df2-2*Math.ceil(3*g.mn)-lo.hubD)/4)} mm`],
        ]:[]),
      ])}
      <h3>8.2 铸造 HT200 剖分箱体</h3><p>沿用第 5 章的箱体预计算。轴承座孔长 L = ${h.lid} + ${h.wallToFace} = ${h.seatLength} mm。</p><a class="no-print" href="#shafts">返回第 5 章调整箱体与装配参数</a>
      ${eq([
        ['壁厚',`δ = max(8,⌈0.025a+1⌉) = max(8,⌈0.025×${g.a}+1⌉) = ${h.base} mm；δ₁ = max(8,⌈${o.capRatio}×${h.base}⌉) = ${h.lid} mm`],
        ['凸缘与肋厚',`b = ⌈1.5δ⌉、b₁ = ⌈1.5δ₁⌉、b₂ = ⌈2.5δ⌉ → ${dims(...h.flanges)} mm；m = ⌈0.85δ⌉ = ${h.ribs[0]} mm、m₁ = ⌈0.85δ₁⌉ = ${h.ribs[1]} mm`],
        ['径向及轴向间隙',`Δ₁ = ⌈1.2δ⌉ = ${h.radial} mm；Δ₂ = ${h.axial} mm；内腔轴向宽 Bᵢ = max(${pair[0].space},${lo.space}) + 2×${h.axial} = ${h.bodyWidth} mm`],
        ['内腔长度',`Lᵢ ≥ a + (dₐ₁ + dₐ₂)/2 + 2Δ₁ = ${g.a} + (${n(g.da1,4)}+${n(g.da2,4)})/2 + 2×${h.radial}，向上取 5 mm 倍数 = ${h.length} mm`],
        ['轴承座端面距离',`L座 = C₁ + C₂ + ${o.boss} = ${h.C1} + ${h.C2} + ${o.boss} = ${h.wallToFace} mm；凸台圆角初取 R = C₂ = ${h.C2} mm`],
        ['地脚与连接螺栓',`按表 5-1 中心距分档取 ${h.footCount}×M${h.foot}；轴承旁按 0.75×${h.foot} 取 M${h.sideBolt}；剖分面 d = (0.5～0.6) ×${h.foot} 取 M${h.caseBolt}`],
        ['端盖平面净距',`端盖包络 Dₑ = ${coverRule}；a − (DₑⅠ+DₑⅡ)/2 = ${g.a} − (${h.covers[0]}+${h.covers[1]})/2 = ${n(h.coverGap)} ≥ 3 mm`],
      ])}
      ${table(['紧固位置','规格','通孔 / mm','沉头座 / mm','C₁ 与 C₂ / mm'],[
        ['地脚',`${h.footCount} × M${h.foot}`,h.footHole,h.footSpot,dims(h.footC1,h.footC2)],
        ['轴承旁',`M${h.sideBolt}`,h.sideHole,h.sideSpot,dims(h.C1,h.C2)],
        ['箱座与箱盖',`M${h.caseBolt}`,h.caseHole,h.caseSpot,dims(h.c1,h.c2)],
      ])}
      ${table(['轴系','轴承外径 / mm','端盖包络 / mm','螺钉分布圆 / mm','螺钉孔 / mm','连接','端盖厚 / mm'],coverRows)}
      <p class="muted">端盖材料 HT150。凸缘盖按表 14-1 计算分布圆 D + 2.5d₃，外径再加 2.5d₃。嵌入式包络用表 5-1 估算，实际台阶、密封槽和伸入尺寸由表 14-2 及选用密封件确定。</p>
      <h3>8.3 润滑和密封</h3>
      ${eq([
        ['齿轮润滑方式',`v = ${n(g.v,3)} &lt; 12 m/s，采用浸油。全齿高 h = ${g.ha}+${g.hf} = ${g.ha+g.hf} mm，初取浸深 ${h.depth} mm`],
        ['油池最低需油量',`[V] = qPⅠ = ${o.oilGoal} × ${n(pair[0].P,4)} = ${n(oil,4)} L`],
        ['估计有效油池面积',`Aₒ = 0.90 LᵢBᵢ = 0.90 × ${h.length} × ${h.bodyWidth} = ${n(h.oilPlan)} mm²`],
        ['大齿轮浸油排量',`V排 = b₂[R² arccos((R−h₀)/R) − (R−h₀)√(2Rh₀−h₀²)] / 10⁶；R = ${n(R,4)}、h₀ = ${h.depth}、b₂ = ${g.b2} mm → V排 = ${n(h.displaced,5)} L`],
        ['油池深度及有效油量',`齿顶到底面 s = max[40,([V]+V排)×10⁶/Aₒ−h₀] 向上取 5 mm 倍数 = ${h.sump} mm；V估 = ${n(h.oilPlan)}×(${h.sump}+${h.depth})/10⁶−${n(h.displaced,5)} = ${n(h.oilVolume,4)} ≥ ${n(h.fillMin,4)} L`],
      ])}
      <p>按表 15-1 中小齿轮调质钢齿面的圆周速度分档，50 °C 推荐运动黏度为 ${h.viscosity} mm²/s。结合任务书中等冲击工况，按表 15-3 暂取 CKD${h.oilGrade} 闭式齿轮油，其 50 °C 黏度为 ${h.viscLow}～${h.viscHigh} mm²/s。最终牌号按实际油温复核。油池容积按矩形包络的 90% 估计。</p>
      ${table(['轴处','速度因数 dn / (mm·r/min)','轴承润滑','密封线速度 / (m/s)','油封与安装尺寸 / mm'],pair.map(s=>{
        const d=s.dSeal, f=felt[d];
        return [s.name,`${s.bearing.d} × ${n(s.n,3)} = ${n(s.dn,0)}`,o.bearingLub==='grease'?'通用锂基脂 2 号、设挡油件':'油润滑、设回油或导油结构',
          `π × ${d} × ${n(s.n,3)} / 60000 = ${n(s.sealSpeed,3)}`,
          o.seal==='felt'?`毡圈 ${dims(f[0],f[1],f[2])}，槽 D₀ × d₀ × b = ${dims(f[3],f[4],f[5])}，铸铁槽长 ≥ 15`:o.seal==='skeleton'?`B 型骨架油封 ${dims(d,({30:42,32:45,35:50,38:55,40:55,42:55,45:62,50:68,55:72,60:80})[d],d===30?7:8)}（表 15-11）`:`J 形 ${dims(d,d+25,12)}，座孔深 10～11`];
      }))}
      <p>脂润滑时在轴承内侧预留挡油盘位置，使稀油与润滑脂隔开。箱体剖分面涂密封胶，禁止加垫片，以保证轴承座孔配合。</p><h3>8.4 附件与外形尺寸</h3>
      ${table(['附件','规格或初值','装配位置'],[
        ['窥视孔盖',`盖 ${dims(h.peek.coverL,h.peek.coverB)}，孔距 ${dims(h.peek.holeL,h.peek.holeB)}，开口 ${dims(h.peek.openingL,h.peek.openingB)}，厚 ${h.peek.peekThick}，圆角 R${h.peek.peekR}，${h.peek.peekCount}×φ${h.peek.peekHole}（M${h.peek.bolt}）`,'按表 14-4 中心距分档，置于箱盖可观察啮合处，配密封垫'],
        ['通气塞','M20 × 1.5，外径 φ30 mm','箱盖上部'],
        ['油标尺',`M${h.foot>=20?20:16}，油面按距池底约 ${h.sump+h.depth} mm 标记`,'布置在易观测侧面，倾角约 45°'],
        ['放油螺塞','M20 × 1.5，外径 30、长 30、六方对边 21 mm，配密封垫','油池最低点'],
        ['定位销',`2 × 圆锥销 φ${h.pinD} × ${h.pinL}，总夹厚 ${h.flanges[0]+h.flanges[1]} mm`,'剖分面非对称布置'],
        ['启盖螺钉',`2 × M${h.caseBolt} × ${Math.max(30,Math.ceil((h.flanges[1]+12)/5)*5)}`,'箱盖凸缘，螺纹长度大于凸缘厚'],
        ['吊耳 / 吊钩初估',`吊耳 d × K × e × b = ${dims(...h.liftEye)}；吊钩 B × H × h × r × b = ${dims(...h.liftHook)}`,'按箱盖及整机实际质量复核起吊件'],
        ['箱体外廓包络',`${dims(...h.overall)} mm（长 × 宽 × 高）`,'用于初步布置和装配图草图'],
      ])}`,
    '《机械设计课程设计》第 5 版表 5-1、第 14–15 章、教师课件第 44–62 页和第 9 号参考设计结构。');
  }

  function review(r) {
    const {gear:g,shafts:s,motor:m,work:w,housing:h,options:o}=r;
    let body='';
    if(g&&s&&h) {
      const life=Math.min(...s.flatMap(a=>a.bearingChecks.map(c=>c.life)));
      body=table(['校核项目','主要结果','状态'],[
        ['动力与带速',`${m.id}，实际带速 ${n(r.actualV,5)} m/s，偏差 ${n(g.speedError,4)}%`,ok(m.P>=w.Pd&&Math.abs(g.speedError)<=o.errorLimit)],
        ['齿轮疲劳强度',`中心距 ${g.a} mm，齿数 ${g.z1}/${g.z2}，最小许用/计算应力比 ${n(g.margin,3)}`,ok(g.margin>=1)],
        ['密封段至轴承段台阶',`高速轴 ${s[0].bearing.d-s[0].dSeal} mm，低速轴 ${s[1].bearing.d-s[1].dSeal} mm，推荐 1～3 mm`,ok(s.every(x=>x.bearing.d-x.dSeal<=3),'符合','待复核')],
        ['轴承内径差',`${s[1].bearing.d} − ${s[0].bearing.d} = ${s[1].bearing.d-s[0].bearing.d} mm，老师图 2 要求 ≥ 5 mm`,ok(s[1].bearing.d-s[0].bearing.d>=5)],
        ['D 截面弯扭强度',s.map(x=>x.name+' '+n(x.sectionD.sigma,3)+' MPa').join('，'),ok(s.every(x=>x.sectionD.required<=x.sectionD.d))],
        ['轴的弯扭强度',`高速轴 ${n(s[0].worst.sigma,3)} MPa；低速轴 ${n(s[1].worst.sigma,3)} MPa`,ok(s.every(x=>x.worst.required<=x.worst.d))],
        ['轴承寿命与静载荷',`最短基本额定寿命 ${n(life,0)} h，要求 ${w.life} h`,ok(s.every(x=>x.bearingChecks.every(c=>c.ok)))],
        ['键的挤压与剪切',`共 ${s.flatMap(x=>x.keys).length} 处平键`,ok(s.every(x=>x.keys.every(k=>k.ok)))],
        ['箱体几何及润滑初算',`端盖径向净距 ${n(h.coverGap)} mm，估算油量 ${n(h.oilVolume,3)} L`,ok(h.ok)],
      ]);
    } else body=incomplete(r.error||'请先完成前序章节。');
    return heading(8,body+`<h3>装配图复核项</h3>
      <ul class="checklist">
        <li>按实际卷筒轴伸确认输出联轴器两端配孔和轴向安装长度。${o.drumBore?`当前指定卷筒侧轴孔 φ${o.drumBore} mm。`:'当前暂按卷筒侧与减速器侧同孔径。'}</li>
        <li>复核定位肩、套筒和游动端间隙，确定轴承配合、公差、圆角及端盖和密封槽。检查手工装配顺序与拆装空间。</li>
        <li>在 A1 装配图核对端盖、附件、螺栓、箱体和轮体的空间关系，按油池实际形状复核油量与油位。核定轴肩应力集中、起吊承载和实际油品。</li>
        <li>从定稿装配图提取低速轴、大齿轮的 A2 零件图参数，包括尺寸公差、表面粗糙度、键槽和啮合特性表。</li>
      </ul>`);
  }

  function references() {
    return heading(9,`<ol class="checklist">
      <li>武汉科技大学《课程设计任务书》，设计要求、说明书目录与第 1–42 号原始数据附表。</li>
      <li>《机械设计基础课程设计》教师课件，第 13–23 页传动与齿轮，第 25–41 页轴系与键，第 44–62 页箱体、附件及润滑。<a href="../相关资料/机械设计基础课程设计211220.pdf">打开课件</a></li>
      <li>陶平主编《机械设计基础》第 2 版，华中科技大学出版社，2021。例 10-1、10-2（第 164～171 页）、第 13 章、表 14-1（第 253 页）、表 14-4（第 260 页）、例 14-1（第 262～266 页）。</li>
      <li>唐增宝、常建娥主编《机械设计课程设计》第 5 版，华中科技大学出版社，2017。表 2-1/2、5-1、11-28、12-5、13-7、14-1/2、15-8/9、16-1/2。</li>
      <li>教师补充图 1《轴承径向力及深沟球轴承轴向力计算》与图 2《轴段尺寸及装配关系》（图 2 为说明性命名）。</li>
      <li>项目内上一届第 9 号《课程设计说明书》32 张照片，用于核对设计流程、轴系模板及附件布置。</li>
    </ol><p class="muted">表列型号按课内教材版本登记。页面先保留计算精度，再圆整规格及显示数值，手工代入已显示的小数时会有尾数差。</p>`);
  }

  function render() {
    const activeId=document.activeElement?.id;
    const task=taskNo?tasks[taskNo-1]:custom;
    current=design(task,options);
    document.getElementById('overview').innerHTML=overview(current);
    report.innerHTML=[
      brief(current),scheme(),power(current),gears(current),shafts(current),bearings(current),keys(current),
      housing(current),review(current),references(),
    ].join('');
    window.renderReducerDiagrams(current);
    if(activeId) document.getElementById(activeId)?.focus({preventScroll:true});
    document.getElementById('announcement').textContent=(taskNo?`第 ${taskNo} 号`:'自定义工况')+
      (current.error?` · ${current.error}`:'计算已更新');
  }

  taskSelect.addEventListener('change',()=>{
    const selected=Number(taskSelect.value);
    custom=taskNo?{...tasks[taskNo-1]}:custom;
    taskNo=selected;
    Object.assign(options,{motor:'auto',gearChoice:'auto',shaftHigh:'auto',shaftLow:'auto'});
    render();
  });

  const gearsAffecting=new Set(['motor','etaC','etaB','etaG','etaDrum','ranking','material','initial','rotation','K','phi','beta0','minA','stepA','teeth','module','extraWidth','grade','errorLimit']);
  report.addEventListener('change',event=>{
    const el=event.target, key=el.dataset.option, customKey=el.dataset.custom;
    if(customKey) {
      if(!el.reportValidity()) return;
      custom[customKey]=el.valueAsNumber;
      Object.assign(options,{motor:'auto',gearChoice:'auto',shaftHigh:'auto',shaftLow:'auto'});
    }
    if(key) {
      options[key]=typeof defaults[key]==='number'?Number(el.value):el.value;
      if(key==='layout') Object.assign(options,el.value==='teacher'?{collar:15,assemblyGap:30}:{collar:6,assemblyGap:25});
      if(gearsAffecting.has(key)) options.gearChoice='auto';
      if(key!=='shaftHigh'&&key!=='shaftLow') Object.assign(options,{shaftHigh:'auto',shaftLow:'auto'});
    }
    if(customKey||key) render();
  });

  document.getElementById('reset').addEventListener('click',()=>{
    options={...defaults};
    if(!taskNo) custom={...tasks[9]};
    render();
  });
  document.getElementById('print').addEventListener('click',()=>{
    const baseTitle=document.title;
    document.title=`减速器计算说明书 - ${taskNo?`第 ${taskNo} 号`:'自定义工况'}`;
    window.print();
    document.title=baseTitle;
  });
  window.addEventListener('resize',()=>{
    cancelAnimationFrame(window.reducerResize);
    window.reducerResize=requestAnimationFrame(()=>window.renderReducerDiagrams(current));
  });
  document.getElementById('chapters').addEventListener('click',event=>{
    const link=event.target.closest('a');
    if(!link) return;
    document.querySelector('#chapters [aria-current]')?.removeAttribute('aria-current');
    link.setAttribute('aria-current','location');
  });
  render();
  const notice=document.getElementById('usage-notice');
  notice.addEventListener('cancel',event=>event.preventDefault());
  notice.showModal();
})();
