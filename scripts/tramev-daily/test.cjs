const {parse,verify,diff,guard,layers,checkbox,openPin}=require('./daily.cjs');
function check(ok,msg) {if(!ok) throw Error(msg)}
async function tests(){
  const vn='Trạm sạc:\nĐiểm thử\nĐơn vị vận hành:\nMạng A\nĐịa chỉ:\nHuế\nCổng sạc:\nDC:2*60 AC:1*7';
  check(parse(vn).ports==='DC:2*60 AC:1*7','mixed ports');
  const kh='Example\nCharging station:\nExample\nClassify\nTest\nCPO:\nTest\nAddress:\nភ្នំពេញ\nConnector:\nGBT:1*60\nLatitude\n11.2\nLongitude\n104';
  check(parse(kh).address==='ភ្នំពេញ' && parse(kh).operator==='Test','Unicode');
  check(parse('Address:\nConnector:\nDC:1*60').address===null,'missing address');
  const p={latitude:11.2,longitude:104};
  check(verify(kh,p)==='matched' && verify(kh,{...p,latitude:10})==='mismatch','coordinates');
  const old=Array.from({length:1113},(_,i)=>({...p,latitude:i/1000,layer:layers[i%5][0],country:layers[i%5][1],operator:'Test',name:'Site',verification:'matched'}));
  check(guard(old,old,[]).length===0,'snapshot accepted');
  check(guard(old,old.slice(0,1060),['error']).length,'error rejected');
  check(guard(old,old.slice(0,1001),[]).length,'drop rejected');
  const a=old[0],b={...a,ports:'AC:1*7'};
  const d=diff([a,b,old[1]],[b,{...a,operator:'Y'},old[2]]);
  check(d.changed.length===1 && d.added.length===1 && d.unseen.length===1,'diff');
  let state=false;
  const box={parentElement:{innerText:layers[0][0]},getClientRects:()=>[1],getAttribute:()=>String(state),click:()=>{state=!state}};
  globalThis.document={querySelectorAll:()=>[box],body:{innerText:'Đã tạo với Google My Maps\nold'}};
  globalThis.window={__evPins:[{getPosition:()=>p}]};
  globalThis.google={maps:{event:{trigger:()=>{document.body.innerText='Đã tạo với Google My Maps\n'+kh+'\nDC:2*60'}}}};
  checkbox({name:layers[0][0],click:true});
  check(state,'toggle');
  const result=await openPin(0);
  check(result.raw===kh && result.changed,'capture');
  console.log('Tram EV checks passed');
}
tests().catch(e=>{console.error(e);process.exitCode=1});
