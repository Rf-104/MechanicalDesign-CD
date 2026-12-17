// Render the notation used in the course report with browser-native MathML.
(() => {
  const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const row = content => '<mrow>'+content+'</mrow>';
  const atom = (tag,value) => '<'+tag+'>'+escape(value)+'</'+tag+'>';
  const subs='₀₁₂₃₄₅₆₇₈₉ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥ₊ᵦ', normal='0123456789aehijklmnoprstuv+β';
  const supers='⁰¹²³⁴⁵⁶⁷⁸⁹ᴴⱽʰ', raised='0123456789HVh';
  const closes={'(':')','[':']','{':'}','⌈':'⌉','⟨':'⟩'};
  const replacements={'P𝑤':'P_w','n𝑤':'n_w','T𝑤':'T_w','P𝑑':'P_d','Zᴇ':'Z_E','Zʜ':'Z_H','σH':'σ_H','σF':'σ_F','YFa':'Y_Fa','YSa':'Y_Sa','φd':'φ_d','Cmin':'C_min','hf':'h_f','df':'d_f','εα':'ε_α','εβ':'ε_β','εγ':'ε_γ','ηc':'η_c','ηb':'η_b','ηg':'η_g','ηd':'η_d'};
  const aliases=new RegExp(Object.keys(replacements).join('|'),'gu');
  function expression(source) {
    const chars=Array.from(source.replace(aliases,s=>replacements[s]));
    let pos=0;
    function parse(end='') {
      const terms=[];
      let product=[], denominator=null;
      function flush() {
        if(denominator!==null) product=['<mfrac>'+row(product.join(''))+row(denominator.join(''))+'</mfrac>'];
        denominator=null;
      }
      while(pos<chars.length && chars[pos]!==end) {
        const ch=chars[pos++];
        if(ch===' ') continue;
        if(ch==='/') {flush();denominator=[];continue;}
        if('×·'.includes(ch)) flush();
        if('+-−≤≥≈→<>，,～'.includes(ch)) {
          flush();terms.push(...product,atom('mo',ch));product=[];continue;
        }
        let node;
        if((ch==='√'||ch==='∛') && closes[chars[pos]]) {
          const inner=parse(closes[chars[pos++]]);
          node=ch==='√'?'<msqrt>'+inner+'</msqrt>':'<mroot>'+inner+'<mn>3</mn></mroot>';
        } else if(closes[ch]) {
          const inner=parse(closes[ch]);
          node=row(atom('mo',ch)+inner+atom('mo',closes[ch]));
        } else if(/[0-9]/.test(ch)) {
          let value=ch;
          while(pos<chars.length && /[0-9.]/.test(chars[pos])) value+=chars[pos++];
          node=atom('mn',value);
        } else if(/[\u3400-\u9fff]/u.test(ch)) {
          let value=ch;
          while(pos<chars.length && /[\u3400-\u9fff]/u.test(chars[pos])) value+=chars[pos++];
          node=atom('mtext',value);
        } else {
          const word=chars.slice(pos-1,pos+6).join('').match(/^(arccos|round|floor|atan|asin|sin|cos|tan|max|min|MPa|mm|kW|r\/min|m\/s)/);
          if(word) {pos+=word[0].length-1;node=atom('mtext',word[0]);}
          else node=atom(/[×·π°%]/.test(ch)?'mo':'mi',ch);
        }
        let sub='',sup='';
        if(chars[pos]==='_') {
          pos++;
          const suffix=chars.slice(pos).join('');
          const name=suffix.match(/^\{([^{}]+)\}/u)?.[1] || suffix.match(/^(min|Fa|Sa|.)/u)[0];
          if(suffix.startsWith('{')) pos+=2;
          sub=name;pos+=Array.from(name).length;
        }
        while(pos<chars.length && (subs.includes(chars[pos])||'ⅠⅡⅢ'.includes(chars[pos]))) {
          const c=chars[pos++];sub+=subs.includes(c)?normal[subs.indexOf(c)]:c;
        }
        while(pos<chars.length && supers.includes(chars[pos])) sup+=raised[supers.indexOf(chars[pos++])];
        if(sub && sup) node='<msubsup>'+node+atom('mtext',sub)+atom('mn',sup)+'</msubsup>';
        else if(sub) node='<msub>'+node+atom('mi',sub)+'</msub>';
        else if(sup) node='<msup>'+node+atom('mi',sup)+'</msup>';
        if(chars.slice(pos,pos+6).join('')==='^(1/3)') {pos+=6;node='<mroot>'+node+'<mn>3</mn></mroot>';}
        (denominator===null?product:denominator).push(node);
      }
      if(end && chars[pos]===end) pos++;
      flush();return row(terms.concat(product).join(''));
    }
    return parse();
  }

  window.courseFormula = raw => raw.replaceAll('&gt;','>').replaceAll('&lt;','<').split('；').map(clause=>{
    // Separate equality steps so long substitutions wrap at an equals sign.
    return '<div class="math-line">'+clause.split('=').map((part,i)=>{
      const math=expression(part.trim());
      return '<span class="math-step">'+(i?'<span class="equals">=</span>':'')+
        '<math display="inline" aria-label="'+escape(part.trim()).replaceAll('"','&quot;')+'"><mstyle displaystyle="true">'+math+'</mstyle></math></span>';
    }).join('')+'</div>';
  }).join('');
})();
