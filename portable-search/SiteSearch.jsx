import { useEffect, useId, useRef, useState } from 'react'
import { createSearch, safeUrl } from './search.mjs'

/** Unstyled adapter: reuse the destination site's existing search classes and placement. */
export default function SiteSearch({ label = 'Search the site', placeholder = 'Search', legacyIndexPath }) {
  const id = useId()
  const input = useRef(null)
  const panel = useRef(null)
  const returnFocus = useRef(null)
  const engine = useRef(null)
  const revision = useRef(0)
  const timer = useRef(null)
  const focused = useRef(false)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [result, setResult] = useState({ items: [], message: 'Start typing to search.' })
  const [active, setActive] = useState(-1)

  function show() {
    returnFocus.current = document.activeElement
    setOpen(true)
  }
  function close() {
    revision.current++
    clearTimeout(timer.current)
    setOpen(false)
    returnFocus.current?.focus()
  }
  function search(value) {
    const request = ++revision.current
    clearTimeout(timer.current)
    setActive(-1)
    const text = value.trim()
    if (text.length < 2) { setResult({ items: [], message: 'Start typing to search.' }); return }
    setResult({ items: [], message: 'Searching…' })
    timer.current = setTimeout(async () => {
      try {
        const found = await engine.current.search(text)
        if (request !== revision.current) return
        const items = found.items.map(item => ({ ...item, url: safeUrl(item.url) })).filter(item => item.url)
        setResult({ ...found, items, message: items.length ? '' : `Nothing matched “${text}”.` })
      } catch {
        if (request === revision.current) setResult({ items: [], engine: 'error', message: 'Search is unavailable. Check your connection and try again.' })
      }
    }, 120)
  }
  useEffect(() => {
    if (!open) return
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    input.current.focus()
    return () => { document.body.style.overflow = overflow }
  }, [open])
  useEffect(() => {
    const key = event => {
      if (event.key === 'Escape' && open) { event.preventDefault(); close() }
      if (open && event.key === 'Tab') {
        const nodes = panel.current.querySelectorAll('input, button, a[href]')
        if (event.shiftKey && document.activeElement === nodes[0]) { event.preventDefault(); nodes[nodes.length - 1].focus() }
        else if (!event.shiftKey && document.activeElement === nodes[nodes.length - 1]) { event.preventDefault(); nodes[0].focus() }
      }
      const shortcut = event.key === '/' || (event.key === 'k' && (event.ctrlKey || event.metaKey))
      if (!open && shortcut) {
        if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || document.activeElement.isContentEditable) return
        event.preventDefault(); show()
      }
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [open])
  useEffect(() => () => { revision.current++; clearTimeout(timer.current) }, [])
  useEffect(() => {
    if (active >= 0) document.getElementById(`${id}-${active}`)?.scrollIntoView({ block: 'nearest' })
  }, [active, id])

  return <>
    <button type="button" className="site-search-open" onClick={show}>{label}</button>
    <div className="search-overlay" hidden={!open} data-pagefind-ignore onClick={event => { if (event.target === event.currentTarget) close() }}>
      <div className="search-panel" ref={panel} role="dialog" aria-modal="true" aria-label={label}>
        <div className="search-panel__field">
          <input ref={input} type="search" role="combobox" aria-label={label} placeholder={placeholder}
            autoComplete="off" spellCheck="false" value={query} aria-autocomplete="list"
            aria-controls={`${id}-results`} aria-expanded={open && result.items.length > 0}
            aria-activedescendant={active < 0 ? undefined : `${id}-${active}`}
            onFocus={() => {
              focused.current = true
              engine.current ||= createSearch({ legacyIndexPath })
              engine.current.warm().catch(() => {})
              search(query)
            }}
            onChange={event => { setQuery(event.target.value); if (focused.current) search(event.target.value) }}
            onKeyDown={event => {
              if (['ArrowDown', 'ArrowUp'].includes(event.key) && result.items.length) {
                event.preventDefault()
                const delta = event.key === 'ArrowDown' ? 1 : -1
                setActive(value => value < 0 ? (delta > 0 ? 0 : result.items.length - 1) : (value + delta + result.items.length) % result.items.length)
              }
              if (event.key === 'Enter' && active >= 0) { event.preventDefault(); document.getElementById(`${id}-${active}`).click() }
            }} />
          <button type="button" className="search-panel__close" aria-label="Close search" onClick={close}>Esc</button>
        </div>
        <div id={`${id}-results`} className="search-panel__results" role="listbox" aria-label="Search results" aria-live="polite" data-search-engine={result.engine}>
          {result.message && <p className="search-panel__hint">{result.message}</p>}
          {result.items.map((item, index) => <a key={item.url} id={`${id}-${index}`} className="search-result" role="option"
            aria-selected={active === index} data-active={active === index ? '' : undefined} href={item.url}>
            <strong>{item.title}</strong><span>{item.detail}</span>
          </a>)}
        </div>
      </div>
    </div>
  </>
}
