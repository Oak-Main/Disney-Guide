// Live park data for the park-guide network (ridereadyguide.com = Disney,
// hollywoodrideguide.com = Universal, coasterready.com = coasters).
// Reads pre-warmed data from the TrueAPI ingest worker (ingest.oakandmain.dev)
// — no visitor page-load ever triggers an upstream API call (Phase 1 invariant).
//
// Public, cache-only views from TrueAPI. Forecasts and waits fail independently.
(function () {
  'use strict'

  var INGEST = 'https://ingest.oakandmain.dev/data'

  // Queue-Times park IDs from the ingest's QUEUE_TIMES_PARK_IDS allowlist.
  // ID ↔ name pairs verified against the ingest's warmed parks.json (the
  // authoritative list) 2026-10-07 — 334 is Epic Universe and 66 is Universal
  // Studios Hollywood, not the other way round.
  var PARKS = {
    // Disney operator (ridereadyguide.com)
    5:  { name: 'EPCOT', weather: { latitude: 28.39, longitude: -81.35 } },
    6:  { name: 'Magic Kingdom', weather: { latitude: 28.39, longitude: -81.35 } },
    7:  { name: "Disney's Hollywood Studios", weather: { latitude: 28.39, longitude: -81.35 } },
    8:  { name: "Disney's Animal Kingdom", weather: { latitude: 28.39, longitude: -81.35 } },
    16: { name: 'Disneyland Park', weather: { latitude: 33.81, longitude: -117.92 } },
    17: { name: 'Disney California Adventure', weather: { latitude: 33.81, longitude: -117.92 } },

    // Universal operator (hollywoodrideguide.com)
    65: { name: 'Universal Studios Florida', weather: { latitude: 28.39, longitude: -81.35 } },
    64: { name: 'Islands of Adventure', weather: { latitude: 28.39, longitude: -81.35 } },
    334: { name: 'Epic Universe', weather: { latitude: 28.39, longitude: -81.35 } },
    66: { name: 'Universal Studios Hollywood', weather: { latitude: 34.1, longitude: -118.33 } },

    // CoasterReady operator (coasterready.com)
    34: { name: 'Six Flags Over Texas', weather: { latitude: 32.75, longitude: -97.08 } },
    32: { name: 'Six Flags Magic Mountain', weather: { latitude: 34.42, longitude: -118.54 } },
    38: { name: 'Six Flags Great America', weather: { latitude: 42.37, longitude: -87.94 } },
    37: { name: 'Six Flags Great Adventure', weather: { latitude: 40.09, longitude: -74.34 } },
    61: { name: "Knott's Berry Farm", weather: { latitude: 33.87, longitude: -118.0 } },
    279: { name: 'LEGOLAND California', weather: { latitude: 33.16, longitude: -117.35 } },
    280: { name: 'LEGOLAND Florida', weather: { latitude: 27.99, longitude: -81.69 } },
    21: { name: 'SeaWorld Orlando', weather: { latitude: 28.39, longitude: -81.35 } },
    20: { name: 'SeaWorld San Diego', weather: { latitude: 32.76, longitude: -117.23 } },
    22: { name: 'SeaWorld San Antonio', weather: { latitude: 29.45, longitude: -98.51 } },
  }

  // Site park slug → Queue-Times ID. Slugs match data/<operator>/parks/.
  var SLUG_TO_QT_ID = {
    // Disney (ridereadyguide.com)
    epcot: 5,
    'magic-kingdom': 6,
    'hollywood-studios': 7,
    'animal-kingdom': 8,
    'disneyland-park': 16,
    'california-adventure': 17,
    // Universal (hollywoodrideguide.com)
    'universal-studios-florida': 65,
    'islands-of-adventure': 64,
    'epic-universe': 334,
    'universal-studios-hollywood': 66,
    // CoasterReady (coasterready.com)
    'six-flags-over-texas': 34,
    'magic-mountain': 32,
    'great-america': 38,
    'great-adventure': 37,
    'knotts-berry-farm': 61,
    'legoland-california': 279,
    'legoland-florida': 280,
    'seaworld-orlando': 21,
    'seaworld-san-diego': 20,
    'seaworld-san-antonio': 22,
  }

  var credit = '<a href="https://queue-times.com/">Powered by Queue-Times.com</a>'
  function fresh(feed, limit) {
    var age = Date.now() - Date.parse(feed.fetchedAt)
    return feed.stale === false && age >= 0 && Number.isFinite(feed.ttlSeconds)
      && age < Math.min(limit, feed.ttlSeconds) * 1000
  }

  function fetchJson(url) {
    return fetch(url, { headers: { Accept: 'application/json' } })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status)
        return r.json()
      })
      .then(function (envelope) {
        return envelope && typeof envelope === 'object' && 'data' in envelope
          ? envelope
          : { data: envelope }
      })
  }

  function sourceNote(feed) {
    var fetched = Date.parse(feed.fetchedAt)
    var expired = Number.isFinite(fetched) && Number.isFinite(feed.ttlSeconds)
      && feed.ttlSeconds > 0 && Date.now() - fetched >= feed.ttlSeconds * 1000
    var note = feed.stale === true || expired ? 'Stale cached data' : 'Cached source data'
    if (Number.isFinite(fetched)) note += ' · retrieved ' + new Date(fetched).toISOString().slice(0, 16).replace('T', ' ') + ' UTC'
    if (typeof feed.stale !== 'boolean' || !Number.isFinite(fetched)) note += ' · Freshness unknown'
    return note
  }

  function validNumber(value) {
    return typeof value === 'number' && Number.isFinite(value)
  }

  function allRides(data) {
    if (!data) return []
    var out = []
    var seen = Object.create(null)
    function add(ride) {
      if (!ride) return
      if (ride.id != null) {
        var key = String(ride.id)
        if (seen[key]) return
        seen[key] = true
      }
      out.push(ride)
    }
    var lands = data.lands || []
    for (var i = 0; i < lands.length; i++) {
      var rides = (lands[i] && lands[i].rides) || []
      for (var j = 0; j < rides.length; j++) add(rides[j])
    }
    var flat = Array.isArray(data.rides) ? data.rides : []
    for (var k = 0; k < flat.length; k++) add(flat[k])
    return out
  }

  function formatWait(minutes) {
    if (!validNumber(minutes) || minutes < 0) return 'Wait unavailable'
    if (minutes === 0) return '0m · Walk-on'
    if (minutes >= 60) return Math.floor(minutes / 60) + 'h ' + (minutes % 60) + 'm'
    return minutes + 'm'
  }

  function waitBand(minutes) {
    if (!validNumber(minutes) || minutes < 0) return 'unknown'
    if (minutes <= 20) return 'low'
    if (minutes <= 45) return 'medium'
    return 'high'
  }

  function escapeHtml(s) {
    if (!s) return ''
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  }

  function sectionSlot(container, className) {
    var slot = container.querySelector('.' + className)
    if (!slot) {
      slot = document.createElement('div')
      slot.className = className
      container.appendChild(slot)
    }
    return slot
  }

  function waitSlot(container) {
    var placeholder = container.querySelector('.live-wait-placeholder')
    if (placeholder) placeholder.remove()
    return sectionSlot(container, 'live-wait-slot')
  }

  function weatherSlot(container) {
    return sectionSlot(container, 'live-weather-slot')
  }

  function renderWaitTimes(container, parkId) {
    var park = PARKS[parkId]
    var slot = waitSlot(container)
    var official = parkId === 334 || (parkId >= 64 && parkId <= 66)
      ? '<a href="' + (parkId === 66 ? 'https://www.universalstudioshollywood.com/' : 'https://www.universalorlando.com/') + '">Check Universal for park updates</a>'
      : 'Check the official park app before heading to a ride.'
    function unavailable(feed) {
      slot.innerHTML = '<p class="live-wait-closed">Wait times unavailable. ' + official + '</p>'
        + '<p class="live-wait-meta">' + credit + (feed ? ' · ' + escapeHtml(sourceNote(feed)) : '') + '</p>'
      container.setAttribute('data-live-status', 'unavailable')
    }
    fetchJson(INGEST + '/queue-times/parks/' + parkId + '/queue_times.json')
      .then(function (feed) {
        function display() {
          var now = Date.now()
          if (!fresh(feed, 480)) return unavailable(feed)
          var rides = allRides(feed.data).filter(function (r) {
            var age = now - Date.parse(r.last_updated)
            return age >= 0 && age < 600000
          })
          var open = rides.filter(function (r) { return r.is_open === true })
          if (!open.length) {
            if (!rides.length || !rides.every(function (r) { return r.is_open === false })) return unavailable(feed)
            slot.innerHTML = '<p class="live-wait-closed">No operating attractions reported by this feed. ' + official + '</p>'
              + '<p class="live-wait-meta">' + credit + ' · ' + escapeHtml(sourceNote(feed)) + '</p>'
            container.setAttribute('data-live-status', 'empty')
            return
          }
          open.sort(function (a, b) {
            return (validNumber(b.wait_time) ? b.wait_time : -1) - (validNumber(a.wait_time) ? a.wait_time : -1)
          })
          var html = '<div class="live-wait-grid" role="region" aria-label="Current wait times for ' + escapeHtml(park.name) + '">'
          html += '<h3 class="live-wait-header">' + escapeHtml(park.name) + ' — Current Waits</h3>'
          html += '<p class="live-wait-meta">' + credit + ' · ' + escapeHtml(sourceNote(feed)) + '</p>'
          html += '<ul class="live-wait-list">'
          open.slice(0,10).forEach(function (ride) {
            html += '<li class="live-wait-item"><span class="ride-name">' + escapeHtml(ride.name) + '</span>'
              + '<span class="wait-time wait-' + waitBand(ride.wait_time) + '">' + formatWait(ride.wait_time) + '</span></li>'
          })
          var label = feed.data.operating > open.length ? open.length + ' reported waits shown' : open.length + ' attractions operating'
          slot.innerHTML = html + '</ul><p class="live-wait-footer">' + label + '</p></div>'
          container.setAttribute('data-live-status', 'loaded')
        }
        display()
        if (window.setTimeout) {
          var deadline = Date.parse(feed.fetchedAt) + Math.min(480, feed.ttlSeconds) * 1000
          var timers = new Set([deadline])
          allRides(feed.data).forEach(function (r) {
            var t = Date.parse(r.last_updated) + 600000
            if (t < deadline && t > Date.now()) timers.add(t)
          })
          timers.forEach(function (t) { if (t > Date.now()) window.setTimeout(display, t - Date.now() + 10) })
          document.addEventListener('visibilitychange', display)
          window.addEventListener('pageshow', display)
        }
      }).catch(function () { unavailable() })
  }

  function renderWeather(container, park) {
    var slot = weatherSlot(container)
    var point = park.weather.latitude + ',' + park.weather.longitude
    var link = '<a href="https://forecast.weather.gov/MapClick.php?lat=' + park.weather.latitude + '&amp;lon=' + park.weather.longitude + '">National Weather Service forecast</a>'
    function unavailable() {
      slot.innerHTML = '<p class="live-wait-closed">Weather unavailable. ' + link + '</p>'
      container.setAttribute('data-weather-status', 'error')
    }
    fetchJson(INGEST + '/park-weather/' + point).then(function (feed) {
      function display() {
        if (!fresh(feed, 3600) || !Array.isArray(feed.data?.periods)) return unavailable()
        var period = feed.data.periods.find(function (p) { return Date.parse(p.startTime) <= Date.now() && Date.now() < Date.parse(p.endTime) })
        if (!period || !period.shortForecast) return unavailable()
        var temp = validNumber(period.temperature) && /^[FC]$/.test(period.temperatureUnit)
          ? period.temperature + '°' + period.temperatureUnit : 'Temperature unavailable'
        slot.innerHTML = '<div class="live-weather" role="region" aria-label="Park weather forecast"><span class="weather-desc">'
          + escapeHtml(period.shortForecast) + '</span><span class="weather-range">' + temp + '</span></div>'
          + '<p class="live-wait-meta">' + link + ' · through ' + escapeHtml(period.endTime.slice(11,16)) + ' park time · ' + escapeHtml(sourceNote(feed)) + '</p>'
        container.setAttribute('data-weather-status', 'loaded')
        if (window.setTimeout) window.setTimeout(display, Math.max(100, Math.min(Date.parse(period.endTime), Date.parse(feed.fetchedAt) + 1000 * Math.min(3600,feed.ttlSeconds)) - Date.now() + 10))
      }
      display()
    }).catch(unavailable)
  }

  // Progressive enhancement: scan for data-live-wait / data-live-weather
  // targets. Accepts a Queue-Times park ID (integer) or a park slug. A target
  // with no mapping clears its placeholder (no fetch, no stuck "Loading…").
  function init() {
    var waitTargets = document.querySelectorAll('[data-live-wait]')
    for (var i = 0; i < waitTargets.length; i++) {
      var el = waitTargets[i]
      // Reserve the wait section before either request resolves, keeping weather below it.
      sectionSlot(el, 'live-wait-slot')
      var raw = el.getAttribute('data-live-wait')
      var parkId = parseInt(raw, 10) || SLUG_TO_QT_ID[raw] || 0
      if (parkId && PARKS[parkId]) renderWaitTimes(el, parkId)
      else {
        waitSlot(el).innerHTML = '<p class="live-wait-closed">Wait times unavailable for this park.</p>'
        el.setAttribute('data-live-status', 'unsupported')
      }
    }

    var weatherTargets = document.querySelectorAll('[data-live-weather]')
    for (var j = 0; j < weatherTargets.length; j++) {
      var el2 = weatherTargets[j]
      var raw2 = el2.getAttribute('data-live-weather')
      var parkId2 = parseInt(raw2, 10) || SLUG_TO_QT_ID[raw2] || 0
      var weatherPark = PARKS[parkId2]
      if (weatherPark) renderWeather(el2, weatherPark)
      else {
        weatherSlot(el2).innerHTML = '<p class="live-wait-closed">Weather unavailable for this park.</p>'
        el2.setAttribute('data-weather-status', 'unsupported')
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init)
  } else {
    init()
  }
})()
