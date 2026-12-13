(function(){
 'use strict';
 const api=()=>window.F90API?.client;
 const escape=v=>window.F90Core?.escapeHTML(String(v??''))||String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const when=v=>{if(!v)return 'لم يُرصد بعد';try{return new Date(v).toLocaleString('ar-PS')}catch{return 'غير متاح'}};
 const label=s=>({phone:'هاتف',tablet:'جهاز لوحي',desktop:'حاسوب',unknown:'غير محسوم'}[s]||'غير محسوم');
 const country=code=>{if(!code)return 'غير متاحة';try{return new Intl.DisplayNames(['ar'],{type:'region'}).of(code)}catch{return code}};
 let activeUserId=null,lastRecord=0,recordBusy=false,recordQueued=false,managerTimer=null;
 async function call(action,args={},expectedUserId){
  const {data,error}=await api().auth.getSession();const session=data?.session;
  if(error||!session?.access_token||(expectedUserId&&session.user?.id!==expectedUserId))throw Error('AUTH_REQUIRED');
  const response=await fetch('/api/security-activity',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','Authorization':'Bearer '+session.access_token},body:JSON.stringify({action,...args}),signal:AbortSignal.timeout(25000)});
  const json=await response.json();if(!response.ok||json.error)throw Error(json.error||'SECURITY_ACTIVITY_UNAVAILABLE');return json;
 }
 async function hints(){
  try{const h=await navigator.userAgentData?.getHighEntropyValues?.(['model']);return {device_model:typeof h?.model==='string'?h.model.slice(0,80):null};}catch{return {};}
 }
 async function record(userId,force=false){
  if(!userId||userId!==activeUserId||document.visibilityState==='hidden')return;
  if(recordBusy){if(force)recordQueued=true;return;}
  if(!force&&Date.now()-lastRecord<45000)return;
  recordBusy=true;
  try{
   const payload=await hints();
   if(userId!==activeUserId)return;
   const result=await call('record',payload,userId);
   if(result.saved)lastRecord=Date.now();
  }catch{ /* Security telemetry outages never block store access. */ }
  finally{recordBusy=false;if(recordQueued){recordQueued=false;setTimeout(()=>void record(activeUserId,true),0);}}
 }
 function networkDetails(s){
  const recent=s.last_seen_at&&Date.now()-Date.parse(s.last_seen_at)<120000;
  const locality=[s.city,s.region].filter(Boolean).join('، ');
  let html='<span class="f90-presence '+(recent?'recent':'')+'">'+(recent?'نشاط خلال آخر دقيقتين':'لا يوجد نبض نشاط حديث')+'</span>'+
   '<span>IP الإنترنت العام: <b dir="ltr">'+escape(s.ip||'غير متاح')+'</b></span>'+
   '<span>موقع IP التقريبي: '+escape(country(s.country))+(locality?' · '+escape(locality):' · المدينة غير متاحة')+'</span>'+
   '<span>الشبكة: '+escape(s.network||'غير متاحة')+(s.asn?' · AS'+escape(s.asn):'')+'</span>'+
   '<span>الجهاز المبلّغ: '+escape(label(s.device))+' · '+escape(s.os||'غير معروف')+' · '+escape(s.browser||'غير معروف')+'</span>'+
   (s.device_model?'<span>الموديل المبلّغ من المتصفح: '+escape(s.device_model)+'</span>':'<span>الموديل الدقيق: لا يتيحه هذا المتصفح</span>')+
   (s.device_label?'<span>اسم اختاره المستخدم للجهاز: '+escape(s.device_label)+'</span>':'')+
   '<small>آخر رصد: '+escape(when(s.last_seen_at))+' · '+(s.source==='cloudflare_signed_v1'?'شبكة موثّقة من بوابة الموقع':'سجل قديم؛ ينتظر اتصال المستخدم مجددًا')+'</small>';
  return html;
 }
 async function renderMine(elementId){
  const el=document.getElementById(elementId);if(!el)return;el.textContent='جارٍ تحميل سجل الأمان…';
  try{const {items}=await call('mine');if(!el.isConnected)return;
   el.innerHTML=(items||[]).map(s=>'<article class="f90-security-entry">'+networkDetails(s)+'</article>').join('')||'<p class="muted small">لا توجد جلسات مسجلة بعد.</p>';
  }catch{el.textContent='تعذّر عرض سجل الأمان حاليًا.';}
 }
 async function renderManager(elementId){
  const el=document.getElementById(elementId);if(!el)return;clearInterval(managerTimer);
  el.innerHTML='<label class="field"><span>بحث العملاء</span><input class="f90-security-search" type="search" placeholder="الاسم، رقم العميل، المدينة، IP، الشبكة، الجهاز"></label><p class="muted small">تحديث تلقائي كل 15 ثانية. IP قد يتكرر بين أجهزة الشبكة نفسها ويتغير عند تبديل الاتصال. الدولة والمدينة تقدير للشبكة، والموقع المشارك يعتمد على إذن المستخدم ودقة جهازه.</p><p class="muted small">لا يكشف المتصفح IP الجهاز الداخلي أو اسمه النظامي؛ اسم الجهاز اختياري، والموديل يظهر فقط إذا أتاحه المتصفح.</p><p id="f90SecCounter" class="muted small">جارٍ التحميل…</p><small data-security-updated></small><button type="button" class="button secondary small" data-security-refresh>تحديث الآن</button><div class="f90-security-records"></div>';
  const search=el.querySelector('input'),list=el.querySelector('.f90-security-records');let rows=[],busy=false;
  const filter=()=>{const term=search.value.trim().toLocaleLowerCase('ar');let count=0;list.querySelectorAll('.f90-security-entry').forEach(row=>{row.hidden=!!term&&!row.textContent.toLocaleLowerCase('ar').includes(term);if(!row.hidden)count++;});el.querySelector('#f90SecCounter').textContent=count+' حساب · الأحدث أولًا';};
  const update=async()=>{
   if(!el.isConnected){clearInterval(managerTimer);return;}if(busy||document.visibilityState==='hidden')return;busy=true;
   try{const result=await call('manager_list');if(!el.isConnected)return;rows=result.items||[];const scroll=list.scrollTop;
    const names={active:'نشط',suspended:'موقوف',banned:'محظور'};
    list.innerHTML=rows.map(x=>'<article class="f90-security-entry f90-security-customer"><div class="f90-sec-name"><strong>'+escape(x.name||'عميل')+'</strong><small>رقم العميل: '+escape(x.customer_id||'—')+'</small><small>حالة الحساب: '+escape(names[x.status]||'غير معروفة')+'</small></div><div class="f90-sec-information">'+networkDetails(x)+'</div><button type="button" class="button secondary small" data-action="find-user" data-id="'+escape(x.user_id)+'">إدارة الحساب</button><a class="button secondary small" href="#/security-sessions/'+escape(x.user_id)+'">إدارة الجلسات</a></article>').join('');
    list.scrollTop=scroll;filter();el.querySelector('[data-security-updated]').textContent='آخر تحديث للوحة: '+when(result.server_time||new Date().toISOString());
   }catch(error){if(error.message==='MFA_REQUIRED'&&window.F90SecurityAdmin){clearInterval(managerTimer);await window.F90SecurityAdmin.mfa(el,()=>renderManager(elementId));return;}el.querySelector('[data-security-updated]').textContent='تعذّر التحديث. البيانات المعروضة آخر نتيجة ناجحة وليست رصدًا حيًا.';}
   finally{busy=false;}
  };
  search.addEventListener('input',filter);el.querySelector('[data-security-refresh]').addEventListener('click',()=>void update());
  await update();if(el.isConnected)managerTimer=setInterval(()=>void update(),15000);
 }
 function setUser(id){if(id!==activeUserId){activeUserId=id;lastRecord=0;}if(id)void record(id,true);}
 function start(){
  const auth=api()?.auth;if(!auth)return;
  auth.getSession().then(({data})=>setUser(data?.session?.user?.id||null)).catch(()=>{});
  auth.onAuthStateChange((event,session)=>{if(['SIGNED_IN','INITIAL_SESSION','TOKEN_REFRESHED','SIGNED_OUT'].includes(event))setTimeout(()=>setUser(session?.user?.id||null),0);});
  setInterval(()=>void record(activeUserId),60000);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='hidden')void record(activeUserId);});
  window.addEventListener('online',()=>void record(activeUserId,true));
 }
 async function signIn(credentials){
  try{
   const r=await fetch('/api/auth-login',{method:'POST',headers:{'Content-Type':'application/json',apikey:window.F90_CONFIG.SUPABASE_KEY},body:JSON.stringify(credentials),cache:'no-store',signal:AbortSignal.timeout(25000)});
   if(r.status>=500)return await api().auth.signInWithPassword(credentials);
   let data;try{data=await r.json();}catch{return await api().auth.signInWithPassword(credentials);}
   if(!r.ok)return {data:null,error:{message:'بيانات الدخول غير صحيحة أو الاتصال غير متاح',status:r.status}};
   if(!data.access_token||!data.refresh_token)return {error:{message:'تعذر تأكيد الدخول'}};
   return await api().auth.setSession({access_token:data.access_token,refresh_token:data.refresh_token});
  }catch{return await api().auth.signInWithPassword(credentials);}
 }
 setTimeout(start,0);window.F90SecurityUI={record,renderMine,renderManager,signIn,adminDenied:()=>call('admin_denied').catch(()=>{})};
})();
