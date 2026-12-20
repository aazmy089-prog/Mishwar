// صور شاشة الملاحة: منظر التقاطع لكل نوع + العربية على الخريطة + الجراج. node shots-nav.js [theme]
const {launch,open}=require('./lib');
const theme=process.argv[2]||'day';
(async()=>{ const B=await launch();
  const s=await open(B,{realmap:true,wait:5000,storage:{mishwar_theme:theme,mishwar_car:JSON.stringify({shape:'sport',color:'red'})},geo:{latitude:30.0478,longitude:31.2336}});
  const P=s.page, snap=async n=>{ await P.waitForTimeout(1500); await P.screenshot({path:`${__dirname}/out/nav-${theme}-${n}.png`}); };
  await P.fill('#q','صيدلية'); await P.waitForSelector('#results .res[data-i]'); await P.click('#results .res[data-i]');
  await P.click('#pGo'); await P.waitForSelector('.rt'); await P.click('#rGo'); await P.waitForTimeout(6000); await snap('0real');
  const scenes={
    turn:{kind:'turn',arms:[{a:-88,out:false},{a:2,out:false},{a:92,out:true}],lanes:[{i:'left',v:false},{i:'straight',v:false},{i:'right',v:true}],sign:'شارع رمسيس',lc:'right'},
    round:{kind:'round',ring:{r:18,arms:[{p:95,exit:false,n:1},{p:20,exit:false,n:2},{p:-70,exit:true,n:3},{p:-130,exit:false,n:null}]},lanes:[{i:'straight',v:true},{i:'straight',v:true},{i:'straight',v:false}],sign:'ميدان الحجاز'},
    up:{kind:'bridge',bridge:'up',bside:'right',lanes:[{i:'straight',v:false},{i:'straight',v:false},{i:'straight',v:true}],sign:'كوبري أكتوبر',lc:'right'},
    under:{kind:'bridge',bridge:'under',bside:'right',lanes:[{i:'straight',v:true},{i:'straight',v:true},{i:'straight',v:false}],lc:'left'},
    down:{kind:'bridge',bridge:'down',bside:'right',lanes:[{i:'straight',v:false},{i:'straight',v:false},{i:'straight',v:true}],sign:'الدقي'},
    uturn:{kind:'uturn',lanes:[{i:'uturn',v:true},{i:'straight',v:false},{i:'straight',v:false}]},
    fork:{kind:'fork',side:'left',lanes:[{i:'straight',v:true},{i:'straight',v:true},{i:'straight',v:false}]},
    straight:{kind:'straight',lanes:[{i:'straight',v:true},{i:'straight',v:true},{i:'straight',v:true}]} };
  for(const [n,d] of Object.entries(scenes)){ await P.evaluate(([d,n])=>{ S.nav=null; /* نوقف التحديث من الـ GPS */ d.th=TH.cur; d.seed=n.length; JV.set(d); JV.progress(140,40); },[d,n]); await P.waitForTimeout(2500);
    await P.screenshot({path:`${__dirname}/out/nav-${theme}-${n}.png`,clip:{x:0,y:0,width:390,height:400}}); }
  await P.evaluate(()=>{ endNav(); openSettings(); }); await P.waitForTimeout(4000); await snap('garage');
  console.log('errors',(await P.evaluate(()=>__err)).concat(s.errs).slice(0,5)); await B.close(); })();
