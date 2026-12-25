// Runs locally with Node 22+, playwright-core and installed Google Chrome.
const layers = [
  ['VN cổng sạc Type 2 (AC)', 'VN'],
  ['Cambodia Charging station map', 'KH'],
  ['VN cổng sạc GBT', 'VN'],
  ['Lao Charging station map', 'LA'],
  ['VN cổng sạc CCS2 (DC)', 'VN']
];
const source = 'https://www.google.com/maps/d/viewer?mid=1g0aGaoWQjuDEJrJmjRVNVsnKxKMq778&hl=vi';

function parse(rawText) {
  const labels = {
    'trạm sạc':'name', 'charging station':'name', 'station name':'name',
    'đơn vị vận hành':'operator', 'cpo':'operator', 'operator':'operator',
    'địa chỉ':'address', 'address':'address', 'cổng sạc':'ports',
    'connector':'ports', 'connectors':'ports'
  };
  const out = {name:null,operator:null,address:null,ports:null};
  const lines = rawText.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  const field = x=>labels[x.split(/[:：]/)[0].trim().toLowerCase()];
  for (const [i,line] of lines.entries()) {
    const key = field(line);
    if (!Object.hasOwn(out,key) || out[key]) continue;
    const value = line.split(/[:：]/).slice(1).join(':').trim();
    const next = lines[i+1] || '';
    out[key] = value || (!field(next) && !/^(Link |Classify|Latitude|Longitude)/i.test(next) && next) || null;
  }
  return out;
}

function verify(raw, point) {
  const m = raw.match(/Latitude\s*:?\s*([-.\d]+)\s*Longitude\s*:?\s*([-.\d]+)/i);
  if (!m) return 'no-panel-coordinates';
  return Math.abs(+m[1]-point.latitude)<1e-5 && Math.abs(+m[2]-point.longitude)<1e-5
    ? 'matched' : 'mismatch';
}

// Coordinate and layer define a bucket, never the iteration index.
// Match unchanged records first, preserving multiplicity at shared coordinates.
function diff(oldRows, rows) {
  const key = x=>JSON.stringify([x.layer,x.latitude,x.longitude]);
  const fields = x=>JSON.stringify([x.name,x.operator,x.address,x.ports]);
  const groups = new Map(), added=[], changed=[], unseen=[];
  for(const x of oldRows) {
    const k=key(x);
    if(!groups.has(k)) groups.set(k,[]);
    groups.get(k).push(x);
  }
  const pending=[];
  for(const x of rows) {
    const a=groups.get(key(x))||[];
    const i=a.findIndex(y=>fields(x)===fields(y));
    if(i>=0) a.splice(i,1);
    else pending.push(x);
  }
  for(const x of pending) {
    const old=groups.get(key(x))?.shift();
    if(old) changed.push({before:old,after:x});
    else added.push(x);
  }
  for(const a of groups.values()) unseen.push(...a);
  return {added,changed,unseen};
}

function guard(previous, rows, errors) {
  const reasons=[...errors];
  if(rows.length<1000) reasons.push('Below initial minimum of 1000 markers');
  for(const [layer] of layers) {
    const n=rows.filter(x=>x.layer===layer).length;
    const before=previous.filter(x=>x.layer===layer).length;
    if(!n || n<before*.95) reasons.push(layer+' count '+before+' -> '+n);
  }
  if(rows.some(x=>!x.name || !x.operator || x.verification==='mismatch' ||
      (x.country!=='VN' && x.verification!=='matched'))) reasons.push('Unverified details');
  if(previous.length && diff(previous,rows).unseen.length>previous.length*.05)
    reasons.push('More than 5% of previous points unseen');
  return reasons;
}

// Executed in the public My Maps viewer. Read only visible labels and markers.
function checkbox({name,click}) {
  const fold=s=>s.normalize('NFC').toLowerCase().replace(/\s+/g,' ').trim();
  const boxes=[...document.querySelectorAll('[role=checkbox]')];
  const box=boxes.find(b=>{
    if(!b.getClientRects().length) return false;
    const first=b.parentElement?.innerText?.trim().split('\n')[0]||'';
    return fold(first)===fold(name) || fold(b.getAttribute('aria-label')||'')===fold(name);
  });
  if(!box) return null;
  const state=box.getAttribute('aria-checked');
  if(click) box.click();
  return state;
}
async function toggle(page,name,on) {
  const want=String(on);
  const state=await page.evaluate(checkbox,{name});
  if(!['true','false'].includes(state)) throw Error('Missing checkbox: '+name);
  if(state===want) return;
  await page.evaluate(checkbox,{name,click:true});
  for(let i=0;i<20;i++) {
    await page.waitForTimeout(250);
    if(await page.evaluate(checkbox,{name})===want) return;
  }
  throw Error('Layer did not switch: '+name);
}

