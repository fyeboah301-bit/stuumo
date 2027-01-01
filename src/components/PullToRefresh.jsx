import { useEffect, useRef, useState } from 'react'
import { isNativeApp } from '../lib/platform'

// Native pull-to-refresh. Attaches to a scroll container (default the native
// #root scroller) and calls onRefresh() when the user pulls past the threshold.
export default function PullToRefresh({ onRefresh, scrollSelector = '#root' }) {
  const [pull, setPull] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const s = useRef({ startY: 0, atTop: false, pulling: false, dist: 0 })
  const THRESH = 72, MAX = 120

  useEffect(() => {
    if (!isNativeApp()) return
    const el = document.querySelector(scrollSelector)
    if (!el) return
    const st = s.current

    const onStart = (e) => {
      if (refreshing) return
      st.atTop = el.scrollTop <= 0
      st.startY = e.touches[0].clientY
      st.pulling = false
      st.dist = 0
    }
    const onMove = (e) => {
      if (refreshing) return
      if (!st.atTop) { st.atTop = el.scrollTop <= 0; st.startY = e.touches[0].clientY; return }
      const dy = e.touches[0].clientY - st.startY
      if (dy > 0 && el.scrollTop <= 0) {
        st.pulling = true
        st.dist = Math.min(dy * 0.5, MAX)
        setPull(st.dist)
        if (st.dist > 4 && e.cancelable) e.preventDefault()
      } else if (dy < 0) {
        st.pulling = false; st.dist = 0; setPull(0)
      }
    }
    const onEnd = async () => {
      if (refreshing) return
      if (st.pulling && st.dist >= THRESH) {
        setRefreshing(true); setPull(THRESH)
        try { await onRefresh?.() } catch { /* ignore */ }
        setRefreshing(false)
      }
      st.pulling = false; st.dist = 0; setPull(0)
    }

    el.addEventListener('touchstart', onStart, { passive: true })
    el.addEventListener('touchmove', onMove, { passive: false })
    el.addEventListener('touchend', onEnd, { passive: true })
    el.addEventListener('touchcancel', onEnd, { passive: true })
    return () => {
      el.removeEventListener('touchstart', onStart)
      el.removeEventListener('touchmove', onMove)
      el.removeEventListener('touchend', onEnd)
      el.removeEventListener('touchcancel', onEnd)
    }
  }, [onRefresh, refreshing, scrollSelector])

  if (!isNativeApp()) return null
  const y = (refreshing ? THRESH : pull)
  return (
    <div aria-hidden style={{ position: 'fixed', top: 'calc(env(safe-area-inset-top, 0px) - 6px)', left: 0, right: 0, display: 'flex', justifyContent: 'center', pointerEvents: 'none', zIndex: 40, transform: `translateY(${y}px)`, transition: s.current.pulling ? 'none' : 'transform 0.25s ease', opacity: y > 2 ? 1 : 0 }}>
      <div style={{ width: '34px', height: '34px', borderRadius: '50%', background: '#fff', boxShadow: '0 3px 12px rgba(23,16,40,0.18)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ width: '18px', height: '18px', border: '2.5px solid #E2D9F7', borderTopColor: '#6D28D9', borderRadius: '50%', transform: refreshing ? 'none' : `rotate(${pull * 3.2}deg)`, animation: refreshing ? 'ptr-spin 0.7s linear infinite' : 'none' }} />
      </div>
    </div>
  )
}
