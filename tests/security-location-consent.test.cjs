const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {harness}=require('./dom-harness.cjs');const source=fs.readFileSync(require('node:path').join(__dirname,'../f90-security-ui.js'),'utf8');
async function setup(){
 const h=await harness();const calls=[];let gps=0;
 h.window.AbortSignal=AbortSignal;
 h.window.F90API.client.auth.getSession=async()=>({data:{session:{access_token:'fixture-session-token',user:{id:'fixture-user'}}}});
 const geo={getCurrentPosition:()=>{gps++;throw Error('GPS must never be called');}};
 h.window.fetch=async(url,options)=>{calls.push({url,body:JSON.parse(options.body)});return {ok:true,json:async()=>({saved:true,items:[]})};};
 vm.runInNewContext(source,{window:h.window,document:h.document,navigator:{geolocation:geo},localStorage:h.window.localStorage,fetch:h.window.fetch,AbortSignal,setTimeout:h.window.setTimeout,setInterval:h.window.setInterval,clearInterval:h.window.clearInterval});await h.settle();await h.settle();
 return {...h,calls,gps:()=>gps};
}
test('security session logging never requests GPS or shows a location permission banner',async()=>{
 const h=await setup();try{
  assert.equal(h.gps(),0);
  assert.equal(h.document.getElementById('f90LocationConsent'),null);
  assert.ok(h.calls.some(c=>c.url==='/api/security-activity'&&c.body.action==='record'));
  assert.ok(h.calls.every(c=>!('location' in c.body)&&!('location_consent' in c.body)&&!('clear_location' in c.body)));
 }finally{h.cleanup();}
});
test('customer security history has no location sharing controls',async()=>{
 const h=await setup();try{
  const target=h.document.createElement('div');target.id='securityHistory';h.document.body.appendChild(target);
  await h.window.F90SecurityUI.renderMine('securityHistory');await h.settle();
  assert.doesNotMatch(target.textContent,/مشاركة موقعي|السماح بمشاركة الموقع|إيقاف المشاركة/);
  assert.equal(target.querySelector('[data-location-settings]'),null);
  assert.equal(h.gps(),0);
 }finally{h.cleanup();}
});
test('security activity continues to record device and network audit without precise location',async()=>{
 const h=await setup();try{
  const record=h.calls.find(c=>c.body.action==='record');
  assert.ok(record);
  assert.equal(record.body.device_label,undefined);
  assert.equal(record.body.location,undefined);
 }finally{h.cleanup();}
});
