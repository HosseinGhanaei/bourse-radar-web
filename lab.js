let historical,view='now',seq=0
const lab=$('lab')
function choose(id){
 view=id
 seq++
 for(const k of ['now','past','test'])$(k).classList.toggle('primary',k===id)
 $('dashboard').hidden=id!=='now'
 lab.hidden=id==='now'
 document.querySelector('.heading').style.display=id==='now'?'':'none'
 $('notice').hidden=id!=='now'
}
function sessionOptions(selected){
 return historical.meta.days.map(d=>`<option value="${d}" ${selected===d?'selected':''}>${date(d)}</option>`).join('')
}
function info(){
 const m=historical.meta,c=m.counts
 return `<details class="method"><summary>منبع، کنترل کیفیت و فرمول امتیاز</summary>
 <p><a href="${safe(m.url)}" target="_blank" rel="noopener">آرشیو پژوهشی بورس تهران ↗</a> · ${fa(m.names.length)} نماد منتخب · ${fa(m.days.length)} جلسه · ${date(m.days[0])} تا ${date(m.days.at(-1))}</p>
 <p>${fa(c.ok)} ردیف معتبر، ${fa(c.missing)} ردیف ناقص، ${fa(c.mismatch)} ردیف ناسازگار و ${fa(c.suspended)} توقف. حجم خرید و فروش باید با حجم معاملات برابر باشد. اختلاف مجاز ارزش هر سمت با کل تا ۱۰ ریال است. داده نامعتبر برای جریان پول استفاده نمی‌شود. قیمت تعدیل‌شده برای بازده است.</p>
 <p>فقط با ۲۰ مشاهده معتبر پیاپی قبلی در روزهای معامله نماد امتیاز می‌دهیم. اگر ورود مثبت نباشد امتیاز صفر است. سهم شدت ورود حداکثر ۳۵ امتیاز در نسبت ۴۰٪، سهم رتبه شدت حداکثر ۲۵ بر اساس تعداد روزهای با شدت کمتر در ۲۰ روز قبل، تداوم ۵ امتیاز برای هر روز مثبت از ۵ روز اخیر و حجم نسبی حداکثر ۱۵ در سه برابر میانگین قبلی است. شدت برابر خالص حقیقی تقسیم بر ارزش معاملات است.</p>
 <p>این وزن‌ها آزمایشی‌اند. امتیاز احتمال رشد نیست. تاریخچه شامل تعداد خریداران یا فروشندگان نیست و امکان شناسایی معامله‌گران یا اثبات کدبه‌کد وجود ندارد.</p></details>`
}
async function openLab(id){
 choose(id)
 const current=seq
 if(id==='now')return
 lab.textContent='در حال خواندن آرشیو…'
 try{
  historical=historical||await api('/history')
  if(current!==seq)return
  if(id==='past')past()
  else experiment()
 }catch(e){lab.textContent='خواندن تاریخچه ممکن نشد. '+e.message}
}
for(const id of ['now','past','test'])$(id).onclick=()=>openLab(id)
for(const id of ['watch','all','data'])$(id).addEventListener('click',()=>choose('now'))
function past(){
 lab.innerHTML=`<div class="panel research"><div class="bar"><h2>رادار تاریخی · میلیارد تومان</h2>
 <select id="session" aria-label="جلسه تاریخی">${sessionOptions(historical.day)}</select>
 <select id="pattern" aria-label="نوع رفتار"><option>همه نمادها</option><option>ورود غیرعادی</option><option>خروج غیرعادی</option><option>تضاد قیمت و پول</option><option>حجم غیرعادی</option><option>تداوم ورود</option></select></div>
 <p class="muted">امتیاز بالاتر یعنی ورود قوی‌تر طبق فرمول آزمایشی. برای بررسی اعداد، نام نماد را انتخاب کنید.</p>
 <div id="signals" class="scroll"></div>${info()}</div>`
 const update=async()=>{
  const day=$('session').value
  const result=await api('/history?day='+day)
  if(!$('session')||day!==$('session').value)return
  historical=result
  const flags=['','ورود در صدک','خروج در صدک','تضاد','حجم','ورود در دست']
  const flag=flags[$('pattern').selectedIndex]
  const rows=result.rows.filter(x=>!flag||x.alerts.some(s=>s.startsWith(flag))).sort((a,b)=>(b.score??-1)-(a.score??-1)||b.flow-a.flow)
  $('signals').innerHTML=`<table><thead><tr>${['نماد','امتیاز','خالص پول','شدت','خالص ۵ روز','حجم نسبی','نشانه‌ها'].map(t=>`<th>${t}</th>`).join('')}</tr></thead><tbody>
  ${rows.map(x=>`<tr><td><button class="link" data-stock="${safe(x.symbol)}">${safe(x.symbol)}</button></td><td>${fa(x.score)}</td><td>${num(x.flow,'',true)}</td><td>${num(x.intensity,'٪',true)}</td><td>${num(x.net5,'',true)}</td><td>${num(x.relative,'×')}</td><td class="flags">${x.alerts.map(s=>`<span class="chip">${safe(s)}</span>`).join(' ')||'—'}</td></tr>`).join('')}</tbody></table>${rows.length?'':'در این جلسه موردی پیدا نشد.'}`
  for(const el of lab.querySelectorAll('[data-stock]'))el.onclick=()=>inspect(el.dataset.stock,day)
 }
 $('session').onchange=$('pattern').onchange=update
 update()
}
async function inspect(symbol,day){
 const {history}=await api('/history?'+new URLSearchParams({day,symbol}))
 const x=history.at(-1)
 if(!x||x.day!==day)return
 if(typeof historyFile==='function'){
  const archive=await historyFile()
  dataset[symbol]=Object.entries(archive.series[symbol]).map(([day,r])=>({...r,day}))
 }
 const valid=x.quality==='ok'
 const values=['Buy_R','Sell_R','Buy_I','Sell_I']
 show(`<h2>${safe(symbol)} · ${date(day)} ${issuer(symbol)}<p>پایانی ${fa(x.close)} ریال · تغییر تعدیل‌شده ${num(x.change,'٪',true)}</p>
 ${dataset[symbol]?seriesView(analyze(symbol,dataset[symbol].filter(z=>z.day<=day))):""}
 <h3>امتیاز ورود ${fa(x.score)}</h3><p>${x.score==null?'داده کامل برای این روز و ۲۰ مشاهده پیشین موجود نیست.':x.flow<=0?'شرط ورود مثبت برقرار نیست.':Object.entries(x.parts).map(([k,v])=>k+' '+fa(v)).join(' · ')}</p>
 <p>${x.alerts.join(' · ')}</p>
 ${valid?`<div class="scroll"><table><thead><tr><th>سمت</th><th>تعداد سهم</th><th>ارزش دقیق آرشیو (ریال)</th></tr></thead>
 <tbody>${values.map((k,i)=>`<tr><td>${['خرید حقیقی','فروش حقیقی','خرید حقوقی','فروش حقوقی'][i]}</td><td>${fa(x['Vol_'+k])}</td><td>${fa(x['Val_'+k])}</td></tr>`).join('')}</tbody></table></div>`:'اطلاعات طرفین ناقص یا ناسازگار است.'}
 <h3>خالص حقیقی · تا ۶۰ روز معامله</h3><small>فقط روزهای معتبر · میلیارد تومان</small>
 ${history.some(y=>y.flow!=null)?chart(history.filter(y=>y.flow!=null)):''}`)
}
function experiment(){
 const m=historical.meta
 lab.innerHTML=`<div class="panel research"><h2>آزمایش استراتژی روی داده‌های تاریخی</h2>
 <form id="simulation" class="params">
 <label>از<select name="start">${sessionOptions(m.days[0])}</select></label>
 <label>تا<select name="end">${sessionOptions(m.days.at(-1))}</select></label>
 <label>نماد<select name="symbol"><option value="">کل فهرست</option>${m.names.map(s=>`<option>${safe(s)}</option>`).join('')}</select></label>
 <label>شرط ورود<select name="mode"><option value="score">حداقل امتیاز</option><option value="entry">ورود مثبت</option><option value="divergence">ورود در افت قیمت</option><option value="volume">ورود با حجم دوبرابر</option></select></label>
 <label>امتیاز<input name="threshold" type="number" min="1" max="100" required value="75"></label>
 <label>جلسات نگهداری<select name="hold"><option>1</option><option selected>5</option><option>10</option><option>20</option><option>60</option></select></label>
 <label>هزینه رفت‌وبرگشت (٪)<input name="cost" required type="number" min="0" max="10" step=".01" value="1.5"></label>
 <button class="primary">اجرای آزمایش</button></form>
 <p>در پایان هر جلسه، قوی‌ترین امتیاز واجد شرایط انتخاب می‌شود. کل سرمایه در قیمت پایانی تعدیل‌شده جلسه بعد وارد یک نماد می‌شود. ورود در توقف لغو و خروج تا بازگشایی عقب می‌افتد. هزینه فرضی از بازده هر معامله کم می‌شود.</p>
 <p class="muted">مقایسه با میانگین هم‌وزن نمادهای دارای قیمت در دو سر همان بازه و با همان هزینه انجام می‌شود. امکان انجام سفارش در صف، لغزش قیمت و سوگیری انتخاب این ۱۵ سهم مدل نشده‌اند. همه روش‌ها به سابقه کافی برای امتیاز نیاز دارند.</p>
 <div id="results"></div>${info()}</div>`
 const form=$('simulation')
 form.elements.mode.onchange=()=>{form.elements.threshold.readOnly=form.elements.mode.value!=='score'}
 form.oninput=()=>{$('results').textContent='برای اعمال تغییرات دوباره اجرا کنید.'}
 form.onsubmit=async e=>{
  e.preventDefault()
  const output=$('results'),params=new URLSearchParams(new FormData(form))
  output.textContent='در حال محاسبه…'
  try{
   const r=await api('/test?'+params)
   if(params.toString()!==new URLSearchParams(new FormData(form)).toString())return
   if(!r.trades.length){output.textContent='معامله بسته‌شده‌ای در این بازه وجود ندارد.';return}
   output.innerHTML=`<div class="grid">${card('بازده مرکب خالص',num(r.total,'٪',true))}${card('بازده مقایسه',num(r.baseline,'٪',true))}${card('افت بین خروج‌ها',num(r.drawdown,'٪',true))}${card('درصد معاملات مثبت',num(r.win,'٪'))}</div>
   <div class="bar"><h3>${fa(r.trades.length)} معامله · میانگین ${num(r.average,'٪',true)} · میانه ${num(r.median,'٪',true)}</h3><button class="push" id="tradesCSV">دانلود معاملات</button></div>
   <button id="sensitivity">مقایسه دوره‌های نگهداری و هزینه</button><div id="matrix"></div>
   ${curve(r.trades)}
   <small>سیگنال در زمان نگهداری ${fa(r.skipped.busy||0)} · ورود ناممکن ${fa(r.skipped.noEntry||0)} · زمان ناکافی ${fa(r.skipped.tail||0)} · خروج معوق در پایان ${fa(r.skipped.open||0)}. فقط معاملات بسته‌شده محاسبه می‌شوند.</small>
   <div class="scroll ledger"><table><thead><tr>${['نماد','سیگنال','امتیاز','خرید','فروش','تأخیر خروج','خالص','مقایسه'].map(k=>`<th>${k}</th>`).join('')}</tr></thead>
   <tbody>${[...r.trades].reverse().map(t=>`<tr><td><button class="link" data-trade="${safe(t.symbol)}" data-date="${t.day}">${safe(t.symbol)}</button></td><td>${date(t.day)}</td><td>${fa(t.score)}</td><td>${date(t.entry)}</td><td>${date(t.exit)}</td><td>${fa(t.delay)}</td><td>${num(t.net,'٪',true)}</td><td>${num(t.benchmark,'٪',true)}</td></tr>`).join('')}</tbody></table></div>`
   $('sensitivity').onclick=()=>sensitivity(params,$('matrix'),$('sensitivity'))
   for(const btn of output.querySelectorAll('[data-trade]'))btn.onclick=()=>inspect(btn.dataset.trade,btn.dataset.date)
   $('tradesCSV').onclick=()=>{
    const fields=Object.keys(r.trades[0])
    const csv=[fields,...r.trades.map(t=>fields.map(k=>t[k]))].map(row=>row.join(',')).join('\r\n')
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv'}))
    a.download='trades.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
   }
  }catch(err){output.textContent=err.message}
 }
 form.requestSubmit()
}
function curve(trades){
 const data=[{equity:100,reference:100},...trades]
 const top=Math.max(...data.flatMap(t=>[t.equity,t.reference]))*1.04
 const points=key=>data.map((t,i)=>[i*800/trades.length,150-145*t[key]/top].join(',')).join(' ')
 return `<p><span class="up">راهبرد</span> و <span style="color:#9cb7ff">سبد مقایسه</span> · سرمایه اولیه ۱۰۰ · محور افقی به ترتیب خروج از چپ به راست</p>
 <svg class="chart" viewBox="0 0 800 160" preserveAspectRatio="none"><path d="M0 ${150-14500/top}h800" stroke="#64758a" stroke-dasharray="4 4"/>
 <polyline points="${points('reference')}" fill="none" stroke="#9cb7ff" stroke-width="2"/><polyline points="${points('equity')}" fill="none" stroke="#42e3b1" stroke-width="2"/></svg>`
}
async function sensitivity(params,container,button){
 button.disabled=true
 container.textContent='در حال محاسبه پنج دوره…'
 const lines=[]
 try{
  for(const n of [1,5,10,20,60]){
   const q=new URLSearchParams(params)
   q.set('hold',n)
   const result=await api('/test?'+q)
   if(!container.isConnected)return
   const gross=100*(result.trades.reduce((v,t)=>v*(1+t.gross/100),1)-1)
   lines.push(`<tr><td>${fa(n)}</td><td>${fa(result.trades.length)}</td>${[gross,result.total,result.baseline,result.drawdown].map(v=>`<td>${result.trades.length?num(v,'٪',true):'—'}</td>`).join('')}</tr>`)
  }
  container.innerHTML=`<p>با تغییر زمان خروج، معاملات بعدی هم تغییر می‌کنند. انتخاب بهترین دوره از روی همین جدول ممکن است نتیجه را بیش از حد خوش‌بینانه نشان دهد.</p><div class="scroll"><table><thead><tr><th>جلسه</th><th>معامله</th><th>بدون هزینه</th><th>خالص</th><th>مقایسه خالص</th><th>افت بین خروج‌ها</th></tr></thead><tbody>${lines.join('')}</tbody></table></div>`
 }catch(e){container.textContent=e.message}
 finally{button.disabled=false}
}
