/* =========================================================================
   Career Ladder — the height career with a credit counter.

   The rungs come from the dataset's own asserted minimums (payload built at
   build time); the riding history is the reader's, in localStorage on this
   device, in the same spirit as the food tracker and the rider profiles.
   Saved riders are shared with RiderProfiles when that engine is present,
   so a family enters a child once and every tool agrees.

   Honesty rules carried over from the rest of the site: a coaster without
   an asserted minimum never appears on a rung (it is counted, not guessed),
   projections are banded ranges, and a retired coaster stays creditable —
   riding history does not expire when a ride does.
   ========================================================================= */

var CareerLadder = (function () {
  'use strict'

  function knownHeight (value) { return typeof value === 'number' && Number.isFinite(value) && value >= 0 }
  function currentRide (ride) { return (ride.s || 'open') === 'open' }

  /* ---------- pure core (unit-tested) ---------- */

  /** Rungs ascending from the asserted minimums; one rung per distinct height. */
  function rungsFor (coasters) {
    var byHeight = {}
    var unverified = []
    var historical = []
    for (var i = 0; i < coasters.length; i++) {
      var c = coasters[i]
      if (!currentRide(c)) { historical.push(c); continue }
      if (!knownHeight(c.h)) { unverified.push(c); continue }
      (byHeight[c.h] = byHeight[c.h] || []).push(c)
    }
    var rungs = Object.keys(byHeight)
      .map(Number)
      .sort(function (a, b) { return a - b })
      .map(function (h) { return { h: h, items: byHeight[h] } })
    return { rungs: rungs, unverified: unverified, historical: historical }
  }

  function statusFor (heightIn, rule, confirmations) {
    var structured = rule !== null && typeof rule === 'object'
    var ride = structured ? rule : { h: rule }
    var reqIn = ride.h
    confirmations = confirmations || {}
    if (!currentRide(ride)) return 'closed'
    if (!knownHeight(reqIn) || !knownHeight(heightIn)) return 'unknown'
    if (knownHeight(ride.max) && heightIn > ride.max) return 'over'
    if (heightIn < reqIn) return reqIn - heightIn <= 2 ? 'near' : 'later'
    if (knownHeight(ride.accompaniedBelow) && heightIn < ride.accompaniedBelow && !confirmations.accompanied) return 'companion'
    if (!structured) return 'now'
    var known = ride.restrictionsKnown !== false && Array.isArray(ride.restrictions) && ride.restrictions.every(function (restriction) { return typeof restriction === 'string' && restriction.trim() })
    if (known && (!ride.restrictions.length || confirmations.restrictionsConfirmed)) return 'now'
    return ride.heightRuleCheck ? 'review' : 'meets'
  }

  /** Summary counts for one height against every coaster. */
  function summaryFor (heightIn, coasters) {
    var now = 0, near = 0, later = 0, unverified = 0, checking = 0, over = 0, current = 0
    for (var i = 0; i < coasters.length; i++) {
      var c = coasters[i]
      if (!currentRide(c)) continue
      current++
      var s = statusFor(heightIn, c)
      if (s === 'unknown') unverified++
      else if (s === 'now' || s === 'meets') now++
      else if (s === 'near') near++
      else if (s === 'later') later++
      else if (s === 'over') over++
      else checking++
    }
    return { now: now, near: near, later: later, unverified: unverified, checking: checking, over: over, current: current, total: coasters.length }
  }

  /* ---------- credits (localStorage, this device only) ---------- */

  var KEY = 'career-credits'
  var memoryCredits = { ids: [] }
  var sessionOnly = false
  function readCredits () {
    if (sessionOnly) return memoryCredits
    try {
      var doc = JSON.parse(localStorage.getItem(KEY))
      if (doc && Array.isArray(doc.ids)) memoryCredits = doc
      return memoryCredits
    } catch (e) { sessionOnly = true; return memoryCredits }
  }
  function writeCredits (doc) {
    memoryCredits = doc
    if (sessionOnly) return
    try { localStorage.setItem(KEY, JSON.stringify(doc)) } catch (e) { sessionOnly = true }
  }
  var credits = {
    has: function (id) { return readCredits().ids.indexOf(id) >= 0 },
    toggle: function (id, on) {
      var doc = readCredits()
      var at = doc.ids.indexOf(id)
      if (on && at < 0) doc.ids.push(id)
      if (!on && at >= 0) doc.ids.splice(at, 1)
      writeCredits(doc)
    },
    count: function (coasters) {
      var doc = readCredits()
      var known = new Set()
      var n = 0
      for (var i = 0; i < coasters.length; i++) known.add(coasters[i].id)
      for (var j = 0; j < doc.ids.length; j++) if (known.has(doc.ids[j])) n++
      return n
    },
  }

  /* ---------- rendering ---------- */

  function payloadFromDOM () {
    var el = document.getElementById('career-data')
    if (!el) return null
    try {
      var p = JSON.parse(el.textContent)
      return Array.isArray(p.coasters) ? p : null
    } catch (e) { return null }
  }

  function riderOptions (riders) {
    return riders.slice().sort(function (a, b) { return b.heightIn - a.heightIn })
  }

  function element (tag, className, ...children) {
    var node = document.createElement(tag)
    if (className) node.className = className
    node.append(...children)
    return node
  }

  function buildLinks () {
    var template = document.querySelector('template[data-career-links]')
    var sources = new Map()
    var manage = null
    if (template) {
      manage = template.content.querySelector('[data-career-manage]')
      template.content.querySelectorAll('[data-career-source]').forEach(function (link) {
        sources.set(link.getAttribute('data-career-source'), link)
      })
    }
    return { manage: manage, sources: sources }
  }

  function riderLink (links, label) {
    var link = links.manage ? links.manage.cloneNode(false) : element('span')
    link.textContent = label
    return link
  }

  function creditRow (ride, note) {
    var box = element('input')
    box.type = 'checkbox'
    box.setAttribute('data-credit', ride.id)
    box.checked = credits.has(ride.id)
    var label = element('label', 'career-credit', box, ' ',
      element('span', 'career-credit__name', ride.n), element('span', 'career-credit__park', ride.p))
    if (!currentRide(ride)) label.append(' ', element('span', 'pill pill--closed', 'Not currently operating'))
    if (note) label.append(note)
    return label
  }

  function creditList (items) {
    return element('ul', '', ...items.map(function (ride) { return element('li', '', creditRow(ride)) }))
  }

  function appendCreditCorrections (board, payload, links) {
    var corrections = Array.isArray(payload.creditCorrections) ? payload.creditCorrections : []
    var saved = corrections.filter(function (correction) { return credits.has(correction.id) })
    if (!saved.length) return
    var list = element('ul')
    saved.forEach(function (correction) {
      var item = element('li', '', element('strong', '', correction.name), ' — ', correction.note)
      var source = links.sources.get(correction.id)
      if (source) item.append(' ', source.cloneNode(true), '.')
      list.append(item)
    })
    board.append(element('details', 'career-unverified',
      element('summary', '', 'Saved credits with corrected attribution'), list))
  }

  function appendStorageNote (board) {
    if (sessionOnly) board.append(element('p', 'rider-note',
      'Browser storage is unavailable. Credit changes last for this page session and may be lost on reload or when opening another page.'))
  }

  function rideNote (heightIn, ride) {
    var state = statusFor(heightIn, ride)
    if (state === 'over') return ' · exceeds ' + ride.max + ' in maximum'
    if (state === 'companion') {
      if (ride.companionType === 'adult') return ' · adult required from ' + ride.h + ' to under ' + ride.accompaniedBelow + ' inches'
      return ' · supervising companion required below ' + ride.accompaniedBelow + ' in'
    }
    if (state === 'review') return ' · check height and companion rules: ' + (ride.note || 'companion rule not verified')
    if (state === 'meets' && ride.restrictionsKnown !== false && Array.isArray(ride.restrictions) && ride.restrictions.length) {
      return ' · other rider rules: ' + ride.restrictions.join('; ')
    }
    return ''
  }

  function riderMarker (label) {
    var line = element('span', 'ruler__marker-line')
    line.setAttribute('aria-hidden', 'true')
    return element('li', 'ruler__marker', line, element('span', 'ruler__marker-label', label))
  }

  function renderLadder (mount, payload, chosen, links) {
    var board = document.createDocumentFragment()
    var name = chosen.name || 'This rider'
    if (chosen.measurementNeedsConfirmation || !knownHeight(chosen.heightIn) || chosen.heightIn < 24 || chosen.heightIn > 84) {
      board.append(element('div', 'career-summary',
        element('p', '', name, ': confirm a current measurement in inches before height screening. Saved credits are preserved.'),
        riderLink(links, 'Confirm measurement in My Riders')), creditList(payload.coasters))
      appendCreditCorrections(board, payload, links)
      appendStorageNote(board)
      mount.replaceChildren(board)
      return
    }
    var heightIn = chosen.heightIn
    var ladder = rungsFor(payload.coasters)
    var summary = summaryFor(heightIn, payload.coasters)
    var ridden = credits.count(payload.coasters)
    var math = window.RiderProfiles && window.RiderProfiles.math
    var band = math && chosen.birthday ? math.growthBand(math.ageAt(chosen.birthday)) : null

    var summaryText = element('p', '', name, ' at ', element('strong', '', heightIn + ' in'), ' meets ',
      element('strong', '', String(summary.now)), ' recorded height rules among ' + summary.current + ' current coaster records covered by this guide')
    if (summary.near) summaryText.append(', with ', element('strong', '', String(summary.near)), ' within two inches')
    if (summary.checking + summary.unverified) summaryText.append('; ' + (summary.checking + summary.unverified) + ' need height or companion rules checked')
    if (summary.over) summaryText.append('; ' + summary.over + ' exceed a maximum height')
    summaryText.append('. Attraction staff make the final eligibility determination. Credits: ',
      element('strong', '', String(ridden)), ' of ' + summary.total + ' documented coasters ridden, including historical rides.')
    board.append(element('div', 'career-summary', summaryText))
    appendStorageNote(board)

    var rungs = element('ol', 'ruler__rungs')
    var ruler = element('div', 'rider-ruler career-ruler', rungs)
    ruler.setAttribute('role', 'group')
    ruler.setAttribute('aria-label', 'Height ladder from ' + ladder.rungs.map(function (r) { return r.h + ' inches' }).join(', ') + '.')
    board.append(ruler)

    var floorRider = false
    for (var i = ladder.rungs.length - 1; i >= 0; i--) {
      var rung = ladder.rungs[i]
      var state = heightIn >= rung.h ? 'cleared' : 'ahead'
      var when = ''
      if (state === 'ahead' && math && band) {
        var p = math.projectToHeight(rung.h, heightIn, band, chosen.measuredOn)
        when = p.soonest ? (p.soonest === p.latest ? '~' + p.soonest : '~' + p.soonest + ' – ' + p.latest) : 'years away'
      }
      var tick = element('span', 'ruler__tick')
      tick.setAttribute('aria-hidden', 'true')
      var label = element('span', 'ruler__label', element('strong', '', rung.h + ' in'),
        ' · ' + rung.items.length + ' coaster' + (rung.items.length === 1 ? '' : 's'))
      var stateLabel = element('span', 'ruler__state ruler__state--' + state, state === 'cleared' ? 'Minimum met' : when || 'Not yet')
      rungs.append(element('li', 'ruler__rung ruler__rung--' + state, tick, label, stateLabel))

      var floor = i === 0 ? -Infinity : ladder.rungs[i - 1].h
      if (!floorRider && heightIn < rung.h && heightIn >= floor) {
        floorRider = true
        rungs.append(riderMarker(name + ' — ' + heightIn + ' in' + (chosen.measuredOn ? ', measured ' + chosen.measuredOn : '')))
      }

      rungs.append(element('li', 'career-rung__items', ...rung.items.map(function (ride) {
        return creditRow(ride, rideNote(heightIn, ride))
      })))
    }
    if (heightIn >= (ladder.rungs.length ? ladder.rungs[ladder.rungs.length - 1].h : Infinity)) {
      rungs.append(riderMarker(name + ' — ' + heightIn + ' in, above every rung'))
    }

    if (ladder.unverified.length) {
      board.append(element('details', 'career-unverified', element('summary', '', ladder.unverified.length +
        ' documented coaster' + (ladder.unverified.length === 1 ? ' has' : 's have') +
        ' no verified minimum — listed, never guessed onto a rung'), creditList(ladder.unverified)))
    }
    if (ladder.historical.length) {
      var historicalSummary = element('summary', '', 'Historical credits — ' + ladder.historical.length +
        ' retired or non-operating documented coasters, excluded from current height results')
      board.append(element('details', 'career-unverified', historicalSummary, creditList(ladder.historical)))
    }
    appendCreditCorrections(board, payload, links)
    var print = element('button', 'btn btn--ghost', 'Print the career card')
    print.type = 'button'
    print.setAttribute('data-career-print', '')
    board.append(element('div', 'career-actions', print, riderLink(links, 'Manage riders')))
    mount.replaceChildren(board)
  }

  /* ---------- controls ---------- */

  function currentChoice (mount) {
    var riders = (window.RiderProfiles && window.RiderProfiles.store.all()) || []
    var select = mount.querySelector('[data-career-rider]')
    var manual = mount.querySelector('[data-career-height]')
    var chosen = null
    if (select && select.value && select.value !== '__manual' && riders.length) {
      chosen = riders.find(function (r) { return r.id === select.value })
    }
    if (chosen) return { name: chosen.name, heightIn: chosen.heightIn, birthday: chosen.birthday, measuredOn: chosen.measuredOn, measurementNeedsConfirmation: chosen.measurementNeedsConfirmation }
    var h = manual && manual.value.trim() ? Number(manual.value) : null
    return { name: '', heightIn: h, birthday: null, measuredOn: null }
  }

  function controls (riders) {
    var select = element('select')
    select.setAttribute('data-career-rider', '')
    var ordered = riderOptions(riders)
    ordered.forEach(function (rider, index) {
      var option = element('option', '', rider.name + ' — ' + rider.heightIn + ' in' +
        (rider.measurementNeedsConfirmation ? ' · confirm measurement' : ''))
      option.value = rider.id
      option.selected = index === 0
      select.append(option)
    })
    var manual = element('option', '', 'Just a height')
    manual.value = '__manual'
    manual.selected = !ordered.length
    select.append(manual)
    var input = element('input')
    input.type = 'number'
    input.inputMode = 'decimal'
    input.min = '24'
    input.max = '84'
    input.step = 'any'
    input.value = '48'
    input.setAttribute('data-career-height', '')
    return element('div', 'career-controls', element('label', 'career-control', 'Which rider? ', select),
      element('label', 'career-control', 'Height (inches) ', input))
  }

  function boot () {
    var mount = document.querySelector('[data-career-ladder]')
    if (!mount) return
    var payload = payloadFromDOM()
    if (!payload) return
    var links = buildLinks()
    var riders = (window.RiderProfiles && window.RiderProfiles.store.all()) || []
    var board = element('div')
    board.setAttribute('data-career-board', '')
    mount.replaceChildren(controls(riders), board)

    function refresh () {
      renderLadder(board, payload, currentChoice(mount), links)
      var manual = mount.querySelector('[data-career-height]')
      var select = mount.querySelector('[data-career-rider]')
      manual.disabled = !!(select.value && select.value !== '__manual')
    }

    mount.addEventListener('change', function (ev) {
      var t = ev.target
      if (t.getAttribute && t.getAttribute('data-credit')) {
        credits.toggle(t.getAttribute('data-credit'), t.checked)
        refresh()
        return
      }
      if (t.hasAttribute && (t.hasAttribute('data-career-rider') || t.hasAttribute('data-career-height'))) refresh()
    })
    mount.addEventListener('click', function (ev) {
      var t = ev.target
      if (t.hasAttribute && t.hasAttribute('data-career-print')) window.print()
    })
    refresh()
  }

  return {
    _internals: { rungsFor: rungsFor, statusFor: statusFor, summaryFor: summaryFor, rideNote: rideNote },
    credits: credits,
    boot: boot,
  }
})()

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', CareerLadder.boot)
  else CareerLadder.boot()
}
