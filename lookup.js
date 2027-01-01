let lookupVersion=0
const bounded=n=>Math.max(0,Math.min(100,n))
function evaluateProfile(p){
 const x=p.history.at(-1), [month,base]=p.sales,[bank,oldBank]=p.bank
 const components=[]
 const metric=(label,value,scale,weight,units='٪')=>{
  if(!Number.isFinite(value))return
  components.push({label,value,weight,units,points:bounded(50+50*value/scale),scale})
 }
 if(x?.turnover>0)metric('شدت جریان حقیقی',100*x.flow/x.turnover,40,30)
 if(x?.relative!=null&&x.flow!==0)metric('حجم نسبی در جهت پول',Math.sign(x.flow)*Math.max(0,x.relative-1),2,10,'')
 if(base?.monthly>0&&adjacent(month,base))metric('رشد فروش ماهانه',(month.monthly/base.monthly-1)*100,30,15)
 if(month?.last>0)metric('رشد فروش تجمعی',(month.total/month.last-1)*100,50,15)
 if(p.income?.comparable!==false&&p.income){
  const net=p.income.values.net
  if(net.old>0)metric('رشد سود خالص',(net.now/net.old-1)*100,50,15)
  metric('تغییر حاشیه عملیاتی',marginShift(p.income,'operating'),5,15,' واحد درصد')
 }
 if(bank&&!month&&!p.income){
  if(bank.loans>0)metric('اختلاف تسهیلات و سود سپرده نسبت به درآمد تسهیلات',100*bank.gap/bank.loans,50,30)
  if(oldBank?.loans>0&&adjacent(bank,oldBank))metric('تغییر اختلاف نسبت به درآمد تسهیلات قبلی',100*(bank.gap-oldBank.gap)/oldBank.loans,20,30)
 }
 const weight=components.reduce((v,c)=>v+c.weight,0)
 const result=weight?Math.round(components.reduce((v,c)=>v+c.weight*c.points,0)/weight):null
 return {components,weight,result}
}
async function symbolOptions(){
 const data=await api('/symbols')
 $('symbolOptions').innerHTML=data.names.map(s=>`<option value="${safe(s)}"></option>`).join('')
 $('following').innerHTML=data.tracked.length?'پیگیری من '+data.tracked.map(s=>`<button data-follow="${safe(s)}">★ ${safe(s)}</button>`).join(''):''
 for(const b of $('following').querySelectorAll('button'))b.onclick=()=>searchSymbol(b.dataset.follow)
}
function profileHTML(p){
 const {components,weight,result}=evaluateProfile(p)
 const x=p.history.at(-1)
 const title=weight>=90?'امتیاز ترکیبی':weight>0?'امتیاز جزئی':'امتیاز ناموجود'
 const marketView=x?`<h3>تابلو · ${date(x.day)} · ${safe(x.sector)}</h3>
 <div class="grid">${card('پایانی (ریال)',fa(x.close))}${card('تغییر',num(x.change,'٪',true))}${card('خالص پول (میلیارد تومان)',num(x.flow,'',true))}${card('شدت پول',num(x.intensity,'٪',true))}</div>
 <p>حجم ${fa(x.volume)} سهم · ارزش ${fa(x.turnover)} میلیارد تومان · ${x.relative==null?'حجم نسبی به ۲۰ مشاهده قبلی نیاز دارد.':'حجم نسبی '+num(x.relative,'×')} ${safe(x.alerts.join(' · '))}</p>
 <small>ارقام گرد شده · ${fa(p.history.length)} جلسه در این بررسی · <a href="${safe(x.url)}" target="_blank" rel="noopener">سهام‌خوان ↗</a></small>
 ${p.history.length>1?chart(p.history.slice(-20)):''}`:'<p>تابلوی معتبر در دسترس نیست.</p>'
 return `<div class="bar"><h2>${safe(p.symbol)} ${issuer(p.symbol)}<button id="pinSymbol">${p.tracked?'حذف از پیگیری من':'☆ افزودن به پیگیری من'}</button><button id="refreshSymbol">به‌روزرسانی</button><button id="closeReview" class="push">بستن</button></div>
 <div class="rating"><div><small>${title}</small><h2>${fa(result)} <small>از ۱۰۰</small></h2><small>پوشش معیارها ${fa(weight)}٪</small></div>
 <div>${components.map(c=>`<div class="criterion"><span>${safe(c.label)}</span><span>${num(c.value,c.units,true)}</span><span class="track"><i style="width:${c.points}%"></i></span><small>${fa(c.points)} از ۱۰۰</small></div>`).join('')||'اطلاعات قابل امتیازدهی کافی نیست.'}</div></div>
 <small>${weight<90?'بعضی معیارها موجود نیستند. امتیاز فقط بر اساس موارد بالا محاسبه شده. ':''}این امتیاز آزمایشی است و احتمال رشد یا توصیه خرید نیست.</small>
 <details><summary>روش محاسبه و وزن‌ها</summary><p>هر معیار در مقدار صفر ۵۰ امتیاز دارد و به‌صورت خطی تا سقف ۱۰۰ یا کف صفر تغییر می‌کند. میانگین وزنی فقط بر اساس معیارهای موجود است. پوشش، مجموع وزن‌های موجود است. امتیاز ترکیبی با امتیاز تاریخی ورود پول متفاوت است.</p>
 ${components.map(c=>`<p>${safe(c.label)} · وزن ${fa(c.weight)}٪ · دامنه از منفی تا مثبت ${fa(c.scale)}${c.units}</p>`).join('')}
 <small>شدت برابر خالص پول تقسیم بر ارزش معاملات است. برای معیار حجم، بخش بالاتر از میانگین ۲۰ روز قبل با علامت جریان پول محاسبه می‌شود.</small></details>
 ${marketView}
 ${historyButton(p.symbol)}${x?seriesView(analyze(p.symbol,p.history)):""}
 ${incomeView(p.income)}
 ${p.bank.length?bankReview(p.bank):p.sales.length?financial(p.symbol,{[p.symbol]:p.sales}):'<p>گزارش ماهانه قابل تحلیل موجود نیست.</p>'}
 ${!p.income&&!p.bank.length?'<p>صورت سود و زیان مستقل قابل تحلیل موجود نیست.</p>':''}
 <h3>اطلاعیه‌ها و افشای اطلاعات</h3>
 <button id="symbolLetters">دریافت آخرین اطلاعیه‌ها</button>
 <a href="https://codal.ir/ReportList.aspx?search&Symbol=${encodeURIComponent(p.symbol)}" target="_blank" rel="noopener">همه اطلاعیه‌ها در کدال ↗</a><div id="symbolFeed"></div>`
}
const hasData=p=>coverage.catalog?.names[p.symbol]||p.history.length||p.sales.length||p.bank.length||p.income
const stageAPI=(symbol,stage)=>api('/profile',JSON.stringify({symbol,stage}))
function present(p,version){
 if(version!==lookupVersion||!hasData(p))return
 $('review').innerHTML=profileHTML(p)
 $('closeReview').onclick=()=>{lookupVersion++;$('review').innerHTML='';$('lookupMessage').textContent=''}
 $('refreshSymbol').onclick=()=>searchSymbol(p.symbol,true)
 $('symbolLetters').onclick=async()=>{
  const feed=$('symbolFeed')
  feed.textContent='در حال دریافت…'
  try{
   const list=await api('/reports?symbol='+encodeURIComponent(p.symbol))
   feed.innerHTML=list.map(r=>`<div><time>${safe(r.time)}</time> <a target="_blank" rel="noopener" href="${safe(r.url)}">${safe(r.title)}</a></div>`).join('')||'اطلاعیه‌ای پیدا نشد.'
  }catch(e){feed.textContent=e.message}
 }
 $('pinSymbol').onclick=async e=>{
  e.target.disabled=true
  try{
   const next=await stageAPI(p.symbol,p.tracked?'untrack':'track')
   if(next.status!=='ok')throw Error('دریافت داده در حال اجراست. کمی بعد دوباره تلاش کنید.')
   if(next.tracked)stars.add(p.symbol);else stars.delete(p.symbol)
   localStorage.stars=JSON.stringify([...stars])
   await symbolOptions()
   if(source==='public')await load('public')
   if(version===lookupVersion)present(next,version)
  }catch(err){$('lookupMessage').textContent=err.message;e.target.disabled=false}
 }
}
async function searchSymbol(symbol,force=false){
 const version=++lookupVersion
 const status=$('lookupMessage')
 $('symbolInput').value=symbol
 $('review').innerHTML=''
 status.textContent='در حال بررسی آرشیو…'
 try{
  let p=await api('/profile?symbol='+encodeURIComponent(symbol))
  if(version!==lookupVersion)return
  $('symbolInput').value=p.symbol
  present(p,version)
  const messages=[]
  if(!hasData(p))messages.push('داده معتبر در آرشیو عمومی پیدا نشد.')
  else messages.push('آخرین داده‌های ذخیره‌شده · تاریخ هر بخش را بررسی کنید.')
  status.textContent=messages.join(' ')
  await symbolOptions()
 }catch(err){if(version===lookupVersion)status.textContent=err.message}
 finally{if(version===lookupVersion)for(const id of ['refreshSymbol','pinSymbol','symbolLetters'])if($(id))$(id).disabled=false}
}
$('findSymbol').onsubmit=e=>{e.preventDefault();searchSymbol($('symbolInput').value.trim())}
symbolOptions().catch(()=>{})

