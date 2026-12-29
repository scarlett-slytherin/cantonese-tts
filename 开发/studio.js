'use strict';
const e=createYue(ToJyutping,OpenCC,readCues,makeNumerals,bundle.data,usageRules);
const $=id=>document.getElementById(id);
function el(tag,txt='',cls=''){const node=document.createElement(tag);node.className=cls;node.textContent=txt;return node}
function action(label,fn,cls=''){const b=el('button',label,cls);b.onclick=fn;return b}
function modal(title,...nodes){$('title').textContent=title;$('content').replaceChildren(...nodes);if(!$('modal').open)$('modal').showModal()}
const closeBox=()=>$('modal').close();
$('close').onclick=closeBox;
let timer;
function say(txt){clearTimeout(timer);$('toast').textContent=txt;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,4200)}
const tips={
  plain:'选择粤语或广东话音色，粘贴口播稿。纯文本平台会自行选音，改粤拼不会改变口播字面。',
  heygen:'选择 Cantonese (Traditional) 音色，粘贴口播稿。品牌词可在 Brand Glossary 试听并设定。',
  tencent:'在文本驱动中选粤语音色，粘贴口播稿，逐个试听多音字。也可用审定音频驱动。',
  ali:'将口播稿传给支持粤语的音色，例如 longanyue_v3。先核对模型和地域。',
  azure:'下载 SSML。重点词及指定的读音用 zh-HK 的 SAPI 标记，其他部分由音色自然朗读。',
  google:'下载 yue-HK 的 JSON 请求体。文件使用纯文字，不能强制粤拼读音。JSONL 需逐行发送。'
};
let mode='oral',doc=null,files={},edits={},filter=false,dirty=false,dict=[],shown=[],fileName='',speaking=false,pageSize=60,limit=60;
const hasEdits=()=>Object.keys(edits).length>0;
const canReset=()=>!hasEdits()||confirm('重新生成会清除本次逐句修改，自定义词表会保留。继续吗？');
const stop=()=>{if(speaking)window.speechSynthesis?.cancel();speaking=false;$('listen').textContent='▷ 试听口播'};
function buttons(off){for(const id of ['copy','format','download','peek','compare','filter','listen'])$(id).disabled=off}
function stale(){
  dirty=true;buttons(true);stop();$('error').textContent='';$('status').textContent='输入已更新';$('cues').replaceChildren(el('p','点击「生成粤语口播稿」更新结果。','meta'));$('count').textContent='';$('filter').hidden=true;$('tryFaan').hidden=true;
  $('info').textContent=(fileName||'SRT、VTT 或 TXT')+' · '+$('src').value.length+' 字符';
}
const prefs=()=>({region:$('region').value,percent:$('percent').value,mode});
function updateSample(){
  $('previewStyle').textContent='示例　'+e.plain(e.run('同比增长3.5%',prefs()));
}
function switchUsage(){
  updateSample();
  if(!dirty&&!hasEdits())generate();
  else stale();
}
$('region').onchange=switchUsage;$('percent').onchange=switchUsage;
function setMode(v){
  if(v===mode)return;
  mode=v;for(const id of ['oral','literal'])$(id).classList.toggle('active',id===mode);
  updateSample();stale();
}
function refreshPlatform(reset=true){
  const platform=$('platform').value;$('tips').textContent=tips[platform];
  if(reset){
    const prefix=platform==='azure'?'Azure':platform==='google'?'Google':'口播稿';
    $('format').value=Object.keys(files).find(x=>x.startsWith(prefix))||'口播稿.txt';
  }
}
function generate(reset=true) {
  if(reset&&!canReset())return;
  const old=$('format').value,scroll=$('cues').scrollTop;
  try{
    const next=e.run($('src').value,{...prefs(),custom:$('custom').value,edits:reset?{}:edits});
    if(/\.(srt|vtt)$/i.test(fileName)&&next.format==='txt')throw Error('文件中没有有效时间码，请检查格式。');
    const nextFiles=e.outputs(next);
    stop();doc=next;files=nextFiles;dirty=false;
    if(reset){edits={};filter=false;limit=pageSize}
    $('error').textContent='';$('info').textContent=(fileName||doc.format.toUpperCase())+' · '+doc.cues.length+' 条';
    $('pc').textContent=($('custom').value.trim()?$('custom').value.trim().split('\n').length+' 行':'');
    $('tryFaan').hidden=!Object.hasOwn(files,'仅供试音-返读翻.txt');
    $('format').replaceChildren(...Object.keys(files).map(k=>new Option(k,k)));
    if(!reset&&Object.hasOwn(files,old))$('format').value=old;else refreshPlatform();
    buttons(false);render();
    if(!reset)$('cues').scrollTop=scroll;else $('cues').scrollTop=0;
    $('status').textContent=hasEdits()?'已改 '+Object.keys(edits).length+' 句':fileName?'':$('src').value.trim()===bundle.sample.trim()?'示例稿':'';
    if(reset&&innerWidth<=820&&document.activeElement===$('convert'))$('result').scrollIntoView();
  }catch(err){stale();$('error').textContent=err.message;}
}
function render(){
  const root=$('cues'),all=doc.cues,check=all.filter(c=>c.flags.length);
  if(!check.length)filter=false;
  $('count').textContent=all.length+' 句';$('filter').hidden=!check.length;
  $('filter').classList.toggle('active',filter);$('filter').textContent=filter?'查看全部':check.length+' 句待确认';
  const rows=filter?check:all,frag=document.createDocumentFragment();
  for(const c of rows.slice(0,limit)){
    const ar=el('article'),r=el('div','','rail'),body=el('div');
    r.append(el('b',String(c.no).padStart(2,'0')));
    if(c.timing)r.append(el('span',c.timing.split(' ')[0].split(/[,.]/)[0]),el('div',((c.end-c.start)/1000).toFixed(1)+' 秒'));
    r.append(action('改句',()=>editCue(c),'flat edit'));
    const raw=el('div',c.source||c.body,'raw'),words=el('div','','words');
    words.lang='zh-HK';
    c.cells.forEach((t,i)=>{
      if(!t.jp&&!/\p{Script=Han}/u.test(t.ch)){
        const prev=words.lastElementChild;
        if(prev?.classList.contains('punc'))prev.textContent+=t.ch;
        else words.append(el('span',t.ch,'punc'));return
      }
      const b=action('',()=>pick(c,i),'char'+(t.lock?' lock':'')+(edits[c.no]?.pins?.[i]?' pin':''));
      if(t.special)b.classList.add('special');
      b.title=t.why||'点击选择读音'; b.setAttribute('aria-label',t.ch+' '+(t.jp||'未标音'));
      b.append(el('span',t.jp||'？','jp'),el('span',t.ch));words.append(b);
    });
    const notes=el('div','','notes');
    if(c.manual)notes.append(el('span','已手动改句'));
    if(edits[c.no]?.pins)notes.append(el('span','已指定读音'));
    if(!c.flags.length&&!c.manual){
      const readings=[...new Set(c.cells.filter(x=>x.why&&'行重長樂數會咪'.includes(x.ch)).map(x=>x.why+' ('+x.ch+' '+x.jp+')'))].slice(0,2);
      if(readings.length)notes.append(el('span',readings.join('　')));
    }
    for(const f of c.flags)notes.append(el('i',f));
    body.append(raw,words);
    const annotations=[...new Map(c.notes.map(n=>[n.word+n.reading,n])).values()];
    if(annotations.length){
      const d=el('details','','pron');
      d.append(el('summary',annotations.map(x=>x.word+' '+x.reading).join('　')));
      for(const n of annotations){
        const line=el('p',n.kind+' · '+n.word+'　'+n.note+' ');
        if(n.url){const link=el('a','查依据','tonelink');link.href=n.url;link.target='_blank';link.rel='noreferrer noopener';line.append(link)}
        d.append(line)
      }
      body.append(d);
    }
    body.append(notes);ar.append(r,body);frag.append(ar);
  }
  if(rows.length>limit)frag.append(action('再显示 '+Math.min(rows.length-limit,pageSize)+' 句',()=>{limit+=pageSize;const pos=root.scrollTop;render();root.scrollTop=pos},'flat'));
  root.replaceChildren(frag);
}
function editCue(c){
  const ta=el('textarea');ta.value=c.text;ta.setAttribute('aria-label','修改口播句子');
  const row=el('div','','row actions wrap');
  row.append(action('还原本句',()=>{delete edits[c.no];closeBox();generate(false)},'flat'),action('保存口播',()=>{
    const text=ta.value.trim().replace(/\s+/g,' ');
    if(!text&&c.text&&!confirm('此句将跳过口播。保留空白吗？'))return;
    if(text!==c.text)edits[c.no]={text};
    closeBox();generate(false)
  },'main right'));
  modal('修改第 '+c.no+' 句',el('p',c.body),ta,el('small','请输入最终要读的字。修改正文后会重新标音，并清除本句原有的逐字指定读音。'),row);
  ta.focus();
}
function pick(c,i){
  const t=c.cells[i],items=el('div','','options'),jp=el('input'),msg=el('small');
  jp.value=t.jp;jp.placeholder='输入粤拼，如 hong4';jp.setAttribute('aria-label','本字粤拼');jp.style.width='100%';
  const opts=new Set([t.jp,...e.options(t.ch),...e.seed.filter(x=>x[0]===t.ch).map(x=>x[1])]);
  for(const o of opts)if(o)items.append(action(o,()=>{jp.value=o;for(const b of items.children)b.classList.toggle('active',b.textContent===o)},o===t.jp?'active':''));
  const actions=el('div','','row actions');
  actions.append(action('还原此字',()=>{const entry=edits[c.no];if(entry?.pins){delete entry.pins[i];if(!Object.keys(entry.pins).length)delete entry.pins;if(!Object.keys(entry).length)delete edits[c.no]}closeBox();generate(false)},'flat'),
    action('指定本字读音',()=>{const v=jp.value.trim().toLowerCase();if(!e.valid(v)||v.includes(' ')){msg.textContent='请填一个有效的带调粤拼音节。';return}
    const entry=edits[c.no]??={};(entry.pins??={})[i]=v;closeBox();generate(false)},'main right'));
  modal('「'+t.ch+'」在这句怎么读',el('p',c.text),el('small',t.why||'当前为自动选音'),items,jp,msg,el('p','指定读音会更新粤拼、对照表和 Azure SSML。纯文本和浏览器试听仍按字面发音。','hint'),actions);
}
function download(name,value){
  const url=URL.createObjectURL(new Blob([value],{type:'application/octet-stream'}));
  const a=el('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);
}
async function copy(text){
  if(!text)return say('没有可复制的口播内容');
  try{await navigator.clipboard.writeText(text);say('已复制。请在目标平台选择粤语音色试听。')}
  catch{const area=el('textarea');area.value=text;modal('请选择并复制',area);area.select()}
}
async function readFile(f,custom=false){
  if(!f)return;
  if(!custom&&!/\.(txt|vtt|srt)$/i.test(f.name))return say('请使用 SRT、VTT 或 TXT 文件');
  try{
    const buf=await f.arrayBuffer(),u=new Uint8Array(buf);
    const encoding=u[0]===255&&u[1]===254?'utf-16le':u[0]===254&&u[1]===255?'utf-16be':'utf-8';
    const s=new TextDecoder(encoding,{fatal:true}).decode(buf);
    if(custom){$('custom').value=s;stale();return}
    if(!canReset())return;
    edits={};fileName=f.name;$('src').value=s;generate()
  }catch{$('error').textContent='文件无法读取，请另存为 UTF-8 文本。'}
}
$('src').oninput=()=>{fileName='';stale()};$('custom').oninput=stale;
$('clear').onclick=()=>{if(!canReset())return;edits={};fileName='';$('src').value='';stale();$('src').focus()};
$('sample').onclick=()=>{if(!canReset())return;fileName='';edits={};$('src').value=bundle.sample;generate()};
$('convert').onclick=()=>generate();$('import').onclick=()=>$('file').click();
$('file').onchange=evt=>{readFile(evt.target.files[0]);evt.target.value=''};
$('src').ondragover=evt=>{evt.preventDefault();$('src').classList.add('drag')};
$('src').ondragleave=()=>$('src').classList.remove('drag');
$('src').ondrop=evt=>{evt.preventDefault();$('src').classList.remove('drag');readFile(evt.dataTransfer.files[0])};
$('oral').onclick=()=>setMode('oral');$('literal').onclick=()=>setMode('literal');
$('platform').onchange=()=>refreshPlatform();
$('filter').onclick=()=>{filter=!filter;limit=pageSize;render();$('cues').scrollTop=0};
$('copy').onclick=()=>copy(files['口播稿.txt']);
$('download').onclick=()=>download($('format').value,files[$('format').value]);
$('compare').onclick=()=>download('逐句对照.tsv',files['逐句对照.tsv']);
$('peek').onclick=()=>{const ta=el('textarea');ta.readOnly=true;ta.value=files[$('format').value];ta.style.height='45vh';modal($('format').value,ta,action('复制文件内容',()=>copy(ta.value),'main'))};
$('tryFaan').onclick=()=>{
  const changed=doc.cues.filter(c=>e.usage.alternate(c)!==c.text);
  const first=changed[0];if(!first)return;
  const alt=e.usage.alternate(first);
  modal('「返」的一声和二声',
    el('p','返工的返读 faan1，跟翻同音。反對的反读 faan2，声音往上扬。往返也读二声。'),
    el('small','先复制原句，用平台的粤语音色试听。'),el('p',first.text,'altText'),action('复制原句',()=>copy(first.text)),
    el('p','若原句读成二声，再用同一音色试这一句。替字只用于配音测试，请保留原字幕。','hint'),
    el('p',alt,'altText'),action('复制试音句',()=>copy(alt),'main'),
    el('p','共有 '+changed.length+' 句可对比。试音稿仅替换明确读一声的返，跳过项目指定、手调和有歧义的字。','hint'),
    action('下载试音稿',()=>download('仅供试音-返读翻.txt',files['仅供试音-返读翻.txt'])));
};
$('loadRules').onclick=()=>$('rulesFile').click();
$('rulesFile').onchange=evt=>{readFile(evt.target.files[0],true);evt.target.value=''};
$('saveRules').onclick=()=>{
  try{
    const rows=$('custom').value.split(/\r?\n/).filter(l=>l.trim()&&!/^(#|原词|原詞|字幕原词|source)/.test(l)).map(l=>l.split(/\t|\||｜/).map(x=>x.trim()));
    e.customRules($('custom').value);
    if(!rows.length)return say('请先填写自定义词');
    download('项目读音.tsv',e.tsv([['原词','口播词','粤拼'],...rows]));
  }catch(err){say(err.message)}
};
function search(){
  const q=e.trad($('find').value.trim()).toLowerCase(),type=$('category').value;
  shown=dict.filter(r=>(!type||r[5]===type)&&(!q||r.key.includes(q)));
  $('hits').textContent=shown.length+' 条';
  $('terms').replaceChildren(...shown.map(r=>{const tr=el('tr');for(const col of r.slice(0,5))tr.append(el('td',col));return tr}));
  if(!shown.length){const tr=el('tr');tr.append(el('td','没有匹配的词条'));$('terms').append(tr)}
}
function view(words){
  $('home').classList.toggle('active',!words);$('browse').classList.toggle('active',words);
  $('desk').hidden=words;$('dict').hidden=!words;
  if(words){
    if(!dict.length)dict=e.dictionary().map(r=>{r.key=e.trad(r.join(' ')).toLowerCase();return r});
    search();$('find').focus()
  }
}
$('find').oninput=search;$('category').onchange=search;
$('dump').onclick=()=>download('配音词典.tsv',e.tsv([['字幕或含义','口播词','粤拼','场景','用法与例句','来源'],...shown]));
$('home').onclick=()=>view(false);$('browse').onclick=()=>view(true);
$('help').onclick=()=>modal('怎样配音',...[
  '导入 SRT、VTT 或 TXT，也可粘贴文字。纯文本每个非空行算一句。图片或视频里的硬字幕需要先提取成文字。',
  '「自然口语」按所选地区调整部分日常和财经用词。「保留原句」只做字形、数字和项目词处理。页面用本地词典和规则选音，整句语意、语气和专名仍需查看。',
  '香港口语可将 3.5% 读成「三點五 percent」。香港正式和内地广府默认读「百分之三點五」，可单独切换。地区选择只影响用词，不会切换平台音色或强制口音。',
  '口语「返工」的返通常读第一声，书面「往返」的返读第二声。看到绿色字可点字核读，展开标注查看例词。普通平台念错时用「返字试音」对比。',
  '点汉字可改本句读音，点「改句」直接写最终台词。要跨句复用，请在左侧填写项目词。离开页面前保存词表和结果。',
  '普通脚本框只粘贴「口播稿」。拼音给人核读，Azure SSML 才带重点指定音。Google 的 JSONL 逐行发送，Azure 的 JSONL 逐行取 ssml 字段。',
  '原字幕按导入文本另存。口播版 SRT 或 VTT 沿用原时间码和编号，去掉样式，跳过无台词的条目。超过每秒 5.5 个汉字会提醒试读，不计外语时长。',
  '页面不会上传字幕。试听仅使用本机提供的粤语声音，缺少音色时请到平台试听。'
].map(t=>el('p',t)));
$('credits').onclick=()=>{const pre=el('pre',bundle.credits);pre.id='licenses';modal('数据来源与许可',pre)};
$('listen').onclick=()=>{
  if(speaking)return stop();
  const synth=window.speechSynthesis;
  const voice=synth?.getVoices().find(v=>v.localService&&/^(yue\b|zh[-_]HK)/i.test(v.lang));
  if(!voice)return modal('未检测到本地粤语音色',el('p','请复制口播稿，到目标平台选择粤语音色试听。本页不会自动改用普通话。'),action('复制口播稿',()=>{closeBox();copy(files['口播稿.txt'])},'main'));
  const list=doc.cues.filter(x=>x.text);let idx=0;
  function next(){if(!speaking||idx>=list.length)return stop();
    const u=new SpeechSynthesisUtterance(list[idx++].text);u.voice=voice;u.lang=voice.lang;u.onend=next;u.onerror=()=>{if(speaking){stop();say('本地试听失败，请在目标平台试读。')}};synth.speak(u)}
  $('listen').textContent='停止试听';speaking=true;next();
};
window.speechSynthesis?.getVoices();
updateSample();$('src').value=bundle.sample;generate();