async function markers(cdp) {
  const proto=await cdp.send('Runtime.evaluate',{
    expression:'google.maps.Marker.prototype',objectGroup:'ev'
  });
  if(!proto.result.objectId) throw Error('Marker API missing');
  try {
    const {objects}=await cdp.send('Runtime.queryObjects',{
      prototypeObjectId:proto.result.objectId,objectGroup:'ev'
    });
    const res=await cdp.send('Runtime.callFunctionOn',{
      objectId:objects.objectId, returnByValue:true,
      functionDeclaration:function(){
        window.__evPins=Array.from(this).filter(m=>{
          try {
            const icon=m.getIcon();
            return m.getMap() && m.getVisible() && m.getPosition() &&
              !String(icon?.url||icon).includes('selection_');
          } catch {return false}
        });
        return window.__evPins.map(m=>{
          const p=m.getPosition();
          return {latitude:p.lat(),longitude:p.lng()};
        });
      }.toString()
    });
    if(!Array.isArray(res.result.value)) throw Error('Cannot read marker list');
    return res.result.value;
  } finally {await cdp.send('Runtime.releaseObjectGroup',{objectGroup:'ev'})}
}

async function openPin(index) {
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  function read(){
    const body=document.body.innerText;
    const anchor=/(?:đã\s+)?tạo với Google My Maps|created with Google My Maps/i.exec(body);
    if(!anchor) throw Error('Cannot locate the details panel');
    const raw=body.slice(anchor.index+anchor[0].length).trim();
    const end=raw.match(/Latitude\s*:?\s*[-.\d]+\s*Longitude\s*:?\s*[-.\d]+/i);
    if(end) return raw.slice(0,end.index+end[0].length);
    const footer=raw.match(/(?:Cảm ơn bạn đã sử dụng|Thank you for using)/i);
    return footer ? raw.slice(0,footer.index).trim() : raw;
  }
  const before=read();
  const m=window.__evPins[index];
  google.maps.event.trigger(m,'click',{latLng:m.getPosition()});
  for(let i=0;i<18;i++){
    await sleep(200);
    const raw=read();
    if(!raw || raw===before) continue;
    await sleep(350);
    if(raw===read()) return {raw,changed:true};
  }
  return {raw:read(),changed:false};
}

async function scan(browser,layer,country,record,limit) {
  const page=await browser.newPage({locale:'vi-VN',viewport:{width:1500,height:960}});
  try {
    await page.goto(source,{waitUntil:'domcontentloaded',timeout:60000});
    await page.waitForFunction(()=>window.google?.maps?.Marker &&
      document.querySelectorAll('[role=checkbox]').length>=5,null,{timeout:45000});
    await page.waitForTimeout(2500);
    const cdp=await page.context().newCDPSession(page);
    for(const [name] of layers) await toggle(page,name,false);
    await page.waitForTimeout(1500);
    if((await markers(cdp)).length) throw Error('Cannot isolate layers: markers still visible');
    await toggle(page,layer,true);
    let pins=[],prev='',stable=0;
    for(let n=0;n<15;n++){
      await page.waitForTimeout(1500);
      pins=await markers(cdp);
      const signature=pins.map(p=>p.latitude+','+p.longitude).sort().join('|');
      stable=signature && signature===prev ? stable+1 : 0;
      prev=signature;
      if(stable>=2) break;
    }
    if(stable<2) throw Error('No stable visible marker list');
    for(const [name] of layers) {
      if(await page.evaluate(checkbox,{name})!==String(name===layer))
        throw Error('Layer state changed');
    }
    console.log(layer,pins.length);
    const retry=[];
    async function read(i,last) {
      const p=pins[i], {raw,changed}=await page.evaluate(openPin,i);
      const verification=verify(raw,p);
      const fields=parse(raw);
      const ok=changed && fields.name && fields.operator && verification!=='mismatch'
        && (country==='VN'||verification==='matched');
      if(!ok && !last){retry.push(i);return}
      const base={layer,country,...p,googleMapsUrl:'https://www.google.com/maps?q='+p.latitude+','+p.longitude};
      if(!ok) record({...base,rawCandidate:raw,verification,changed},false);
      else record({...base,...fields,verification,rawText:raw},true);
      await page.waitForTimeout(350);
    }
    const count=Math.min(pins.length,limit);
    for(let i=0;i<count;i++) await read(i,false);
    for(const i of retry) {
      if(count>1) await page.evaluate(openPin,(i+1)%count);
      await read(i,true);
    }
  } finally {await page.close()}
}

