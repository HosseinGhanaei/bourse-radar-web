let dailyData=null,dailyPromise=null,dailyError='',dailyCache={}
const pieces=new Map()
async function loadHistory(only=null){
 const online=typeof pagesApi==='function'
 const count=online?12:1
 const progress=()=>{
  const text=only===null?'دریافت تاریخچه · '+pieces.size+' از '+count:'دریافت نمودار نماد…'
  if(['daily','clients'].includes(scope)&&ui('found'))ui('found').textContent=text
  document.querySelectorAll('[data-long][disabled]').forEach(b=>b.textContent=text)
 }
 const jobs=Array.from({length:count},(_,i)=>i).filter(i=>!pieces.has(i)&&(only===null||only===i))
 async function worker(){
  while(jobs.length){
   const i=jobs.shift()
   for(let attempt=0;attempt<3;attempt++){
    try{
     const r=await fetch(online?'./sessions-'+i+'.gz?v='+coverage.catalog.last:'./daily.gz',{signal:AbortSignal.timeout(180000),cache:attempt?'reload':'default'})
     if(!r.ok)throw Error('archive')
     const part=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json()
     if(!part.data||online&&part.last!==coverage.catalog.last)throw Error('version')
     pieces.set(i,part);progress();break
    }catch(err){if(attempt===2)throw err}
   }
  }
 }
 await Promise.allSettled(Array.from({length:3},worker))
 if(only!==null)return pieces.get(only)
 if(pieces.size!==count)throw Error('incomplete')
 const data=Object.assign({},...[...pieces.values()].map(x=>x.data))
 if(online&&Object.keys(data).length!==Object.keys(coverage.catalog.names).length)throw Error('count')
 return {...pieces.get(0),data}
}
function pullDaily(){
 if(!dailyPromise){
  dailyError=''
  dailyPromise=loadHistory().then(result=>{
   dailyData=result
   if(['daily','clients'].includes(scope))panel()
  }).catch(()=>{
   dailyPromise=null
   dailyError='دریافت ناقص بود. دوباره منبع تاریخچه را انتخاب کنید.'
   if(ui('found'))ui('found').textContent=dailyError
  })
 }
 return dailyPromise
}
function expandSeries(s,until,source=dailyData){
 const stock=source?.data[s]
 if(!stock)return []
 return stock.a.filter(x=>x[0]<=until).map(([day,close,adj,volume,v,change,Vol_Buy_R,Vol_Buy_I,Vol_Sell_R,Vol_Sell_I,f,power])=>({day,close,adj,price:adj,volume,turnover:v/1e10,change,Vol_Buy_R,Vol_Buy_I,Vol_Sell_R,Vol_Sell_I,flow:f==null?null:f/1e10,power,sector:stock.sector}))
}
function dailyRows(key){
 if(!dailyData){pullDaily();return []}
 if(dailyCache.key===key)return dailyCache.rows
 const until=key==='daily'?dailyData.last:dailyData.client
 const rows=[]
 for(const [s,stock] of Object.entries(dailyData.data)){
  if(!stock.a.some(x=>x[0]===until&&(key==='daily'||x.length>6)))continue
  rows.push(analyze(s,expandSeries(s,until)))
 }
 dailyCache={key,rows}
 return rows
}
function historyButton(s){
 if(scope!=='selected'||(coverage.catalog&&!coverage.catalog.names[s]))return ''
 return `<button data-long="${safe(s)}">نمودار و نسبت‌های تاریخی</button>`
}
document.addEventListener('click',async e=>{
 const btn=e.target.closest('[data-long]')
 if(!btn)return
 const s=btn.dataset.long
 btn.disabled=true;btn.textContent='دریافت تاریخچه…'
 let subset=dailyData
 if(!subset&&typeof pagesApi==='function'&&coverage.catalog){
  const i=Object.keys(coverage.catalog.names).indexOf(s)
  if(i>=0)subset=await loadHistory(i%12)
 }else if(!subset){await pullDaily();subset=dailyData}
 btn.disabled=false
 if(!btn.isConnected)return
 const series=expandSeries(s,ui('days').value,subset)
 if(!series.length){btn.textContent=dailyError||(subset?'سابقه‌ای برای این نماد موجود نیست':'تلاش مجدد برای دریافت نمودار');return}
 show(`<h2>${safe(s)} · آرشیو مستقل ${issuer(s)}<p>آخرین قیمت آرشیو ${date(series.at(-1).day)} · برای مقایسه با تابلو، اختلاف تاریخ‌ها را بررسی کنید.</p>${seriesView(analyze(s,series))}`)
})
function dataHealth(){
 if(!coverage.session||source!=='public')return ''
 return `<details class="panel"><summary>سلامت داده · ${coverage.universe} نماد منبع · جلسه ${date(coverage.session)} · دریافت ${safe(coverage.at.slice(0,16).replace('T',' '))} به وقت تهران</summary>
 <p>جمع ارزش معاملات و جریان حقیقی با خروجی تجمیعی <a href="https://sahamkhan.ir/" target="_blank" rel="noopener">سهام‌خوان ↗</a> تطبیق داده شد. فهرست نمادهای معامله‌شده ممکن است شامل همه نمادهای متوقف و بازار پایه نباشد.</p>
 <p>شاخص کل ${fa(coverage.index)} · ${tw(coverage.indexChange)} · ارزش معاملات ${fa(coverage.turnover)} میلیارد تومان</p>
 ${coverage.catalog?`<p>تاریخچه ${fa(Object.keys(coverage.catalog.names).length)} نماد · ${fa(coverage.catalog.prices)} رکورد تا ${date(coverage.catalog.last)} · تفکیک معاملات تا ${date(coverage.catalog.client)}</p>`:''}
 <p>در تب تکنیکال و هشدارها، «تاریخچه گسترده» یا «آخرین روز تفکیک معاملات» را انتخاب کنید. <a href="https://github.com/ghodsizadeh/tehran-stocks/releases/tag/data-latest" target="_blank" rel="noopener">منبع تاریخچه ↗</a> مستقل از تابلوی روز است.</p></details>`
}

