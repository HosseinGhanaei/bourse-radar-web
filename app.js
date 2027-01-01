const $=id=>document.getElementById(id)
const fmt=new Intl.NumberFormat('en-US',{maximumFractionDigits:2})
const fa=x=>x==null?'—':fmt.format(x)
const date=d=>new Date(d+'T12:00:00').toLocaleDateString('fa-IR-u-nu-latn',{year:'numeric',month:'short',day:'numeric'})
const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const num=(x,end='',signed=false)=>`<bdi dir="ltr" class="${signed?(x>0?'up':x<0?'down':''):''}">${signed&&x>0?'+':''}${fa(x)}${x==null?'':end}</bdi>`
const sum=list=>list.reduce((a,x)=>a+x.flow,0)
const card=(label,value)=>`<div class="box"><small>${label}</small><div class="big">${value}</div></div>`
const sources={public:'سهام‌خوان · تابلوی بازار',demo:'نمونهٔ ساختگی',csv:'آرشیو فایل شخصی',tse:'آرشیو TSETMC'}
let source='public', sales={},market={},dates=[],items=[],watch=false,filter=0,sort='flow',dir=-1
const stars=new Set(JSON.parse(localStorage.stars||'[]'))
const filters=['همه','ورود پول','خروج پول','حجم غیرعادی','خریدار قوی']
const columns={symbol:'نماد',close:'پایانی (ریال)',change:'تغییر',flow:'خالص پول',power:'قدرت خریدار',relative:'حجم نسبی',streak:'تداوم ورود'}
const api=pagesApi
async function load(src){
 const result=await api('/market?source='+src)
 reportsBySource=src==='demo'?{}:{sales:await api('/sales'),banks:await api('/banks'),income:await api('/income')}
 coverage=src==='public'?await api('/coverage'):{}
 source=localStorage.radarSource=src
 filter=0
 sort='flow';dir=-1
 market=result
 dates=[...new Set(Object.values(market).flat().map(x=>x.day))].sort().reverse()
 $('snapshotDate').textContent=date(dates[0])
 $('badge').textContent=sources[src]
 $('days').innerHTML=dates.map(d=>`<option value="${d}">${date(d)}</option>`).join('')||'<option>بدون داده</option>'
 $('notice').textContent=src==='public'?'تابلوی بازار · زمان و دامنه هر منبع را در بخش سلامت داده ببینید. فقط گزارش‌های ذخیره‌شده با تاریخ انتشار تا پایان روز انتخابی لحاظ می‌شوند.':''
 render()
}
function chart(points){
 const max=Math.max(...points.map(p=>Math.abs(p.flow)),.001)
 const w=600/points.length
 return `<svg class="chart" viewBox="0 0 600 160" preserveAspectRatio="none">
 ${[12,46,80,114,148].map(y=>`<path d="M0 ${y}H600" stroke="${y===80?'#486078':'#233143'}" stroke-dasharray="${y===80?'0':'4 5'}"/>`).join('')}
 ${points.map(({day,flow},i)=>{
 const h=68*Math.abs(flow)/max
 return `<rect x="${i*w+w*.19}" y="${80-(flow>0?h:0)}" width="${w*.62}" height="${h}" rx="3" fill="${flow>=0?'#42dbae':'#fa718a'}"><title>${date(day)} | ${fa(flow)} میلیارد تومان</title></rect>`
 }).join('')}</svg><div class="range" dir="ltr"><span>${date(points[0].day)}</span><span>± ${fa(max)} میلیارد تومان</span><span>${date(points.at(-1).day)}</span></div>`
}
function render(){
 const d=dates.length?$('days').value:''
 if(d)asOf(d)
 else{sales={};bankData={};incomeData={}}
 $('title').textContent=watch?'جریان پول نشان‌شده‌ها':(typeof menu==='undefined'?'جریان پول حقیقی':menu[mode])
 $('all').classList.toggle('on',!watch)
 $('watch').classList.toggle('on',watch)
 items=[]
 for(const [symbol,series] of Object.entries(market)){
  if(watch&&!stars.has(symbol))continue
  const history=series.filter(p=>p.day<=d)
  if(history.at(-1)?.day!==d)continue
  let streak=0
  for(let i=history.length-1;i>=0&&history[i].flow>0;i--)streak++
  const [a,b]=sales[symbol]||[]
  const growth=b?.monthly>0&&adjacent(a,b)?(a.monthly/b.monthly-1)*100:null
  const yearly=a?.last>0?(a.total/a.last-1)*100:null
  const today=history.at(-1)
  const intensity=today.turnover>0?100*today.flow/today.turnover:null
  const previousFlow=history.at(-2)?.day===dates[dates.indexOf(d)+1]?(history.at(-2)?.flow??null):null
  const marginChange=marginShift(incomeData[symbol],'operating')
  items.push({symbol,previousFlow,marginChange,history,streak,growth,yearly,intensity,...today})
 }
 const pos=items.filter(x=>x.flow>0).sort((a,b)=>b.flow-a.flow)
 const neg=items.filter(x=>x.flow<0)
 const totals=new Map()
 for(const x of items)for(const p of x.history)totals.set(p.day,(totals.get(p.day)||0)+p.flow)
 const points=[...totals.keys()].sort().slice(-20).map(day=>({day,flow:totals.get(day)}))
 $('summary').innerHTML=!items.length?'':`<div class="grid">
 ${card('خالص پول حقیقی',num(sum(items),'',true))}
 ${card('مجموع ورود به '+fa(pos.length)+' نماد',num(sum(pos),'',true))}
 ${card('مجموع خروج از '+fa(neg.length)+' نماد',num(sum(neg),'',true))}
 ${card('پوشش این روز',fa(items.length)+' <small>نماد</small>')}
 </div><div class="pair"><div class="box"><div class="bar"><h2>روند خالص پول</h2><small class="push">${fa(points.length)} روز معامله · پوشش متغیر</small></div>${chart(points)}</div>
 <div class="box"><div class="bar"><h2>بیشترین ورود پول</h2><small class="push">میلیارد تومان</small></div>
 ${pos.slice(0,5).map(x=>`<button class="rank" data-open="${safe(x.symbol)}"><b>${safe(x.symbol)}</b><span class="track"><i style="width:${100*x.flow/pos[0].flow}%"></i></span>${num(x.flow,'',true)}</button>`).join('')||'<p>ورود مثبت ثبت نشده است.</p>'}</div></div>`
 if(typeof panel==="function")panel()
 if(typeof ping==="function")ping()
 dailyView(d)
 overview()
 table()
 if(points.length===1){
  const box=document.querySelector('#summary .pair .box')
  const out=neg.sort((a,b)=>a.flow-b.flow)
  box.innerHTML='<h2>بیشترین خروج پول</h2>'+out.slice(0,5).map(x=>`<button class="rank" data-open="${safe(x.symbol)}"><b>${safe(x.symbol)}</b><span class="track"><i style="background:var(--red);width:${100*x.flow/out[0].flow}%"></i></span>${num(x.flow,'',true)}</button>`).join('')
 }
}
function table(){
 const pub=source==='public'
 const labels=pub?[...filters.slice(0,3),'رشد فروش','تضاد قیمت و پول','چرخش به ورود','چرخش به خروج','بهبود حاشیه']:filters
 const cols=pub?{symbol:columns.symbol,close:columns.close,change:columns.change,flow:columns.flow,intensity:'شدت پول',turnover:'ارزش معاملات',growth:'رشد ماهانه',yearly:'رشد تجمعی',marginChange:'تغییر حاشیه (واحد درصد)'}:columns
 $('tabs').innerHTML=labels.map((name,i)=>`<button data-filter="${i}" class="${filter===i?'on':''}">${name}</button>`).join('')
 $('head').innerHTML='<tr>'+Object.entries(cols).map(([k,v])=>`<th><button data-sort="${k}">${v} ${sort===k?(dir===1?'↑':'↓'):'↕'}</button></th>`).join('')+'</tr>'
 const norm=s=>s.replaceAll('ي','ی').replaceAll('ك','ک').trim()
 const list=items.filter(x=>matches(x)&&norm(x.symbol).includes(norm($('query').value))&&[true,x.flow>0,x.flow<0,pub?x.growth>0:x.relative>=2,pub?x.change*x.flow<0:x.power>=2,x.flow>0&&x.previousFlow<0,x.flow<0&&x.previousFlow>0,x.marginChange>0][filter])
 visibleRows=list
 if($('count'))$('count').textContent=fa(list.length)+' نماد'
 list.sort((a,b)=>a[sort]==null?Number(b[sort]!=null):b[sort]==null?-1:dir*(sort==='symbol'?a.symbol.localeCompare(b.symbol,'fa'):a[sort]-b[sort]))
 $('rows').innerHTML=list.map(x=>{
 const s=safe(x.symbol)
 return `<tr data-open="${s}"><td><button class="star ${stars.has(x.symbol)?'saved':''}" data-star="${s}" aria-label="نشان کردن ${s}">${stars.has(x.symbol)?'★':'☆'}</button><button class="link">${s}</button></td><td>${fa(x.close)}</td><td>${num(x.change,'٪',true)}</td><td>${num(x.flow,'',true)}</td>${pub?`<td>${num(x.intensity,"٪",true)}</td><td>${fa(x.turnover)}</td><td>${num(x.growth,'٪',true)}</td><td>${num(x.yearly,'٪',true)}</td><td>${num(x.marginChange,'',true)}</td>`:`<td>${num(x.power,'×')}</td><td><span class="${x.relative>=2?'chip':''}">${num(x.relative,'×')}</span></td><td>${fa(x.streak)} روز</td>`}</tr>`
 }).join('')
 $('empty').textContent=list.length?'':!dates.length?'از مدیریت داده‌ها، فایل وارد کنید یا منبع را تغییر دهید.':watch&&!items.length?'برای افزودن نماد در نمای بازار روی ستاره بزنید.':'نمادی با این شرایط پیدا نشد.'
}
function show(html){
 $('content').innerHTML=html
 $('modal').showModal()
}
function financial(symbol,archiveData=sales){
 const rows=archiveData[symbol]
 if(!rows?.length)return bankReview(bankData[symbol])
 const [a,b]=rows
 const growth=(n,base)=>base>0?num((n/base-1)*100,'٪',true):'—'
 return `<h3>فروش ماهانه از کدال · میلیارد تومان</h3>
 <small>دوره گزارش از روی تاریخ درج‌شده در هر سطر مشخص است.</small>
 <p>تغییر نسبت به گزارش قبلی ${b?growth(a.monthly,b.monthly):'—'} · تغییر فروش تجمعی نسبت به دوره مشابه سال قبل ${growth(a.total,a.last)}</p>
 ${salesReview(rows)}
 ${drivers(a,b)}
 ${rows.map((r,i)=>reportLine(r,rows[i+1])).join('')}`
}
function detail(symbol){
 const x=items.find(a=>a.symbol===symbol)
 const q=encodeURIComponent(symbol)
 show(`<h2>${safe(symbol)} · ${date(x.day)} ${issuer(symbol)}<small>${sources[source]} · قیمت پایانی ${fa(x.close)} ریال</small>
 <div class="grid">${card('خالص پول (میلیارد تومان)',num(x.flow,'',true))}${source==='public'?card('ارزش معاملات',fa(x.turnover))+card('حجم معاملات',fa(x.volume)):`${card('قدرت خریدار',num(x.power,'×'))}${card('حجم نسبی',num(x.relative,'×'))}${card('سرانه خرید (میلیون تومان)',fa(x.buy))}${card('سرانه فروش (میلیون تومان)',fa(x.sell))}${card('حجم معاملات',fa(x.volume))}`}</div>
 ${x.url?`<a href="${safe(x.url)}" target="_blank" rel="noopener">منبع تابلو ↗</a> · دریافت در <bdi>${safe(x.at.replace('T',' '))}</bdi>`:''}
 ${x.participants?participants(x):signalSummary(x)}
 ${source==='public'?qualityView(x):''}
 ${historyButton(symbol)}${seriesView(analyze(symbol,x.history))}
 ${incomeView(incomeData[symbol])}
 ${financial(symbol)}
 ${x.history.length>1?'<h3>جریان پول حقیقی</h3>'+chart(x.history.slice(-20)):''}
 <p>${x.relative==null?'برای محاسبه حجم نسبی، سابقه کافی نیست.':x.relative>=2?'حجم معاملات دست‌کم دو برابر میانگین ۲۰ روز قبل است.':''} ${x.power>=2?'سرانه خرید دست‌کم دو برابر سرانه فروش است.':''} ${x.flow>0&&x.change<0?'با وجود افت قیمت، خالص پول حقیقی مثبت بوده است.':x.flow<0&&x.change>0?'با وجود رشد قیمت، خالص پول حقیقی منفی بوده است.':''}</p>
 <h3>اطلاعیه‌های کدال</h3><small>آخرین اطلاعیه‌ها مستقل از تاریخ انتخابی هستند.</small><br>
 <button id="letters">دریافت از کدال</button> <a href="https://codal.ir/ReportList.aspx?search&Symbol=${q}" target="_blank" rel="noopener">جست‌وجو در سایت کدال ↗</a><div id="feed"></div>`)
 if(source!=='demo'){
  const button=document.createElement('button')
  button.textContent='بررسی و امتیاز جامع'
  button.className='primary'
  button.onclick=()=>{$('modal').close();searchSymbol(symbol);$('findSymbol').scrollIntoView()}
  $('content').querySelector('h2').after(button)
 }
 $('content').insertAdjacentHTML('beforeend',`<details><summary>مقایسه متن دو گزارش</summary>
 <p>متن دو گزارش هم‌نوع را وارد کنید. مقایسه در مرورگر انجام می‌شود و متن‌ها با بستن و باز کردن پنل پاک می‌شوند.</p>
 <textarea id="older" placeholder="گزارش قبلی"></textarea><textarea id="newer" placeholder="گزارش جدید"></textarea>
 <button id="compare">بررسی تغییرات</button><div id="diff"></div></details>`)
 $('compare').onclick=()=>{
  const sentences=id=>new Set($(id).value.split(/\n+|[.!؟](?=\s|$)/u).map(s=>s.trim().replace(/\s+/g,' ').replaceAll('ي','ی').replaceAll('ك','ک')).filter(Boolean))
  const a=sentences('older'),b=sentences('newer')
  if(!a.size||!b.size){$('diff').textContent='هر دو متن را وارد کنید.';return}
  const section=(title,x,y)=>{
   const list=[...x].filter(s=>!y.has(s))
   return `<h3>${title} (${fa(list.length)})</h3>`+list.map(s=>'<p>'+safe(s)+'</p>').join('')
  }
  $('diff').innerHTML=section('فقط در گزارش جدید',b,a)+section('فقط در گزارش قبلی',a,b)
 }
 $('letters').onclick=async()=>{
  const feed=$('feed')
  feed.textContent='در حال دریافت…'
  try{
   const reports=await api('/reports?symbol='+q)
   feed.innerHTML=reports.map(r=>`<div><time>${safe(r.time)}</time> <a target="_blank" rel="noopener" href="${safe(r.url)}">${safe(r.title)}</a></div>`).join('')||'اطلاعیه‌ای پیدا نشد.'
  }catch(e){feed.textContent=e.message+' گزارش‌های ذخیره‌شده را در آرشیو کدال ببینید.'}
 }
}
$('data').onclick=()=>show(`<h2>آرشیو بازار</h2>
<p>داده‌های عمومی ذخیره‌شده از سهام‌خوان و کدال. دریافت لحظه‌ای، افزودن نماد خارج از آرشیو و وارد کردن فایل شخصی در این نسخه فعال نیست.</p>
<p>تاریخ هر گزارش و لینک منبع در صفحه نماد آمده است. امتیازها آزمایشی‌اند. موارد پیگیری فقط در مرورگر شما می‌مانند.</p>
<a href="https://github.com/mahdi-khayyatipour/tehran-stock-analysis" target="_blank" rel="noopener">منبع تاریخچه ↗</a>`)
$('modal').oncancel=e=>{if(document.querySelector('.close').disabled)e.preventDefault()}
$('all').onclick=()=>{watch=false;render()}
$('watch').onclick=()=>{watch=true;render()}
$('days').onchange=render
const archive=document.createElement('button')
archive.textContent='آرشیو کدال'
document.querySelector('nav').append(archive)
archive.onclick=async()=>{
 const data=await api('/sales')
 const banks=await api('/banks')
 const profits=await api('/income')
 const names=[...new Set([...Object.keys(data),...Object.keys(banks),...Object.keys(profits)])].sort((a,b)=>a.localeCompare(b,'fa'))
 show(`<h2>آرشیو کدال</h2><p>گزارش‌های واقعی مستقل از منبع تابلو · ${fa(names.length)} نماد</p>
 <select aria-label="نماد گزارش" id="issuer">${names.map(s=>`<option>${safe(s)}</option>`).join('')}</select><div id="financial"></div>`)
 $('issuer').onchange=()=>{$('financial').innerHTML=bankReview(banks[$('issuer').value])||incomeView(profits[$('issuer').value])+financial($('issuer').value,data)||'هنوز گزارشی ذخیره نشده است.'}
 $('issuer').onchange()
}
$('query').oninput=table
document.querySelector('main').onclick=e=>{
 const el=e.target.closest('[data-star],[data-open],[data-filter],[data-sort]')
 if(!el)return
 const d=el.dataset
 if(d.star){
  if(stars.has(d.star))stars.delete(d.star);else stars.add(d.star)
  localStorage.stars=JSON.stringify([...stars])
  render()
 }else if(d.open)detail(d.open)
 else if(d.filter!=null){filter=+d.filter;table()}
 else{dir=d.sort===sort?-dir:-1;sort=d.sort;table()}
}
load(source).catch(()=>{$('notice').textContent='خطا در خواندن آرشیو محلی'})