async function main(){
  const fs=require('node:fs'), path=require('node:path'), os=require('node:os');
  const {chromium}=require('playwright-core');
  const dir=path.join(process.env.LOCALAPPDATA||os.homedir(),'TramEVDaily','data');
  fs.mkdirSync(dir,{recursive:true});
  const lock=path.join(dir,'running.lock');
  if(fs.existsSync(lock) && Date.now()-fs.statSync(lock).mtimeMs>4*3600000) fs.unlinkSync(lock);
  fs.writeFileSync(lock,String(process.pid),{flag:'wx'});
  try {
    const sample=process.argv.includes('--test');
    const id=new Date().toISOString().replace(/[.:]/g,'-')+(sample?'-test':'');
    const file=s=>path.join(dir,id+s);
    const latest=path.join(dir,'latest.json');
    const previous=fs.existsSync(latest)?JSON.parse(fs.readFileSync(latest,'utf8')).stations:[];
    const rows=[], errors=[], failed=[];
    const log=(s)=>{console.log(s);fs.appendFileSync(file('.log'),s+'\n')};
    const record=(row,ok)=>{
      fs.appendFileSync(file('.jsonl'),JSON.stringify({ok,row})+'\n');
      (ok?rows:failed).push(row);
      if((rows.length+failed.length)%50===0) log('Saved '+rows.length+', rejected '+failed.length);
    };
    log('Started '+id);
    const browser=await chromium.launch({channel:'chrome',headless:true}).catch(e=>{log(e.message);throw e});
    try {
      for(const [layer,country] of layers) {
        const start=rows.length;
        try{await scan(browser,layer,country,record,sample?2:Infinity)}
        catch(e){errors.push(layer+' '+e.message);log(errors.at(-1))}
        log(layer+' saved '+(rows.length-start));
      }
    } finally {await browser.close()}
    if(failed.length) errors.push('Unverified markers: '+failed.length);
    if(sample && rows.length!==2*layers.length) errors.push('Expected two successful markers per layer');
    const reasons=sample?errors:guard(previous,rows,errors);
    const result={id,source,sample,reasons,totalSaved:rows.length,stations:rows,failed};
    const json=JSON.stringify(result,null,2);
    fs.writeFileSync(file('.json'),json);
    if(!sample && !reasons.length){
      const {integrateTramEV}=await import('../providers/tramev.mjs');
      // Never use yesterday's merged stations as the baseline.
      const basePath=path.join(__dirname,'../../public/data/stations.json');
      const base=JSON.parse(fs.readFileSync(basePath,'utf8'));
      if(!base.stations?.length) throw Error('Missing base stations');
      const merged=integrateTramEV(base.stations,result);
      const {report}=merged;
      const prepared={...base,baseUpdatedAt:base.updatedAt,updatedAt:new Date().toISOString(),
        tramevSnapshot:id,stations:merged.stations};
      fs.writeFileSync(file('.review.json'),JSON.stringify(report));
      const output=path.join(dir,'stations.json');
      fs.writeFileSync(output+'.tmp',JSON.stringify(prepared));
      fs.renameSync(output+'.tmp',output);
      log('Prepared '+prepared.stations.length+' stations. New '+report.added.length+
        ', enriched '+report.enriched.length+', review '+report.review.length);
      const changes=diff(previous,rows);
      fs.writeFileSync(file('.changes.json'),JSON.stringify(changes,null,2));
      fs.writeFileSync(latest+'.tmp',json);
      fs.renameSync(latest+'.tmp',latest);
      log('Updated latest.json. Added '+changes.added.length+', changed '+changes.changed.length+', unseen '+changes.unseen.length);
    } else log('Kept latest.json. '+(sample?'Test only. ':'')+reasons.join(' | '));
    if(reasons.length) process.exitCode=1;
  } catch(e) {
    fs.appendFileSync(path.join(dir,'errors.log'),new Date().toISOString()+' '+e.stack+'\n');
    throw e;
  } finally {fs.unlinkSync(lock)}
}
module.exports={layers,parse,verify,diff,guard,checkbox,openPin};
if(require.main===module) main().catch(e=>{console.error(e);process.exitCode=1});
