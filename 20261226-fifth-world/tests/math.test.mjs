import test from 'node:test';
import assert from 'node:assert/strict';
import {readdir,readFile} from 'node:fs/promises';
import {mathML} from '../tools/math.mjs';

const body=tex=>mathML(tex).split('<semantics>')[1].split('<annotation ')[0];
const symbols=tex=>body(tex).replace(/<[^>]+>/g,'').replaceAll('\u2061','');
const decoded=s=>s.replaceAll('&quot;','"').replaceAll('&apos;',"'").replaceAll('&lt;','<').replaceAll('&gt;','>')
  .replaceAll('&#9;','\t').replaceAll('&#10;','\n').replaceAll('&#13;','\r').replaceAll('&amp;','&');

test('行内和独立公式只改变 display，源式在标签与 TeX 注释中都能原样取回',()=>{
  const tex='0<x<2,\\quad y>0\r\n\\text{甲 & 乙 "丙" \'丁\' <img src=x> &lt;}';
  const inline=mathML(tex);
  assert.equal(mathML(tex,true),inline.replace('display="inline"','display="block"'));
  assert.match(inline,/^<math xmlns="http:\/\/www.w3.org\/1998\/Math\/MathML" display="inline" /);
  assert.equal(decoded(inline.match(/aria-label="([^"]*)"/)[1]),tex);
  assert.equal(decoded(inline.match(/<annotation encoding="application\/x-tex">([^<]*)<\/annotation>/)[1]),tex);
  assert.doesNotMatch(inline,/<img|[\r\n]/);
  assert.match(body(tex),/<mo>&lt;<\/mo>/);
  assert.match(body(tex),/甲 &amp; 乙 &quot;丙&quot; &apos;丁&apos; &lt;img src=x&gt; &amp;lt;/);
});

test('简写分式逐记号取参，带括号的分子、分母及根式保留分组',()=>{
  assert.ok(body('\\frac13').includes('<mfrac><mn>1</mn><mn>3</mn></mfrac>'));
  assert.ok(body('\\frac2a').includes('<mfrac><mn>2</mn><mi>a</mi></mfrac>'));
  assert.ok(body('\\sqrt7/4').includes('<msqrt><mn>7</mn></msqrt><mo>/</mo><mn>4</mn>'));
  const expr=body('\\frac{15}{\\sqrt{1-h^2}}=0.375.');
  assert.match(expr,/<mfrac><mrow><mn>15<\/mn><\/mrow><mrow><msqrt>.*<\/msqrt><\/mrow><\/mfrac>/);
  assert.ok(expr.includes('<mn>0.375</mn><mo>.</mo>'));
});

test('上下标、复合下标、导数、角度、共轭及波浪号附着在对应底数上',()=>{
  assert.equal(body('D_1^2'),body('D^2_1'));
  assert.ok(body("F'_a").includes('<msubsup><mi>F</mi><mi>a</mi><mo>′</mo></msubsup>'));
  assert.ok(body('W_i^*').includes('<msubsup><mi>W</mi><mi>i</mi><mo>∗</mo></msubsup>'));
  assert.ok(body('P_{p\\to q}').includes('<msub><mi>P</mi><mrow><mi>p</mi><mo>→</mo><mi>q</mi></mrow></msub>'));
  assert.ok(body('90^\\circ').includes('<msup><mn>90</mn><mo>∘</mo></msup>'));
  assert.match(body("\\widetilde h''"),/<msup><mover accent="true"><mi>h<\/mi>.*˜.*<\/mover><mo>″<\/mo><\/msup>/);
  assert.equal(symbols('\\bar a b,\\tilde s'),'a¯b,s˜');
});

test('嵌套绝对值、半开区间、集合、内积与随内容伸缩的定界符',()=>{
  const nested='\\big||\\theta|-\\pi\\big|\\le0.03';
  assert.equal(symbols(nested),'||θ|−π|≤0.03');
  assert.equal((body(nested).match(/minsize="1.2em"/g)??[]).length,2);
  assert.equal(symbols('s\\in[-1,1),\\ (-\\pi,\\pi]'),'s∈[−1,1),(−π,π]');
  assert.equal(symbols('\\{5,4\\},\\langle P,Q\\rangle'),'{5,4},⟨P,Q⟩');
  assert.match(body('|z|^2'),/<msup><mrow>.*\|.*<mi>z<\/mi>.*\|.*<\/mrow><mn>2<\/mn><\/msup>/);
  assert.match(body('\\left|\\frac12\\right|'),/stretchy="true">\|<\/mo><mfrac>.*<\/mfrac><mo .*stretchy="true">\|/);
});

test('函数、双线体、算符、显式间距与编号',()=>{
  assert.equal(symbols('H^2\\times\\mathbb R,\\mathbb{R}'),'H2×ℝ,ℝ');
  assert.equal(symbols('a\\bmod3\\ne b,\\Delta\\phi\\approx\\varphi'),'amod3≠b,Δϕ≈φ');
  assert.match(body('\\cosh^2u'),/<msup><mi mathvariant="normal">cosh<\/mi><mn>2<\/mn><\/msup><mo>\u2061<\/mo>/);
  assert.ok(body('\\operatorname{atan2}(x,y)').includes('<mi mathvariant="normal">atan2</mi>'));
  const expr=body('39\\,762,\\ x\\quad y\\qquad z\\tag{F}');
  for(const width of ['0.1667','0.3333','1','2']) assert.ok(expr.includes('<mspace width="'+width+'em"/>'));
  assert.ok(expr.includes('<mtext>(F)</mtext>'));
});

test('矩阵分行分列，对齐环境按 & 分栏，中文作为正文嵌入',()=>{
  const matrix=body('\\begin{pmatrix}a&b\\\\c&d\\end{pmatrix}');
  assert.equal(matrix.match(/<mtr>/g).length,2);
  assert.equal(matrix.match(/<mtd /g).length,4);
  assert.match(matrix,/stretchy="true">\(<\/mo><mtable>.*<\/mtable><mo .*stretchy="true">\)/);
  const aligned=body('\\begin{aligned}\\text{先双曲后平}&=x\\\\\\text{先平后双曲}&=y\\end{aligned}');
  assert.match(aligned,/<mtd columnalign="right"><mtext>先双曲后平<\/mtext><\/mtd><mtd columnalign="left"><mo>=/);
  assert.ok(body('W_{\\text{复印}}').includes('<mtext>复印</mtext>'));
});

test('未知命令、缺失参数、未配对的分组、异常表格与非法字符明确失败',()=>{
  for(const tex of ['','\\unknown{x}','\\constructor','a_{1','\\frac{x}','x_','x_i_j','x^2^3',
    '|z','\\left(1','\\bigl(x\\bigr\\}','\\text{未闭合','\\begin{pmatrix}a&b\\\\c\\end{pmatrix}',
    '\\begin{aligned}a&b\\end{pmatrix}','\\begin{array}a\\end{array}','\u0000','\ud800']) {
    assert.throws(()=>mathML(tex),SyntaxError,tex);
  }
});

test('docs 与 review 中四种定界符内的全部公式都能排版并取回原式',async t=>{
  const pattern=/\$\$([\s\S]*?)\$\$|\\\[([\s\S]*?)\\\]|\$([^$\n]+)\$|\\\((.*?)\\\)/g;
  let block=0,inline=0;
  for(const dir of ['docs','review']) {
    const folder=new URL('../'+dir+'/',import.meta.url);
    for(const name of await readdir(folder,{recursive:true})) {
      if(!name.endsWith('.md')) continue;
      const source=await readFile(new URL(name,folder),'utf8');
      const prose=source.replace(/^\x60{3}[^\n]*\n[\s\S]*?^\x60{3}[^\n]*$/gm,'').replace(/\x60[^\x60\n]*\x60/g,'');
      assert.doesNotMatch(prose.replace(pattern,''),/\$|\\[()[\]]/,name+' 公式定界符未闭合');
      for(const [,dollar,bracket,single,paren] of prose.matchAll(pattern)) {
        const display=dollar!==undefined||bracket!==undefined;
        const tex=dollar??bracket??single??paren;
        const label=name+' '+tex;
        let xml;
        assert.doesNotThrow(()=>{xml=mathML(tex,display);},label);
        assert.equal(decoded(xml.match(/<annotation encoding="application\/x-tex">([^<]*)<\/annotation>/)[1]),tex,label);
        assert.doesNotMatch(xml.split('<semantics>')[1].split('<annotation ')[0],/\\[A-Za-z]/,label);
        if(display) block++;
        else inline++;
      }
    }
  }
  assert.ok(block>=45&&inline>=700);
  t.diagnostic('独立公式 '+block+'，行内公式 '+inline);
});
