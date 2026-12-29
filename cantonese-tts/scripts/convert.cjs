'use strict';
const fs=require('node:fs'), path=require('node:path');
const asset=n=>fs.readFileSync(path.join(__dirname,'..','assets',n+'.tsv'),'utf8');
const data=Object.fromEntries(['seed','phrases','context','spoken-tones','regions'].map(n=>[n,asset(n)]));
const engine=require('./engine.js')(require('./vendor/jyutping.js'),require('./vendor/opencc.js'),require('./subtitle.js'),require('./numbers.js'),data,require('./usage.js'));
module.exports={engine,data};
if(require.main===module){
  try{
    const [src,dest,...args]=process.argv.slice(2);
    if(!src||!dest)throw Error('node convert.cjs 字幕文件 新目录 [--region hk|hk-formal|gd] [--percent auto|zh|en] [--literal] [--custom 项目.tsv] [--edits 修订.json]');
    const opts={mode:'oral'};
    while(args.length){
      const arg=args.shift();
      if(arg==='--literal')opts.mode='literal';
      else if(arg==='--region'||arg==='--percent'){
        if(!args.length)throw Error(arg+' 需要参数');
        opts[arg.slice(2)]=args.shift();
      }
      else if(arg==='--custom')opts.custom=fs.readFileSync(args.shift(),'utf8');
      else if(arg==='--edits')opts.edits=JSON.parse(fs.readFileSync(args.shift(),'utf8').replace(/^\uFEFF/,''));
      else throw Error('无法识别参数 '+arg);
    }
    const doc=engine.run(fs.readFileSync(src,'utf8'),opts);
    if(/\.(srt|vtt)$/i.test(src)&&doc.format==='txt')throw Error('字幕缺少有效时间码');
    for(const k of Object.keys(opts.edits||{})){
      if(!doc.cues[Number(k)-1]||String(Number(k))!==k||!opts.edits[k]||typeof opts.edits[k]!=='object')throw Error('无效条目 '+k);
    }
    const files=engine.outputs(doc);
    if(fs.existsSync(dest)&&fs.readdirSync(dest).length)throw Error('为保留之前的版本，请换一个空目录。');
    fs.mkdirSync(dest,{recursive:true});
    for(const [name,text] of Object.entries(files))fs.writeFileSync(path.join(dest,name),text,{flag:'wx'});
    console.log(doc.format,doc.cues.length,'条。待检查',doc.cues.filter(c=>c.flags.length).length,'条。');
  }catch(e){console.error(e.message);process.exitCode=1}
}
