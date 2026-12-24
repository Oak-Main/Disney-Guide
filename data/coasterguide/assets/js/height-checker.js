/* =========================================================================
   Height Checker
   Reads the ride/height dataset embedded in the page and answers the single
   most-searched theme-park question there is: "what can my kid actually ride?"
   Works without JS as a plain table; the slider is an enhancement.
   ========================================================================= */

(function () {
  'use strict'

  function knownHeight (value) {
    return typeof value === 'number' && Number.isFinite(value) && value >= 0
  }

  function heightStatus (inches, ride, companion) {
    if ((ride.s || 'open') !== 'open') return 'closed'
    if (!knownHeight(ride.h) || !knownHeight(inches)) return 'unknown'
    if (knownHeight(ride.max) && inches > ride.max) return 'over'
    if (inches < ride.h) return ride.h - inches <= 2 ? 'near' : 'later'
    if (knownHeight(ride.accompaniedBelow) && inches < ride.accompaniedBelow) {
      var limits = ride.companionMinimum
      var confirmed = limits
        ? Number.isInteger(companion.age) && companion.age >= limits.age &&
          knownHeight(companion.heightIn) && companion.heightIn >= limits.heightIn
        : ride.companionType === 'adult' && companion.adult
      if (!confirmed) return 'companion'
    }
    if (ride.restrictionsKnown !== false && Array.isArray(ride.restrictions) && !ride.restrictions.length) return 'now'
    return ride.heightRuleCheck ? 'review' : 'meets'
  }

  function companionRequirement (ride) {
    if (ride.companionMinimum) {
      return 'below ' + ride.accompaniedBelow + ' in, ride with a companion aged ' +
        ride.companionMinimum.age + '+ and at least ' + ride.companionMinimum.heightIn + ' in tall'
    }
    return (ride.companionType === 'adult' ? 'adult required below ' : 'supervising companion required below ') + ride.accompaniedBelow + ' in'
  }

  /** The rider meets the minimum, and the only open height rule is to bring a supervising companion. */
  function needsCompanion (status, ride) {
    return status === 'companion' && !ride.companionMinimum && ride.companionType !== 'adult'
  }

  function meetsHeightRule (status, ride) {
    return status === 'now' || status === 'meets' || needsCompanion(status, ride)
  }

  /** Sourced rider rules other than height, kept with the rides that meet the height rule. */
  function otherRules (ride) {
    return ride.restrictionsKnown === false || !Array.isArray(ride.restrictions) ? []
      : ride.restrictions.filter(function (rule) { return typeof rule === 'string' && rule.trim() })
  }

  function gapLabel (gap) {
    // Round only the display, and keep every positive shortfall visibly nonzero.
    return gap > 0 && gap < 0.01 ? '<0.01 in' : '+' + Number(gap.toFixed(2)) + ' in'
  }

  function ready (fn) {
    if (document.readyState !== 'loading') fn()
    else document.addEventListener('DOMContentLoaded', fn)
  }

  ready(function () {
    var node = document.getElementById('height-data')
    var slider = document.querySelector('[data-height-slider]')
    if (!node || !slider) return

    var data
    try { data = JSON.parse(node.textContent) } catch (e) { return }
    var parks = data.parks || []
    var adult = document.querySelector('[data-height-adult]')
    var companionAge = document.querySelector('[data-height-companion-age]')
    var companionHeight = document.querySelector('[data-height-companion-inches]')
    var parkLinks = new Map()
    var linkTemplate = document.querySelector('template[data-height-park-links]')
    if (linkTemplate) {
      linkTemplate.content.querySelectorAll('a[href]').forEach(function (link) {
        parkLinks.set(link.getAttribute('href'), link)
      })
    }

    var valueEl = document.querySelector('[data-height-value]')
    var cmEl = document.querySelector('[data-height-cm]')
    var canEl = document.querySelector('[data-height-can]')
    var cantEl = document.querySelector('[data-height-cant]')
    var unknownEl = document.querySelector('[data-height-unknown]')
    var results = document.querySelector('[data-height-results]')
    var announce = document.querySelector('[data-height-announce]')
    var unitToggle = document.querySelector('[data-height-unit]')
    var form = document.querySelector('[data-height-form]')
    var useMetric = false
    var announceTimer = null
    var lastStructuredResult = null

    /* Dragging the slider fires `input` on every pixel. Announcing each one would talk over the
       previous sentence and never finish one; this waits for the value to settle instead. */
    function announceResult (text) {
      if (!announce) return
      if (announceTimer) clearTimeout(announceTimer)
      announceTimer = setTimeout(function () { announce.textContent = text }, 400)
    }

    function persist (inches) {
      try { localStorage.setItem('rrg-height', String(inches)) } catch (e) { /* ignore */ }
    }
    function restore () {
      try {
        var stored = Number(localStorage.getItem('rrg-height'))
        if (stored >= Number(slider.min) && stored <= Number(slider.max)) return stored
      } catch (e) { /* ignore */ }
      return Number(slider.value)
    }

    var REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)')
    var toast = null
    var toastTimer = null

    /* A quiet line of prose, not a popup: one unlock at a time, gone in two and a half
       seconds. Ported from the height-checker comp's milestone moment, minus everything
       that would have turned it into a celebration. */
    function announceUnlock (ride) {
      if (!ride || REDUCED.matches) return
      if (!toast) {
        var host = document.querySelector('.hchecker') || document.body
        toast = document.createElement('p')
        toast.className = 'hchecker__toast'
        toast.setAttribute('role', 'status')
        host.appendChild(toast)
      }
      toast.textContent = ride.n + ' now meets the recorded height rule. Staff make the final decision.'
      toast.setAttribute('data-open', '')
      clearTimeout(toastTimer)
      toastTimer = setTimeout(function () { toast.removeAttribute('data-open') }, 2500)
    }

    function render (inches, prevInches) {
      var cm = Math.round(inches * 2.54)
      if (valueEl) valueEl.textContent = useMetric ? String(cm) : String(inches)
      if (cmEl) cmEl.textContent = useMetric ? inches + ' inches' : cm + ' cm'

      var companion = {
        adult: adult && adult.checked,
        age: companionAge && companionAge.valueAsNumber,
        heightIn: companionHeight && companionHeight.valueAsNumber,
      }
      var totalCan = 0
      var totalCant = 0
      var totalUnknown = 0
      var unlocked = null
      var structuredParks = []

      var output = document.createDocumentFragment()
      parks.forEach(function (park) {
        var can = []
        var cant = []
        var unknown = []
        park.rides.forEach(function (ride) {
          var status = heightStatus(inches, ride, companion)
          if (status === 'closed') return
          ride._heightStatus = status
          if (meetsHeightRule(status, ride)) {
            can.push(ride)
            totalCan++
            /* Crossing a threshold on this movement is the unlock moment; the tallest such
               ride is the one worth naming. */
            if (prevInches != null && !meetsHeightRule(heightStatus(prevInches, ride, companion), ride)) {
              if (!unlocked || ride.h > unlocked.h) unlocked = ride
            }
          } else if (status === 'unknown' || status === 'companion' || status === 'review') {
            unknown.push(ride)
            totalUnknown++
          } else {
            cant.push(ride)
            totalCant++
          }
        })
        /* Sorted by how close they are, so the nearest miss reads first — that is the one that
           decides whether a family waits a season or books now. */
        var nearMiss = cant.filter(function (r) { return r._heightStatus === 'near' })
          .sort(function (a, b) { return a.h - b.h })
        var accompanied = can.filter(function (r) { return needsCompanion(r._heightStatus, r) })
        structuredParks.push({
          park: park.name,
          url: park.url,
          heightConditionsMet: can.length,
          outsideHeightLimits: cant.length,
          needsRuleChecking: unknown.length,
          checkOtherRiderRules: can.filter(function (r) { return r._heightStatus !== 'now' }).map(function (r) { return r.n }),
          companionRequiredRides: accompanied.map(function (r) { return { name: r.n, belowInches: r.accompaniedBelow } }),
          eligibleRides: can.map(function (r) { return r.n }),
          nearMissRides: nearMiss.map(function (r) { return { name: r.n, requiredInches: r.h, shortfallInches: Number((r.h - inches).toFixed(2)) } }),
          blockedRides: cant.map(function (r) { return { name: r.n, requiredInches: r.h, maxInches: knownHeight(r.max) ? r.max : null } }),
          needsCheckingRides: unknown.map(function (r) { return { name: r.n, status: r._heightStatus } }),
        })
        var section = element('section', 'hchecker__park')
        var heading = element('h3')
        // The embedded ride data can select a build-rendered link by URL.
        var link = parkLinks.get(park.url)
        var parkName = link ? link.cloneNode(false) : element('span')
        parkName.textContent = park.name
        var count = can.length + ' meet the height rule' +
          (accompanied.length ? ' (' + accompanied.length + ' with a supervising companion)' : '') +
          (unknown.length ? ' · ' + unknown.length + ' need checking' : '')
        heading.append(parkName, ' ', element('small', '', count))
        section.append(heading)

        if (nearMiss.length) {
          var near = element('div', 'nearmiss')
          var title = nearMiss.length === 1 ? 'One ride is just out of reach' : nearMiss.length + ' rides are just out of reach'
          var nearList = element('ul', 'nearmiss__list')
          nearMiss.forEach(function (r) {
            var gap = r.h - inches
            // Show the fraction of the minimum height already reached.
            var pct = Math.max(4, Math.min(96, Math.round((inches / r.h) * 100)))
            var bar = element('span', 'nearmiss__bar')
            bar.setAttribute('aria-hidden', 'true')
            var fill = element('span', 'nearmiss__fill')
            fill.style.width = pct + '%'
            bar.append(fill)
            var item = element('li', 'nearmiss__item')
            item.append(element('span', 'nearmiss__gap', gapLabel(gap)), ' ' + r.n, bar,
              element('span', 'nearmiss__pct', pct + '% of the way there'))
            nearList.append(item)
          })
          near.append(element('p', 'nearmiss__title', title), nearList)
          section.append(near)
        }

        var rides = element('ul', 'ride-chiplist')
        can.forEach(function (r) {
          var note = needsCompanion(r._heightStatus, r) ? ' · with a supervising companion'
            : knownHeight(r.accompaniedBelow) && inches < r.accompaniedBelow ? ' · with your companion' : ''
          var item = element('li', '', r.n + note)
          if (unlocked && r.n === unlocked.n && r.h === unlocked.h) item.setAttribute('data-unlocked', '')
          rides.append(item)
        })
        cant.forEach(function (r) {
          var note = r._heightStatus === 'over' ? ' · exceeds ' + r.max + ' in maximum' : ''
          var item = element('li', '', r.n + note)
          item.setAttribute('data-blocked', '')
          item.setAttribute('data-need', String(r.h))
          rides.append(item)
        })
        unknown.forEach(function (r) {
          var reason = r._heightStatus === 'companion'
            ? companionRequirement(r)
            : r._heightStatus === 'review' ? 'check height and companion rules: ' + (r.note || 'companion rule not verified') : 'height unverified'
          var item = element('li', '', r.n + ' · ' + reason)
          item.setAttribute('data-unverified', '')
          rides.append(item)
        })
        section.append(rides)
        if (can.some(function (r) { return r._heightStatus !== 'now' })) {
          section.append(element('p', 'small muted', 'Height is one rule. Check other rider rules with the park.'))
          var listed = can.filter(function (r) { return otherRules(r).length })
          if (listed.length) {
            var rules = element('ul')
            listed.forEach(function (r) { rules.append(element('li', '', r.n + ': ' + otherRules(r).join(' '))) })
            var details = element('details', 'small')
            details.append(element('summary', '', 'Other rules recorded for ' + listed.length + (listed.length === 1 ? ' ride' : ' rides')), rules)
            section.append(details)
          }
        }
        output.append(section)
      })

      if (results) results.replaceChildren(output)
      if (canEl) canEl.textContent = String(totalCan)
      if (cantEl) cantEl.textContent = String(totalCant)
      if (unknownEl) unknownEl.textContent = String(totalUnknown)

      lastStructuredResult = {
        riderHeightInches: inches,
        riderHeightCm: cm,
        companion: {
          adult: Boolean(companion.adult),
          ageYears: Number.isInteger(companion.age) ? companion.age : null,
          heightInches: knownHeight(companion.heightIn) ? companion.heightIn : null,
        },
        summary: {
          heightConditionsMet: totalCan,
          outsideHeightLimits: totalCant,
          needsRuleChecking: totalUnknown,
        },
        parks: structuredParks,
        disclaimer: 'Height screens only recorded rules; unverified heights are never counted as cleared and attraction staff make the final eligibility determination.',
      }

      announceResult(
        (useMetric ? cm + ' centimetres' : inches + ' inches') + ': ' +
        totalCan + ' meet the recorded height rule, ' + totalCant + ' outside height limits, ' +
        totalUnknown + ' need checking. Attraction staff make the final eligibility determination.'
      )

      if (unlocked) announceUnlock(unlocked)
      /* C5: the one moment of earned warmth */
      if (totalCan > 0 && totalCant === 0 && totalUnknown === 0 && !window.__rrkAllClear) {
        window.__rrkAllClear = true
        var allClear = document.createElement('p')
        allClear.className = 'hchecker__toast'
        allClear.setAttribute('role', 'status')
        allClear.textContent = 'All recorded height rules are met. Attraction staff make the final eligibility determination.'
        document.querySelector('.hchecker') && document.querySelector('.hchecker').appendChild(allClear)
        setTimeout(function () { allClear.removeAttribute('data-open') }, 3000)
        setTimeout(function () { allClear.setAttribute('data-open', '') }, 50)
        setTimeout(function () { allClear.remove() }, 4500)
      }
    }

    function element (tag, className, content) {
      var node = document.createElement(tag)
      if (className) node.className = className
      if (content !== undefined) node.textContent = content
      return node
    }

    slider.addEventListener('input', function () {
      var inches = Number(slider.value)
      var prevValue = slider.getAttribute('data-prev')
      var prev = prevValue == null ? null : Number(prevValue)
      persist(inches)
      render(inches, isNaN(prev) ? null : prev)
      slider.setAttribute('data-prev', String(inches))
    })

    if (adult) adult.addEventListener('change', function () { render(Number(slider.value)) })

    function refreshCompanion () { render(Number(slider.value)) }
    if (companionAge) companionAge.addEventListener('input', refreshCompanion)
    if (companionHeight) companionHeight.addEventListener('input', refreshCompanion)

    if (unitToggle) {
      unitToggle.addEventListener('click', function () {
        useMetric = !useMetric
        unitToggle.textContent = useMetric ? 'Show inches' : 'Show centimetres'
        unitToggle.setAttribute('aria-pressed', String(useMetric))
        var unitLabel = document.querySelector('[data-height-unit-label]')
        if (unitLabel) unitLabel.textContent = useMetric ? 'cm' : 'inches'
        render(Number(slider.value))
      })
    }

    if (form) {
      form.addEventListener('submit', function (event) {
        event.preventDefault()
        var inches = Number(slider.value)
        if (!knownHeight(inches)) return
        persist(inches)
        render(inches)
        slider.setAttribute('data-prev', String(inches))
        if (event.agentInvoked && typeof event.respondWith === 'function') {
          event.respondWith(Promise.resolve(lastStructuredResult))
        }
      })
    }

    var initial = restore()
    slider.value = String(initial)
    slider.setAttribute('data-prev', String(initial))
    render(initial)
  })
})()
