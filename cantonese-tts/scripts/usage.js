'use strict';
function usageRules(tones,regions,trad){
  const profiles={hk:'香港口语','hk-formal':'香港正式',gd:'内地广府'};
  function settings(opts={}){
    const region=opts.region||'hk',pct=opts.percent||'auto';
    if(!Object.hasOwn(profiles,region))throw Error('地区请选择 hk、hk-formal 或 gd');
    if(!['auto','zh','en'].includes(pct))throw Error('百分比请选择 auto、zh 或 en');
    const style=pct==='auto'?(region==='hk'&&opts.mode!=='literal'?'en':'zh'):pct;
    return {region,style,label:profiles[region]};
  }
  const byFirst=new Map();
  for(const [hk,gd,why,hkURL,gdURL] of regions){
    for(const k of new Set([hk,gd,gd.replaceAll('賬','帳')])){
      const key=trad(k);
      if(!byFirst.has(key[0]))byFirst.set(key[0],[]);
      byFirst.get(key[0]).push({key,hk,gd,why,hkURL,gdURL});
    }
  }
  function regional(a,region){
    const match=byFirst.get(a[0])?.find(row=>a.startsWith(row.key));
    if(match)return [match.key,region==='gd'?match.gd:match.hk,'地区用词'];
  }
  const rules=new Map();
  for(const [term,jp,target,category,note,url] of tones){
    const pos=[...term].indexOf(target);
    if(pos<0||jp.split(' ').length!==[...term].length)throw Error('核对重点字和字数 '+term);
    if(!rules.has(target))rules.set(target,[]);
    rules.get(target).push({term,pos,jp:jp.split(' ')[pos],category,note,url});
  }
  for(const rows of rules.values())rows.sort((a,b)=>b.term.length-a.term.length);
  const sorted=rules.get('返');
  // A search boundary such as 往返香港 ends its first word at 返.
  const source='https://words.hk/zidin/返';
  function faan(prev,next,chosen,cfg,flags){
    const end=prev.at(-1)||'';
    if(/[往折]/.test(end))return sorted.find(x=>x.term===end+'返');
    const formal=prev.match(/(?:重|遣|一去不復|流連忘|無功而|去而復|迷途知)$/);
    if(formal)return {term:formal[0]+'返',jp:'faan2',category:'固定词文读',note:'这里是书面复合词或成语，返读二声。',url:'https://jyut.net/query?q=返'};
    if(/^工(?!司)/.test(next)&&/(?:不合格|質檢|重做|次品|瑕疵|維修|整改|返修|工程質量)/.test(prev+next)){
      flags.add('返工 · 若指工程重做，请按工序含义核对，可说「重新做」。');
      return null;
    }
    if(next.startsWith('回')){
      flags.add('返回有文白两读，请按实际语体复核。');
      const oral=cfg.region!=='hk-formal'&&cfg.mode!=='literal';
      return {...sorted.find(x=>x.term==='返回'),jp:oral?'faan1':'faan2',note:oral?'口语先用一声，照稿读可选二声。':'书面先用二声，日常口语也有一声。'};
    }
    if(chosen)return chosen;
    if(/^(?:返|學校|工|嚟|去|出|入|到|埋|屋|學|香港|老家|廣|深|北|上|佛山|東莞|澳門|原|轉|大陸|內地|家|村|嗰|呢|邊|咗|緊|下|喇|啦|呀|唔|一|兩|場|深圳)/.test(next)||
       /(?:我|你|佢|哋|要|唔|未|先|再|想|得|搵|揾|播|話|撳|畀|俾|買|食|做|攞|拎|睇|聽|寫|講|學|帶|記|收|好|靜|開|去|嚟|回復|返|還|轉|快|慢|拎|拷貝|翻查|用|揀|搶|調|幾時|聽日|今晚)$/.test(prev)){
      return {term:'返',jp:'faan1',category:'口语白读',note:'日常回去、取回或恢复，返跟翻同音。',url:source};
    }
    flags.add('「返」缺少明确语境。口语回去常读 faan1，往返等词读 faan2。');
    return null;
  }
  function mark(cells,cfg,flags,userAt,pins){
    const notes=[];
    for(let i=0;i<cells.length;i++){
      const c=cells[i],bucket=rules.get(c.ch);
      if(!bucket)continue;
      const prior=cells.slice(Math.max(0,i-14),i).map(x=>x.ch).join('');
      const ahead=cells.slice(i+1,i+15).map(x=>x.ch).join('');
      let hit=bucket.find(t=>prior.endsWith(t.term.slice(0,t.pos))&&ahead.startsWith(t.term.slice(t.pos+1)));
      if(c.ch==='返')hit=faan(prior,ahead,hit,cfg,flags);
      if(!hit)continue;
      const custom=userAt.has(i)||c.why==='项目指定读音'||Object.hasOwn(pins,i);
      const actual=pins[i]||c.jp;
      if(!custom){
        Object.assign(c,{jp:hit.jp,lock:true,group:'tone'+i,why:hit.term+' · '+hit.note});
        if(hit.term==='返鄉下'&&cells[i+2]&&!userAt.has(i+2)&&cells[i+2].why!=='项目指定读音')
          Object.assign(cells[i+2],{jp:'haa2',lock:true,group:'tone'+(i+2),why:'鄉下 · 口语中下读二声'});
      }
      const overridden=custom&&actual!==hit.jp;
      const note=overridden?'指定 '+actual+'，常用 '+hit.jp+'。请核对项目读法。':hit.note;
      c.special={...hit,note,custom};
      if(overridden)flags.add(hit.term+' · '+note);
      notes.push({word:hit.term,at:i,reading:custom?actual:hit.jp,kind:hit.category,note,url:hit.url});
    }
    return notes;
  }
  function explain(text,pieces,cfg,notes,flags){
    for(const p of pieces){
      if(p.kind==='地区用词'){
        const choice=byFirst.get(p.to[0])?.find(x=>x.key===p.to);
        if(choice)notes.push({word:p.to,kind:'地区用词',reading:cfg.label,note:'香港「'+choice.hk+'」／内地广府「'+choice.gd+'」。'+choice.why,url:cfg.region==='gd'?choice.gdURL:choice.hkURL});
      }
    }
    if(/\bpercent\b/i.test(text)){
      flags.add('percent · 请试读中英衔接。若音色会拼字母，可切换「百分之」。');
      notes.push({word:'percent',kind:'百分比',reading:'粤语数字 + percent',note:'用粤语念数值，再接英文词。不要拆成英文字母。',url:'https://www.legco.gov.hk/yr09-10/english/fc/fc/minutes/fc20100108b.pdf#page=44'});
    }
    if(/環比/.test(text)&&cfg.region!=='gd')flags.add('環比 · 确认相邻周期后再选「按月」或「按季」。');
    if(/百分點/.test(text)&&/percent/i.test(text))flags.add('百分比和百分点同时出现，核对单位。');
  }
  function alternate(cue){
    return cue.cells.map(c=>c.ch==='返'&&c.jp==='faan1'&&c.special&&!c.special.custom&&c.special.category!=='两读须听'?'翻':c.ch).join('');
  }
  return {settings,profiles,regional,mark,explain,alternate};
}
if(typeof module!=='undefined')module.exports=usageRules;