const ui=id=>document.getElementById(id)
const latin=s=>s.replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)%16))
function digits(n){
 const w=document.createTreeWalker(n,NodeFilter.SHOW_TEXT)
 const convert=t=>{if(t.parentElement&&!['SCRIPT','STYLE'].includes(t.parentElement.tagName)&&/[۰-۹٠-٩]/.test(t.data))t.data=latin(t.data)}
 if(n.nodeType===3)convert(n)
 while(w.nextNode())convert(w.currentNode)
}
digits(document.body)
new MutationObserver(list=>list.forEach(r=>r.addedNodes.forEach(digits))).observe(document.body,{subtree:true,childList:true})
const compact=v=>v==null?'—':Math.abs(v)>=1e9?fa(v/1e9)+' B':Math.abs(v)>=1e6?fa(v/1e6)+' M':Math.abs(v)>=1e3?fa(v/1e3)+' K':fa(v)
const avg=(a,k,n)=>a.length>=n&&a.slice(-n).every(x=>Number.isFinite(x[k]))?a.slice(-n).reduce((v,x)=>v+x[k],0)/n:null
function rsi(a){
 let g=0,l=0
 return a.map((x,i)=>{
  if(!i)return null
  const v=x.price-a[i-1].price
  g=(i<=14?g:g*13/14)+Math.max(0,v)/14
  l=(i<=14?l:l*13/14)+Math.max(0,-v)/14
  return i<14?null:g+l?100*g/(g+l):50
 })
}
function study(a){
 const last=a.at(-1),prior=a.slice(-21,-1),result={alerts:[],ratios:[]}
 if(!last)return result
 const add=(flag,label)=>{if(flag)result.alerts.push(label)}
 const prices=prior.map(x=>x.price)
 if(prices.length===20&&last.price){
  result.floor=Math.min(...prices);result.ceiling=Math.max(...prices)
  result.low=Math.abs(last.price/result.floor-1)<=.02
  result.high=Math.abs(last.price/result.ceiling-1)<=.02
  add(result.low,'در فاصله 2٪ حمایت');add(result.high,'در فاصله 2٪ مقاومت')
  add(last.price>result.ceiling&&last.volume>=1.5*avg(prior,'volume',20),'شکست سقف با حجم بالا')
  add(last.price<result.floor,'شکست کف 20 جلسه')
  result.ratio=last.volume/avg(prior,'volume',20)
  add(result.ratio>=2,'حجم دست‌کم دو برابر')
 }
 if(a.length>=60&&last.price){
  const fast=avg(a,'price',20),slow=avg(a,'price',60)
  add(fast<slow&&last.price<fast,'پایانی زیر میانگین 20 و میانگین 20 زیر 60')
 }
 const rv=result.rsi=rsi(a).at(-1)
 add(rv!=null&&rv<=30,'RSI در محدوده پایین')
 add(rv>=70,'RSI در محدوده بالا')
 for(const [short,long] of [[5,20],[20,60]]){
  const pair=['volume','turnover'].map(k=>avg(a,k,long)>0?avg(a,k,short)/avg(a,k,long):null)
  result.ratios.push(...pair)
  if(pair.every(x=>x!=null&&x<1)){result.slow=true;add(true,`افت هم‌زمان حجم و ارزش ${short}/${long} · احتمال کاهش فعالیت`)}
 }
 if(last.flow!=null&&last.turnover>0){
  result.force=100*last.flow/last.turnover
  result.inflow=result.force>=20&&last.flow>=10
  result.outflow=result.force<=-20&&last.flow<=-10
  add(result.inflow,'ورود قوی حقیقی');add(result.outflow,'خروج قوی حقیقی')
  add(last.change*last.flow<0,'واگرایی قیمت و جریان پول')
 }
 return result
}
let dataset={},extra={metrics:{},capital:[],meet:[]},mode='home',scope='selected',activeRules=new Set(),universe=[],basket=JSON.parse(localStorage.radarBasket||'[]')
const menu={home:'خانه',list:'دیدبان',money:'پول هوشمند',slim:'کانسلیم',funds:'صندوق‌ها',tech:'تکنیکال',alerts:'هشدارها',capital:'افزایش سرمایه',meet:'مجامع',portfolio:'پورتفوی',tools:'ابزارها'}
const rulesList={inflow:'ورود پول',outflow:'خروج پول',low:'نزدیک حمایت',high:'نزدیک مقاومت',cold:'RSI ≤ 30',hot:'RSI ≥ 70',heavy:'حجم غیرعادی',slow:'افت فعالیت',positive:'قیمت مثبت'}
function analyze(symbol,a){
 const series=a.map(x=>({...x,price:x.adj||x.close}))
 const last=series.at(-1),stats=study(series)
 return {...last,...stats,symbol,series,cold:stats.rsi!=null&&stats.rsi<=30,hot:stats.rsi>=70,heavy:stats.ratio>=2,positive:last.change>0}
}
const tableHTML=(labels,body)=>`<div class="scroll"><table><thead><tr>${labels.map(k=>'<th>'+k+'</th>').join('')}</tr></thead><tbody>${body}</tbody></table></div>`
const linkStock=s=>`<button class="link" data-chart="${safe(s)}">${safe(s)}</button>`
const tw=v=>num(v,'٪',true)
const ratioCards=t=>`<div class="grid">${['حجم 5/20','ارزش 5/20','حجم 20/60','ارزش 20/60'].map((k,i)=>card(k,num(t.ratios[i],'×'))).join('')}</div>`
function seriesView(t){
 const {series:a}=t
 const ret=n=>a.length>n?100*(t.price/a.at(-1-n).price-1):null
 const points=a.slice(-120),values=points.map(x=>x.price)
 const min=Math.min(...values,t.floor??Infinity),max=Math.max(...values,t.ceiling??-Infinity)
 const y=p=>145-135*(p-min)/(max-min||1)
 const plot=(v,fn,color)=>`<polyline stroke="${color}" fill="none" stroke-width="2" points="${v.map((p,i)=>p==null?'':i*580/(v.length-1)+','+fn(p)).join(' ')}"/>`
 const chart=a.length<2?'':`<svg viewBox="-6 0 592 225" width="100%">
 ${[[t.floor,'#35d799'],[t.ceiling,'#ff7280']].map(([p,c])=>p?`<path d="M0 ${y(p)}h580" stroke="${c}" stroke-dasharray="5 4"/>`:'').join('')}
 ${plot(values,y,'#8abaff')}
 ${points.map((p,i)=>`<circle cx="${i*580/(points.length-1)}" cy="${y(p.price)}" r="3" fill="transparent"><title>${date(p.day)} · ${fa(p.price)}</title></circle>`).join('')}
 <path d="M0 180h580 M0 200h580" stroke="#58718a" stroke-dasharray="4 5"/>
 ${plot(rsi(a).slice(-120),v=>215-v/2,'#c6a2ff')}</svg>`
 const w={...extra.metrics[t.symbol]}
 const quote=market[t.symbol]?.at(-1)
 if(quote?.pe!=null){w.pe=quote.pe;w.day=quote.day}
 const shares=w.capital?w.capital*1000:coverage.catalog?.names[t.symbol]?.shares||dailyData?.data[t.symbol]?.shares||null
 const participants=t.participants
 const value=(k,p)=>t[k]??participants?.[p]
 const split=['Buy_R','Buy_I','Sell_R','Sell_I'].map((k,i)=>value('Vol_'+k,['buyivolume','buynvolume','sellivolume','sellnvolume'][i]))
 const row=(k,v)=>`<div>${k}<bdi dir="ltr">${v}</bdi></div>`
 const m=extra.meet.find(x=>x.symbol===t.symbol&&x.dps!=null)
 const inc=reportsBySource.income?.[t.symbol]
 return `<h3>قیمت و RSI · ${date(t.day)}</h3><small>${t.adj?'پایانی تعدیل‌شده آرشیو':'پایانی خام'} · ${fa(a.length)} جلسه · از چپ به راست</small>${chart}
 <div class="facts">${row('حمایت 20 جلسه',fa(t.floor))}${row('مقاومت 20 جلسه',fa(t.ceiling))}${row('RSI 14',fa(t.rsi))}
 ${[5,21,252].map((n,i)=>row(['بازده هفته','بازده ماه','بازده سال'][i],tw(ret(n)))).join('')}
 ${row('میانگین روزانه 21 جلسه',compact(avg(a,'volume',21)))}${row('متوسط ماهانه در 12 ماه',compact(avg(a,'volume',252)*21||null))}${row('حجم امروز',compact(t.volume))}
 ${split.map((v,i)=>row(['خرید حقیقی','خرید حقوقی','فروش حقیقی','فروش حقوقی'][i],v==null?'—':compact(v)+' · '+fa(100*v/t.volume)+'%')).join('')}
 ${row('خرید حقیقی / حقوقی',num(split[1]>0?split[0]/split[1]:null,'×'))}${row('فروش حقیقی / حقوقی',num(split[3]>0?split[2]/split[3]:null,'×'))}</div>
 ${ratioCards(t)}<p>${t.alerts.join(' · ')||'هشدار قابل محاسبه‌ای فعال نیست.'}</p>
 <h3>آخرین داده بنیادی آرشیو · مستقل از تاریخ نمودار</h3>
 <div class="facts">${row('EPS دوره (ریال)',fa(inc?.values.eps.now))}${row('DPS مصوب (ریال)',fa(m?.dps))}${row('P/E سهم',fa(w.pe))}${row('P/E گروه',fa(w.group))}
 ${row('سرمایه (میلیون ریال)',fa(w.capital))}${row('تعداد سهم برآوردی',compact(shares))}${row('پایان سال مالی',w.yearEnd||'—')}</div>
 <small>${w.day?'P/E در '+date(w.day):''} · سرمایه ${w.period||'—'} با فرض ارزش اسمی 1,000 ریال · EPS ${inc?.period||'—'} · خط تیره یعنی داده کافی نیست.</small>
 ${coverageForm(t.symbol)}`
}
function coverageForm(s){
 return `<details><summary>درصد پوشش سود · ماه، فصل و سال</summary><p>سود تحقق‌یافته تجمعی را بر هدف سالانه مثبت تقسیم می‌کنیم. مبالغ را برای یک سال مالی و با واحد یکسان وارد کنید. فروش ماهانه جایگزین سود نیست.</p>
 <form class="cover params">${['هدف سود سالانه','سود یک ماه','سود سه ماه','سود سال'].map(k=>`<label>${k}<input type="number" step="any"></label>`).join('')}<button>محاسبه</button><output></output></form></details>`
}
document.addEventListener('submit',e=>{
 if(!e.target.matches('.cover'))return
 e.preventDefault()
 const [target,...values]=[...e.target.querySelectorAll('input')].map(i=>i.valueAsNumber)
 e.target.querySelector('output').textContent=target>0?values.map((n,i)=>['ماه','فصل','سال'][i]+' '+(Number.isFinite(n)?fa(100*n/target)+'%':'—')).join(' · '):'هدف مثبت لازم است.'
})
function getRows(){
 if(['daily','clients'].includes(scope))return dailyRows(scope)
 if(scope==='file')return uploaded
 if(scope==='archive')return Object.entries(dataset).map(([s,a])=>analyze(s,a))
 return items.map(x=>analyze(x.symbol,x.history))
}
function displayChart(s){
 const t=universe.find(x=>x.symbol===s)
 if(!t)return
 show(`<h2>${safe(s)} · ${fa(t.price)} ریال ${issuer(s)}${historyButton(s)}${seriesView(t)}<button id="fullReview">تحلیل جامع و کدال</button>`)
 ui('fullReview').onclick=()=>{ui('modal').close();searchSymbol(s);ui('findSymbol').scrollIntoView()}
}
function dashboard(){
 const groups={}
 for(const x of universe)(groups[x.sector||'سایر']??=[]).push(x)
 const cells=Object.entries(groups).sort((a,b)=>b[1].length-a[1].length).map(([name,list])=>{
 const change=list.reduce((v,x)=>v+(x.change||0),0)/list.length
 return `<button style="background:rgba(${change>=0?'12,155,111':'202,48,75'},${.16+Math.min(Math.abs(change)/10,.45)})" data-sector="${safe(name)}">${safe(name)}<br>${tw(change)} <small>· ${fa(list.length)} نماد</small></button>`
 }).join('')
 return `${dataHealth()}<div class="grid">${card('نمادهای تابلو',fa(universe.length))}${card('خالص حقیقی · میلیارد تومان',twMoney(sum(universe)))}${card('ورود قوی',fa(universe.filter(t=>t.inflow).length))}${card('خروج قوی',fa(universe.filter(t=>t.outflow).length))}</div>
 <div class="pair"><section class="panel research"><h2>نقشه بازار منتخب</h2><small>میانگین ساده تغییر قیمت · برای مشاهده نمادها روی صنعت بزنید</small><div class="sectors">${cells}</div></section>
 <section class="panel research"><h2>بیشترین جابه‌جایی پول</h2><small>میلیارد تومان</small>${universe.slice().sort((a,b)=>Math.abs(b.flow)-Math.abs(a.flow)).slice(0,7).map(t=>`<div class="leader">${linkStock(t.symbol)}${tw(t.change)}${twMoney(t.flow)}</div>`).join('')}</section></div>`
}
const twMoney=n=>num(n,'',true)
let industry=''
function panel(){
 const el=ui('workspace')
 if(!el||!market)return
 universe=getRows()
 el.oninput=null
 if(mode==='funds')return fundView(el)
 if(mode==='slim')return slimView(el)
 if(mode==='home'){el.innerHTML=dashboard();return}
 if(mode==='portfolio'){portfolio(el);return}
 if(['capital','meet'].includes(mode)){eventView(el);return}
 if(['tools','list','lab'].includes(mode)){el.innerHTML='';return}
 const desc=`<details><summary>پول هوشمند را چطور می‌سنجیم؟</summary><p>منظور ما جریان غیرعادی و متمرکز تقاضا یا عرضه است. خالص حقیقی، ارزش خرید حقیقی منهای فروش حقیقی است. برچسب ورود یا خروج قوی به حداقل 10 میلیارد تومان و سهم حداقل 20٪ از ارزش معاملات با علامت مثبت یا منفی نیاز دارد. برای تأیید، تداوم، حجم دوبرابر و جهت قیمت را بررسی کنید. هویت یا قصد معامله‌گر از این داده مشخص نیست. امتیاز تاریخی فرمول جداگانه دارد.</p></details>`
 el.innerHTML=`<section class="panel research"><div class="bar"><h2>${menu[mode]||'پالایش نمادها'}</h2><select id="scope"><option value="selected">تابلوی انتخابی</option><option value="daily">تاریخچه گسترده · ${coverage.catalog?.last||'قیمت'}</option><option value="clients">آخرین روز تفکیک معاملات · ${coverage.catalog?.client||'حقیقی و حقوقی'}</option><option value="archive">آرشیو 15 سهم · تا بهمن 1404</option>${uploaded.length?'<option value="file">فایل شخصی</option>':''}</select><b id="found" class="push"></b></div>
 <p class="muted">فقط داده همان منبع بررسی می‌شود. برای RSI و نسبت‌های بلندمدت از آرشیو استفاده کنید. همه شروط انتخابی هم‌زمان اعمال می‌شوند.</p>
 <div class="pills">${Object.entries(rulesList).map(([k,l])=>`<button data-rule="${k}" class="${activeRules.has(k)?'primary':''}">${l} · ${universe.filter(x=>x[k]).length}</button>`).join('')}<button id="resetRules">پاک کردن شروط</button></div>
 ${mode==='money'?desc:''}${industry?`<p>${safe(industry)}</p>`:''}
 <details><summary>افزودن فایل بازار · پردازش محلی CSV</summary><p>فایل UTF-8 بدون جداکننده هزارگان، تاریخ میلادی YYYY-MM-DD و مبالغ ریالی. همه نمادهای آخرین روز بررسی می‌شوند. برای تحلیل بلندمدت قیمت پیوسته لازم است. داده فقط تا بستن یا بارگذاری مجدد صفحه می‌ماند.</p><code>symbol,date,close,previous,volume,value_rial,buy_rial,sell_rial</code><input id="batch" type="file" accept=".csv"></details>
 <div id="screen"></div></section>`
 ui('batch').onchange=e=>{if(e.target.files[0])manualImport(e.target.files[0])}
 ui('scope').value=scope
 ui('scope').onchange=e=>{scope=e.target.value;industry='';panel()}
 ui('resetRules').onclick=()=>{industry='';activeRules.clear();panel()}
 const rows=universe.filter(x=>(!industry||x.sector===industry)&&[...activeRules].every(k=>x[k])).sort((a,b)=>Math.abs(b.force||0)-Math.abs(a.force||0))
 ui('found').textContent=!universe.length&&['archive','daily','clients'].includes(scope)?dailyError||'در حال دریافت آرشیو…':rows.length+' از '+universe.length+' نماد'
 ui('screen').innerHTML=(mode==='alerts'?marketAlarm(universe):'')+tableHTML(['نماد','جلسه','خالص (میلیارد)','شدت','RSI','حمایت','مقاومت','پیام‌ها'],rows.map(t=>`<tr><td>${linkStock(t.symbol)}</td><td>${date(t.day)}</td><td>${twMoney(t.flow)}</td><td>${tw(t.force)}</td><td>${fa(t.rsi)}</td><td>${fa(t.floor)}</td><td>${fa(t.ceiling)}</td><td class="flags">${t.alerts.join(' · ')||'—'}</td></tr>`).join(''))
}
function marketAlarm(rows){
 const dates=rows[0]?.series.map(r=>r.day)||[]
 const series=rows.map(t=>new Map(t.series.map(r=>[r.day,r])))
 let common=dates.filter(d=>series.every(r=>r.has(d))).map(d=>({volume:series.reduce((n,r)=>n+r.get(d).volume,0),turnover:series.reduce((n,r)=>n+r.get(d).turnover,0)}))
 if(['daily','clients'].includes(scope)){
  const all=new Map()
  for(const r of rows)for(const p of r.series){
   if(!all.has(p.day))all.set(p.day,{volume:0,turnover:0,n:0})
   const v=all.get(p.day);v.volume+=p.volume;v.turnover+=p.turnover;v.n++
  }
  common=[...all.keys()].sort().filter(k=>all.get(k).n>=rows.length*.7).map(k=>all.get(k))
 }
 const t=study(common)
 const breadth=rows.filter(x=>x.change>0).length
 const changes=movement(rows)
 const alertSummary=`<p>صعودی ${breadth} از ${rows.length} · ${breadth<rows.length*.3?'کمتر از 30٪ نمادها مثبت‌اند.':''}</p><details open><summary>تغییر نسبت به مشاهده قبل · ${changes.length} پیام</summary><div style="max-height:180px;overflow:auto">${changes.map(([s,msg,d])=>`<p>${linkStock(s)} · ${date(d)} · ${msg}</p>`).join('')}</div></details>`

 return `${alertSummary}<h3>نبض سبد · ${common.length} جلسه ${['daily','clients'].includes(scope)?'با پوشش حداقل 70٪ اعضای روز آخر':'مشترک'}</h3><small>این سبد شاخص کل نیست. زیر 1 یعنی کاهش میانگین کوتاه‌تر. پیام‌ها هنگام بارگذاری داده محاسبه می‌شوند.</small>${ratioCards(t)}<p>${t.alerts.join(' · ')||(common.length<20?'سابقه کافی نیست.':'افت هم‌زمان ثبت نشد.')}</p>`
}
