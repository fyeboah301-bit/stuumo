import { useState, useRef, useEffect } from 'react'
import Icon from './Icon'
import { TEXT, TEXT_MUTED, GREY_LIGHT, BORDER, SHADOW_LG, PURPLE_TINT } from '../styles/colors'

// Compact multi-select filter: trigger shows a count, dropdown has an optional
// search box and a checkbox-style list. value is an array; onChange(nextArray).
export default function MultiSelectFilter({ label, options, value, onChange, searchable = true, minWidth = 150 }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const ref = useRef(null)

  useEffect(() => {
    const h = e => { if (ref.current && !ref.current.contains(e.target)) { setOpen(false); setQ('') } }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [])

  const toggle = (o) => onChange(value.includes(o) ? value.filter(x => x !== o) : [...value, o])
  const filtered = options.filter(o => o.toLowerCase().includes(q.toLowerCase().trim()))
  const display = value.length === 0 ? label : value.length === 1 ? value[0] : `${value.length} selected`
  const active = value.length > 0

  return (
    <div ref={ref} style={{ position: 'relative', minWidth, flexShrink: 0 }}>
      <button type="button" onClick={() => setOpen(o => !o)}
        style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', padding: '12px 16px', border: `1.5px solid ${active ? '#6D28D9' : GREY_LIGHT}`, borderRadius: '50px', fontSize: '13px', fontFamily: 'inherit', color: active ? '#6D28D9' : TEXT, cursor: 'pointer', background: active ? PURPLE_TINT : '#fff', boxShadow: '0 1px 6px rgba(0,0,0,0.05)', fontWeight: active ? '700' : '500' }}>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{display}</span>
        <Icon name="chevronDown" size={15} color={active ? '#6D28D9' : TEXT_MUTED} style={{ flexShrink: 0, transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
      </button>
      {open && (
        <div style={{ position: 'absolute', top: 'calc(100% + 6px)', left: 0, zIndex: 40, minWidth: '230px', maxWidth: '300px', background: '#fff', border: BORDER, borderRadius: '14px', boxShadow: SHADOW_LG, padding: '8px' }}>
          {searchable && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 10px', marginBottom: '4px', border: `1px solid ${GREY_LIGHT}`, borderRadius: '10px' }}>
              <Icon name="search" size={14} color={TEXT_MUTED} />
              <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Search…"
                style={{ flex: 1, border: 'none', outline: 'none', fontSize: '13px', fontFamily: 'inherit', background: 'transparent', color: TEXT, minWidth: 0 }} />
            </div>
          )}
          {active && (
            <button type="button" onClick={() => onChange([])}
              style={{ width: '100%', textAlign: 'left', padding: '8px 10px', background: 'none', border: 'none', fontSize: '12px', color: TEXT_MUTED, cursor: 'pointer', fontFamily: 'inherit', fontWeight: '600' }}>Clear selection</button>
          )}
          <div style={{ maxHeight: '220px', overflowY: 'auto' }}>
            {filtered.length === 0 ? (
              <div style={{ padding: '10px', fontSize: '13px', color: TEXT_MUTED }}>No matches</div>
            ) : filtered.map(o => {
              const on = value.includes(o)
              return (
                <button type="button" key={o} onClick={() => toggle(o)}
                  style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', padding: '9px 10px', background: on ? PURPLE_TINT : 'transparent', border: 'none', borderRadius: '9px', fontSize: '13px', color: on ? '#6D28D9' : TEXT, fontWeight: on ? '700' : '500', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' }}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{o}</span>
                  {on && <Icon name="check" size={14} strokeWidth={3} color="#6D28D9" />}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
