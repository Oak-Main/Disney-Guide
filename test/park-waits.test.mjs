import test from 'node:test'
import assert from 'node:assert/strict'
import { onRequestGet } from '../functions/api/park-waits.js'
const read = (query, site='ridereadyguide') => onRequestGet({request:new Request('https://'+site+'.com/api/park-waits?'+query)})
test('park views only accept the correct operator and a single known park', async t => {
  const mock = t.mock.method(globalThis, 'fetch', async () => { throw new Error('unexpected') })
  for (const q of ['park=66','park=6&raw=1','park=06','park=5&park=6','park=999','']) {
    assert.equal((await read(q)).status,404)
  }
  assert.equal(mock.mock.callCount(),0)
})
test('the same-site view strips extra fields, limits rows, and fails closed on expiry', async t => {
  const now = new Date().toISOString()
  const ride = {is_open:true,name:'A',last_updated:now,wait_time:0,extra:'private'}
  const feed = {api:'queue-times',fetchedAt:now,ttlSeconds:480,stale:false,data:{
    raw:'private',rides:[{...ride,last_updated:'bad'},...Array(15).fill(ride),{...ride,name:'Last',wait_time:120}]}}
  t.mock.method(globalThis, 'fetch', async url => {
    assert.match(url,/^https:\/\/ingest\.oakandmain\.dev\/data\/queue-times\/parks\/(5|334|32)\/queue_times\.json$/)
    return Response.json(feed)
  })
  for (const [site,id] of [['ridereadyguide',5],['hollywoodrideguide',334],['coasterready',32]]) {
    const res = await read('park='+id,site)
    const body = await res.json()
    assert.equal(res.status,200)
    assert.equal(body.data.rides.length,10)
    assert.equal(body.data.rides[0].wait_time,120)
    assert.equal(body.data.rides[1].wait_time,0)
    assert.ok(!JSON.stringify(body).includes('private'))
  }
  feed.fetchedAt = new Date(Date.now()-480000).toISOString()
  assert.equal((await (await read('park=5')).json()).data.rides.length,0)
  feed.data = null
  assert.equal((await read('park=5')).status,503)
})

test('use the Workers manual redirect mode and never follow an upstream redirect', async t => {
  const mock = t.mock.method(globalThis, 'fetch', async () => Response.redirect('https://example.test/'))
  const res = await read('park=6')
  assert.equal(res.status,503)
  assert.equal(mock.mock.callCount(),1)
  assert.equal(mock.mock.calls[0].arguments[1].redirect,'manual')
})
