// 手册构建用的 TeX 子集。只输出原生 MathML，不解释宏、HTML 或外部资源。
const entities={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;','\r':'&#13;','\n':'&#10;','\t':'&#9;'};
const escape=s=>s.replace(/[&<>"'\r\n\t]/g,c=>entities[c]);
const row=content=>'<mrow>'+content+'</mrow>';
const space=width=>'<mspace width="'+width+'em"/>';
const op=s=>'<mo>'+escape(s)+'</mo>';
const normal=s=>'<mi mathvariant="normal">'+escape(s)+'</mi>';

const identifiers={
  alpha:'α',beta:'β',delta:'δ',varepsilon:'ε',theta:'θ',lambda:'λ',pi:'π',rho:'ρ',sigma:'σ',
  tau:'τ',phi:'ϕ',varphi:'φ',psi:'ψ',omega:'ω',ell:'ℓ'
};
const operators={
  pm:'±',times:'×',approx:'≈',sim:'∼',le:'≤',ge:'≥',ne:'≠',in:'∈',to:'→',mapsto:'↦',
  cdot:'⋅',wedge:'∧',circ:'∘',oplus:'⊕',angle:'∠',ldots:'…',dots:'…',bmod:'mod'
};
const functions=new Set('arg arctan cos cosh coth det exp ln log sin sinh tan tanh'.split(' '));
const spaces={',':0.1667,' ':0.3333,quad:1,qquad:2};
const fences={'(':')','[':']','|':'|','\\{':'\\}','\\langle':'\\rangle'};
const glyphs={'\\{':'{','\\}':'}','\\langle':'⟨','\\rangle':'⟩'};
const sized={'\\left':'\\right','\\bigl':'\\bigr','\\big':'\\big'};
const blackboard={C:'ℂ',H:'ℍ',N:'ℕ',P:'ℙ',Q:'ℚ',R:'ℝ',Z:'ℤ'};

// 普通定界符只包住自己的内容。显式的 \left…\right 和矩阵括号随内容伸缩。
function fenced(left,body,right,size='') {
  const attrs=size==='\\left'?'stretchy="true"':size?
    'stretchy="true" minsize="1.2em" maxsize="1.2em"':'stretchy="false"';
  const side=(c,form)=>'<mo fence="true" form="'+form+'" '+attrs+'>'+escape(glyphs[c]??c)+'</mo>';
  return row(side(left,'prefix')+body+side(right,'postfix'));
}

export function mathML(source,display=false) {
  if(typeof source!=='string') throw new TypeError('公式须为字符串');
  if(/[\x00-\x08\x0b\x0c\x0e-\x1f\ud800-\udfff\ufffe\uffff]/u.test(source)) throw new SyntaxError('公式含非法 XML 字符');
  const tokens=source.match(/\\(?:[A-Za-z]+|.)|./gsu)??[];
  let pos=0;
  function fail(reason) {
    throw new SyntaxError(reason+'（公式第 '+(pos+1)+' 个记号附近）');
  }
  function peek() {
    while(/^\s$/u.test(tokens[pos]??'')) pos++;
    return tokens[pos];
  }
  function take() {
    const token=peek();
    if(token===undefined) fail('公式意外结束');
    pos++;
    return token;
  }
  function expect(token) {
    if(peek()!==token) fail('缺少 '+token);
    pos++;
  }
  // 文本、函数名、标签及环境名均不展开宏。文本中的空格按原文保留。
  function literal() {
    expect('{');
    let result='';
    while(pos<tokens.length) {
      const token=tokens[pos++];
      if(token==='}') return result;
      if(/^\\[{}&%$#_ ]$/.test(token)) result+=token.slice(1);
      else if(token==='{'||token.startsWith('\\')) fail('文本中不支持 '+token);
      else result+=token;
    }
    fail('文本缺少 }');
  }
  function group() {
    const body=sequence(t=>t==='}');
    expect('}');
    return row(body);
  }
  function pair(size,left) {
    if(!Object.hasOwn(fences,left)) fail('不支持的左定界符 '+left);
    // 半开区间也允许 (a,b] 或 [a,b)。
    const matches=t=>t===fences[left]||((left==='('||left==='[')&&(t===')'||t===']'));
    const body=sequence(size?t=>t===sized[size]:matches);
    if(size) expect(sized[size]);
    const right=take();
    if(!matches(right)) fail('左右定界符不匹配 '+left+' '+right);
    return fenced(left,body,right,size);
  }
  function table() {
    const env=literal();
    if(env!=='pmatrix'&&env!=='aligned') fail('不支持的环境 '+env);
    const aligned=env==='aligned';
    let rows='',columns=aligned?2:0;
    while(peek()!=='\\end') {
      const cells=[];
      do {
        if(cells.length) expect('&');
        const body=sequence(t=>t==='&'||t==='\\\\'||t==='\\end');
        if(!body) fail('空表格单元');
        const align=aligned?(cells.length?'left':'right'):'center';
        cells.push('<mtd columnalign="'+align+'">'+body+'</mtd>');
      } while(peek()==='&');
      columns||=cells.length;
      if(cells.length!==columns) fail(env+' 每行应有 '+columns+' 列');
      rows+='<mtr>'+cells.join('')+'</mtr>';
      if(peek()!=='\\end') expect('\\\\');
    }
    if(!rows) fail('空环境 '+env);
    expect('\\end');
    if(literal()!==env) fail('环境未正确结束 '+env);
    const body='<mtable'+(aligned?' columnalign="right left" columnspacing="0em"':'')+'>'+rows+'</mtable>';
    return aligned?body:fenced('(',body,')','\\left');
  }
  // 无花括号的参数只吃一个记号，故 \frac13、\frac2a 和 x^2y 均保留 TeX 原义。
  function argument() {
    return atom(take(),true);
  }
  function atom(token,single=false) {
    if(token==='{') return group();
    if(Object.hasOwn(fences,token)) return pair('',token);
    if(Object.hasOwn(sized,token)) return pair(token,take());
    if(token==='\\begin') return table();
    if(token==='\\frac') return '<mfrac>'+argument()+argument()+'</mfrac>';
    if(token==='\\sqrt') {
      if(peek()==='[') fail('不支持带次数的根号');
      return '<msqrt>'+argument()+'</msqrt>';
    }
    if(token==='\\text') return '<mtext>'+escape(literal())+'</mtext>';
    if(token==='\\tag') return row(space(2)+'<mtext>('+escape(literal())+')</mtext>');
    if(token==='\\operatorname') return normal(literal());
    if(token==='\\mathbb') {
      const name=peek()==='{'?literal():take();
      if(!Object.hasOwn(blackboard,name)) fail('不支持的双线体 '+name);
      return normal(blackboard[name]);
    }
    if(token==='\\bar'||token==='\\tilde'||token==='\\widetilde') {
      const mark=token==='\\bar'?'¯':'˜';
      return '<mover accent="true">'+argument()+'<mo stretchy="'+(token==='\\widetilde')+'">'+mark+'</mo></mover>';
    }
    if(token.startsWith('\\')) {
      const name=token.slice(1);
      if(Object.hasOwn(identifiers,name)) return '<mi>'+identifiers[name]+'</mi>';
      if(name==='Delta'||name==='infty') return normal(name==='Delta'?'Δ':'∞');
      if(Object.hasOwn(operators,name)) return op(operators[name]);
      if(Object.hasOwn(spaces,name)) return space(spaces[name]);
      if(functions.has(name)) return normal(name);
      fail('不支持的公式命令 '+token);
    }
    if(/^[0-9]$/.test(token)) {
      let digits=token;
      if(!single) {
        while(/^[0-9]$/.test(tokens[pos])) digits+=tokens[pos++];
        if(tokens[pos]==='.'&&/^[0-9]$/.test(tokens[pos+1])) {
          digits+=tokens[pos++];
          while(/^[0-9]$/.test(tokens[pos])) digits+=tokens[pos++];
        }
      }
      return '<mn>'+digits+'</mn>';
    }
    if(/^\p{Script=Han}$/u.test(token)) return '<mtext>'+escape(token)+'</mtext>';
    if(/^\p{L}$/u.test(token)) return '<mi>'+escape(token)+'</mi>';
    if(token==='-'||token==='*') return op(token==='-'?'−':'∗');
    if(/^[+,./=<>]$/.test(token)) return op(token);
    fail('意外的公式记号 '+token);
  }
  function scripts(base) {
    let sub='',sup='';
    while(peek()==='_'||peek()==='^'||peek()==="'") {
      const mark=take();
      if(mark==='_') {
        if(sub) fail('重复下标');
        sub=argument();
      } else {
        if(sup) fail('重复上标');
        if(mark==="'") {
          let count=1;
          while(peek()==="'") {pos++;count++;}
          sup=op(['','′','″','‴'][count]??'′'.repeat(count));
        } else sup=argument();
      }
    }
    if(!sub&&!sup) return base;
    const tag=sub&&sup?'msubsup':sub?'msub':'msup';
    return '<'+tag+'>'+base+sub+sup+'</'+tag+'>';
  }
  function sequence(stop) {
    let out='',previous='';
    while(peek()!==undefined&&!stop(peek())) {
      const token=take();
      const base=atom(token);
      const isFn=token==='\\operatorname'||(token.startsWith('\\')&&functions.has(token.slice(1)));
      const kind=isFn?'function':base.startsWith('<mo>')||base.startsWith('<mspace ')?'operator':
        Object.hasOwn(fences,token)||Object.hasOwn(sized,token)?'fence':'value';
      if(previous==='function'&&kind!=='operator') {
        out+=op('\u2061'); // 函数作用，保留 cosh² u 的读法。
        if(kind!=='fence') out+=space(0.1667);
      } else if(isFn&&(previous==='value'||previous==='fence')) out+=space(0.1667);
      out+=scripts(base);
      previous=kind;
    }
    return out;
  }
  const body=sequence(()=>false);
  if(!body) fail('空公式');
  const tex=escape(source);
  return '<math xmlns="http://www.w3.org/1998/Math/MathML" display="'+(display?'block':'inline')+
    '" aria-label="'+tex+'"><semantics>'+row(body)+'<annotation encoding="application/x-tex">'+tex+
    '</annotation></semantics></math>';
}
