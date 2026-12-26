/* =========================================================================
   Site-wide behaviour. No dependencies, no build step.
   Everything here is progressive: the site is fully readable with JS disabled.
   ========================================================================= */

(function () {
  'use strict'

  /* ---------- Mobile nav ------------------------------------------------- */

  function initNav () {
    var header = document.querySelector('[data-nav]')
    var toggle = header && header.querySelector('.nav-toggle')
    if (!header || !toggle) return
    toggle.addEventListener('click', function () {
      var open = header.hasAttribute('data-open')
      if (open) header.removeAttribute('data-open')
      else header.setAttribute('data-open', '')
      toggle.setAttribute('aria-expanded', String(!open))
    })
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && header.hasAttribute('data-open')) {
        header.removeAttribute('data-open')
        toggle.setAttribute('aria-expanded', 'false')
        toggle.focus()
      }
    })
  }

  /* ---------- Sortable tables -------------------------------------------- */

  function cellValue (row, index, type) {
    var cell = row.children[index]
    if (!cell) return type === 'number' ? -Infinity : ''
    var marked = cell.hasAttribute('data-value') ? cell : cell.querySelector('[data-value]')
    var explicit = marked ? marked.getAttribute('data-value') : null
    var text = explicit != null ? explicit : cell.textContent.trim()
    if (type === 'number') {
      var n = parseFloat(String(text).replace(/[^0-9.\-]/g, ''))
      return isNaN(n) ? -Infinity : n
    }
    return text.toLowerCase()
  }

  function initSortableTables () {
    document.querySelectorAll('table[data-sortable]').forEach(function (table) {
      var body = table.tBodies[0]
      if (!body) return
      table.querySelectorAll('thead th[data-sort-index]').forEach(function (th) {
        th.setAttribute('role', 'button')
        th.setAttribute('tabindex', '0')
        function sort () {
          var index = Number(th.getAttribute('data-sort-index'))
          var type = th.getAttribute('data-sort-type') || 'text'
          var asc = th.getAttribute('aria-sort') !== 'ascending'
          table.querySelectorAll('thead th').forEach(function (other) { other.removeAttribute('aria-sort') })
          th.setAttribute('aria-sort', asc ? 'ascending' : 'descending')
          var rows = Array.prototype.slice.call(body.rows)
          rows.sort(function (a, b) {
            var va = cellValue(a, index, type)
            var vb = cellValue(b, index, type)
            if (va < vb) return asc ? -1 : 1
            if (va > vb) return asc ? 1 : -1
            return 0
          })
          applySort(body, rows)
        }
        th.addEventListener('click', sort)
        th.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sort() }
        })
      })
    })
  }

  /* ---------- Search ------------------------------------------------------ */

  var searchIndexes = {}
  var searchLoads = {}

  function loadIndex (cold) {
    var compressed = Boolean(cold && window.DecompressionStream)
    var url = compressed ? '/search-index.json.gz' : '/search-index.json'
    if (searchIndexes[url]) return Promise.resolve(searchIndexes[url])
    if (searchLoads[url]) return searchLoads[url]
    searchLoads[url] = fetch(url).then(function (r) {
      if (!r.ok) throw new Error('Search index unavailable')
      if (compressed) return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json()
      return r.json()
    }).then(function (data) {
      if (!Array.isArray(data.items)) throw new Error('Invalid search index')
      searchIndexes[url] = data.items
      return data.items
    }).catch(function (error) {
      delete searchLoads[url]
      if (!compressed && searchIndexes['/search-index.json.gz']) return searchIndexes['/search-index.json.gz']
      throw error
    })
    return searchLoads[url]
  }

  function scoreItem (item, query) {
    var title = item.t.toLowerCase()
    var idx = title.indexOf(query)
    if (idx === 0) return 100 - title.length * 0.05
    if (idx > 0) return 70 - idx
    if (item.k && item.k.indexOf(query) > -1) return 40
    // Loose subsequence match on the title for typo-ish input.
    var qi = 0
    for (var i = 0; i < title.length && qi < query.length; i++) {
      if (title[i] === query[qi]) qi++
    }
    return qi === query.length ? 15 : -1
  }

  // Keep module syntax out of this classic script so older browsers can use legacy search.
  var pagefindLoading = null
  function loadPagefind () {
    if (pagefindLoading) return pagefindLoading
    pagefindLoading = new Promise(function (resolve, reject) {
      var script = document.createElement('script')
      if (!('noModule' in script) || !window.WebAssembly || !window.Worker || !window.DecompressionStream) {
        reject(new Error('Full-text search is unsupported'))
        return
      }
      script.type = 'module'
      script.src = '/assets/js/search-pagefind.js?v=2'
      script.onload = function () {
        if (window.parkSearch) resolve(window.parkSearch)
        else reject(new Error('Full-text search unavailable'))
      }
      script.onerror = function () { reject(new Error('Full-text search unavailable')) }
      document.head.appendChild(script)
    })
    return pagefindLoading
  }

  function deadline (promise) {
    return new Promise(function (resolve, reject) {
      var timer = setTimeout(function () { reject(new Error('Search timed out')) }, 8000)
      promise.then(function (value) { clearTimeout(timer); resolve(value) }, function (error) {
        clearTimeout(timer); reject(error)
      })
    })
  }

  function safeSearchUrl (value) {
    // Results belong to this standalone site, never a merged index or another origin.
    if (typeof value !== 'string' || !/^\/(?!\/)/.test(value) || /[\\\s\u0000-\u001f]/.test(value)) return null
    try {
      var url = new URL(value, location.href)
      return url.origin === location.origin ? url.pathname + url.search + url.hash : null
    } catch (_) { return null }
  }

  function initSearch () {
    var overlay = document.querySelector('[data-search-overlay]')
    var input = document.querySelector('[data-search-input]')
    var results = document.querySelector('[data-search-results]')
    if (!overlay || !input || !results) return

    var lastFocus = null
    var active = -1
    var revision = 0
    var timer = null
    var focused = false
    var firstSearchPresented = false
    var previousOverflow = ''

    function open () {
      lastFocus = document.activeElement
      overlay.hidden = false
      previousOverflow = document.body.style.overflow
      document.body.style.overflow = 'hidden'
      setTimeout(function () { if (!overlay.hidden) input.focus() }, 10)
    }
    function close () {
      revision++
      clearTimeout(timer)
      overlay.hidden = true
      document.body.style.overflow = previousOverflow
      input.removeAttribute('aria-activedescendant')
      input.setAttribute('aria-expanded', 'false')
      if (lastFocus && lastFocus.focus) lastFocus.focus()
    }

    function reset () {
      active = -1
      results.textContent = ''
      results.removeAttribute('data-search-engine')
      input.removeAttribute('aria-activedescendant')
      input.setAttribute('aria-expanded', 'false')
    }

    function hint (text) {
      var p = document.createElement('p')
      p.className = 'search-panel__hint'
      p.textContent = text
      results.appendChild(p)
    }

    function render (items, query, engine) {
      reset()
      results.setAttribute('data-search-engine', engine)
      firstSearchPresented = true
      items.forEach(function (item) {
        var href = safeSearchUrl(item.u)
        if (!href) return
        var a = document.createElement('a')
        a.className = 'search-result'
        a.setAttribute('role', 'option')
        a.setAttribute('aria-selected', 'false')
        a.id = 'search-result-' + results.children.length
        a.href = href
        var title = document.createElement('strong')
        var text = String(item.t || '')
        var at = text.toLowerCase().indexOf(query.toLowerCase())
        if (at < 0) title.textContent = text
        else {
          title.appendChild(document.createTextNode(text.slice(0, at)))
          var mark = document.createElement('mark')
          mark.textContent = text.slice(at, at + query.length)
          title.appendChild(mark)
          title.appendChild(document.createTextNode(text.slice(at + query.length)))
        }
        var detail = document.createElement('span')
        detail.textContent = item.c || ''
        a.appendChild(title)
        a.appendChild(detail)
        results.appendChild(a)
      })
      input.setAttribute('aria-expanded', String(results.children.length > 0))
      if (!results.children.length) hint('Nothing matched “' + query + '”.')
    }

    function legacy (query) {
      return deadline(loadIndex(!firstSearchPresented)).then(function (items) {
        var q = query.toLowerCase()
        return items.map(function (item) { return { item: item, score: scoreItem(item, q) } })
          .filter(function (entry) { return entry.score > 0 })
          .sort(function (a, b) { return b.score - a.score })
          .slice(0, 24).map(function (entry) { return entry.item })
      })
    }

    function search () {
      var request = ++revision
      clearTimeout(timer)
      reset()
      var query = input.value.trim()
      if (query.length < 2) {
        hint('Start typing — every ride, restaurant, snack, and guide on the site is searchable.')
        return
      }
      hint('Searching…')
      timer = setTimeout(function () {
        var current = function () { return request === revision && !overlay.hidden }
        var recover = function (engine) {
          if (!current()) return
          return legacy(query).then(function (items) {
            if (current()) render(items, query, engine)
          })
        }
        deadline(loadPagefind().then(function (engine) { return engine(query, firstSearchPresented) }))
          .then(function (items) {
            if (!current()) return
            if (items.length) render(items, query, 'pagefind')
            else return recover('legacy-recovery')
          }, function () { return recover('legacy-fallback') }).catch(function () {
            if (!current()) return
            reset()
            results.setAttribute('data-search-engine', 'error')
            firstSearchPresented = true
            hint('Search is unavailable. Check your connection and try again.')
          })
      }, 120)
    }

    function move (delta) {
      var nodes = results.querySelectorAll('.search-result')
      if (!nodes.length) return
      if (active > -1 && nodes[active]) {
        nodes[active].removeAttribute('data-active')
        nodes[active].setAttribute('aria-selected', 'false')
      }
      active = active < 0 ? (delta > 0 ? 0 : nodes.length - 1) : (active + delta + nodes.length) % nodes.length
      nodes[active].setAttribute('data-active', '')
      nodes[active].setAttribute('aria-selected', 'true')
      nodes[active].scrollIntoView({ block: 'nearest' })
      /* The highlight is a custom attribute, so without this the listbox looks navigable but
         announces nothing: focus never leaves the input and no option is ever "current". */
      if (nodes[active].id) input.setAttribute('aria-activedescendant', nodes[active].id)
    }

    document.querySelectorAll('[data-search-open]').forEach(function (b) { b.addEventListener('click', open) })
    document.querySelectorAll('[data-search-close]').forEach(function (b) { b.addEventListener('click', close) })
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close() })

    input.addEventListener('focus', function () {
      focused = true
      deadline(loadPagefind().then(function (engine) { return engine(null) })).catch(function () {})
      search()
    })
    input.addEventListener('input', function () { if (focused) search() })
    window.addEventListener('online', function () { if (focused && !overlay.hidden) search() })
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); move(1) }
      else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1) }
      else if (e.key === 'Enter') {
        var nodes = results.querySelectorAll('.search-result')
        if (active > -1 && nodes[active]) { e.preventDefault(); nodes[active].click() }
      }
    })

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !overlay.hidden) { close(); return }
      if (e.key === 'Tab' && !overlay.hidden) {
        var controls = overlay.querySelectorAll('input, button, a[href]')
        var first = controls[0]
        var last = controls[controls.length - 1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
      if ((e.key === '/' || (e.key === 'k' && (e.metaKey || e.ctrlKey))) && overlay.hidden) {
        var tag = (document.activeElement && document.activeElement.tagName) || ''
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || document.activeElement.isContentEditable) return
        e.preventDefault()
        open()
      }
    })
  }

  /* ---------- Connectivity ------------------------------------------------ */

  function initConnectivity () {
    var note = document.createElement('div')
    note.className = 'offline-note'
    note.setAttribute('role', 'status')
    note.textContent = 'Offline — showing your saved copy'
    document.body.appendChild(note)
    function update () {
      if (navigator.onLine) document.body.removeAttribute('data-offline')
      else document.body.setAttribute('data-offline', '')
    }
    addEventListener('online', update)
    addEventListener('offline', update)
    update()
  }

  /* ---------- Service worker ---------------------------------------------- */

  function initServiceWorker () {
    if (!('serviceWorker' in navigator)) return
    if (location.protocol !== 'https:' && location.hostname !== 'localhost') return
    addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(function () { /* offline support is optional */ })
    })
  }

  /* ---------- Sort motion -------------------------------------------------- */

  var REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)')

  /**
   * FLIP row sort: rows glide from their old position to their new one instead of snapping.
   * Ported from the Bolt dossier comp — measured against the site's own table markup, and
   * skipped entirely under reduced motion where the reorder is instant, as before.
   */
  function applySort (body, rows) {
    if (REDUCED_MOTION.matches) {
      rows.forEach(function (row) { body.appendChild(row) })
      return
    }
    var before = rows.map(function (row) { return row.getBoundingClientRect().top })
    rows.forEach(function (row) { body.appendChild(row) })
    rows.forEach(function (row, i) {
      var delta = before[i] - row.getBoundingClientRect().top
      if (!delta) return
      row.style.transition = 'none'
      row.style.transform = 'translateY(' + delta + 'px)'
      requestAnimationFrame(function () {
        row.style.transition = 'transform .3s cubic-bezier(.22,.61,.36,1)'
        row.style.transform = ''
      })
    })
    setTimeout(function () {
      rows.forEach(function (row) { row.style.transition = '' })
    }, 400)
  }

  /* ---------- Scroll reveal ------------------------------------------------- */

  /* One restrained fade-and-rise as a band enters the viewport — the class is added by
     JavaScript only, so the page without JS renders exactly as it always has. */
  function initReveal () {
    /* Never hide anything in a hidden tab: observers and frames are throttled there, and a
       page that loaded in the background must not still be invisible when it is focused. */
    if (REDUCED_MOTION.matches || document.hidden) return
    var bands = document.querySelectorAll('main .band')
    if (!bands.length || !('IntersectionObserver' in window)) return
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add('is-revealed')
          obs.unobserve(e.target)
        }
      })
    }, { threshold: 0.08 })
    bands.forEach(function (el) {
      el.classList.add('reveal')
      obs.observe(el)
    })
    /* Failsafe: whatever throttling did or did not fire, nothing stays hidden for long. */
    setTimeout(function () {
      bands.forEach(function (el) { el.classList.add('is-revealed') })
      obs.disconnect()
    }, 1500)
  }

  /* ---------- Go ---------------------------------------------------------- */

  function ready (fn) {
    if (document.readyState !== 'loading') fn()
    else document.addEventListener('DOMContentLoaded', fn)
  }

  /* The masthead reacts to the page having moved. A float-glass chrome adds the duck:
     scrolling down hands the viewport to the content, scrolling up brings the pill back.
     Reduced motion keeps the pill on screen; keyboard focus always reveals it — a tab stop
     inside hidden chrome would be a trap. Handled inline on the passive scroll event, not
     behind requestAnimationFrame: rAF starves in occluded views and the work here is a few
     comparisons, so the throttle bought nothing the browser's own scroll coalescing doesn't. */
  function initHeaderScroll () {
    var header = document.querySelector('.site-header')
    if (!header) return
    var floating = header.getAttribute('data-chrome') === 'float-glass'
    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    var lastY = window.scrollY
    var scrolledNow = null
    var hiddenNow = false
    function update () {
      var y = window.scrollY
      var scrolled = y > 80
      if (scrolled !== scrolledNow) {
        scrolledNow = scrolled
        if (scrolled) header.setAttribute('data-scrolled', '')
        else header.removeAttribute('data-scrolled')
      }
      if (floating && !reduceMotion) {
        if (!hiddenNow && y > 160 && y > lastY + 4 && !header.hasAttribute('data-open')) {
          hiddenNow = true
          header.setAttribute('data-hidden', '')
        } else if (hiddenNow && (y < lastY - 4 || y <= 160)) {
          hiddenNow = false
          header.removeAttribute('data-hidden')
        }
      }
      lastY = y
    }
    window.addEventListener('scroll', update, { passive: true })
    if (floating) {
      header.addEventListener('focusin', function () {
        hiddenNow = false
        header.removeAttribute('data-hidden')
      })
    }
    update()
  }

  /* ---------- Return-visitor greeting ----------------------------------------- */

  function initWelcomeBack () {
    var hasFood, hasHeight
    try {
      hasFood = !!localStorage.getItem('rrg-food')
      hasHeight = !!localStorage.getItem('rrg-height')
    } catch (e) { return }
    if (!hasFood && !hasHeight) return
    try { if (sessionStorage.getItem('rrg-welcomed')) return } catch (e) { }
    var bar = document.createElement('div')
    bar.className = 'welcome-back'
    bar.setAttribute('role', 'status')
    bar.innerHTML = 'Welcome back — your list is still here. <a href="/tools/food-tracker/">Open your tracker</a>'
    var close = document.createElement('button')
    close.className = 'welcome-back__close'
    close.setAttribute('aria-label', 'Dismiss')
    close.textContent = '×'
    close.addEventListener('click', function () { bar.remove() })
    bar.appendChild(close)
    var main = document.querySelector('main')
    if (main && main.parentNode) main.parentNode.insertBefore(bar, main)
    try { sessionStorage.setItem('rrg-welcomed', '1') } catch (e) { }
  }

  /* ---------- Data saver --------------------------------------------------- */

  /* The hero loop is 0.6 MB, but a visitor on a metered plan who asked their browser to save
     data gets the poster and nothing else. The poster already sits beneath the video, so
     removing the element is the whole change — zero video bytes, same first paint. */
  function initDataSaver () {
    var conn = navigator.connection
    if (conn && conn.saveData) {
      var video = document.querySelector('.hero__video')
      if (video) video.parentNode.removeChild(video)
    }
  }

  /* A decorative landing moment only: no keyboard focus, no pointer capture, and no retained DOM
     after the three-second flight. Hidden tabs skip it so nothing launches when a reader returns. */
  /* ---------- Haunt countdown (view-time state, no intervals) ---------------- */

  /* Calendar-day arithmetic uses UTC only as a serial day number. The visitor's current instant
     is first converted to the park's IANA zone, so DST and a distant viewer cannot shift a label. */
  function dayNumber (iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return null
    var ms = Date.parse(iso + 'T00:00:00Z')
    if (isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== iso) return null
    return ms / 86400000
  }

  function parkToday (now, timeZone) {
    if (!timeZone || typeof Intl === 'undefined' || !Intl.DateTimeFormat) return null
    try {
      var parts = new Intl.DateTimeFormat('en-US', {
        timeZone: timeZone, year: 'numeric', month: '2-digit', day: '2-digit'
      }).formatToParts(now)
      var values = {}
      parts.forEach(function (part) { values[part.type] = part.value })
      var iso = values.year + '-' + values.month + '-' + values.day
      var number = dayNumber(iso)
      return number == null ? null : { iso: iso, number: number }
    } catch (e) { return null } // Unknown zone or unavailable Intl: retain the true static label.
  }

  /* The build stamps confirmed ISO dates and a true static state line. This replaces it once at
     view time; an unknown park zone leaves the static line untouched. */
  function initHauntCountdown () {
    var cards = document.querySelectorAll('[data-countdown]')
    if (!cards.length) return
    var now = new Date()
    var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    function shortDate (iso) { return MONTHS[Number(iso.slice(5, 7)) - 1] + ' ' + Number(iso.slice(8, 10)) }
    Array.prototype.forEach.call(cards, function (el) {
      var startDate = el.getAttribute('data-start')
      var endDate = el.getAttribute('data-end')
      var start = dayNumber(startDate)
      var end = dayNumber(endDate)
      var today = parkToday(now, el.getAttribute('data-countdown-time-zone'))
      var state = el.querySelector('[data-countdown-state]')
      if (start == null || end == null || end < start || !today || !state) return
      var label, tone
      if (today.number < start) {
        var days = start - today.number
        label = days > 1 ? 'Season begins in ' + days + ' days' : 'Season begins tomorrow'
        tone = days <= 14 ? 'soon' : 'ahead'
      } else if (today.number <= end) {
        var left = end - today.number
        label = left >= 2 ? 'Season underway · check event dates' : 'Season ends ' + shortDate(endDate) + ' · check dates'
        tone = 'live'
      } else {
        label = 'Ended for the season'
        tone = 'past'
      }
      state.textContent = label
      el.setAttribute('data-countdown-tone', tone)
    })
  }

  /* Cached homepages retire a seasonal section after the last represented park's local date.
     Missing or invalid zones retain the static section until the next build. */
  function initSeasonExpiry () {
    var now = new Date()
    Array.prototype.forEach.call(document.querySelectorAll('[data-season-until]'), function (el) {
      var until = el.getAttribute('data-season-until')
      var today = parkToday(now, el.getAttribute('data-season-time-zone'))
      if (today && dayNumber(until) != null && today.iso > until) el.remove()
    })
  }

  function initLandingBats () {
    var stage = document.querySelector('[data-landing-bats]')
    if (!stage) return
    if (REDUCED_MOTION.matches || document.hidden) { stage.remove(); return }
    window.setTimeout(function () { stage.remove() }, 3400)
  }

  ready(function () {
    initNav()
    initHeaderScroll()
    initSortableTables()
    initSearch()
    initConnectivity()
    initWelcomeBack()
    initDataSaver()
    initSeasonExpiry()
    initLandingBats()
    initHauntCountdown()
    initReveal()
    initServiceWorker()
  })
})()
