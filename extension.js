let uploaded=[]
function manualImport(file){
 file.text().then(raw=>{
  const [header,...lines]=raw.trim().split(/\r?\n/)
  if(header.trim()!=='symbol,date,close,previous,volume,value_rial,buy_rial,sell_rial')throw Error()
  const db=new Map(),days=new Set()
  for(const line of lines){
   const [symbol,day,...parts]=line.split(',').map(v=>v.trim())
   if(!/^[\u0621-\u06cc0-9A-Za-z\u200c ]{1,35}$/.test(symbol)||!/^\d{4}-\d\d-\d\d$/.test(day)||new Date(day).toISOString().slice(0,10)!==day||parts.length!==6||parts.some(n=>!/^\d+$/.test(n)))throw Error()
   const [close,prev,volume,value,buy,sell]=parts.map(Number)
   if(Math.min(close,prev,volume,value)<=0||Math.max(buy,sell)>value)throw Error()
   if(!db.has(symbol))db.set(symbol,new Map())
   if(db.get(symbol).has(day))throw Error()
   db.get(symbol).set(day,{day,close,volume,turnover:value/1e10,flow:(buy-sell)/1e10,change:100*(close/prev-1),Voluntary:true})
   days.add(day)
  }
  const latest=[...days].sort().at(-1)
  uploaded=[...db].filter(([,d])=>d.has(latest)).map(([s,d])=>analyze(s,[...d.values()].sort((a,b)=>a.day.localeCompare(b.day))))
  if(!uploaded.length)throw Error()
  scope='file';industry='';activeRules.clear();panel()
 }).catch(()=>alert('ستون‌ها، تاریخ، عددها و ردیف‌های تکراری را بررسی کنید.'))
}
function movement(rows){
 const events=[]
 for(const t of rows){
  const a=t.series
  if(a.length<2)continue
  const old=study(a.slice(0,-1))
  for(const msg of t.alerts)if(!old.alerts.includes(msg))events.push([t.symbol,msg,t.day])
 }
 return events
}
function ping(){
 if(!items.length||source!=='public'||ui('days').value!==dates[0])return
 const key='lastRadarDay'
 const prior=localStorage[key]
 if(prior&&dates[0]>prior){
  const changes=movement(items.map(x=>analyze(x.symbol,x.history)))
  ui('pulse').textContent=changes.length?`${changes.length} تغییر هشدار · ${changes.slice(0,3).map(x=>x[0]+' '+x[1]).join('، ')} · جزئیات در هشدارها`:''
 }
 localStorage[key]=dates[0]
}

