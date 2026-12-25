import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const endpoint = 'https://api.open-meteo.com/v1/forecast?latitude=12.465932&longitude=79.0691386&hourly=precipitation_probability,wind_gusts_10m,temperature_2m&forecast_days=2&timeformat=unixtime&timezone=Asia%2FKolkata'
const clock = t => new Date((t+19800)*1000).toISOString().slice(11,16)

export function evaluate(hourly, now, last = {}) {
  const indices = hourly.time.flatMap((t,i) => t > now && t <= now+7200 ? [i] : [])
  if (indices.length !== 2) throw Error('Missing or stale forecast')
  const lines = [], next = {...last}
  for (const [field,limit,label,unit] of [
    ['precipitation_probability',70,'மழை வாய்ப்பு','%'],
    ['wind_gusts_10m',40,'காற்று வீச்சு',' km/h'],
    ['temperature_2m',40,'வெப்பநிலை','°C']
  ]) {
    const values = indices.map(i => hourly[field]?.[i])
    if (!values.every(Number.isFinite)) throw Error('Incomplete forecast')
    const peak = Math.max(...values)
    if (peak < limit || now - (last[field] ?? -Infinity) < 7200) continue
    const at = hourly.time[indices[values.indexOf(peak)]]
    lines.push(label+' '+peak+unit+' · '+clock(at)+' IST')
    next[field] = now
  }
  return {lines,next}
}

async function main() {
  const topic = process.env.NTFY_TOPIC
  if (!topic) return console.log('Skipped. Configure NTFY_TOPIC first.')
  if (!/^[a-zA-Z0-9_-]{32,64}$/.test(topic)) throw Error('Use a random 32–64 character topic')
  const test = process.env.TEST_ONLY === 'true'
  let message = 'RainGuard test · Android அறிவிப்பு சோதனை'
  let next
  if (!test) {
    const r = await fetch(endpoint,{signal:AbortSignal.timeout(15000)})
    if (!r.ok) throw Error('Forecast request failed')
    const data = await r.json()
    let last = {}
    try { last = JSON.parse(readFileSync('alert-state.json','utf8')) }
    catch (e) { if (e.code !== 'ENOENT') throw e }
    const result = evaluate(data.hourly,Math.floor(Date.now()/1000),last)
    if (!result.lines.length) return console.log('No new threshold crossing to send')
    next = result.next
    message = ['கொல்லக்கொட்டை · அடுத்த 2 மணி நேரம்', ...result.lines, 'Open-Meteo forecast'].join('\n')
  }
  const response = await fetch('https://ntfy.sh/', {
    method:'POST', redirect:'error', signal:AbortSignal.timeout(15000),
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({topic,title:'RainGuard | Kollakottai',message,tags:['umbrella']})
  }).catch(()=>{ throw Error('Notification connection failed') })
  if (!response.ok) throw Error('Delivery failed with status '+response.status)
  if (!test) {
    writeFileSync('alert-state.json',JSON.stringify(next))
    if (process.env.GITHUB_OUTPUT) writeFileSync(process.env.GITHUB_OUTPUT,'sent=true\n',{flag:'a'})
  }
  console.log('Accepted by ntfy')
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
