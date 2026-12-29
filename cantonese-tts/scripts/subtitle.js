'use strict';
function readCues(raw) {
  const norm=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
  if(!norm.trim())throw Error('请先粘贴字幕或导入文件。');
  if(norm.includes('\uFFFD')||norm.includes('\0'))throw Error('文本编码无法识别。请另存为 UTF-8 再导入。');
  const vtt=/^WEBVTT(?:[ \t]|\n|$)/.test(norm.trimStart());
  const timed=vtt||norm.includes('-->');
  const cues=[],blocks=norm.split(/\n[ \t]*\n+/);
  const stamp=/^((?:\d{1,}:\d{2}|\d{2}):\d{2}[,.]\d{3})\s+-->\s+((?:\d{1,}:\d{2}|\d{2}):\d{2}[,.]\d{3})(?:[ \t].*)?$/;
  function ms(ts) {
    let [sec,min,h=0]=ts.replace(',','.').split(':').reverse().map(Number);
    if(min>59||sec>=60) throw Error('时间码超出范围 '+ts);
    return Math.round(((h*60+min)*60+sec)*1000);
  }
  const toText=s=>s.replace(/<rt(?:\s[^>]*)?>.*?<\/rt>/gi,'')
    .replace(/<\/?(?:b|i|u|font|ruby|rt|v|lang|c)(?=[ >.])[^>]*>|<(?:\d+:)?\d\d:\d\d\.\d{3}>|\{\\[^}]*\}/gi,'')
    .replace(/<br\s*\/?>/gi,'\n').replace(/&(amp|lt|gt|quot|apos|nbsp|lrm|rlm);/gi,(_,k)=>({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',lrm:'',rlm:''})[k.toLowerCase()])
    .replace(/[\[【（(](?:背景音樂|背景音乐|音乐|音樂|掌聲|掌声|笑声|笑聲|BGM|music|applause|laughter|silence|旁白|無聲|无声)[\]】）)]/gi,'')
    .replace(/^(?:旁白|主持人?|男聲|女聲|男声|女声|講者\d*|说话人\d*|Speaker\s*\d+)[：:]\s*/gim,'')
    .replace(/[♫♪]/g,'').replace(/(?<=\p{Script=Han})\s*\n\s*(?=\p{Script=Han})/gu,'').replace(/\s+/g,' ').trim();
  if(!timed){
    for(const body of norm.split('\n')) if(body.trim())
      cues.push({id:String(cues.length+1),timing:'',body,source:toText(body)});
  } else {
    for(const [idx,block] of blocks.entries()){
      const lines=block.trim().split('\n');
      if (!lines[0])continue;
      if(vtt && /^(NOTE|STYLE|REGION)(?:\s|$)/.test(lines[0]))continue;
      if(vtt && lines[0].startsWith('WEBVTT')&&!block.includes('-->'))continue;
      const k=lines.findIndex(l=>l.includes('-->')),match=lines[k]?.trim().match(stamp);
      if(k<0||k>1||!match||lines.slice(k+1).some(t=>t.includes('-->')))
        throw Error('第 '+(idx+1)+' 段时间码或分隔空行异常，请检查「'+lines[0].slice(0,35)+'」。');
      const start=ms(match[1]), end=ms(match[2]);
      if(end<=start)throw Error('结束时间需晚于开始时间 '+lines[k]);
      const body=lines.slice(k+1).join('\n');
      cues.push({id:k?lines[0]:'',timing:lines[k],start,end,body,source:toText(body),block:idx});
    }
  }
  if(!cues.length)throw Error('没有找到可用字幕。');
  return {raw,format:vtt?'vtt':timed?'srt':'txt',cues,blocks};
}
if(typeof module!=='undefined')module.exports=readCues;
