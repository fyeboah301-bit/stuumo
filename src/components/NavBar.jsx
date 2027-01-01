import { useState, useEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'
import { BLUE, YELLOW, DARK_BLUE, TRANSITION } from '../styles/colors'
import Icon from './Icon'
import NotificationBell from './NotificationBell'
import Logo from './Logo'
import { isNativeApp } from '../lib/platform'

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(window.innerWidth < 900)
  useEffect(() => {
    const handler = () => setIsMobile(window.innerWidth < 900)
    window.addEventListener('resize', handler)
    return () => window.removeEventListener('resize', handler)
  }, [])
  return isMobile
}

export default function NavBar() {
  const { profile, signOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const isMobile = useIsMobile()
  const drawerRef = useRef(null)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10)
    window.addEventListener('scroll', onScroll)
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => { setMenuOpen(false) }, [location.pathname])

  const handleSignOut = async () => {
    await signOut()
    navigate('/')
    setMenuOpen(false)
  }

  const isActive = (path) => location.pathname === path

  const mobileLinkStyle = (path) => ({
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '14px 16px',
    fontSize: '15px',
    color: isActive(path) ? YELLOW : '#0B0B0B',
    textDecoration: 'none',
    fontWeight: isActive(path) ? '700' : '400',
    borderRadius: '10px',
    background: isActive(path) ? 'rgba(109,40,217,0.08)' : 'transparent',
    transition: TRANSITION,
    margin: '1px 0',
  })

  const teacherLinks = [
    { to: '/sessions',         label: 'Live sessions',     icon: 'video' },
    { to: '/booking-requests', label: 'Booking Requests',  icon: 'clipboard' },
    { to: '/messages',         label: 'Messages',          icon: 'chat' },
    { to: '/assignments',      label: 'Assignments',       icon: 'doc' },
    { to: '/dashboard',        label: 'My Dashboard',      icon: 'user' },
  ]

  const learnerLinks = [
    { to: '/teachers',     label: 'Find teachers',   icon: 'search' },
    { to: '/sessions',     label: 'Live sessions',   icon: 'video' },
    { to: '/booking',      label: 'Book a session',  icon: 'calendar' },
    { to: '/messages',     label: 'Messages',        icon: 'chat' },
    { to: '/assignments',  label: 'Assignments',     icon: 'doc' },
    { to: '/certificates', label: 'Certificates',    icon: 'doc' },
    ...(profile?.role === 'parent' ? [{ to: '/progress', label: 'My Children', icon: 'chart' }] : []),
    { to: '/dashboard',    label: 'My Dashboard',    icon: 'user' },
  ]

  const mobileLinks = profile?.role === 'teacher' ? teacherLinks : learnerLinks
  const isTeacher = profile?.role === 'teacher'

  if (isNativeApp()) {
    return (
      <nav style={{ background: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, zIndex: 200, borderBottom: '1px solid #E2E8F0', padding: '0.6rem 1rem', paddingTop: 'calc(0.6rem + env(safe-area-inset-top))' }}>
        <Link to="/" style={{ display: 'flex', alignItems: 'center', textDecoration: 'none' }}>
          <Logo variant="yellow" height={28} />
        </Link>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {profile && <NotificationBell />}
          {profile && (
            <button
              onClick={() => setMenuOpen((o) => !o)}
              aria-label="Account menu"
              style={{ padding: 0, border: 'none', background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
            >
              {profile.avatar_url ? (
                <img src={profile.avatar_url} alt="" style={{ width: '32px', height: '32px', borderRadius: '50%', objectFit: 'cover', border: '2px solid #E2E8F0' }} />
              ) : (
                <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#6B7280', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '13px', fontWeight: '800', color: '#FFFFFF' }}>
                  {profile.full_name?.charAt(0)}
                </div>
              )}
            </button>
          )}
        </div>

        {profile && menuOpen && (
          <>
            <div
              onClick={() => setMenuOpen(false)}
              style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.25)', zIndex: 199 }}
            />
            <div style={{ position: 'absolute', top: '100%', right: '12px', marginTop: '6px', width: '230px', background: '#FFFFFF', borderRadius: '14px', boxShadow: '0 16px 50px rgba(0,0,0,0.25)', border: '1px solid rgba(0,0,0,0.08)', padding: '12px', zIndex: 201 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '4px 6px 12px', borderBottom: '1px solid rgba(0,0,0,0.08)', marginBottom: '8px' }}>
                {profile.avatar_url ? (
                  <img src={profile.avatar_url} alt="" style={{ width: '40px', height: '40px', borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} />
                ) : (
                  <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: '#6B7280', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '16px', fontWeight: '800', color: '#FFFFFF', flexShrink: 0 }}>{profile.full_name?.charAt(0)}</div>
                )}
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '14px', fontWeight: '700', color: '#0B0B0B', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{profile.full_name}</div>
                  <div style={{ fontSize: '12px', color: 'rgba(0,0,0,0.55)', textTransform: 'capitalize' }}>{profile.role}</div>
                </div>
              </div>
              <Link to={profile?.role === 'parent' ? '/progress' : '/dashboard'} onClick={() => setMenuOpen(false)} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '11px 10px', fontSize: '14px', color: '#0B0B0B', textDecoration: 'none', borderRadius: '10px', fontWeight: '600' }}>
                <Icon name="user" size={17} /> {profile?.role === 'parent' ? 'My Children' : 'My Dashboard'}
              </Link>
              <Link to="/support" onClick={() => setMenuOpen(false)} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '11px 10px', fontSize: '14px', color: '#0B0B0B', textDecoration: 'none', borderRadius: '10px', fontWeight: '600' }}>
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.2"/><path d="M5 5l4.6 4.6M14.4 14.4 19 19M19 5l-4.6 4.6M9.6 14.4 5 19"/></svg> Help &amp; Support
              </Link>
              <button
                onClick={handleSignOut}
                style={{ width: '100%', marginTop: '4px', padding: '11px', background: 'rgba(192,54,44,0.08)', color: '#C0362C', border: '1px solid rgba(192,54,44,0.2)', borderRadius: '10px', fontSize: '14px', cursor: 'pointer', fontFamily: 'inherit', fontWeight: '700' }}
              >
                Log out
              </button>
            </div>
          </>
        )}
      </nav>
    )
  }

  return (
    <>
      <nav style={{
        background: scrolled
          ? 'rgba(255,255,255,0.97)'
          : '#FFFFFF',
        backdropFilter: scrolled ? 'blur(12px)' : 'none',
        WebkitBackdropFilter: scrolled ? 'blur(12px)' : 'none',
        padding: isMobile ? '0.75rem 1rem' : '0',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        position: 'sticky',
        top: 0,
        zIndex: 200,
        boxShadow: scrolled ? '0 2px 20px rgba(0,0,0,0.15)' : 'none',
        transition: 'box-shadow 0.3s ease, background 0.3s ease',
        borderBottom: '1px solid #E2E8F0',
        paddingLeft: isMobile ? '1rem' : '0',
        paddingRight: isMobile ? '1rem' : '0',
      }}>

        {/* LOGO */}
        <Link to="/dashboard" style={{ padding: isMobile ? '0' : '0.75rem 2rem', flexShrink: 0, display: 'flex', alignItems: 'center', textDecoration: 'none' }}>
          <Logo variant="yellow" height={isMobile ? 30 : 34} />
        </Link>

        {/* DESKTOP NAV */}
        {!isMobile && (
          <div style={{ display: 'flex', alignItems: 'center', flex: 1, paddingRight: '2rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', flex: 1, justifyContent: 'center' }}>
              {isTeacher ? (
                <>
                  <NavLink to="/sessions"         label="Live sessions"    isActive={isActive('/sessions')} />
                  <NavLink to="/booking-requests" label="Bookings"         isActive={isActive('/booking-requests')} />
                  <NavLink to="/messages"         label="Messages"         isActive={isActive('/messages')} />
                  <NavLink to="/assignments"      label="Assignments"      isActive={isActive('/assignments')} />
                  <NavLink to="/dashboard"        label="My Dashboard"     isActive={isActive('/dashboard')} />
                </>
              ) : (
                <>
                  <NavLink to="/teachers"    label="Find teachers"  isActive={isActive('/teachers')} />
                  <NavLink to="/sessions"    label="Live sessions"  isActive={isActive('/sessions')} />
                  <NavLink to="/booking"     label="Book a session" isActive={isActive('/booking')} />
                  <NavLink to="/messages"    label="Messages"       isActive={isActive('/messages')} />
                  <NavLink to="/assignments" label="Assignments"    isActive={isActive('/assignments')} />
                  {profile?.role === 'parent' && <NavLink to="/progress" label="My Children" isActive={isActive('/progress')} />}
                  {profile?.role !== 'parent' && <NavLink to="/dashboard"   label="My Dashboard"   isActive={isActive('/dashboard')} />}
                </>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
              <NotificationBell />

              <Link to="/dashboard" style={{ display: 'flex', alignItems: 'center', gap: '8px', textDecoration: 'none', padding: '6px 10px', borderRadius: '50px', background: isActive('/dashboard') ? 'rgba(0,0,0,0.06)' : 'rgba(0,0,0,0.03)', border: '1px solid rgba(0,0,0,0.1)', transition: TRANSITION }}>
                {profile?.avatar_url ? (
                  <img src={profile.avatar_url} alt="" style={{ width: '28px', height: '28px', borderRadius: '50%', objectFit: 'cover', border: '2px solid #E2E8F0', flexShrink: 0 }} />
                ) : (
                  <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: '#6B7280', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: '800', color: '#FFFFFF', flexShrink: 0 }}>
                    {profile?.full_name?.charAt(0)}
                  </div>
                )}
                <span style={{ fontSize: '13px', color: '#0B0B0B', fontWeight: '600', maxWidth: '80px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {profile?.full_name?.split(' ')[0]}
                </span>
              </Link>

              <button
                onClick={handleSignOut}
                style={{ padding: '7px 16px', border: '1px solid rgba(0,0,0,0.15)', color: '#6B7280', background: 'transparent', borderRadius: '50px', fontSize: '13px', cursor: 'pointer', fontFamily: 'inherit', fontWeight: '500', transition: TRANSITION }}
                onMouseEnter={e => { e.currentTarget.style.background = 'rgba(0,0,0,0.05)'; e.currentTarget.style.color = '#0B0B0B' }}
                onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#6B7280' }}
              >
                Log out
              </button>
            </div>
          </div>
        )}

        {/* MOBILE RIGHT */}
        {isMobile && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <NotificationBell />
            {profile?.avatar_url ? (
              <img src={profile.avatar_url} alt="" style={{ width: '32px', height: '32px', borderRadius: '50%', objectFit: 'cover', border: '2px solid #E2E8F0' }} />
            ) : (
              <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#6B7280', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '13px', fontWeight: '800', color: '#FFFFFF' }}>
                {profile?.full_name?.charAt(0)}
              </div>
            )}
            <button
              onClick={() => setMenuOpen(o => !o)}
              style={{ background: menuOpen ? 'rgba(0,0,0,0.08)' : 'rgba(0,0,0,0.04)', border: '1px solid rgba(0,0,0,0.12)', borderRadius: '8px', cursor: 'pointer', padding: '7px 9px', display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'center', justifyContent: 'center', transition: TRANSITION }}
              aria-label="Menu"
            >
              <div style={{ width: '18px', height: '2px', background: '#6B7280', borderRadius: '2px', transform: menuOpen ? 'rotate(45deg) translate(0px, 6px)' : 'none', transition: 'all 0.2s ease' }} />
              <div style={{ width: '18px', height: '2px', background: '#6B7280', borderRadius: '2px', opacity: menuOpen ? 0 : 1, transition: 'all 0.2s ease' }} />
              <div style={{ width: '18px', height: '2px', background: '#6B7280', borderRadius: '2px', transform: menuOpen ? 'rotate(-45deg) translate(0px, -6px)' : 'none', transition: 'all 0.2s ease' }} />
            </button>
          </div>
        )}
      </nav>

      {/* MOBILE DRAWER */}
      {isMobile && (
        <div
          ref={drawerRef}
          style={{
            position: 'fixed',
            top: '60px',
            left: 0,
            right: 0,
            bottom: menuOpen ? 0 : '100vh',
            zIndex: 199,
            pointerEvents: menuOpen ? 'all' : 'none',
          }}
        >
          <div
            onClick={() => setMenuOpen(false)}
            style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.4)', opacity: menuOpen ? 1 : 0, transition: 'opacity 0.25s ease' }}
          />

          <div style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            background: '#FFFFFF',
            borderRadius: '0 0 20px 20px',
            padding: '1rem',
            boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
            transform: menuOpen ? 'translateY(0)' : 'translateY(-20px)',
            opacity: menuOpen ? 1 : 0,
            transition: 'transform 0.25s ease, opacity 0.25s ease',
            maxHeight: '85vh',
            overflowY: 'auto',
          }}>

            {/* USER INFO */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 16px', background: 'rgba(0,0,0,0.08)', borderRadius: '12px', marginBottom: '12px', border: '1px solid rgba(0,0,0,0.1)' }}>
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt="" style={{ width: '44px', height: '44px', borderRadius: '50%', objectFit: 'cover', border: '2px solid #E2E8F0', flexShrink: 0 }} />
              ) : (
                <div style={{ width: '44px', height: '44px', borderRadius: '50%', background: '#6B7280', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px', fontWeight: '800', color: '#FFFFFF', flexShrink: 0 }}>
                  {profile?.full_name?.charAt(0)}
                </div>
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: '15px', fontWeight: '700', color: '#0B0B0B', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{profile?.full_name}</div>
                <div style={{ fontSize: '12px', color: 'rgba(0,0,0,0.6)', textTransform: 'capitalize', marginTop: '2px' }}>{profile?.role}</div>
              </div>
            </div>

            {/* LINKS */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', marginBottom: '12px' }}>
              {mobileLinks.map(({ to, label, icon }) => (
                <Link key={to} to={to} style={mobileLinkStyle(to)} onClick={() => setMenuOpen(false)}>
                  <Icon name={icon} size={19} color={isActive(to) ? '#6D28D9' : '#6B6676'} strokeWidth={isActive(to) ? 2 : 1.7} style={{ flexShrink: 0 }} />
                  <span>{label}</span>
                  {isActive(to) && <span style={{ marginLeft: 'auto', width: '6px', height: '6px', borderRadius: '50%', background: YELLOW, flexShrink: 0 }} />}
                </Link>
              ))}
            </div>

            <button
              onClick={handleSignOut}
              style={{ width: '100%', padding: '13px', background: 'rgba(0,0,0,0.08)', color: 'rgba(0,0,0,0.8)', border: '1px solid rgba(0,0,0,0.15)', borderRadius: '12px', fontSize: '14px', cursor: 'pointer', fontFamily: 'inherit', fontWeight: '600', transition: TRANSITION }}
            >
              Log out
            </button>
          </div>
        </div>
      )}
    </>
  )
}

function NavLink({ to, label, isActive }) {
  const [hovered, setHovered] = useState(false)
  return (
    <Link
      to={to}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        fontSize: '13.5px',
        color: isActive ? '#6D28D9' : hovered ? '#0B0B0B' : '#6B7280',
        textDecoration: 'none',
        fontWeight: isActive ? '700' : '400',
        padding: '1.1rem 14px',
        borderBottom: isActive ? `3px solid ${YELLOW}` : hovered ? '3px solid rgba(0,0,0,0.12)' : '3px solid transparent',
        transition: 'all 0.15s ease',
        whiteSpace: 'nowrap',
        letterSpacing: '0.01em',
        display: 'inline-flex',
        alignItems: 'center',
      }}
    >
      {label}
    </Link>
  )
}