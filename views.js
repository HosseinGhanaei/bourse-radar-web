function eventView(el){
 const cap=mode==='capital'
 const methods=['انباشته','آورده','تجدید ارزیابی','مطالبات','اندوخته']
 el.innerHTML=`<section class="panel research"><h2>${menu[mode]} · آرشیو کدال</h2>
 <p>${cap?'پیشنهاد هیئت مدیره تا تصویب و ثبت قطعی نیست. انتخاب چند منبع یعنی وجود همه آن‌ها.':'دعوت، تصمیم، لغو و زمان‌بندی جدا هستند. تاریخ پرداخت را در پیوست رسمی برای نوع سهامدار خود بررسی کنید.'}</p>
 <div class="pills"><input id="eventSearch" placeholder="جست‌وجوی نماد">${cap?`<input id="minPct" type="number" placeholder="حداقل درصد"><input id="maxPct" type="number" placeholder="حداکثر درصد">${methods.concat('تلفیقی').map(k=>`<label><input type="checkbox" value="${k}">${k}</label>`).join('')}`:`<select id="meetingKind"><option value="">همه انواع</option><option value="دعوت">دعوت</option><option value="تصمیمات">تصمیمات</option><option value="پرداخت">پرداخت سود</option><option value="لغو">لغو</option></select>`}</div>
 <div id="eventRows"></div></section>`
 function paint(){
  const chosen=[...el.querySelectorAll(':checked')].map(x=>x.value)
  const rows=extra[mode].filter(x=>{
   if(!x.symbol.includes(ui('eventSearch').value.trim()))return false
   if(!cap)return x.title.includes(ui('meetingKind').value)
   const l=ui('minPct').value,h=ui('maxPct').value
   return (!l||x.pct!=null&&x.pct>=+l-1e-7)&&(!h||x.pct!=null&&x.pct<=+h+1e-7)&&chosen.every(m=>m==='تلفیقی'?['انباشته','تجدید ارزیابی','اندوخته','آورده'].filter(k=>x.method.includes(k)).length>1:x.method.includes(m))
  })
  ui('eventRows').innerHTML=`<p>${rows.length} اطلاعیه · ${new Set(rows.map(x=>x.symbol)).size} نماد · خط تیره یعنی جزئیات تأیید نشده</p>`+tableHTML(cap?['نماد','پیشنهاد','محل تأمین','انتشار','سند']:['نماد','نوع','مجمع','پایان مالی','DPS ریال','پرداخت','انتشار','سند'],rows.map(x=>`<tr><td>${safe(x.symbol)}</td>${cap?`<td>${num(x.pct,'٪')}</td><td class="flags">${safe(x.method||'—')}</td>`:`<td class="flags">${safe(x.title)}</td><td>${safe(x.date||'—')}</td><td>${safe(x.year||'—')}</td><td>${fa(x.dps)}</td><td>${x.kind==='۱۳'?`<a href="${safe(x.url)}" target="_blank" rel="noopener">پیوست زمان‌بندی</a>`:'—'}</td>`}<td>${safe(x.published)}</td><td><a target="_blank" rel="noopener" href="${safe(x.url)}">کدال ↗</a></td></tr>`).join(''))
 }
 el.oninput=paint;paint()
}
function portfolio(el){
 const list=basket.map(b=>{
  const history=(market[b.symbol]||[]).filter(r=>r.day<=ui('days').value)
  const x=history.length?analyze(b.symbol,history):null
  const value=(x?.price||b.manual||b.cost)*b.qty
  const p={history:x?.series||[],income:incomeData[b.symbol],sales:sales[b.symbol]||[],bank:bankData[b.symbol]||[]}
  const a=evaluateProfile(p)
  const technical=x?.rsi!=null?Math.max(0,100-Math.abs(50-x.rsi)*2):null
  const weight=a.weight+(technical==null?0:20)
  return {...b,value,source:x?date(x.day):b.manual?'دستی':'بهای خرید',score:weight?((a.result||0)*a.weight+20*(technical||0))/weight:null,coverage:weight/120}
 })
 const total=list.reduce((v,x)=>v+x.value,0),cost=list.reduce((v,x)=>v+x.cost*x.qty,0)
 const weighted=list.reduce((v,x)=>v+x.coverage*x.value,0)
 const score=weighted?list.reduce((v,x)=>v+x.score*x.coverage*x.value,0)/weighted:null
 el.innerHTML=`<section class="panel research"><h2>پورتفوی شخصی</h2><p>فقط در این مرورگر ذخیره می‌شود. قیمت‌ها به ریال و بر اساس تاریخ انتخابی یا ورودی دستی هستند.</p>
 <form id="position" class="params"><label>نماد<input required list="symbolOptions"></label><label>تعداد<input required type="number" min="1"></label><label>میانگین خرید<input required type="number" min="1"></label><label>پایانی دستی برای نماد غایب<input type="number" min="1"></label><button class="primary">ثبت یا جایگزینی</button></form>
 <div class="grid">${card('ارزش ریالی',compact(total))}${card('بازده بدون سود نقدی',tw(cost?100*(total/cost-1):null))}${card('امتیاز از 100',fa(score))}${card('پوشش وزنی',num(total?weighted*100/total:null,'٪'))}</div>
 ${tableHTML(['نماد','تعداد','قیمت مبنا','ارزش','وزن','امتیاز',''],list.map((x,i)=>`<tr><td>${safe(x.symbol)}</td><td>${fa(x.qty)}</td><td>${x.source}</td><td>${compact(x.value)}</td><td>${num(100*x.value/total,'٪')}</td><td>${fa(x.score)}</td><td><button data-remove="${i}">حذف</button></td></tr>`).join(''))}
 <p>${list.some(x=>x.value>total*.3)?'تمرکز بیش از 30٪ در یک نماد. ':''}امتیاز بر حسب ارزش دارایی و پوشش معیارهای تابلو، فروش و سودآوری است. در صورت وجود RSI، نزدیکی به 50 حداکثر 20 وزن اضافه دارد. این شاخص احتمال سود نیست.</p></section>`
 function save(){localStorage.radarBasket=JSON.stringify(basket);portfolio(el)}
 ui('position').onsubmit=e=>{
  e.preventDefault()
  const [s,q,c,m]=[...e.target.querySelectorAll('input')].map(i=>i.value.trim())
  if(!s||(!+m&&!universe.some(x=>x.symbol===s)))return alert('نماد و قیمت دستی را بررسی کنید.')
  basket=basket.filter(b=>b.symbol!==s);basket.push({symbol:s,qty:+q,cost:+c,manual:+m});save()
 }
 el.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{basket.splice(+b.dataset.remove,1);save()})
}
function switchPage(k){
 ui('title').textContent=menu[k]
 mode=k;scope='selected';activeRules.clear();industry=''
 ui('workspace').oninput=null
 choose('now')
 document.body.dataset.page=k
 for(const b of document.querySelectorAll('[data-menu]'))b.classList.toggle('primary',b.dataset.menu===k)
 panel()
}
ui('sections').innerHTML=Object.entries(menu).map(([k,v])=>`<button data-menu="${k}">${v}</button>`).join('')
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(!b)return
 const d=b.dataset
 if(d.menu)switchPage(d.menu)
 if(d.rule){if(activeRules.has(d.rule))activeRules.delete(d.rule);else activeRules.add(d.rule);panel()}
 if(d.sector){switchPage('tech');industry=d.sector;panel()}
 if(d.chart)displayChart(d.chart)
 if(['all','watch'].includes(b.id))switchPage(b.id==='all'?'home':'list')
 if(['past','test'].includes(b.id))ui('workspace').innerHTML=''
})
async function setup(){
 switchPage('home')
 extra=await fetch('./extra.json').then(r=>r.json())
 const small=typeof pagesApi==='function'
 const data=await new Response((await fetch(small?'./recent.gz':'./history.gz')).body.pipeThrough(new DecompressionStream('gzip'))).json()
 for(const [name,rows] of Object.entries(data.series||data))dataset[name]=Object.entries(rows).map(([day,x])=>({...x,day}))
 panel()
}
setup().catch(e=>console.warn(e))

