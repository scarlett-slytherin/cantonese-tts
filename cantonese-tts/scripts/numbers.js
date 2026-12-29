'use strict';
function makeNumerals() {
  const digits = '零一二三四五六七八九';
  const serial = n => n.replace(/\d/g, v => digits[v]);
  function cardinal(n) {
    if (!/^\d+$/.test(n) || n.length > 12) throw Error('请核对数量');
    n = n.replace(/^0+(?=\d)/,'');
    if (n === '0') return '零';
    let word='', gap=false;
    for(let i=0;i<n.length;i++){
      const power=n.length-i-1, d=Number(n[i]);
      if (d) {
        if(gap && word)word+='零';
        if (!(d===1 && power%4===1 && !word))word+=digits[d];
        word+=['','十','百','千'][power%4];
        gap=false;
      } else gap=true;
      if(power%4===0 && /[1-9]/.test(n.slice(Math.max(0,i-3),i+1))) word+=['','萬','億'][power/4];
    }
    return word;
  }
  const num=n=>{
    let [a,b]=n.replaceAll(',','').split('.');
    return cardinal(a)+(b?'點'+serial(b):'');
  };
  function numeric(s,offset,style='zh'){
    const a=s.slice(offset), before=s.slice(Math.max(0,offset-18),offset);
    const out=(raw,to,kind,check='')=>({raw,to,kind,check});
    const protect=(raw,why)=>out(raw,raw,'待核读',why);
    let m;
    const percent=(n,sign='')=>sign+(style==='en'?n+' percent':'百分之'+n);
    // Percentages and percentage points are distinct units. Never infer the
    // comparison period or turn a percentage-point change into a rate.
    if((m=a.match(/^([+-]?)(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?\s*(%|(?:個\s*)?percent(?![a-z]))/i))){
      if(m[2].replaceAll(',','').length>12)return protect(m[0],'百分比位数过长，请核对');
      const sign=m[1]==='-'?'負':m[1]==='+'?'正':'';
      if(m[1]==='-'&&/(?:%|percent)\s*$/i.test(before))return out(m[0],'至'+percent(num(m[2]+(m[3]?'.'+m[3]:''))),'比率区间');
      if(/百分之\s*$/.test(before))return protect(m[0],'重复的百分比单位，请删除一个');
      return out(m[0],percent(num(m[2]+(m[3]?'.'+m[3]:'')),sign),'百分比');
    }
    if((m=a.match(/^百分之\s*([+-]?\d+(?:\.\d+)?|[零〇一二兩三四五六七八九十百千萬億]+(?:點[零〇一二三四五六七八九]+)?)/))){
      if(/^\s*(?:%|percent\b)/i.test(a.slice(m[0].length)))return protect(m[0],'重复的百分比单位，请删除一个');
      const n=m[1].replace(/^[+-]/,'');
      if(n.split('.')[0].length>12&&/\d/.test(n))return protect(m[0],'百分比位数过长，请核对');
      return out(m[0],percent(/\d/.test(n)?num(n):n,m[1][0]==='-'?'負':m[1][0]==='+'?'正':''),'百分比');
    }
    if((m=a.match(/^([零〇一二兩三四五六七八九十百千萬億]+(?:點[零〇一二三四五六七八九]+)?)\s*(?:個\s*)?(?:percent(?![a-z])|%)/i))){
      return out(m[0],percent(m[1]),'百分比');
    }
    if((m=a.match(/^([+-]?\d+(?:\.\d+)?)\s*(個?百分點|percentage\s+points?\b)/i))){
      const n=m[1].replace(/^[+-]/,'');
      if(n.split('.')[0].length>12)return protect(m[0],'数字位数过长，请核对');
      const sign=m[1][0]==='-'?'負':m[1][0]==='+'?'正':'';
      return out(m[0],sign+(n==='2'?'兩':num(n))+'個百分點','百分点');
    }
    if((m=a.match(/^(\d{4})(年|[./-])(\d\d?)(月|[./-])(\d\d?)(日|號|(?!\d))/))){
      const y=+m[1],month=+m[3],day=+m[5],test=new Date(Date.UTC(y,month-1,day));
      if(test.getUTCFullYear()!==y || test.getUTCMonth()!==month-1 || test.getUTCDate()!==day)
        return protect(m[0],'日期无效，请核对原稿');
      return out(m[0],serial(m[1])+'年'+cardinal(m[3])+'月'+cardinal(m[5])+(m[6]||'日'),'日期');
    }
    if((m=a.match(/^(\d{4})年/))) return out(m[0],serial(m[1])+'年','年份');
    if((m=a.match(/^(\d{1,2})[:：](\d\d)(?:[:：](\d\d))?(?!\d)/))){
      const h=+m[1],min=+m[2],sec=+m[3]||0;
      if(h>23 || min>59 || sec>59 || /比分|比數|賽果|時長|耗時/.test(before))
        return protect(m[0],'请区分时间、比分和时长');
      const lead=h>12 && !/(下午|晚上|晏晝|下晝|晚間|夜晚|今晚|聽晚|尋晚)\s*$/.test(before)?(h>=18?'夜晚':'下晝'):'';
      const hour=(h>12?h-12:h);
      const minute=min===30&&!m[3]?'半':min||m[3]? (min<10&&min?'零':'')+cardinal(m[2])+'分':'正';
      const clock=lead+(hour===2?'兩':cardinal(String(hour)))+'點'+minute+(m[3]?cardinal(m[3])+'秒':'');
      return out(m[0],clock,'時刻',!h?'请确认是否指凌晨零时':'');
    }
    if((m=a.match(/^(?:\+?852[ -]?)?\d{4}[ -]\d{4}(?!\d)|^1[3-9]\d[ -]\d{4}[ -]\d{4}(?!\d)/))&&/(?:電話|手機|熱線|聯絡|致電|號碼|聯繫|撥打)[：:\s]*$/.test(before)){
      return out(m[0],serial(m[0].replaceAll('-',' ').replace('+','加')),'電話');
    }
    if((m=a.match(/^\d+(?:(?:\.\d+){2,}|(?:[-~～/至]\d+(?:\.\d+)?)+)%?/)))return protect(m[0],'请确认范围、版本、分数或日期的读法');
    if((m=a.match(/^\d+(?:\.\d+)?(?:[a-zA-Z]+[.\dA-Za-z-]*)/)))return protect(m[0],'英文单位或型号，请确认读法');
    if((m=a.match(/^[+-]?(?:HK\$|US\$|HKD|USD|CNY|RMB|[¥￥$])?\s*(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?:[%‰])?/i))){
      const raw=m[0], value=raw.trim().match(/^([+-]?)([A-Za-z$¥￥]*)\s*([\d,.]+)([%‰]?)$/);
      if(!value) return null;
      const [,sg,currency,n,pct]=value, simple=n.replaceAll(',',''), unit=currency.toUpperCase(),next=a.slice(raw.length);
      const code=/(?:電話|手機|熱線|聯絡|致電|號碼|編號|驗證碼|代碼|郵編|賬號|戶口號碼|尾號|股票編號|學號|工號|密碼|股號|門牌)[：:\s為係是]*$/.test(before);
      if(!pct&&!unit&&!sg&&/^\d+$/.test(n)&&(code||(/^0\d/.test(n)&&!/^[年月]/.test(next)))){
        return out(raw,serial(n),'逐位讀', code?'':'已保留前导零，请确认编号');
      }
      if(simple.split('.')[0].length>12)return protect(raw,'长数字请区分编号和数量');
      if(!pct&&((unit==='$'&&/(?:港幣|美元|港元)\s*$/.test(before))||(['¥','￥'].includes(unit)&&/人民幣\s*$/.test(before))))
        return out(raw,(sg==='-'?'負':sg==='+'?'正':'')+num(n),'金額');
      if((/^\d{8}$|^1[3-9]\d{9}$/.test(n)&&!pct&&!unit&&!/^(元|蚊|萬|億|個|人|件|股|港|美|台|名|筆)/.test(next))||unit==='$'||unit==='¥'||unit==='￥'||(pct&&unit))
        return protect(raw,'请确认币种或长数字的含义');
      const tail=({'HK$':'港元',HKD:'港元','US$':'美元',USD:'美元',CNY:'元人民幣',RMB:'元人民幣'})[unit]||'';
      const scale=tail?next.match(/^[萬億千百]/)?.[0]||'':'';
      const sign=sg==='-'?'負':sg==='+'?'正':'';
      const prefix=pct==='%'?'百分之':pct==='‰'?'千分之':'';
      const count=(!tail&&!prefix&&simple==='2'&&/^(個|位|間|支|份|條|張|天|日|次|年|種|件|杯|車|點鐘|點半|小時|分鐘|隻|本|名|人|座|部|萬|億)/.test(next)&&!/[年月第]$/.test(before));
      if(tail && /^(?:元|港元|美元|人民幣|港幣|蚊)/.test(next.slice(scale.length)))return protect(raw,'币种前后重复，请确认读法');
      return out(raw+scale,sign+prefix+(count?'兩':num(n))+scale+tail,pct?'比率':unit?'金額':'數量');
    }
    return null;
  }
  return numeric;
}
if(typeof module!=='undefined')module.exports=makeNumerals;
