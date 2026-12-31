let visibleRows=[],coverage={},sector='',strong=false
let bankData={},lastJob=null
function bankReview(rows){
 if(!rows?.length)return ''
 const [a,b]=rows
 return `<h3>گزارش بانک · میلیارد تومان</h3>
 <p>اختلاف درآمد تسهیلات و هزینه سود سپرده در دوره ${safe(a.period)} برابر ${num(a.gap/10000)} است.
 ${b?'تغییر نسبت به گزارش قبلی '+num((a.gap-b.gap)/10000,'',true):''}</p>
 <small>این اختلاف فقط دو قلم را پوشش می‌دهد و برای محاسبه سود خالص کافی نیست.</small>
 <div class="scroll"><table><thead><tr><th>گزارش</th><th>درآمد تسهیلات</th><th>سود سپرده پرداختنی</th><th>اختلاف</th></tr></thead>
 <tbody>${rows.map(r=>`<tr><td><a href="${safe(r.url)}" target="_blank" rel="noopener">${safe(r.period)} ↗</a></td><td>${fa(r.loans/10000)} · ${safe(r.cells[0])}</td><td>${fa(r.deposits/10000)} · ${safe(r.cells[1])}</td><td>${num(r.gap/10000)}</td></tr>`).join('')}</tbody></table></div>`
}
const rules=JSON.parse(localStorage.flowRules||'{"min":10,"share":20,"direction":"both","sales":false}')
function adjacent(a,b){
 const month=r=>{const [y,m]=r.period.split('/').map(Number);return y*12+m}
 return month(a)-month(b)===1
}
function hit(x){
 return x.intensity!=null&&Math.abs(x.flow)>=rules.min&&Math.abs(x.intensity)>=rules.share&&
 (rules.direction==='both'||(rules.direction==='in'?x.flow>0:x.flow<0))&&(!rules.sales||x.growth>0)
}
function matches(x){
 return source!=='public'||((!sector||x.sector===sector)&&(!strong||hit(x)))
}
function overview(){
 const pub=source==='public'
 if(!pub){$('insights').innerHTML='';$('rules').innerHTML='';return}
 const groups=new Map()
 for(const x of items){
  const key=x.sector||'نامشخص'
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(x)
 }
 if(!groups.has(sector))sector=''
 const sorted=[...groups].sort((a,b)=>sum(b[1])-sum(a[1]))
 const signals=items.filter(hit).sort((a,b)=>Math.abs(b.intensity)-Math.abs(a.intensity))
 const failed=Object.entries(coverage.symbols||{}).filter(([,d])=>!d).map(([s])=>s)
 $('insights').innerHTML=`<section class="panel research">
 <div class="bar"><h2>جریان پول در صنایع</h2><small>فقط نمادهای این نما · برای فیلتر جدول، صنعت را انتخاب کنید</small></div>
 <div class="sectors">${sorted.map(([name,rows])=>{
 const flow=sum(rows),total=rows.reduce((n,r)=>n+(r.turnover||0),0)
 return `<button data-group="${safe(name)}" class="${sector===name?'active':''}" style="background:rgba(${flow>=0?'20,169,123':'204,57,91'},${.08+Math.min(.33,Math.abs(flow)/(total||1))})">${safe(name)}<br>${num(flow,'',true)} <small>· ${fa(rows.length)} نماد</small></button>`
 }).join('')}</div>
 <div class="bar"><h2>هشدارهای شخصی · ${fa(signals.length)}</h2><small>حداقل ${fa(rules.min)} میلیارد تومان و ${fa(rules.share)}٪ ارزش معاملات · ${{both:'دوطرفه',in:'ورود',out:'خروج'}[rules.direction]} ${rules.sales?'با رشد فروش':''}</small><button class="push" id="settings">تنظیم هشدار</button></div>
 <div class="pills">${signals.map(x=>`<button data-open="${safe(x.symbol)}">${safe(x.symbol)} ${num(x.intensity,'٪',true)}</button>`).join('')||'موردی پیدا نشد.'}</div>
 <small>شدت پول برابر خالص پول حقیقی تقسیم بر ارزش معاملات است. هشدارها هنگام نمایش داده ارزیابی می‌شوند. ${failed.length?'آخرین دریافت ناموفق برای '+safe(failed.join('، ')):''}</small></section>`
 $('rules').innerHTML=`<div class="bar"><button id="signalOnly" class="${strong?'primary':''}">فقط هشدارها</button>${sector?`<button id="clearGroup">${safe(sector)} ×</button>`:''}<small id="count"></small><button id="export" class="push">خروجی CSV</button></div>`
 for(const el of document.querySelectorAll('[data-group]'))el.onclick=()=>{
  sector=sector===el.dataset.group?'':el.dataset.group
  overview();table()
 }
 if($('clearGroup'))$('clearGroup').onclick=()=>{sector='';overview();table()}
 $('signalOnly').onclick=()=>{strong=!strong;overview();table()}
 $('settings').onclick=configure
 $('export').onclick=downloadRows
}
function configure(){
 show(`<h2>هشدار جریان پول</h2><p>همه شرط‌ها هم‌زمان بررسی می‌شوند. تنظیمات در این مرورگر ذخیره می‌شوند.</p>
 <form id="criteria"><label>حداقل قدر مطلق پول (میلیارد تومان)<input type="number" step="any" min="0" required name="min" value="${rules.min}"></label>
 <label>حداقل شدت (درصد)<input type="number" step="any" min="0" max="100" required name="share" value="${rules.share}"></label>
 <label>جهت جریان<select name="direction"><option value="both">هر دو</option><option value="in">ورود</option><option value="out">خروج</option></select></label>
 <label>فقط با رشد فروش ماهانه در آخرین گزارش<input type="checkbox" name="sales" ${rules.sales?'checked':''}></label>
 <button class="primary">ذخیره و نمایش</button></form>`)
 const f=$('criteria')
 f.elements.direction.value=rules.direction
 f.onsubmit=e=>{
  e.preventDefault()
  Object.assign(rules,{min:+f.elements.min.value,share:+f.elements.share.value,direction:f.elements.direction.value,sales:f.elements.sales.checked})
  localStorage.flowRules=JSON.stringify(rules)
  $('modal').close();strong=true;sector='';filter=0;$('query').value='';overview();table()
 }
}
function downloadRows(){
 const rows=[['نماد','تاریخ میلادی','صنعت','پایانی ریال','تغییر درصد','پول میلیارد تومان','ارزش میلیارد تومان','شدت درصد','دوره فروش','رشد ماهانه درصد','رشد تجمعی درصد','تغییر حاشیه عملیاتی','دوره سود','پول جلسه قبل','منبع']]
 for(const x of visibleRows)rows.push([x.symbol,x.day,x.sector,x.close,x.change,x.flow,x.turnover,x.intensity,sales[x.symbol]?.[0].period,x.growth,x.yearly,x.marginChange,incomeData[x.symbol]?.period,x.previousFlow,x.url])
 const text=rows.map(row=>row.map(v=>{
  const clean=typeof v==='string'&&/^[=+@-]/.test(v)?"'"+v:v
  return '"'+String(clean??'').replaceAll('"','""')+'"'
 }).join(',')).join('\r\n')
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(['\ufeff',text],{type:'text/csv;charset=utf-8'}))
 a.download='radar-'+$('days').value+'.csv'
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
function signalSummary(x){
 if(x.intensity==null)return ''
 const peers=items.filter(y=>y.sector===x.sector&&y.symbol!==x.symbol)
 return `<p>امتیاز ورود پول ${x.score==null?'به ۲۰ مشاهده معتبر قبلی نیاز دارد':fa(x.score)+' از ۱۰۰'} · ${safe((x.alerts||[]).join('، '))}</p><p>${safe(x.sector)} · شدت پول ${num(x.intensity,'٪',true)} از ${fa(x.turnover)} میلیارد تومان معامله. ${hit(x)?'شرایط هشدار شما برقرار است.':''}
 ${peers.length?`خالص پول ${fa(peers.length)} نماد دیگر صنعت در این نما ${num(sum(peers),'',true)} میلیارد تومان است.`:''}</p>`
}
function salesReview(rows){
 const [a,b]=rows
 const peak=Math.max(1,...rows.map(r=>Math.abs(r.monthly)))
 const trend=rows.slice().reverse().map(r=>`<div class="rank"><bdi>${safe(r.period.slice(0,7))}</bdi><span class="track"><i style="width:${100*Math.abs(r.monthly)/peak}%;background:var(--${r.monthly<0?'red':'green'})"></i></span>${fa(Math.round(r.monthly/10000))}</div>`).join('')
 if(!b)return trend
 const parts=Object.entries(a.segments||{}).filter(([k])=>b.segments?.[k]).map(([k,v])=>[k,v.value-b.segments[k].value]).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]))
 const base=rows.slice(1,4)
 const avg=base.length===3&&base.every((r,i)=>adjacent(rows[i],r))?base.reduce((v,r)=>v+r.monthly,0)/3:null
 return trend+`<p>${avg>0?`فروش نسبت به میانگین سه ماه قبل ${num((a.monthly/avg-1)*100,'٪',true)} تغییر کرد. `:''}
 ${parts[0]?.[1]?`بیشترین تغییر بین اجزای مشترک با گزارش قبل مربوط به «${safe(parts[0][0])}» با ${num(parts[0][1]/10000,'',true)} میلیارد تومان بود.`:''}</p>
 <small>برای دیدن اجزای فروش و تغییر توضیحات، تاریخ گزارش را باز کنید.</small>`
}
function reportLine(r,prev){
 const before=new Set((prev?.notes||[]).map(n=>n.text))
 const notes=r.notes||[]
 return `<details class="report"><summary>${safe(r.period)} · ${fa(r.monthly/10000)} میلیارد تومان</summary>
 <small>انتشار ${safe(r.time)} · سلول ${safe(r.cell)}</small>
 ${Object.entries(r.segments||{}).map(([label,v])=>`<p>${safe(label)} (${safe(v.cell)}) · ${fa(v.value/10000)} ${prev?.segments?.[label]?` · تغییر ${num((v.value-prev.segments[label].value)/10000,'',true)}`:''}</p>`).join('')}
 <h3>توضیحات ناشر</h3>
 ${notes.map(n=>`<p><small>${safe(n.cell)} ${prev?.notes?(before.has(n.text)?'· تکراری':'· جدید یا ویرایش‌شده'):''}</small> ${safe(n.text)}</p>`).join('')||'متن قابل استخراج موجود نیست.'}
 <a target="_blank" rel="noopener" href="${safe(r.url)}">اصل گزارش ${safe(r.trace)} ↗</a></details>`
}
