// Screenshots of the main screens on a real-looking map, for design review. node shots.js [prefix] [theme]
const {launch,open}=require('./lib'); const fs=require('fs');
const pre=process.argv[2]||'shot', theme=process.argv[3]||'';
(async()=>{ const B=await launch();
  const s=await open(B,{realmap:true,wait:6000,dark:theme==='dark',storage:theme?{mishwar_theme:theme}:null,geo:{latitude:30.0478,longitude:31.2336}});
  const P=s.page, snap=async n=>{ await P.waitForTimeout(1800); await P.screenshot({path:`${__dirname}/out/${pre}-${n}.png`}); };
  await snap('1home');
  await P.fill('#q','صيدلية'); await P.waitForSelector('#results .res[data-i]'); await P.waitForTimeout(800); await snap('2search');
  await P.click('#results .res[data-i]'); await snap('3place');
  await P.click('#pGo'); await P.waitForSelector('.rt'); await snap('4routes');
  await P.click('#rGo'); await P.waitForTimeout(2500); await snap('5nav');
  await P.evaluate(()=>{ endNav(); openReport(); }); await snap('6report');
  await P.evaluate(()=>{ closeModal(); nearby('fuel'); }); await snap('7nearby'); await P.evaluate(()=>openSettings()); await snap('8settings');
  console.log('errors',(await P.evaluate(()=>__err)).concat(s.errs).slice(0,5)); await B.close(); })();
