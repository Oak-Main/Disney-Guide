/* =========================================================================
   Rider Profiles — the height passport.
   A family's riders (name, birthday, height) stay in localStorage on this
   device: no account, no upload, nothing sent anywhere. Once saved, every
   height table on this site can say "rides now / near miss / not yet", and
   growth bands turn "not yet" into "eligible around March 2027".

   The math is deliberately banded, not point-estimated: children grow at
   wildly different rates, so every projection is a RANGE sourced from
   typical growth by age, labelled as an estimate, and the page says to
   verify at the stick. That honesty is the product.
   ========================================================================= */

var RiderProfiles = (function () {
  'use strict'

  function knownHeight (value) {
    return typeof value === 'number' && Number.isFinite(value) && value >= 0
  }

  function currentRide (ride) { return (ride.s || 'open') === 'open' }

  /* ---------- pure math (unit-tested) ---------- */

  function ageAt (birthdayISO, atISO) {
    if (!birthdayISO) return null
    var b = new Date(birthdayISO + 'T00:00:00')
    var t = atISO ? new Date(atISO + 'T00:00:00') : new Date()
    if (isNaN(b) || isNaN(t)) return null
    var age = t.getFullYear() - b.getFullYear()
    var m = t.getMonth() - b.getMonth()
    if (m < 0 || (m === 0 && t.getDate() < b.getDate())) age--
    return age >= 0 && age < 130 ? age : null
  }

  /** Typical annual growth in inches, banded low/high by age. A range, never a promise. */
  function growthBand (age) {
    if (age == null) return { low: 1.5, high: 2.5, label: 'typical school-age growth' }
    if (age <= 3) return { low: 2.5, high: 3.5, label: 'typical growth at age ' + age }
    if (age <= 8) return { low: 1.75, high: 2.75, label: 'typical growth at age ' + age }
    if (age <= 11) return { low: 2.0, high: 3.0, label: 'typical growth at age ' + age }
    if (age <= 14) return { low: 1.0, high: 3.0, label: 'puberty — the widest-guessing years' }
    if (age <= 16) return { low: 0.25, high: 1.5, label: 'growth slowing at age ' + age }
    return { low: 0, high: 0.5, label: 'mostly done growing' }
  }

  function addMonthsISO (iso, months) {
    var d = new Date(iso + 'T00:00:00')
    if (isNaN(d)) return null
    var day = d.getDate()
    d.setMonth(d.getMonth() + months)
    if (d.getDate() < day) d.setDate(0) // clamp to end of month
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')
  }

  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  function monthLabel (iso) {
    if (!iso || iso.length < 7) return ''
    return MONTHS[Number(iso.slice(5, 7)) - 1] + ' ' + iso.slice(0, 4)
  }

  var PROJECTION_CAP = 60 // months — beyond that, "years away" is the honest answer

  /**
   * How long until `heightIn` reaches `needIn`, given growth `band` from a
   * measurement taken on `measuredOn`. Returns months-soonest/months-latest
   * and human month labels; null months mean "not in any honest window".
   */
  function projectToHeight (needIn, heightIn, band, measuredOn) {
    if (!knownHeight(needIn) || !knownHeight(heightIn)) return { now: false, soonestM: null, latestM: null, soonest: '', latest: '' }
    var gap = needIn - heightIn
    if (gap <= 0) return { now: true, soonestM: 0, latestM: 0, soonest: '', latest: '' }
    var base = measuredOn && /^\d{4}-\d{2}-\d{2}$/.test(measuredOn)
      ? measuredOn
      : new Date().toISOString().slice(0, 10)
    var soonestM = band.high > 0 ? Math.ceil(gap / band.high * 12) : PROJECTION_CAP + 1
    var latestM = band.low > 0 ? Math.ceil(gap / band.low * 12) : PROJECTION_CAP + 1
    soonestM = Math.min(soonestM, PROJECTION_CAP + 1)
    latestM = Math.min(latestM, PROJECTION_CAP + 1)
    if (soonestM > PROJECTION_CAP) return { now: false, soonestM: null, latestM: null, soonest: '', latest: '' }
    return {
      now: false,
      soonestM: soonestM,
      latestM: latestM,
      soonest: monthLabel(addMonthsISO(base, soonestM)),
      latest: monthLabel(addMonthsISO(base, latestM)),
    }
  }

  function statusFor (heightIn, rule, confirmations) {
    var structured = rule !== null && typeof rule === 'object'
    var ride = structured ? rule : { h: rule }
    var requirementIn = ride.h
    confirmations = confirmations || {}
    if (!currentRide(ride)) return 'closed'
    if (!knownHeight(requirementIn) || !knownHeight(heightIn)) return 'unknown'
    if (knownHeight(ride.max) && heightIn > ride.max) return 'over'
    if (heightIn < requirementIn) return requirementIn - heightIn <= 2 ? 'near' : 'later'
    if (knownHeight(ride.accompaniedBelow) && heightIn < ride.accompaniedBelow && !confirmations.accompanied) return 'companion'
    if (!structured) return 'now'
    var known = ride.restrictionsKnown !== false && Array.isArray(ride.restrictions) && ride.restrictions.every(function (restriction) { return typeof restriction === 'string' && restriction.trim() })
    if (known && (!ride.restrictions.length || confirmations.restrictionsConfirmed)) return 'now'
    return ride.heightRuleCheck ? 'review' : 'meets'
  }

  function esc (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    })
  }

  var math = {
    ageAt: ageAt, growthBand: growthBand, addMonthsISO: addMonthsISO,
    monthLabel: monthLabel, projectToHeight: projectToHeight, statusFor: statusFor,
  }

  /* ---------- store (localStorage, this device only) ---------- */

  var KEY = 'rider-profiles'
  var memoryDoc = { riders: [] }
  var sessionOnly = false
  function read () {
    if (sessionOnly) return memoryDoc
    try {
      var raw = localStorage.getItem(KEY)
      var doc = raw ? JSON.parse(raw) : null
      if (doc && Array.isArray(doc.riders)) memoryDoc = doc
      return memoryDoc
    } catch (e) { sessionOnly = true; return memoryDoc }
  }
  function write (doc) {
    memoryDoc = doc
    if (sessionOnly) return
    try { localStorage.setItem(KEY, JSON.stringify(doc)) } catch (e) { sessionOnly = true }
  }
  var store = {
    all: function () {
      return read().riders.map(function (rider) {
        return Object.assign({}, rider, {
          measurementNeedsConfirmation: rider.measurementVersion !== 1 || !knownHeight(rider.heightIn) || rider.heightIn < 24 || rider.heightIn > 84,
        })
      })
    },
    save: function (rider) {
      if (!rider || !rider.name || !rider.name.trim()) return null
      var measuredHeight = Number(rider.heightIn)
      if (!Number.isFinite(measuredHeight) || measuredHeight < 24 || measuredHeight > 84) return null
      var doc = read()
      var clean = {
        id: rider.id || ('r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)),
        name: rider.name.trim().slice(0, 40),
        birthday: /^\d{4}-\d{2}-\d{2}$/.test(rider.birthday || '') ? rider.birthday : null,
        // Preserve the supplied inches: rounding up can wrongly cross a ride minimum.
        heightIn: measuredHeight,
        measurementVersion: 1,
        measuredOn: /^\d{4}-\d{2}-\d{2}$/.test(rider.measuredOn || '') ? rider.measuredOn : new Date().toISOString().slice(0, 10),
      }
      var at = doc.riders.findIndex(function (r) { return r.id === clean.id })
      if (at >= 0) doc.riders[at] = clean; else doc.riders.push(clean)
      write(doc)
      return clean
    },
    remove: function (id) {
      var doc = read()
      doc.riders = doc.riders.filter(function (r) { return r.id !== id })
      write(doc)
    },
  }

  /* ---------- payload (inline per page by the build) ---------- */

  function payloadFromDOM () {
    var el = document.getElementById('rider-data')
    if (!el) return null
    try {
      var p = JSON.parse(el.textContent)
      return Array.isArray(p.attractions) ? p : null
    } catch (e) { return null }
  }

  /* ---------- the watch strip (home + park height pages) ---------- */

  function nearestMiss (rider, attractions) {
    if (rider.measurementNeedsConfirmation) return null
    var best = null
    for (var i = 0; i < attractions.length; i++) {
      var a = attractions[i]
      if (!currentRide(a) || !knownHeight(a.h)) continue
      var gap = a.h - rider.heightIn
      if (gap > 0 && (!best || gap < best.gap)) best = { gap: gap, ride: a }
    }
    return best
  }

  function renderWatch (mount, payload) {
    if (!mount) return
    var riders = store.all()
    if (!riders.length || !payload) { mount.hidden = true; return }
    var attractions = payload.attractions
    var html = riders.slice(0, 4).map(function (r) {
      if (r.measurementNeedsConfirmation) return '<div class="rider-watch__item"><strong>' + esc(r.name) + '</strong>: confirm a current measurement in My Riders before height screening.</div>'
      var miss = nearestMiss(r, attractions)
      if (!miss) {
        return '<div class="rider-watch__item"><strong>' + esc(r.name) + '</strong> has no higher verified minimum listed here. Check maximums, companion requirements and other restrictions; attraction staff make the final decision.</div>'
      }
      var band = growthBand(ageAt(r.birthday))
      var proj = projectToHeight(miss.ride.h, r.heightIn, band, r.measuredOn)
      var when = proj.now ? 'now' : proj.soonest
        ? (proj.soonest === proj.latest ? 'around ' + proj.soonest : 'between ' + proj.soonest + ' and ' + proj.latest)
        : 'years away at ' + band.label
      return '<div class="rider-watch__item">' +
        '<strong>' + esc(r.name) + '</strong> is <strong>' + (Math.round(miss.gap * 10) / 10) + ' in</strong> from ' +
        esc(miss.ride.n) + ' <span class="muted">(' + esc(miss.ride.p) + ')</span> — estimated minimum reached ' + when + '; other restrictions still apply.' +
        '</div>'
    }).join('')
    mount.innerHTML =
      '<p class="rider-watch__eyebrow">Your riders</p>' + html +
      '<a class="btn btn--ghost rider-watch__cta" href="' + esc(payload.myRidersUrl) + '">Open My Riders</a>'
    mount.hidden = false
  }

  /* ---------- height table decoration (park height pages) ---------- */

  var BADGES = {
    now: { cls: 'rider-badge--now', text: 'Height conditions met' },
    meets: { cls: 'rider-badge--now', text: 'Meets the height rule' },
    near: { cls: 'rider-badge--near', text: 'Near miss' },
    later: { cls: 'rider-badge--later', text: 'Not yet' },
    unknown: { cls: 'rider-badge--unknown', text: 'Height unverified' },
    closed: { cls: 'rider-badge--unknown', text: 'Not currently operating' },
    over: { cls: 'rider-badge--unknown', text: 'Exceeds maximum height' },
    companion: { cls: 'rider-badge--unknown', text: 'Supervising companion required' },
    review: { cls: 'rider-badge--unknown', text: 'Check height and companion rules' },
    measurement: { cls: 'rider-badge--unknown', text: 'Measurement needs confirmation' },
  }

  function decorateTable (table, rider) {
    if (!table) return
    var rows = table.querySelectorAll('tbody tr')
    for (var i = 0; i < rows.length; i++) {
      var cell = rows[i].querySelector('[data-value]')
      if (!cell) continue
      var rawRequirement = cell.getAttribute('data-value')
      var req = rawRequirement == null || !rawRequirement.trim() ? null : Number(rawRequirement)
      var restrictions = null
      try { restrictions = JSON.parse(cell.getAttribute('data-rider-restrictions') || 'null') } catch (e) { restrictions = null }
      var rawMax = cell.getAttribute('data-height-max')
      var rawAccompanied = cell.getAttribute('data-accompanied-below')
      var status = statusFor(rider.heightIn, {
        h: req,
        s: cell.getAttribute('data-status') || 'open',
        max: rawMax == null || !rawMax.trim() ? null : Number(rawMax),
        accompaniedBelow: rawAccompanied == null || !rawAccompanied.trim() ? null : Number(rawAccompanied),
        restrictionsKnown: cell.getAttribute('data-restrictions-known') === 'true',
        restrictions: restrictions,
        heightRuleCheck: cell.getAttribute('data-height-rule-check') === 'true',
      })
      if (rider.measurementNeedsConfirmation) status = 'measurement'
      var proj = ''
      if (status === 'later') {
        var band = growthBand(ageAt(rider.birthday))
        var p = projectToHeight(req, rider.heightIn, band, rider.measuredOn)
        if (p.soonest) proj = ' · ~' + (p.soonest === p.latest ? p.soonest : p.soonest + '–' + p.latest)
      }
      var b = BADGES[status]
      rows[i].classList.remove('rider-row--now', 'rider-row--meets', 'rider-row--near', 'rider-row--later', 'rider-row--unknown', 'rider-row--closed', 'rider-row--over', 'rider-row--companion', 'rider-row--review', 'rider-row--measurement')
      rows[i].classList.add('rider-row--' + status)
      cell.insertAdjacentHTML('beforeend',
        ' <span class="rider-badge ' + b.cls + '">' + esc(rider.name) + ': ' + b.text + proj + '</span>')
    }
  }

  function decorateHeightsPage () {
    var table = document.querySelector('[data-heights-table]')
    if (!table) return
    var riders = store.all()
    if (!riders.length) return
    var payload = payloadFromDOM()
    var note = document.createElement('p')
    note.className = 'rider-note muted'
    note.textContent = 'Showing status for ' + (riders.length === 1 ? riders[0].name : riders.length + ' saved riders') +
      ' — heights stay on this device. Manage them in My Riders.'
    table.parentNode.insertBefore(note, table)
    if (payload && riders.length) {
      var ruler = document.createElement('div')
      ruler.innerHTML = familyRulerHTML(riders.filter(function (r) { return !r.measurementNeedsConfirmation }), payload)
      while (ruler.firstChild) table.parentNode.insertBefore(ruler.firstChild, table)
    }
    // Decorate with the tallest saved rider by default: one label set per row, least noise.
    var primary = riders.slice().sort(function (a, b) { return Number(a.measurementNeedsConfirmation) - Number(b.measurementNeedsConfirmation) || b.heightIn - a.heightIn })[0]
    decorateTable(table, primary)
  }

  /* ---------- My Riders page ---------- */

  function parkSummary (rider, payload) {
    var byPark = {}
    payload.attractions.forEach(function (a) {
      if (!currentRide(a)) return
      var s = rider.measurementNeedsConfirmation ? 'unknown' : statusFor(rider.heightIn, a)
      byPark[a.p] = byPark[a.p] || { p: a.p, u: a.u, now: 0, meets: 0, near: 0, later: 0, unknown: 0, over: 0, companion: 0, review: 0, misses: [] }
      byPark[a.p][s]++
      if (s === 'near') byPark[a.p].misses.push(a)
    })
    return Object.values(byPark)
  }

  function ladderFor (rider, payload, limit) {
    if (rider.measurementNeedsConfirmation) return []
    return payload.attractions
      .filter(function (a) { return currentRide(a) && knownHeight(a.h) && a.h > rider.heightIn })
      .sort(function (x, y) { return x.h - y.h })
      .slice(0, limit || 5)
      .map(function (a) {
        var band = growthBand(ageAt(rider.birthday))
        var p = projectToHeight(a.h, rider.heightIn, band, rider.measuredOn)
        return {
          ride: a, gap: Math.round((a.h - rider.heightIn) * 10) / 10,
          when: p.soonest ? (p.soonest === p.latest ? p.soonest : p.soonest + ' – ' + p.latest) : 'years away',
          bandLabel: band.label,
        }
      })
  }

  /**
   * The ruler: this site's own height ladder (its distinct posted minimums,
   * ascending) with the rider's marker placed between the rungs they clear
   * and the rungs they do not. Each rung names what unlocks there and, for
   * rungs ahead, the projected month range. This is the artifact families
   * screenshot — so it says the honest thing in the honest shape: a range,
   * never a date.
   */
  function rulerHTML (rider, payload) {
    if (rider.measurementNeedsConfirmation) return ''
    var thresholds = []
    payload.attractions.forEach(function (a) {
      if (currentRide(a) && knownHeight(a.h) && thresholds.indexOf(a.h) === -1) thresholds.push(a.h)
    })
    thresholds.sort(function (a, b) { return a - b })
    if (thresholds.length < 2) return '' // a one-rung ladder is not a ladder

    var band = growthBand(ageAt(rider.birthday))
    var rows = ''
    for (var i = thresholds.length - 1; i >= 0; i--) {
      var t = thresholds[i]
      var unlocks = payload.attractions.filter(function (a) { return currentRide(a) && a.h === t }).length
      var state = rider.heightIn >= t ? 'cleared' : 'ahead'
      var when = ''
      if (state === 'ahead') {
        var p = projectToHeight(t, rider.heightIn, band, rider.measuredOn)
        if (p.soonest) when = p.soonest === p.latest ? '~' + p.soonest : '~' + p.soonest + ' – ' + p.latest
        else when = 'years away'
      }
      rows += '<li class="ruler__rung ruler__rung--' + state + '">' +
        '<span class="ruler__tick" aria-hidden="true"></span>' +
        '<span class="ruler__label"><strong>' + t + ' in</strong> · ' + unlocks + ' ride minimum' + (unlocks === 1 ? '' : 's') + '</span>' +
        (state === 'cleared'
          ? '<span class="ruler__state ruler__state--cleared">Minimum met</span>'
          : '<span class="ruler__state ruler__state--ahead">' + when + '</span>') +
        '</li>'
      // The marker sits between the last rung cleared and the first rung ahead:
      // after rung t in DOM order (which renders top-down) for a height in
      // [rung below t, t); below the shortest rung for anything under it.
      var floor = i === 0 ? -Infinity : thresholds[i - 1]
      if (rider.heightIn < t && rider.heightIn >= floor) {
        rows += '<li class="ruler__marker" aria-label="' + esc(rider.name) + ' measures ' + rider.heightIn + ' inches">' +
          '<span class="ruler__marker-line" aria-hidden="true"></span>' +
          '<span class="ruler__marker-label">' + esc(rider.name) + ' — ' + rider.heightIn + ' in, measured ' + esc(rider.measuredOn) + '</span>' +
        '</li>'
      }
    }
    return '<div class="rider-ruler" role="group" aria-label="Height ladder for ' + esc(rider.name) + ': ' +
      thresholds.join(', ') + ' inches. ' + esc(rider.name) + ' measures ' + rider.heightIn + ' inches.">' +
      '<ol class="ruler__rungs">' + rows + '</ol></div>'
  }

  /**
   * The family view for park height pages: one ruler, neutral rungs, a marker
   * per saved rider placed by height. Two kids, one picture of where the
   * family stands on this park's ladder.
   */
  function familyRulerHTML (riders, payload) {
    riders = riders.filter(function (rider) { return !rider.measurementNeedsConfirmation })
    if (!riders.length) return ''
    var thresholds = []
    payload.attractions.forEach(function (a) {
      if (currentRide(a) && knownHeight(a.h) && thresholds.indexOf(a.h) === -1) thresholds.push(a.h)
    })
    thresholds.sort(function (a, b) { return a - b })
    if (thresholds.length < 2) return ''

    function markersBetween (lo, hi) { // riders measuring in [lo, hi)
      return riders
        .filter(function (r) { return r.heightIn >= lo && r.heightIn < hi })
        .sort(function (a, b) { return b.heightIn - a.heightIn })
    }
    function markerRow (r) {
      return '<li class="ruler__marker" aria-label="' + esc(r.name) + ' measures ' + r.heightIn + ' inches">' +
        '<span class="ruler__marker-line" aria-hidden="true"></span>' +
        '<span class="ruler__marker-label">' + esc(r.name) + ' — ' + r.heightIn + ' in</span>' +
      '</li>'
    }

    // Riders taller than every rung stand above the ladder — their markers
    // render before the first (tallest) rung, not appended beneath it.
    var rows = markersBetween(thresholds[thresholds.length - 1], Infinity).map(markerRow).join('')
    for (var i = thresholds.length - 1; i >= 0; i--) {
      var t = thresholds[i]
      var unlocks = payload.attractions.filter(function (a) { return currentRide(a) && a.h === t }).length
      var below = i === 0 ? -Infinity : thresholds[i - 1]
      rows += '<li class="ruler__rung">' +
        '<span class="ruler__tick" aria-hidden="true"></span>' +
        '<span class="ruler__label"><strong>' + t + ' in</strong> · ' + unlocks + ' ride minimum' + (unlocks === 1 ? '' : 's') + '</span>' +
        '</li>'
      markersBetween(below, t).forEach(function (r) { rows += markerRow(r) })
    }
    var names = riders.map(function (r) { return esc(r.name) + ' at ' + r.heightIn + ' in' }).join(', ')
    return '<div class="rider-ruler rider-ruler--family" role="group" aria-label="Height ladder: ' +
      thresholds.join(', ') + ' inches. Riders: ' + names + '.">' +
      '<ol class="ruler__rungs">' + rows + '</ol></div>'
  }

  function riderCard (rider, payload) {
    var age = ageAt(rider.birthday)
    var parks = parkSummary(rider, payload)
    var totalNow = parks.reduce(function (n, p) { return n + p.now + p.meets }, 0)
    var ladder = ladderFor(rider, payload, 5)
    var band = growthBand(age)
    var header = '<article class="rider-card" data-rider-id="' + esc(rider.id) + '">' +
      '<header class="rider-card__head">' +
        '<h3>' + esc(rider.name) + '</h3>' +
        '<p class="muted">' + (age != null ? 'age ' + age + ' · ' : '') + esc(rider.heightIn) + ' in, measured ' + esc(rider.measuredOn) +
        ' · ' + band.label + ' (' + band.low + '–' + band.high + ' in/yr)</p>' +
        '<div class="rider-card__actions">' +
          '<button class="btn btn--ghost" type="button" data-edit-rider="' + esc(rider.id) + '">Edit</button>' +
          '<button class="btn btn--ghost" type="button" data-remove-rider="' + esc(rider.id) + '">Remove</button>' +
        '</div>' +
      '</header>'
    if (rider.measurementNeedsConfirmation) return header +
      '<p class="rider-note">Confirm a current measurement before height screening. Older saved heights may have been rounded or saved in the wrong units. Use Edit, check the measurement in inches, then Save. Your rider details remain on this device.</p></article>'
    return header +
      rulerHTML(rider, payload) +
      '<p class="rider-card__verdict">Meets <strong>' + totalNow + '</strong> recorded height rules across this site. Other rider rules still apply. Attraction staff make the final eligibility determination.' +
        (ladder.length ? ' Next minimums:' : '') + '</p>' +
      (ladder.length ? '<ol class="rider-ladder">' + ladder.map(function (s) {
        return '<li><strong>' + esc(s.ride.n) + '</strong> <span class="muted">(' + esc(s.ride.p) + ')</span>' +
          ' — ' + s.gap + ' in to go, estimated minimum reached ~' + s.when + '; other restrictions apply.</li>'
      }).join('') + '</ol>' : '') +
      '<details class="rider-card__parks"><summary>By park</summary><ul>' + parks.map(function (p) {
        return '<li><a href="' + esc(p.u) + '">' + esc(p.p) + '</a>: ' + (p.now + p.meets) + ' height rules met' +
          (p.near ? ', <strong>' + p.near + ' near miss' + (p.near === 1 ? '' : 'es') + '</strong>' : '') +
          (p.later ? ', ' + p.later + ' below minimum' : '') +
          (p.over ? ', ' + p.over + ' above maximum' : '') +
          (p.unknown + p.companion + p.review ? ', ' + (p.unknown + p.companion + p.review) + ' need rules checked' : '') + '</li>'
      }).join('') + '</ul></details>' +
      '</article>'
  }

  function renderMyRiders (root, payload) {
    var riders = store.all()
    if (!riders.length) {
      root.innerHTML = '<div class="rider-empty">' +
        '<h2>No riders saved yet</h2>' +
        '<p>Add each child once — name, birthday if you know it, and their height measured with shoes on. ' +
        'From then on this site labels every height table for your family and projects when each posted minimum may be met.</p>' +
        '<p class="muted">Riders never leave this device. No account, no sync, no email.</p>' +
        '</div>'
    } else {
      root.innerHTML = riders.map(function (r) { return riderCard(r, payload) }).join('')
    }
  }

  function bindMyRiders (root, payload, form) {
    root.addEventListener('click', function (ev) {
      var t = ev.target
      var editId = t.getAttribute && t.getAttribute('data-edit-rider')
      var rmId = t.getAttribute && t.getAttribute('data-remove-rider')
      if (rmId) { store.remove(rmId); renderMyRiders(root, payload); return }
      if (editId) {
        var r = store.all().find(function (x) { return x.id === editId })
        if (!r) return
        form._editing = r.id
        form.querySelector('[name=name]').value = r.name
        form.querySelector('[name=birthday]').value = r.birthday || ''
        form.querySelector('[name=heightIn]').value = r.heightIn
        form.querySelector('[name=measuredOn]').value = r.measuredOn
        form.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
    })
    form.addEventListener('submit', function (ev) {
      ev.preventDefault()
      var saved = store.save({
        id: form._editing || null,
        name: form.querySelector('[name=name]').value,
        birthday: form.querySelector('[name=birthday]').value,
        heightIn: form.querySelector('[name=heightIn]').value,
        measuredOn: form.querySelector('[name=measuredOn]').value,
      })
      if (!saved) { form.querySelector('[data-form-note]').textContent = 'A name and a height are all we need.'; return }
      form.reset()
      form._editing = null
      form.querySelector('[name=measuredOn]').value = new Date().toISOString().slice(0, 10)
      form.querySelector('[data-form-note]').textContent = ''
      renderMyRiders(root, payload)
      var watch = document.querySelector('[data-rider-watch]')
      if (watch) renderWatch(watch, payload)
    })
  }

  /* ---------- height checker hook: save this height as a rider ---------- */

  function attachSaveHook (mount, heightSlider) {
    if (!mount || !heightSlider) return
    var btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'btn btn--ghost'
    btn.textContent = 'Save this height as a rider'
    btn.addEventListener('click', function () {
      var name = window.prompt("Rider's name (stays on this device):")
      if (!name || !name.trim()) return
      // The readout can show centimetres; the slider always stores canonical inches.
      var saved = store.save({ name: name, heightIn: Number(heightSlider.value) })
      if (!saved) return
      btn.textContent = 'Saved — view in My Riders'
      btn.disabled = true
    })
    mount.appendChild(btn)
  }

  /* ---------- boot ---------- */

  function init () {
    var payload = payloadFromDOM()
    var watch = document.querySelector('[data-rider-watch]')
    if (watch && payload) renderWatch(watch, payload)
    if (document.querySelector('[data-heights-table]')) decorateHeightsPage()
    var root = document.querySelector('[data-my-riders]')
    if (root && payload) {
      var form = document.querySelector('[data-rider-form]')
      renderMyRiders(root, payload)
      if (form) {
        form.querySelector('[name=measuredOn]').value = new Date().toISOString().slice(0, 10)
        bindMyRiders(root, payload, form)
        var printBtn = document.querySelector('[data-rider-print]')
        if (printBtn) printBtn.addEventListener('click', function () { window.print() })
      }
    }
    var hook = document.querySelector('[data-save-rider-hook]')
    if (hook) attachSaveHook(hook, document.querySelector('[data-height-slider]'))
  }

  return { math: math, store: store, renderWatch: renderWatch, _internals: { nearestMiss: nearestMiss, ladderFor: ladderFor, riderCard: riderCard, rulerHTML: rulerHTML, familyRulerHTML: familyRulerHTML, parkSummary: parkSummary, decorateTable: decorateTable } , init: init }
})()

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', RiderProfiles.init)
  else RiderProfiles.init()
}
