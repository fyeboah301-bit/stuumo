import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { isNativeApp } from '../lib/platform'
import Icon from './Icon'

const TABS = {
  teacher: [
    { to: '/dashboard', label: 'Home', icon: 'home' },
    { to: '/booking-requests', label: 'Requests', icon: 'clipboard' },
    { to: '/sessions', label: 'Sessions', icon: 'video' },
    { to: '/messages', label: 'Messages', icon: 'chat' },
    { to: '/referrals', label: 'Earn', icon: 'gift' },
  ],
  parent: [
    { to: '/progress', label: 'Home', icon: 'home' },
    { to: '/teachers', label: 'Tutors', icon: 'search' },
    { to: '/booking', label: 'Book', icon: 'calendar' },
    { to: '/sessions', label: 'Sessions', icon: 'video' },
    { to: '/messages', label: 'Messages', icon: 'chat' },
  ],
  learner: [
    { to: '/dashboard', label: 'Home', icon: 'home' },
    { to: '/teachers', label: 'Tutors', icon: 'search' },
    { to: '/booking', label: 'Book', icon: 'calendar' },
    { to: '/sessions', label: 'Sessions', icon: 'video' },
    { to: '/messages', label: 'Messages', icon: 'chat' },
  ],
}
const HIDDEN = ['/login', '/register', '/reset-password']
const ACTIVE = '#6D28D9'
const INACTIVE = '#A39DB0'

export default function BottomTabBar() {
  const { user, profile } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const path = location.pathname
  const [kbOpen, setKbOpen] = useState(false)
  const hidden = !isNativeApp() || !user || path === '/' || HIDDEN.includes(path) || path.startsWith('/call/') || kbOpen

  useEffect(() => {
    const scroller = document.getElementById('root') || document.body
    if (hidden) { scroller.style.paddingBottom = ''; return }
    scroller.style.paddingBottom = 'calc(64px + env(safe-area-inset-bottom))'
    return () => { scroller.style.paddingBottom = '' }
  }, [hidden])

  useEffect(() => {
    if (!isNativeApp()) return
    let showH, hideH
    import('@capacitor/keyboard').then(({ Keyboard }) => {
      Keyboard.addListener('keyboardWillShow', () => setKbOpen(true)).then(h => { showH = h })
      Keyboard.addListener('keyboardWillHide', () => setKbOpen(false)).then(h => { hideH = h })
    }).catch(() => {})
    return () => { showH && showH.remove(); hideH && hideH.remove() }
  }, [])

  if (hidden) return null
  const tabs = TABS[profile?.role] || TABS.learner
  const active = (to) => path === to || path.startsWith(to + '/')

  return (
    <nav style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 300, background: 'rgba(255,255,255,0.94)', backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)', borderTop: '1px solid #ECEAF1', display: 'flex', boxShadow: '0 -1px 12px rgba(23,16,40,0.04)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
      {tabs.map(t => {
        const on = active(t.to)
        return (
          <button key={t.to} onClick={() => navigate(t.to)} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '4px', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', padding: '9px 2px 8px' }}>
            <Icon name={t.icon} size={22} color={on ? ACTIVE : INACTIVE} strokeWidth={on ? 2 : 1.7} style={{ transform: on ? 'translateY(-1px)' : 'none', transition: 'all 0.15s' }} />
            <span style={{ fontSize: '10.5px', fontWeight: on ? '700' : '500', color: on ? ACTIVE : INACTIVE }}>{t.label}</span>
          </button>
        )
      })}
    </nav>
  )
}
