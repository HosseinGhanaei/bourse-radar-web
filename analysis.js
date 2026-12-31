let reportsBySource={},incomeData={}
const asciiDate=s=>String(s).replace(/[۰-۹]/g,n=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(n)).slice(0,10)
function qualityView(x){
 const prev=x.history.at(-2)
 const discrepancy=prev&&x.previousFlow!=null&&Math.abs(100*(x.close/prev.close-1)-x.change)>.1
 const status=coverage.symbols?.[x.symbol]
 return `<details class="report"><summary>کیفیت داده · ${fa(x.history.length)} جلسه ثبت‌شده</summary>
 <p>${x.day===dates[0]&&status!==x.day?'داده از آرشیو قبلی خوانده شده است.':'تاریخ جلسه '+date(x.day)} · جریان پول و ارزش معاملات در منبع گرد شده‌اند. داده تعداد افراد در دسترس نیست.</p>
 <p>${x.previousFlow==null?'برای جلسه قبل رکورد مشترک موجود نیست.':`جریان قبلی ${num(x.previousFlow,'',true)} و تغییر ${num(x.flow-x.previousFlow,'',true)} میلیارد تومان است. ${discrepancy?'درصد تغییر منبع با نسبت دو قیمت پایانی تفاوت دارد. تغییر مبنای قیمت یا وقفه در آرشیو را بررسی کنید.':'تغییر قیمت با دو پایانی آرشیو تا ۰٫۱ واحد درصد هم‌خوان است.'}`}</p>
 <p>گزارش‌های قابل استفاده تا پایان این روز · فروش ${fa(sales[x.symbol]?.length||0)} · بانکی ${fa(bankData[x.symbol]?.length||0)} · سود و زیان مستقل ${incomeData[x.symbol]?safe(incomeData[x.symbol].period):'موجود نیست'}</p></details>`
}
function asOf(day){
 const parts=new Intl.DateTimeFormat('en-US-u-ca-persian',{year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(day+'T12:00:00'))
 const dateKey=['year','month','day'].map(k=>parts.find(p=>p.type===k).value).join('/')
 const available=r=>r.time&&asciiDate(r.time)<=dateKey
 const subset=group=>Object.fromEntries(Object.entries(group||{}).map(([s,rows])=>[s,rows.filter(available)]).filter(([,rows])=>rows.length))
 sales=subset(reportsBySource.sales)
 bankData=subset(reportsBySource.banks)
 incomeData=Object.fromEntries(Object.entries(reportsBySource.income||{}).filter(([,r])=>available(r)))
}
const margin=(r,k,col)=>r.values.revenue[col]>0?100*r.values[k][col]/r.values.revenue[col]:null
function marginShift(r,k){
 if(!r||r.comparable===false)return null
 const a=margin(r,k,'now'),b=margin(r,k,'old')
 return a==null||b==null?null:a-b
}
function incomeView(r){
 if(!r)return ''
 const names={revenue:'درآمد عملیاتی',cost:'بهای تمام‌شده',gross:'سود ناخالص',operating:'سود عملیاتی',net:'سود خالص',eps:'سود پایه هر سهم (ریال)'}
 const rows=Object.entries(names).map(([k,label])=>{
  const v=r.values[k],div=k==='eps'?1:10000
  const change=r.comparable===false?'—':v.old>0?num(100*(v.now/v.old-1),'٪',true):v.old<0&&v.now>0?'عبور از زیان':k==='cost'?'—':v.old<0&&v.now<0?(v.now>v.old?'کاهش زیان':v.now===v.old?'بدون تغییر':'افزایش زیان'):'—'
  return `<tr><td>${label} <small>${safe(v.cell)}</small></td><td>${fa(v.now/div)}</td><td>${r.comparable===false?'—':fa(v.old/div)}</td><td>${change}</td></tr>`
 }).join('')
 const m=marginShift(r,'operating')
 const text=m==null?'دوره پایه هم‌تاریخ یا قابل مقایسه نیست.':`حاشیه عملیاتی از ${num(margin(r,'operating','old'),'٪')} به ${num(margin(r,'operating','now'),'٪')} رسید. تغییر ${num(m,'',true)} واحد درصد.${m<0&&r.values.revenue.now>r.values.revenue.old?' با وجود رشد درآمد، سهم سود عملیاتی از فروش کاهش یافته است.':''}`
 return `<section class="profit"><h3>صورت سود و زیان مستقل · ${fa(r.months)} ماهه</h3>
 <small>${r.audited?'حسابرسی‌شده':'حسابرسی‌نشده'} · انتشار ${safe(r.time)} · مبالغ به میلیارد تومان</small>
 <p>${text}</p><div class="scroll"><table><thead><tr><th>شاخص</th><th>${safe(r.period)}</th><th>${r.comparable===false?'نامقایسه‌پذیر':safe(r.prior)}</th><th>تغییر</th></tr></thead><tbody>${rows}</tbody></table></div>
 <div class="grid">${['gross','operating','net'].map((k,i)=>card(['حاشیه ناخالص','حاشیه عملیاتی','حاشیه خالص'][i],num(margin(r,k,'now'),'٪'))).join('')}</div>
 <a href="${safe(r.url)}" target="_blank" rel="noopener">اصل گزارش ${safe(r.trace)} ↗</a> <small>${r.restated&&r.comparable!==false?'ارقام پایه تجدید ارائه شده‌اند.':''}</small></section>`
}
function drivers(a,b){
 if(!b||!adjacent(a,b))return ''
 const key=p=>[p.group,p.name,p.unit].join('|')
 const rows=[]
 for(const p of a.products||[]){
  const match=x=>key(x)===key(p)
  const before=(b.products||[]).filter(match)
  if(before.length!==1||a.products.filter(match).length!==1)continue
  const prev=before[0]
  const volume=(p.qty-prev.qty)*prev.rate/1e10
  const price=p.qty*(p.rate-prev.rate)/1e10
  const delta=(p.amount-prev.amount)/10000
  rows.push({p,prev,volume,price,delta})
 }
 if(!rows.length)return ''
 rows.sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta))
 const top=rows[0]
 return `<details class="report"><summary>اثر نرخ و مقدار فروش · ${fa(rows.length)} محصول مشترک</summary>
 <p>بزرگ‌ترین تغییر مبلغ بین محصولات قابل مقایسه مربوط به ${safe(top.p.name)} در ${safe(top.p.group)} بود. تغییر مبلغ ${num(top.delta,'',true)} میلیارد تومان است.</p>
 <div class="scroll"><table><thead><tr><th>محصول</th><th>تغییر مقدار</th><th>تغییر نرخ</th><th>اثر مقدار</th><th>اثر نرخ</th><th>تغییر مبلغ</th></tr></thead><tbody>
 ${rows.map(({p,prev,volume,price,delta})=>`<tr><td>${safe(p.name)} · ${safe(p.group)} <small>${safe(p.cell)}</small></td><td>${num(100*(p.qty/prev.qty-1),'٪',true)}</td><td>${num(100*(p.rate/prev.rate-1),'٪',true)}</td><td>${num(volume,'',true)}</td><td>${num(price,'',true)}</td><td>${num(delta,'',true)}</td></tr>`).join('')}</tbody></table></div>
 <small>اثر مقدار با نرخ قبلی و اثر نرخ با مقدار جاری، به میلیارد تومان. گرد کردن در گزارش می‌تواند اختلاف ایجاد کند. فقط محصولات با نام، واحد و بازار یکسان و نرخ و مقدار مثبت مقایسه می‌شوند.</small></details>`
}
function dailyView(day){
 $('quality').innerHTML=$('brief').innerHTML=''
 if(source!=='public'||!day)return
 const status=Object.entries(coverage.symbols||{})
 const missing=status.filter(([,d])=>!d).map(([s])=>s)
 const stale=status.filter(([,d])=>d&&d<dates[0]).map(([s])=>s)
 const common=items.filter(x=>x.previousFlow!=null)
 const prior=dates[dates.indexOf(day)+1]
 $('quality').innerHTML=`<details class="panel audit"><summary>کیفیت داده · ${fa(items.length)} نماد در نما · ${fa(common.length)} قابل مقایسه با جلسه قبل · ${fa(missing.length)} دریافت ناموفق</summary>
 <p>آخرین تلاش برای دریافت ${safe((coverage.at||'').replace('T',' '))} · ${fa(status.length)} نماد بررسی‌شده. آخرین تاریخ آرشیو ${date(dates[0])} است.</p>
 <p>بدون داده در آخرین درخواست · ${safe(missing.join('، ')||'هیچ‌کدام')}</p>
 <p>قدیمی‌تر از آخرین جلسه · ${safe(stale.join('، ')||'هیچ‌کدام')}</p>
 <p>فقط داده‌های دارای تاریخ جلسه انتخابی نمایش داده می‌شوند. سرانه و تعداد اشخاص در این منبع موجود نیست. مقایسه به دو تاریخ پیاپی موجود در آرشیو محدود است.</p></details>`
 if(!common.length)return
 const previous=common.reduce((t,x)=>t+x.previousFlow,0)
 const groups=[['چرخش به ورود',common.filter(x=>x.previousFlow<0&&x.flow>0)],['چرخش به خروج',common.filter(x=>x.previousFlow>0&&x.flow<0)],['ورود همراه رشد فروش و حاشیه عملیاتی',items.filter(x=>x.flow>0&&x.growth>0&&x.marginChange>0)]]
 $('brief').innerHTML=`<div class="panel research"><h2>تغییر جریان پول · ${date(prior)} تا ${date(day)}</h2>
 <p>برای ${fa(common.length)} نماد مشترک، خالص پول از ${num(previous,'',true)} به ${num(sum(common),'',true)} میلیارد تومان رسید. اختلاف ${num(sum(common)-previous,'',true)} میلیارد تومان.</p>
 ${groups.map(([title,arr])=>`<div class="pills"><b>${title} (${fa(arr.length)})</b> ${arr.sort((a,b)=>Math.abs(b.flow)-Math.abs(a.flow)).slice(0,6).map(x=>`<button data-open="${safe(x.symbol)}">${safe(x.symbol)} ${num(x.flow,'',true)}</button>`).join('')}</div>`).join('')}
 <small>تا ۶ نماد اول هر گروه بر اساس بزرگی جریان امروز. رشد فروش ماهانه و تغییر حاشیه نسبت به دوره مشابه سال قبل از آخرین گزارش‌های در دسترس محاسبه شده‌اند.</small></div>`
}
