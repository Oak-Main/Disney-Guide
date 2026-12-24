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

  function esc (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
    })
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
      var known = {}
      var n = 0
      for (var i = 0; i < coasters.length; i++) known[coasters[i].id] = true
      for (var j = 0; j < doc.ids.length; j++) if (known[doc.ids[j]]) n++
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

  function creditCorrectionsHTML (payload) {
    var corrections = Array.isArray(payload.creditCorrections) ? payload.creditCorrections : []
    var saved = corrections.filter(function (correction) { return credits.has(correction.id) })
    if (!saved.length) return ''
    return '<details class="career-unverified"><summary>Saved credits with corrected attribution</summary><ul>' +
      saved.map(function (correction) {
        var source = typeof correction.sourceUrl === 'string' && /^https:\/\//.test(correction.sourceUrl)
          ? ' <a href="' + esc(correction.sourceUrl) + '" target="_blank" rel="noopener">Official ride source</a>.' : ''
        return '<li><strong>' + esc(correction.name) + '</strong> — ' + esc(correction.note) + source + '</li>'
      }).join('') + '</ul></details>'
  }

  function storageNoteHTML () {
    return sessionOnly ? '<p class="rider-note">Browser storage is unavailable. Credit changes last for this page session and may be lost on reload or when opening another page.</p>' : ''
  }

  function renderLadder (mount, payload, chosen) {
    if (chosen.measurementNeedsConfirmation || !knownHeight(chosen.heightIn) || chosen.heightIn < 24 || chosen.heightIn > 84) {
      mount.innerHTML = '<div class="career-summary"><p>' + esc(chosen.name || 'This rider') +
        ': confirm a current measurement in inches before height screening. Saved credits are preserved.</p>' +
        '<a class="btn btn--ghost" href="' + esc(payload.myRidersUrl) + '">Confirm measurement in My Riders</a></div>' +
        '<ul>' + payload.coasters.map(function (coaster) { return '<li>' + creditRow(coaster) + '</li>' }).join('') + '</ul>' +
        creditCorrectionsHTML(payload) + storageNoteHTML()
      return
    }
    var heightIn = chosen.heightIn
    var ladder = rungsFor(payload.coasters)
    var summary = summaryFor(heightIn, payload.coasters)
    var ridden = credits.count(payload.coasters)
    var math = window.RiderProfiles && window.RiderProfiles.math
    var band = math && chosen.birthday ? math.growthBand(math.ageAt(chosen.birthday)) : null

    var out = ''
    out += '<div class="career-summary">'
    out += '<p>' + esc(chosen.name || 'This rider') + ' at <strong>' + heightIn + ' in</strong> meets <strong>' + summary.now + '</strong> recorded height rules among ' + summary.current + ' current coaster records covered by this guide'
    if (summary.near) out += ', with <strong>' + summary.near + '</strong> within two inches'
    if (summary.checking + summary.unverified) out += '; ' + (summary.checking + summary.unverified) + ' need height or companion rules checked'
    if (summary.over) out += '; ' + summary.over + ' exceed a maximum height'
    out += '. Attraction staff make the final eligibility determination. Credits: <strong>' + ridden + '</strong> of ' + summary.total + ' documented coasters ridden, including historical rides.</p>'
    out += '</div>'
    out += storageNoteHTML()

    out += '<div class="rider-ruler career-ruler" role="group" aria-label="Height ladder from ' +
      ladder.rungs.map(function (r) { return r.h + ' inches' }).join(', ') + '.">'
    out += '<ol class="ruler__rungs">'

    var floorRider = null
    for (var i = ladder.rungs.length - 1; i >= 0; i--) {
      var rung = ladder.rungs[i]
      var state = heightIn >= rung.h ? 'cleared' : 'ahead'
      var when = ''
      if (state === 'ahead' && math && band) {
        var p = math.projectToHeight(rung.h, heightIn, band, chosen.measuredOn)
        when = p.soonest ? (p.soonest === p.latest ? '~' + p.soonest : '~' + p.soonest + ' – ' + p.latest) : 'years away'
      }
      out += '<li class="ruler__rung ruler__rung--' + state + '">'
      out += '<span class="ruler__tick" aria-hidden="true"></span>'
      out += '<span class="ruler__label"><strong>' + rung.h + ' in</strong> · ' + rung.items.length + ' coaster' + (rung.items.length === 1 ? '' : 's') + '</span>'
      out += (state === 'cleared'
        ? '<span class="ruler__state ruler__state--cleared">Minimum met</span>'
        : '<span class="ruler__state ruler__state--ahead">' + (when || 'Not yet') + '</span>')
      out += '</li>'

      var floor = i === 0 ? -Infinity : ladder.rungs[i - 1].h
      if (floorRider === null && heightIn < rung.h && heightIn >= floor) {
        floorRider = true
        out += '<li class="ruler__marker">'
        out += '<span class="ruler__marker-line" aria-hidden="true"></span>'
        out += '<span class="ruler__marker-label">' + esc(chosen.name || 'This rider') + ' — ' + heightIn + ' in' + (chosen.measuredOn ? ', measured ' + esc(chosen.measuredOn) : '') + '</span>'
        out += '</li>'
      }

      out += '<li class="career-rung__items">'
      out += rung.items.map(function (c) {
        var state = statusFor(heightIn, c)
        var note = state === 'over' ? ' · exceeds ' + c.max + ' in maximum'
          : state === 'companion' ? ' · supervising companion required below ' + c.accompaniedBelow + ' in'
            : state === 'review' ? ' · check height and companion rules: ' + (c.note || 'companion rule not verified')
              : state === 'meets' && c.restrictionsKnown !== false && Array.isArray(c.restrictions) && c.restrictions.length ? ' · other rider rules: ' + c.restrictions.join('; ') : ''
        return creditRow(c, note)
      }).join('')
      out += '</li>'
    }
    if (heightIn >= (ladder.rungs.length ? ladder.rungs[ladder.rungs.length - 1].h : Infinity)) {
      out += '<li class="ruler__marker">'
      out += '<span class="ruler__marker-line" aria-hidden="true"></span>'
      out += '<span class="ruler__marker-label">' + esc(chosen.name || 'This rider') + ' — ' + heightIn + ' in, above every rung</span>'
      out += '</li>'
    }
    out += '</ol></div>'

    if (ladder.unverified.length) {
      out += '<details class="career-unverified"><summary>' + ladder.unverified.length + ' documented coaster' + (ladder.unverified.length === 1 ? ' has' : 's have') + ' no verified minimum — listed, never guessed onto a rung</summary>'
      out += '<ul>' + ladder.unverified.map(function (c) { return '<li>' + creditRow(c) + '</li>' }).join('') + '</ul>'
      out += '</details>'
    }

    if (ladder.historical.length) {
      out += '<details class="career-unverified"><summary>Historical credits — ' + ladder.historical.length + ' retired or non-operating documented coasters, excluded from current height results</summary>'
      out += '<ul>' + ladder.historical.map(function (c) { return '<li>' + creditRow(c) + '</li>' }).join('') + '</ul></details>'
    }

    out += creditCorrectionsHTML(payload)

    out += '<div class="career-actions">'
    out += '<button class="btn btn--ghost" type="button" data-career-print>Print the career card</button>'
    out += '<a class="btn btn--ghost" href="' + esc(payload.myRidersUrl) + '">Manage riders</a>'
    out += '</div>'

    mount.innerHTML = out
  }

  function creditRow (c, note) {
    var checked = credits.has(c.id) ? ' checked' : ''
    var closed = !currentRide(c) ? ' <span class="pill pill--closed">Not currently operating</span>' : ''
    return '<label class="career-credit">' +
      '<input type="checkbox" data-credit="' + esc(c.id) + '"' + checked + '> ' +
      '<span class="career-credit__name">' + esc(c.n) + '</span>' +
      '<span class="career-credit__park">' + esc(c.p) + '</span>' + closed + (note ? esc(note) : '') +
      '</label>'
  }

  /* ---------- controls ---------- */

  function currentChoice (mount, payload) {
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

  function controlsHTML (riders) {
    var out = '<div class="career-controls">'
    out += '<label class="career-control">Which rider? '
    out += '<select data-career-rider>'
    var ordered = riderOptions(riders)
    for (var i = 0; i < ordered.length; i++) {
      out += '<option value="' + esc(ordered[i].id) + '"' + (i === 0 ? ' selected' : '') + '>' + esc(ordered[i].name) + ' — ' + esc(ordered[i].heightIn) + ' in' + (ordered[i].measurementNeedsConfirmation ? ' · confirm measurement' : '') + '</option>'
    }
    out += '<option value="__manual"' + (ordered.length ? '' : ' selected') + '>Just a height</option>'
    out += '</select></label>'
    out += '<label class="career-control">Height (inches) '
    out += '<input type="number" inputmode="decimal" min="24" max="84" step="any" value="48" data-career-height>'
    out += '</label>'
    out += '</div>'
    return out
  }

  function boot () {
    var mount = document.querySelector('[data-career-ladder]')
    if (!mount) return
    var payload = payloadFromDOM()
    if (!payload) return
    var riders = (window.RiderProfiles && window.RiderProfiles.store.all()) || []
    mount.innerHTML = controlsHTML(riders) + '<div data-career-board></div>'
    var board = mount.querySelector('[data-career-board]')

    function refresh () {
      renderLadder(board, payload, currentChoice(mount, payload))
      var manualWrap = mount.querySelector('[data-career-height]')
      var select = mount.querySelector('[data-career-rider]')
      if (manualWrap && select) {
        manualWrap.disabled = !!(select.value && select.value !== '__manual')
      }
    }

    mount.addEventListener('change', function (ev) {
      var t = ev.target
      if (t.getAttribute && t.getAttribute('data-credit')) {
        credits.toggle(t.getAttribute('data-credit'), t.checked)
        refresh()
        return
      }
      // hasAttribute, not getAttribute: these carry no values, and '' is falsy
      if (t.hasAttribute && (t.hasAttribute('data-career-rider') || t.hasAttribute('data-career-height'))) refresh()
    })
    mount.addEventListener('click', function (ev) {
      var t = ev.target
      if (t.hasAttribute && t.hasAttribute('data-career-print')) window.print()
    })
    refresh()
  }

  return {
    _internals: { rungsFor: rungsFor, statusFor: statusFor, summaryFor: summaryFor, renderLadder: renderLadder, creditCorrectionsHTML: creditCorrectionsHTML },
    credits: credits,
    boot: boot,
  }
})()

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', CareerLadder.boot)
  else CareerLadder.boot()
}
