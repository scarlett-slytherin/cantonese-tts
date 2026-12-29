'use strict';
const assert=require('node:assert/strict');
const {engine:e}=require('../cantonese-tts/scripts/convert.cjs');
const fs=require('node:fs'),path=require('node:path');
const jp=(t,opts)=>e.run(t,opts).cues[0].jp;
const text=(t,opts)=>e.plain(e.run(t,opts));
const issues=[];
let passed=0;
function eq(t,a,b){
  try{assert.deepEqual(a,b);passed++}catch{issues.push([t,a,b]);}
}
for(const [k,v] of e.context)eq(k,jp(k,{mode:'literal'}),v);
for(const [k,v] of e.oral)if(!['他在','她在','还是','真的'].includes(k))eq(k,text(k),v);
for(const [k,v,j] of e.dictionary())eq([k,v,j],e.valid(j)&&[...v].length===j.split(' ').length,true);
const phrases={
  '銀行行長行路':'ngan4 hong4 hong4 zoeng2 haang4 lou6','銀行行業執行':'ngan4 hong4 hong4 jip6 zap1 hang4','好重要':'hou2 zung6 jiu3',
  '重新量重量':'cung4 san1 loeng4 cung5 loeng6','音樂快樂':'jam1 ngok6 faai3 lok6',
  '睇吓':'tai2 haa5','2026年':'ji6 ling4 ji6 luk6 nin4','喺香港':'hai2 hoeng1 gong2','係咪':'hai6 mai6','支咪':'zi1 mai1',
  '咪郁':'mai5 juk1','咪係':'mai6 hai6','佢話落雨喎':'keoi5 waa6 lok6 jyu5 wo5','落雨喎':'lok6 jyu5 wo3',
  '2026年12月25日':'ji6 ling4 ji6 luk6 nin4 sap6 ji6 jyut6 ji6 sap6 ng5 jat6',
};
for(const [k,v] of Object.entries(phrases))eq(k,jp(k),v);
const readExamples={
 '2026年12月25日09:30':'二零二六年十二月二十五日九點半','2026-01-02':'二零二六年一月二日','2026/11/03':'二零二六年十一月三日',
 '09:05':'九點零五分','14:30':'下晝兩點半','18:00':'夜晚六點正','-2.50%':'負百分之二點五零','3.5%':'百分之三點五',
 'HK$1,280.50':'一千二百八十點五零港元','US$10':'十美元','HK$300萬':'三百萬港元','人民幣200元':'人民幣二百元',
 '驗證碼00700':'驗證碼零零七零零','電話91234567':'電話九一二三四五六七','電話 9123 4567':'電話 九一二三 四五六七',
 '價格10001元':'價格一萬零一元','100000010元':'一億零一十元','11000000元':'一千一百萬元','1050元':'一千零五十元',
 '2個人':'兩個人','第2個人':'第二個人','3‰':'千分之三','3.05':'三點零五',
 '這個月':'今個月','大家好，今天我们一起去银行。':'大家好，今日我哋一齊去銀行。','他还是没来。':'佢仲係冇嚟。','你想喝茶还是喝咖啡？':'你想飲茶定係飲咖啡？',
 '目的、的士、系統、關係、其他、還款':'目的、的士、系統、關係、其他、還款','我喺香港，佢係我朋友。':'我喺香港，佢係我朋友。',
 '一架車向左行':'一架車向左行','我是不是要去银行？':'我係咪要去銀行？','银行的利率是3.5%。':'銀行嘅利率係百分之三點五。',
 '现在我们在香港。':'而家我哋喺香港。','我哋睇吓佢搵到乜嘢。':'我哋睇吓佢搵到乜嘢。','今天我们看看AI。':'今日我哋睇吓AI。',
};
for(const [k,v] of Object.entries(readExamples))eq(k,text(k,{percent:'zh'}),v);
for(const [t,j,char] of e.tones){
  const d=e.run(t,{region:'hk-formal'}),c=d.cues[0],idx=[...t].indexOf(char);
  eq(t+' reading',c.jp,j);
  eq(t+' annotation',c.notes.some(n=>n.word===t&&n.reading===j.split(' ')[idx]),true);
  eq(t+' SSML',c.cells[idx].lock,true);
}
for(const [hk,gd] of e.regions){
  eq(hk+' HK',text(gd,{region:'hk'}),hk);
  eq(gd+' GD',text(hk,{region:'gd'}),gd);
  eq(gd+' source',text(gd,{region:'hk',mode:'literal'}),gd);
}
for(const percent of ['3.5%','３．５％','3.5 %','3.5 percent','3.5percent','3.5個percent','百分之3.5','百分之三点五','三點五 percent']){
  const s='同比增长'+percent;
  eq(s+' HK',text(s),'按年增長三點五 percent');
  eq(s+' GD',text(s,{region:'gd'}),'同比增長百分之三點五');
  eq(s+' formal',text(s,{region:'hk-formal'}),'按年增長百分之三點五');
  eq(s+' force zh',text(s,{region:'hk',percent:'zh'}),'按年增長百分之三點五');
  eq(s+' force en',text(s,{region:'gd',percent:'en'}),'同比增長三點五 percent');
}
eq('faan combo',jp('返工反對往返返香港'),'faan1 gung1 faan2 deoi3 wong5 faan2 faan1 hoeng1 gong2');
eq('faan verbs',jp('搵返同攞返'),'wan2 faan1 tung4 lo2 faan1');
eq('faan explicit',jp('返工',{edits:{1:{pins:{0:'faan2'}}}}),'faan2 gung1');
eq('faan dictionary',jp('返工',{custom:'返工|返工|faan2 gung1'}),'faan2 gung1');
eq('ambiguous',e.run('返').cues[0].flags.some(s=>s.includes('返')),true);
eq('custom word',text('增長3.5%',{custom:'3.5%|三個半巴仙'}),'增長三個半巴仙');
eq('numbers units',text('上升3.5个百分点及3.50%，2‰，35个基点。'),'上升三點五個百分點及三點五零 percent，千分之二，三十五個基點。');
eq('negative',text('−3.50%'), '負三點五零 percent');
eq('interval',text('3.5%-4.0%'),'三點五 percent至四點零 percent');
eq('percent points',text('3.5 percentage points'),'三點五個百分點');
eq('unchanged',text('環比增長3%，首期節目，戶口本。'),'環比增長三 percent，首期節目，戶口本。');
const check=e.outputs(e.run('返工。往返。反對。返回。返去。'));
eq('normal',check['口播稿.txt'],'返工。往返。反對。返回。返去。');
eq('trial',check['仅供试音-返读翻.txt'],'翻工。往返。反對。返回。翻去。');
eq('no trial override',e.outputs(e.run('返工',{edits:{1:{pins:{0:'faan2'}}}}))['仅供试音-返读翻.txt'],undefined);
eq('sapi1',check['Azure.ssml'].includes('ph="faan 1">返'),true);
eq('sapi2',check['Azure.ssml'].includes('ph="faan 2">返'),true);
eq('special field',check['口语标注.tsv'].includes('返工\tfaan1'),true);
assert.throws(()=>e.run('3.5%',{region:'xx'}));
assert.throws(()=>e.run('3.5%',{percent:'xx'}));
for(const s of ['2025-02-29','12:74','001-123','3/4','A100','2.0.1','300km','20%至30%','US$100','-0.25%','+1.20%','25:60','HK$10.5','3-5%','400-123-4567','99.9%','2026年6月1日','12.30港元','1,234,567.89','2份','第2名'])console.log(s,text(s),jp(s));
const srt='12\r\n00:00:01,125 --> 00:00:03,875\r\n<i>今天</i>\r\n我们走路。\r\n\r\n20\r\n00:00:04,500 --> 00:00:06,500\r\n[音乐]\r\n';
const sdoc=e.run(srt);
eq('srt',e.plain(sdoc),'今日我哋行路。');eq('srt preserve',e.outputs(sdoc)['原字幕.srt'],srt);
eq('srt ids',sdoc.cues.map(x=>x.id),['12','20']);
const timed=e.run(e.outputs(sdoc)['口播版.srt'],{mode:'literal'});
eq('voice track',timed.cues.map(c=>[c.id,c.timing,c.text]),[['12','00:00:01,125 --> 00:00:03,875','今日我哋行路。']]);
eq('speaker check',e.run('[阿明] 香港。').cues[0].flags.some(f=>f.includes('说话人')),true);
eq('report',jp('陳生話，呢個月銀行行長今朝無論點都要行路返工喎。').endsWith('wo5。'),true);
eq('currency explicit',text('港幣$3,000，人民幣¥290。'),'港幣三千，人民幣二百九十。');
eq('progressive',text('他正在工作，我们在银行。'),'佢做緊嘢，我哋喺銀行。');
const split='1\n00:00:00,000 --> 00:00:02,000\n我去銀\n\n2\n00:00:02,100 --> 00:00:04,000\n行開戶。';
eq('split bank',e.run(split).cues[1].cells[0].jp,'hong4');
eq('split music',e.run(split.replace('銀','音').replace('行開戶','樂好好聽')).cues[1].cells[0].jp,'ngok6');
eq('split pin',e.run(split.replace('銀','音').replace('行開戶','樂好好聽'),{edits:{2:{pins:{0:'lok6'}}}}).cues[1].cells[0].jp,'lok6');
const vtt='WEBVTT\n\nNOTE comment\nnot a cue\n\nSTYLE\n::cue { color: black }\n\ntok1\n00:01.200 --> 00:02.500 align:start\n<v 讲者>㗎？</v>\n\n00:03.000 --> 00:04.000\n<c.red>我係老師。</c>';
const vd=e.run(vtt);eq('vtt',e.plain(vd),'㗎？\n我係老師。');eq('vtt preserve',e.outputs(vd)['原字幕.vtt'],vtt);
const opt={custom:'AI | 人工智能 | jan4 gung1 zi3 nang4\n馬先生 | 馬先生 | maa5 sin1 saang1'};
eq('custom',text('AI，OpenAI，马先生。',opt),'人工智能，OpenAI，馬先生。');
const vtrack=e.run(e.outputs(vd)['口播版.vtt'],{mode:'literal'});
eq('vtt voice track',vtrack.cues.map(c=>[c.id,c.timing,c.text]),vd.cues.map(c=>[c.id,c.timing,c.text]));
eq('custom JP',jp('马先生',opt),'maa5 sin1 saang1');
eq('literal',text('今天我们在香港。',{mode:'literal'}),'今天我們在香港。');
eq('override',jp('今天',{edits:{1:{text:'你好',pins:{0:'lei5'}}}}),'lei5 hou2');
eq('xml',e.ssml(e.run('a & b < c，銀行').cues).includes('a &amp; b &lt; c，<phoneme alphabet="sapi" ph="ngan 4 hong 4">銀行</phoneme>'),true);
eq('google',JSON.parse(e.outputs(sdoc)['Google.json']).input.text,e.plain(sdoc));
eq('url',text('https://test.com/a2024?a=1&b=2'),'https://test.com/a2024?a=1&b=2');
const long=e.outputs(e.run('香港'.repeat(1250)));
eq('split',long['Google分句.jsonl'].split('\n').map(s=>JSON.parse(s).input.text).join(''),'香港'.repeat(1250));
eq('formula',e.tsv([['=SUM(12)','+code']]),"\ufeff'=SUM(12)\t'+code");
for(const invalid of ['','WEBVTT\n\nbad','1\n00:00:02,000 --> 00:00:01,000\n测试','1\n00:00:02,000 --> xxx\n内容'])assert.throws(()=>e.run(invalid));
assert.throws(()=>e.customRules('AI|人工|jan4'));assert.throws(()=>e.customRules('AI|人工|fake4 gong1'));
console.log('passed',passed,'failed',issues.length,issues.slice(0,20));if(issues.length)process.exitCode=1;
