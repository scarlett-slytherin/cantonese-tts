'use strict';
function createYue(JP,CC,readCues,makeNumerals,data,usageRules){
  const convert=CC.Converter({from:'cn',to:'hk'}),numeric=makeNumerals();
  const han=/\p{Script=Han}/u, latin=/[A-Za-z]/;
  const trad=s=>s.split(/([吓晒郁])/).map(t=>'吓晒郁'.includes(t)?t:convert(t)).join('')
    .replaceAll('揾','搵').replaceAll('説','說').replaceAll('温','溫').replaceAll('裡','裏').replaceAll('户','戶');
  const table=t=>t.replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/).slice(1).filter(Boolean).map(l=>l.split('\t'));
  const seed=table(data.seed),context=table(data.context),oral=table(data.phrases);
  const tones=table(data['spoken-tones']),regions=table(data.regions);
  const usage=usageRules(tones,regions,trad);
  const pron=new Map();
  for(const [term,jp,cat,gloss] of seed){
    if(!pron.has(term)&&([...term].length>1||'佢喺係冇哋唔啲嘢嚟咗'.includes(term)))pron.set(term,{jp,why:gloss,kind:cat,force:false});
  }
  for(const [term,jp,kind,why] of context) pron.set(term,{jp,kind,why,force:true});
  function group(pairs){
    const map=new Map();
    for(const pair of pairs){
      const k=pair[0][0];
      if(!map.has(k))map.set(k,[]);
      map.get(k).push(pair);
    }
    for(const list of map.values()) list.sort((a,b)=>b[0].length-a[0].length);
    return map;
  }
  const spoken=group(oral.map(([from,to,cat,why])=>[trad(from),to,cat,why]));
  const read=group(pron);
  const exact=(idx,s,i)=>idx.get(s[i])?.find(([term])=>s.startsWith(term,i));
  const numberJP=Object.fromEntries([...'零一二三四五六七八九十百千萬億點兩'].map((d,i)=>[d,'ling4 jat1 ji6 saam1 sei3 ng5 luk6 cat1 baat3 gau2 sap6 baak3 cin1 maan6 jik1 dim2 loeng5'.split(' ')[i]]));
  function valid(jp){
    if(!/^[a-z]+[1-6]( [a-z]+[1-6])*$/.test(jp))return false;
    try{return jp.split(' ').every(x=>/^(?:m|ng|hm|hng|(?:gw|kw|ng|[bpmfdtnlgkhwzcsj])?(?:aa|a|oe|eo|yu|e|i|o|u)(?:ng|[iumnptk])?)[1-6]$/.test(x)&&!/(?:NaN|undefined)/.test(JP.jyutpingToIPA(x)))}catch{return false}
  }
  function customRules(raw=''){
    const rows=[],names=new Set();
    for(const [n,line] of raw.replace(/^\uFEFF/,'').split(/\r?\n/).entries()){
      if(!line.trim()||line.trimStart().startsWith('#'))continue;
      const fields=line.split(/\t|\||｜/).map(x=>x.trim());
      const [key,alias,j='']=fields;
      if(['原词','原詞','字幕原词','source'].includes(key))continue;
      const jp=j.toLowerCase().replace(/\s+/g,' ');
      const bad=s=>{throw Error('自定义词第 '+(n+1)+' 行'+s)};
      if(fields.length>3||fields.length<2||!key||!alias)bad('请填「原词 | 口播词 | 可选粤拼」。');
      if(names.has(trad(key)))bad('重复，保留一种项目读法即可。');
      if(jp&&(!valid(jp)||[...alias].length!==jp.split(' ').length||[...alias].some(c=>!han.test(c))))bad('的口播词需为汉字，每字配一个带 1 至 6 声调的粤拼。');
      names.add(trad(key));rows.push([trad(key),alias,jp]);
    }
    return group(rows);
  }
  const protectedTerms=/^(?:現在時|現代|出現在|體現在|表現在|存在|所在|內在|實在|自在|潛在|在乎|在意|在職|在場|在座|在校|在建|其他|吉他|他人|他鄉|目的|的士|的確|說明|說法|小說|關係|系統|系列|會計|行不通|一起事故|一起案件|一起事件|還款|還錢|還原|歸還|還清|是否|或是|凡是|於是|總是|尤其是|是非|即使|如是|原來如此|多少年來|一定要|只要|至少|無論如何|愛好者|愛好|友好|上班族|一個個|不過|了不起|為了|除了|了結|以為)/;
  function resolve(s,i,flags) {
    const a=s.slice(i),back=s.slice(0,i),ch=a[0], prev=back.slice(-1);
    let pair=exact(spoken,s,i);
    if(pair){
      const k=pair[0],after=a.slice(k.length);
      if(k==='還是'&&!(/^(?:要|想|選)?(?:喝|飲|吃|食|去|用|坐|搭|買|返|揀)/.test(after)&&back.length||back.length>1&&/^[^。！？!?]*[?？]/.test(after)&&!/[他她你我佢都哋們]$/.test(back))){
        if(/^(?:沒|不|要|想|會|照|得|一樣|原來)/.test(after))return [k,'仲係','仍然'];
        flags.add('「還是」请区分仍然、建议或选择');return [k,k];
      }
      if(k==='只有'&&/^(?:在|當|這樣|那樣|通過|靠|等到)/.test(after))return [k,k];
      if(k==='真的'&&/^(?:[。！？?！]|$|話|事|故事|新聞|朋友)/.test(after))return [k,'真嘅','判断'];
      if(k==='一起'&&/^(?:車禍|詐騙|糾紛|火警|意外|交通)/.test(after))return [k,k];
      if(k==='幾點'&&/^(建議|意見|要求|問題)/.test(after))return [k,k];
      if(k==='多少'&&/^[沒冇]/.test(prev))return [k,k];
      if(k==='知道'&&after.startsWith('了'))return ['知道了','知喇','回应'];
      if(/^[他她]在$/.test(k)&&!/^(?:香港|廣州|深圳|公司|學校|屋企|銀行|這裏|那裏|家|樓|街|門口)/.test(after))return [ch,'佢','人称'];
      if(/^[他她你我]是$/.test(k)&&after.startsWith('不是'))return [ch,'他她'.includes(ch)?'佢':ch,'人称'];
      if(k==='謝謝你'&&/^(?:們)/.test(after))return ['謝謝','多謝','回应'];
      if(k.endsWith('的')&&after.startsWith('確'))return [k.slice(0,-1),pair[1].slice(0,-1),'人称'];
      if(k==='現在'&&/[出體表實]/.test(prev))return [k,k];
      if(k==='不會'&&prev==='會')return [k,k];
      return pair;
    }
    if(ch==='找'&&/^(?:找)(?:他|她|你|我|行長|人|間|一|到|個|朋友|醫生|老師|下|銀行)/.test(a))return [ch,'搵','寻找'];
    if(ch==='在'&&/^在(?:工作|開會|研究|吃飯|看書|說話|直播|看直播|等人)/.test(a)){
      const what=a.match(/^在(工作|開會|研究|吃飯|看書|說話|直播|看直播|等人)/)[1];
      const rep={'工作':'做緊嘢','開會':'開緊會','研究':'研究緊','吃飯':'食緊飯','看書':'睇緊書','說話':'講緊嘢','直播':'直播緊','看直播':'睇緊直播','等人':'等緊人'};
      if(what!=='直播'||!a.startsWith('在直播間'))return ['在'+what,rep[what],'进行中'];
    }
    if(ch==='在'&&/^(?:在)(?:香港|澳門|廣州|深圳|佛山|北京|上海|銀行|公司|街|家|屋企|學校|市場|直播間|樓|網上|這裏|那裏|邊度|門口|餐廳|地鐵|中環|辦公室|公園|呢度|嗰度|平台|店裏)/.test(a))
      return [ch,'喺','位置'];
    if(ch==='是'&&!/^[就但還都只可總於或]/.test(prev)&&!a.startsWith('是非'))return [ch,'係','判断'];
    if(ch==='很'&&!a.startsWith('很久')&&!a.startsWith('很好'))return [ch,'好','程度'];
    if(ch==='來'&&/^(?:來)(?:看看|看一下|看一看|說一說|聊聊|聊一下|聊一聊|講|睇|試|傾|介紹|分享|做|香港|廣州|這裏|[。！？]|$)/.test(a))return [ch,'嚟','动作'];
    if(ch==='的'&&!/[目的標的]/.test(prev)&&!a.startsWith('的確'))return [ch,'嘅','所属'];
    if(ch==='嗎'&&/^嗎[？?。！!]?$/.test(a))return [ch,'咩','问句'];
    if('他她'.includes(ch)&&prev!=='其'&&prev!=='吉')return [ch,'佢','人称'];
    if(ch==='說'&&/^(說)(他|她|我|你|佢|今|明天|，|、|：|什麼|話|一下|一說|過|得|清楚|完|給|個|到|明白|出|起|句|咩|[。？！]|$)/.test(a))return [ch,'講','表达'];
    if(ch==='看'&&/^(看)(書|電影|你|我|他|她|一|這|那|着|新聞|起來|清楚|醫生|[。？！]|$)/.test(a))return [ch,'睇','观看'];
    return null;
  }
  function rewrite(src, mode, custom,manual,flags,cfg) {
    const s=manual?src:trad(src.replace(/[０-９％：＋－．]/g,c=>String.fromCharCode(c.charCodeAt(0)-65248)).replaceAll('−','-'));
    let text='',counter=0;
    const pieces=[],changes=[];
    function emit(raw,to,kind,info={}){
      if(!to)return;
      const end=counter+[...to].length;
      if(kind) pieces.push({start:counter,end,kind,to,...info});
      if(raw!==to)changes.push([raw,to,kind]);
      counter=end;text+=to;
    }
    for(let i=0;i<s.length;){
      const a=s.slice(i),ch=a[0];
      const project=custom.get(ch)?.find(([key])=>a.startsWith(key)&&
        !(latin.test(key[0])&&/[A-Za-z0-9]/.test(s[i-1]||''))&&!(latin.test(key.at(-1))&&/[A-Za-z0-9]/.test(a[key.length]||'')));
      if(project&&!manual){
        emit(project[0],project[1],'自定义',{jp:project[2]});i+=project[0].length;continue;
      }
      if(!manual){
        const url=a.match(/^(?:https?:\/\/|www\.)[A-Za-z0-9.?&:%#=+~/_-]+|^[\w.+-]+@[\w.-]+\.[A-Za-z]+/i)?.[0];
        if(url){flags.add('网址或邮箱请决定是否念出');emit(url,url,'保留');i+=url.length;continue}
        if(/[\d+\-$¥￥HRUC零〇一二兩三四五六七八九十百千萬億]/i.test(ch)){
          const n=numeric(s,i,cfg.style);
          if(n){
            if(n.check)flags.add(n.raw+' · '+n.check);
            emit(n.raw,n.to,n.kind,{numeric:true});i+=n.raw.length;continue;
          }
        }
        const english=a.match(/^[A-Za-z][A-Za-z0-9]*(?:[._-][A-Za-z0-9]+)*/)?.[0];
        if(english){emit(english,english,'外文');i+=english.length;continue}
        if(mode==='oral'){
          const local=usage.regional(a,cfg.region);
          if(local){emit(...local);i+=local[0].length;continue}
          const keep=a.match(protectedTerms)?.[0];
          if(keep){emit(keep,keep);i+=keep.length;continue}
          const item=resolve(s,i,flags);
          if(item){emit(item[0],item[1],item[2]);i+=item[0].length;continue}
        }
      }
      const next=String.fromCodePoint(s.codePointAt(i));
      emit(next,next);i+=next.length;
    }
    return {text,pieces,changes};
  }
  function annotate(src,settings={}){
    const {mode='oral',custom=new Map(),manual=false,pins={},previous=''}=settings;
    const cfg={...usage.settings(settings),mode};
    const flags=new Set(),{text,pieces,changes}=rewrite(src,mode,custom,manual,flags,cfg);
    const cells=JP.getJyutpingList(text).map(([ch,jp])=>({ch,jp:jp||'',lock:false}));
    if(/^\s*[\[【(（][^\]】)）]{1,24}[\]】)）]|^[\p{Script=Han}A-Za-z]{1,6}[：:]/u.test(text))
      flags.add('请核对开头的说话人或提示文字，若不需朗读可用「改句」去掉');
    const force=(at,len,jp,why,lock=true)=>{
      const sounds=jp.split(' ');
      if(len!==sounds.length||at+len>cells.length)return;
      for(let x=0;x<len;x++)Object.assign(cells[at+x],{jp:sounds[x],lock,why,group:at});
    };
    const dictStarts=new Map(), customAt=new Map(), numAt=new Set(), userAt=new Set();
    for(const p of pieces){
      if(p.numeric)for(let i=p.start;i<p.end;i++)numAt.add(i);
      if(p.kind==='自定义'){
        if(p.jp)customAt.set(p.start,p);
        for(let i=p.start;i<p.end;i++)userAt.add(i);
      }
    }
    for(let i=0,off=0;i<cells.length;i++){
      const r=exact(read,text,off);
      if(r)dictStarts.set(i,r);
      off+=cells[i].ch.length;
    }
    if(manual)for(const [key,,jp] of [...custom.values()].flat()){
      if(jp&&text.includes(key)){
        const row=custom.get(key[0]).find(x=>x[0]===key);
        if(row[1]===key)for(let idx=text.indexOf(key);idx>=0;idx=text.indexOf(key,idx+key.length)){
          const start=[...text.slice(0,idx)].length;
          customAt.set(start,{end:start+[...key].length,jp});
        }
      }
    }
    const unknown=new Set();
    for(let i=0;i<cells.length;){
      const {ch}=cells[i],hit=customAt.get(i),entry=dictStarts.get(i);
      const prev=cells.slice(Math.max(0,i-18),i).map(t=>t.ch).join(''),next=cells.slice(i+1,i+14).map(t=>t.ch).join('');
      if(hit){force(i,hit.end-i,hit.jp,'项目指定读音');i=hit.end;continue}
      if(entry){
        const [term,rec]=entry,len=[...term].length;
        const overlap=(['好重','幾重','太重','最重'].includes(term)&&/^(重要|重點|重新|重視|重複|重溫|重播|重慶)/.test(next))||
          (term==='行開'&&/^開[戶門會]/.test(next));
        if(!overlap&&!Array.from({length:len-1},(_,k)=>customAt.has(i+k+1)).some(Boolean)){
          force(i,len,rec.jp,term+' · '+rec.why,rec.force);i+=len;continue;
        }
      }
      const pin=(jp,why,lock=true)=>force(i,1,jp,why,lock);
      if(numberJP[ch]&&(numAt.has(i)||'零六'.includes(ch)&&/[年月日號一二三四五六七八九十百千萬億點]/.test(next[0]||'')))pin(numberJP[ch],'数字读法',false);
      else if(ch==='喎'){
        const clause=(previous.slice(-70)+cells.slice(Math.max(0,i-120),i).map(t=>t.ch).join('')).split(/[。！？!?]/).at(-1);
        const report=/(?:佢(?:哋)?話|阿\p{Script=Han}{1,2}話|(?:生|先生|小姐|太|老師|醫生|同事|行長|同學|經理|朋友|媽媽|爸爸)話|話我知|聽講|聽說|聽人講|據講|有人話|表示|轉述)/u.test(clause);
        pin(report?'wo5':'wo3',report?'转述他人说话':'提醒或新发现',report);
        flags.add('喎 · 转述多读 wo5，提醒多读 wo3');
      }else if(ch==='咪'){
        if(/支$|試$|開$|閂$|拎$/.test(prev))pin('mai1','麦克风');
        else if(/^(?:行|講|話|做|亂|心急|急|睇|買|搞|再|去|掂|咁|嘈)/.test(next))pin('mai5','劝阻');
        else if(/^(?:就|即係|問|得|好囉)/.test(next))pin('mai6','推断或提议');
        else flags.add('咪 · 咪高峰 mai1、劝阻 mai5、推断 mai6');
      }else if(ch==='咁')pin(/^(?:我|你|佢|就|樣|，|、|講|做)/.test(next)?'gam2':'gam3','承接或方式 gam2，程度 gam3',false);
      else if(ch==='呢')pin(!next||/^[！？，。!?…]/.test(next)?'ne1':'ni1','追问 ne1，指示 ni1',false);
      else if(ch==='嘅')pin(/[?？]/.test(next[0]||'')&&/點解|乜/.test(prev)?'ge2':'ge3','句末疑惑或所属',false);
      else if(ch==='吓')pin(/(?:問|睇|聽|試|講|諗|傾|飲|食|查)$/.test(prev)?'haa5':'haa2','动作尝试或提醒',false);
      else if(ch==='喂') {pin(/聽唔聽到|邊位|講電話/.test(next)?'wai2':'wai3','电话招呼或吸引注意',false);flags.add('喂 · 电话招呼 wai2，叫人注意 wai3')}
      else if(ch==='行'||ch==='重'||ch==='長'||ch==='樂')flags.add('「'+ch+'」有多种读法，请核对词义');
      if(han.test(ch)&&!cells[i].jp)unknown.add(ch);
      i++;
    }
    const notes=usage.mark(cells,cfg,flags,userAt,pins);
    usage.explain(text,pieces,cfg,notes,flags);
    for(const [idx,jp] of Object.entries(pins)){
      const at=Number(idx);
      if(!Number.isInteger(at)||!cells[at]||!han.test(cells[at].ch)||!valid(jp)||jp.includes(' '))throw Error('逐字指定的粤拼无效');
      force(at,1,jp,'本句指定读音');unknown.delete(cells[at].ch);
    }
    for(const x of text.matchAll(/[A-Za-z][\w.-]*/g)){
      if(/^percent\.?$/i.test(x[0]))continue;
      if(!userAt.has([...text.slice(0,x.index)].length))flags.add(x[0]+' · 试听英文连读或逐字母拼读');
    }
    if(unknown.size)flags.add('缺读音 · '+[...unknown].join('、'));
    if(/[0-9]/.test(text))flags.add('保留了阿拉伯数字，请确认读法');
    if(/(?:[單解仇區查曾任樂行][先生小姐教授醫律總老導]{1,2}|姓[單解仇區查曾任樂行]|我叫|名叫|我姓)/.test(text))flags.add('人名、姓氏以本人读法为准');
    if(/(?:^|[^科關聯體派學院])系(?!統|列|數|所|主任|別)/.test(text))flags.add('系 · 判断用「係」，位置用「喺」，院系保留「系」');
    if(mode==='oral'&&/(仍然|不知道|我們|他們|請在|現在|這個|這隻|正在|也有|沒有|明天|怎麼|給你|已經有了|[你我佢]在|[沒说説說]|了[。！？])/.test(text))flags.add('可能仍有书面表达，请结合前后句调整');
    if(/分數/.test(text))flags.add('分數 · 成绩 fan1 sou3，分式 fan6 sou3');
    if(!text)flags.add('此条没有可读正文，已保留原时间段');
    const jp=romanize(cells);
    return {text,cells,jp,changes,notes,flags:[...flags]};
  }
  function romanize(cells){
    return cells.reduce((v,c,k)=>v+(k&&((c.jp&&(cells[k-1].jp||latin.test(cells[k-1].ch)))||(latin.test(c.ch)&&cells[k-1].jp))?' ':'')+(c.jp||c.ch),'');
  }
  // Keep the original cue boundaries. Only infer across an adjacent split
  // when neither side already has a complete term or an explicit reading.
  function bridge(left,right){
    const gap=right.start-left.end;
    if(!Number.isFinite(gap)||gap<0||gap>500||!left.cells.length||!right.cells.length)return;
    const a=left.cells.at(-1),b=right.cells[0],word=a.ch+b.ch,rec=pron.get(word);
    if(!rec?.force||a.lock||b.lock||a.why||b.why||!/[行重長樂數假覺還]/.test(word))return;
    const tones=rec.jp.split(' ');
    for(const [k,c] of [left,right].entries()){
      Object.assign(k?b:a,{jp:tones[k],lock:true,why:'跨条连读 · '+word,group:-1});
      c.jp=romanize(c.cells);
      c.flags.push('与'+(k?'上':'下')+'一条连读「'+word+'」，请确认分词');
    }
  }
  function run(raw,opts={}){
    const doc=readCues(raw),custom=customRules(opts.custom||'');
    doc.profile=usage.settings(opts);
    if(!['oral','literal'].includes(opts.mode||'oral'))throw Error('未知口播模式');
    doc.cues=doc.cues.map((c,i,arr)=>{
      const edit=opts.edits?.[i+1]||{};
      const manual=typeof edit.text==='string';
      const r=annotate(manual?edit.text:c.source,{custom,manual,mode:opts.mode,region:opts.region,percent:opts.percent,pins:edit.pins,previous:arr[i-1]?.source||''});
      const duration=(c.end-c.start)/1000;
      const rate=duration?Math.round(r.cells.filter(x=>x.jp||han.test(x.ch)).length/duration*10)/10:0;
      if(rate>5.5)r.flags.push('约 '+rate+' 个汉字/秒，建议试读或缩句');
      if(i>0&&c.start<arr[i-1].end)r.flags.push('与上一条时间重叠');
      return {...c,...r,rate,manual,no:i+1};
    });
    for(let i=1;i<doc.cues.length;i++)bridge(doc.cues[i-1],doc.cues[i]);
    return doc;
  }
  const esc=s=>s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&apos;');
  function azure(c){
    let inner='';
    for(let i=0;i<c.cells.length;){
      const cell=c.cells[i];
      if(!cell.lock||!cell.jp){inner+=esc(cell.ch);i++;continue}
      let end=i+1;
      while(c.cells[end]?.lock&&c.cells[end].group===cell.group)end++;
      const part=c.cells.slice(i,end),ph=part.map(t=>t.jp.replace(/([1-6])/g,' $1')).join(' ');
      inner+='<phoneme alphabet="sapi" ph="'+esc(ph)+'">'+esc(part.map(t=>t.ch).join(''))+'</phoneme>';i=end;
    }
    return inner;
  }
  const ssml=cues=>'<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="zh-HK">\n  <voice name="zh-HK-HiuMaanNeural">'+cues.filter(c=>c.text).map(azure).join('\n    ')+'</voice>\n</speak>';
  const google=text=>({input:{text},voice:{languageCode:'yue-HK',name:'yue-HK-Standard-A'},audioConfig:{audioEncoding:'MP3'}});
  const plain=doc=>doc.cues.map(c=>c.text).filter(Boolean).join('\n');
  const tsv=rows=>'\uFEFF'+rows.map(r=>r.map(x=>String(x).replace(/[\t\r\n]+/g,' ').replace(/^(\s*[=+@-])/,"'$1")).join('\t')).join('\r\n');
  function outputs(doc){
    const script=plain(doc),rows=doc.cues;
    const files={'口播稿.txt':script,'逐句粤拼.txt':rows.map(c=>c.jp).join('\n'),'逐句对照.tsv':tsv([['条目','原编号','时间码','原字幕','口播稿','粤拼','处理记录','待确认'],...rows.map(c=>[c.no,c.id,c.timing,c.body,c.text,c.jp,c.manual?'逐句编辑':c.changes.map(([a,b])=>a+' → '+b).join('、'),c.flags.join('。')])]),['原字幕.'+doc.format]:doc.raw};
    const live=rows.filter(c=>c.text);
    const details=rows.flatMap(c=>c.notes.map(n=>[c.no,c.timing,doc.profile.label,c.text,n.word,n.reading,n.kind,n.note,n.url||'']));
    if(details.length)files['口语标注.tsv']=tsv([['条目','时间码','用语偏好','实际口播','命中词','重点字读音或用法','类型','标注','参考资料'],...details]);
    const alt=live.map(usage.alternate).join('\n');
    if(alt!==script)files['仅供试音-返读翻.txt']=alt;
    if(doc.format!=='txt'&&live.length){
      const blocks=doc.blocks.slice();
      for(const c of rows){
        let line=c.text.replace(/[\r\n]+/g,' ');
        if(doc.format==='vtt')line=line.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
        blocks[c.block]=line?[c.id,c.timing,line].filter(Boolean).join('\n'):'';
      }
      files['口播版.'+doc.format]=blocks.filter(b=>b.trim()).map(b=>b.trim()).join('\n\n')+'\n';
    }
    if(live.length){
      const xml=ssml(live);
      if(new TextEncoder().encode(xml).length<60000)files['Azure.ssml']=xml;
      else files['Azure分句.jsonl']=live.map(c=>JSON.stringify({cue:c.no,ssml:ssml([c])})).join('\n');
      if(new TextEncoder().encode(script).length<=4800)files['Google.json']=JSON.stringify(google(script),null,2);
      else files['Google分句.jsonl']=live.flatMap(c=>{
        const parts=[];let p='',size=0;
        for(const ch of c.text){const n=new TextEncoder().encode(ch).length;if(size+n>4800){parts.push(p);p='';size=0}p+=ch;size+=n}
        if(p)parts.push(p);return parts.map(x=>JSON.stringify(google(x)));
      }).join('\n');
    }
    return files;
  }
  const dictionary=()=>{
    
    return [
      ...tones.map(([t,j,char,kind,note])=>[t,t,j,kind,note,'口语标注']),
      ...regions.flatMap(([hk,gd,note])=>[[gd,hk,annotate(hk,{manual:true}).jp,'香港用词',note,'地区用词'],[hk,gd,annotate(gd,{manual:true}).jp,'内地广府用词',note,'地区用词']]),
      ...oral.map(([from,to,kind,note])=>[from,to,annotate(to,{manual:true}).jp,kind,note,'口语']),
      ...context.map(([t,j,k,w])=>[t,t,j,k,w,'选音']),
      ...seed.map(([t,j,k,w,example,,note])=>[w,t,j,k,[example,note].filter(Boolean).join(' '),'原库'])
    ];
  };
  return {run,annotate,customRules,valid,outputs,ssml,google,plain,dictionary,trad,tsv,seed,context,oral,tones,regions,usage,
    options:ch=>JP.getJyutpingCandidates(ch)[0]?.[1]||[]};
}
if(typeof module!=='undefined')module.exports=createYue;
