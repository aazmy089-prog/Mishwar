// Real-looking map for screenshots: rebuilds OpenMapTiles-schema vector tiles (the schema of the app's
// OpenFreeMap "liberty" style) from Overture's public PMTiles on S3, because the test machine can't reach
// tiles.openfreemap.org. Used only by the QA kit (open(..,{realmap:true})). Tiles are cached in qa/.cache.
const fs=require('fs'), path=require('path');
const CACHE=path.join(__dirname,'.cache'); fs.mkdirSync(CACHE,{recursive:true});
const REL='https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com/tiles/2026-11-18.0/';
const STYLE_URL='https://raw.githubusercontent.com/hyperknot/openfreemap-styles/main/styles/liberty/style.json';
const FONT_URL='https://raw.githubusercontent.com/protomaps/basemaps-assets/main/fonts/';
let mods=null;
async function M(){ if(mods) return mods;
  const {PMTiles}=await import('pmtiles'); const {VectorTile}=await import('@mapbox/vector-tile'); const Pbf=(await import('pbf')).default;
  mods={tr:new PMTiles(REL+'transportation.pmtiles'), base:new PMTiles(REL+'base.pmtiles'), VectorTile, Pbf, geojsonvt:require('geojson-vt'), vtpbf:require('vt-pbf')}; return mods; }
async function cached(key, make){ const f=path.join(CACHE,key.replace(/[^\w.-]+/g,'_')); if(fs.existsSync(f)) return fs.readFileSync(f); const b=await make(); fs.writeFileSync(f,b); return b; }
async function getText(url){ const r=await fetch(url); if(!r.ok) throw new Error(url+' '+r.status); return Buffer.from(await r.arrayBuffer()); }
async function style(){ const s=JSON.parse(await cached('liberty.json',()=>getText(STYLE_URL)));
  s.sources.openmaptiles={type:'vector',url:'https://tiles.openfreemap.org/planet/realmap.json'};
  delete s.sources.ne2_shaded; s.layers=s.layers.filter(l=>l.source!=='ne2_shaded');
  s.glyphs='https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf'; delete s.sprite; return s; }
async function glyphs(stack,range){ const bold=/bold/i.test(stack), med=/medium|semibold/i.test(stack);
  const name=bold?'Noto Sans Medium':med?'Noto Sans Medium':'Noto Sans Regular';
  return cached('font-'+name+'-'+range,()=>getText(FONT_URL+encodeURIComponent(name)+'/'+range+'.pbf')); }
const ROAD={motorway:'motorway',trunk:'trunk',primary:'primary',secondary:'secondary',tertiary:'tertiary',residential:'minor',unclassified:'minor',living_street:'minor',unknown:'minor',service:'service',track:'track',footway:'path',pedestrian:'path',path:'path',cycleway:'path',steps:'path',bridleway:'path'};
async function decode(pm,z,x,y){ const {VectorTile,Pbf}=await M(); const t=await pm.getZxy(z,x,y); if(!t) return {};
  const vt=new VectorTile(new Pbf(new Uint8Array(t.data))); const out={}; for(const [k,l] of Object.entries(vt.layers)){ out[k]=[]; for(let i=0;i<l.length;i++){ try{ out[k].push(l.feature(i).toGeoJSON(x,y,z)); }catch(e){} } } return out; }
function tags(f){ try{ return JSON.parse(f.properties.source_tags||'{}'); }catch(e){ return {}; } }
async function build(z,x,y){
  const {tr,base,geojsonvt,vtpbf}=await M();
  const tz=Math.min(z,14), bz=Math.min(z,13);
  const T=await decode(tr,tz,x>>(z-tz),y>>(z-tz)), B=await decode(base,bz,x>>(z-bz),y>>(z-bz));
  const L={transportation:[],transportation_name:[],water:[],waterway:[],landuse:[],landcover:[],park:[]};
  for(const f of T.segment||[]){ const p=f.properties; let cls;
    if(p.subtype==='rail') cls='rail'; else cls=ROAD[p.class]; if(!cls) continue;
    const flags=String(p.road_flags||'')+String(p.flags||''); const link=/link/.test(p.subclass||'');
    const props={class:cls}; if(/is_bridge/.test(flags)) props.brunnel='bridge'; if(/is_tunnel/.test(flags)) props.brunnel='tunnel'; if(link) props.ramp=1;
    L.transportation.push({type:'Feature',geometry:f.geometry,properties:props});
    if(p['@name']) L.transportation_name.push({type:'Feature',geometry:f.geometry,properties:{class:cls,name:p['@name'],'name:ar':p['@name']}}); }
  for(const f of B.water||[]){ const g=f.geometry.type; if(/Polygon/.test(g)) L.water.push({type:'Feature',geometry:f.geometry,properties:{class:'river'}}); else if(/Line/.test(g)) L.waterway.push({type:'Feature',geometry:f.geometry,properties:{class:'river'}}); }
  for(const f of (B.land_use||[]).concat(B.land||[])){ if(!/Polygon/.test(f.geometry.type)) continue; const t=tags(f), sub=f.properties.subtype||'', cls=f.properties.class||'';
    if(t.leisure==='park'||t.leisure==='garden'||/park|garden/.test(cls)) L.park.push({type:'Feature',geometry:f.geometry,properties:{class:'park'}});
    else if(t.landuse==='residential'||sub==='residential') L.landuse.push({type:'Feature',geometry:f.geometry,properties:{class:'residential'}});
    else if(/grass|meadow|village_green/.test(t.landuse||t.natural||cls)) L.landcover.push({type:'Feature',geometry:f.geometry,properties:{class:'grass'}});
    else if(/wood|forest|tree/.test(t.landuse||t.natural||cls)) L.landcover.push({type:'Feature',geometry:f.geometry,properties:{class:'wood'}}); }
  const layers={}; for(const [k,fs_] of Object.entries(L)){ if(!fs_.length) continue; const idx=geojsonvt({type:'FeatureCollection',features:fs_},{maxZoom:z,indexMaxZoom:z,tolerance:2,extent:4096,buffer:64}); const t=idx.getTile(z,x,y); if(t) layers[k]=t; }
  return Buffer.from(vtpbf.fromGeojsonVt(layers,{version:2}));
}
async function handle(u){ const url=new URL(u), p=url.pathname;
  if(p.endsWith('/styles/liberty')||p.endsWith('/styles/liberty/')) return {ct:'application/json',body:JSON.stringify(await style())};
  if(p.endsWith('realmap.json')) return {ct:'application/json',body:JSON.stringify({tilejson:'2.2.0',tiles:['https://tiles.openfreemap.org/realmap/{z}/{x}/{y}.pbf'],minzoom:0,maxzoom:15})};
  let m=p.match(/realmap\/(\d+)\/(\d+)\/(\d+)\.pbf$/); if(m){ const [z,x,y]=m.slice(1).map(Number); if(z<11) return {ct:'application/x-protobuf',body:Buffer.alloc(0)};
    return {ct:'application/x-protobuf',body:await cached(`t-${z}-${x}-${y}.pbf`,()=>build(z,x,y))}; }
  m=p.match(/fonts\/([^/]+)\/(\d+-\d+)\.pbf$/); if(m) return {ct:'application/x-protobuf',body:await glyphs(decodeURIComponent(m[1]),m[2])};
  return null; }
module.exports={handle};
