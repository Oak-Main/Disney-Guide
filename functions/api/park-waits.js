// Only permit the parks this guide displays. No user-provided upstream URLs,
// raw responses or requests to the provider. TrueAPI owns all acquisition.
const bySite = {
  ridereadyguide: [5,6,7,8,16,17],
  hollywoodrideguide: [64,65,66,334],
  coasterready: [20,21,22,32,34,37,38,61,279,280],
}
function response (body, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } })
}
export async function onRequestGet ({ request }) {
  const url = new URL(request.url)
  const site = Object.keys(bySite).find(s => [s+'.com', 'www.'+s+'.com', s+'.pages.dev'].includes(url.hostname) ||
    url.hostname.endsWith('.'+s+'.pages.dev'))
  const id = Number(url.searchParams.get('park'))
  if (!site || !bySite[site].includes(id) || url.search !== '?park='+id) return response({error:'unsupported_park'}, 404)
  const unavailable = () => response({error:'waits_unavailable'}, 503)
  try {
    const r = await fetch('https://ingest.oakandmain.dev/data/queue-times/parks/'+id+'/queue_times.json',
      {redirect:'manual', signal:AbortSignal.timeout(7000)})
    if (!r.ok) return unavailable()
    const {api,data,fetchedAt,ttlSeconds,stale} = await r.json()
    if (api !== 'queue-times' || !Array.isArray(data?.rides) || typeof fetchedAt !== 'string' ||
        !Number.isFinite(ttlSeconds) || ttlSeconds <= 0) return unavailable()
    const now = Date.now(), age = now - Date.parse(fetchedAt)
    const valid = stale === false && age >= 0 && age < Math.min(480,ttlSeconds)*1000
    const rides = []
    if (valid) for (const row of data.rides) {
      const elapsed = now - Date.parse(row?.last_updated)
      if (!(elapsed >= 0 && elapsed < 600000) || typeof row.last_updated !== 'string' ||
          typeof row.name !== 'string' || !row.name.trim() || row.is_open !== true) continue
      rides.push({name:row.name, is_open:true, last_updated:row.last_updated,
        wait_time:Number.isFinite(row.wait_time) && row.wait_time >= 0 ? row.wait_time : null})
    }
    rides.sort((a,b) => (b.wait_time ?? -1) - (a.wait_time ?? -1))
    return response({fetchedAt,ttlSeconds,stale:!valid,data:{
      rides:rides.slice(0,10),operating:valid && Number.isSafeInteger(data.operating) ? data.operating : rides.length,
      credit:'Powered by Queue-Times.com',href:'https://queue-times.com/'
    }})
  } catch { return unavailable() }
}
