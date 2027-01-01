// GitHub Pages client. No server writes and no network access outside this site.
const archiveJSON=fetch('./archive.json').then(r=>r.json())
let historicalFile
async function historyFile(){
 if(!historicalFile)historicalFile=fetch('./history.gz').then(async r=>{
  const stream=r.body.pipeThrough(new DecompressionStream('gzip'))
  return new Response(stream).json()
 })
 return historicalFile
}
async function pagesApi(url,body){
 const u=new URL(url,location.href),q=u.searchParams,path=u.pathname
 const a=await archiveJSON
 const tracked=new Set(JSON.parse(localStorage.bourseTracked||'[]'))
 if(path==='/job')return {}
 if(path==='/symbols')return {names:a.names,tracked:[...tracked]}
 if(path==='/profile'){
  const request=body?JSON.parse(body):{}
  let symbol=(request.symbol||q.get('symbol')||'').replace(/[\s\u200cـ]/g,'').replaceAll('ي','ی').replaceAll('ك','ک')
  symbol=a.names.find(n=>n.replace(/[\s\u200cـ]/g,'').replaceAll('ي','ی').replaceAll('ك','ک')===symbol)||symbol
  if(!a.names.includes(symbol))throw Error('این نماد در آرشیو عمومی موجود نیست. از فهرست پیشنهادی انتخاب کنید.')
  if(request.stage==='track')tracked.add(symbol)
  if(request.stage==='untrack')tracked.delete(symbol)
  if(body)localStorage.bourseTracked=JSON.stringify([...tracked])
  return {symbol,history:a.market[symbol]||[],bank:a.banks[symbol]||[],income:a.income[symbol],sales:a.sales[symbol]||[],tracked:tracked.has(symbol),status:'ok'}
 }
 if(path==='/history'||path==='/test'){
  const {meta,series}=await historyFile()
  if(path==='/test')return simulate(meta,series,Object.fromEntries(q))
  const day=q.get('day')||meta.days.at(-1)
  const rows=Object.entries(series).filter(([,s])=>s[day]).map(([symbol,s])=>({...s[day],symbol,day}))
  const history=Object.entries(series[q.get('symbol')]||{}).filter(([d])=>d<=day).slice(-60).map(([day,row])=>({...row,day}))
  return {meta,day,rows,history}
 }
 if(['market','sales','banks','coverage','income'].includes(path.slice(1)))return a[path.slice(1)]
 throw Error('دریافت آنلاین در نسخه آرشیوی فعال نیست.')
}
function simulate(meta,series,params){
 const {days}=meta,first=days.indexOf(params.start),last=days.indexOf(params.end)
 const hold=Number(params.hold),cost=Number(params.cost),threshold=Number(params.threshold)
 if(first<0||last<first||![1,5,10,20,60].includes(hold)||cost<0||cost>10)throw Error('بازه و پارامترها را بررسی کنید.')
 const skipped={busy:0,tail:0,noEntry:0,open:0},trades=[]
 let free=first,equity=1,reference=1,peak=1,drawdown=0
 const mean=a=>a.reduce((s,v)=>s+v,0)/a.length
 for(let i=first;i<=last;i++){
  const day=days[i]
  let symbol,score=-1
  for(const name of meta.names){
   const x=series[name][day]
   if(params.symbol&&name!==params.symbol||!x||x.score==null||x.score<=score)continue
   const eligible={score:x.score>=threshold,entry:x.flow>0,divergence:x.flow>0&&x.change<0,volume:x.relative>=2&&x.flow>0}
   if(eligible[params.mode]){symbol=name;score=x.score}
  }
  if(!symbol)continue
  if(i<free){skipped.busy++;continue}
  if(i+1+hold>last){skipped.tail++;continue}
  const entry=days[i+1],rows=series[symbol]
  if(!rows[entry]){skipped.noEntry++;continue}
  let j=i+1+hold
  while(j<=last&&!rows[days[j]])j++
  if(j>last){skipped.open++;break}
  free=j
  const exit=days[j],buy=rows[entry].adj,sell=rows[exit].adj,gross=100*(sell/buy-1),net=gross-cost
  const peers=Object.values(series).filter(r=>r[entry]&&r[exit]).map(r=>100*(r[exit].adj/r[entry].adj-1))
  const benchmark=mean(peers)-cost
  equity*=1+net/100
  reference*=1+benchmark/100
  peak=Math.max(peak,equity)
  drawdown=Math.min(drawdown,100*(equity/peak-1))
  trades.push({symbol,day,entry,exit,score,buy,sell,delay:j-i-1-hold,gross,net,benchmark,peers:peers.length,equity:equity*100,reference:reference*100})
 }
 const sorted=trades.map(t=>t.net).sort((a,b)=>a-b),n=sorted.length
 return {trades,skipped,drawdown,total:100*(equity-1),baseline:100*(reference-1),
  win:n?100*sorted.filter(v=>v>0).length/n:null,average:n?mean(sorted):null,median:n?(sorted[Math.floor(n/2)]+sorted[Math.floor((n-1)/2)])/2:null}
}
