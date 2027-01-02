import { useState, useEffect, Fragment } from 'react'
import Logo from '../components/Logo'
import { supabase } from '../lib/supabase'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useLoginPrompt } from '../context/LoginPrompt'
import {
  BLUE, YELLOW, DARK_BLUE, LIGHT_BLUE, GREY_BG, GREY_LIGHT,
  TEXT, TEXT_MUTED, GRADIENT_BLUE, GRADIENT_HERO,
  SHADOW_LG, SHADOW_XL, SHADOW_BLUE, SHADOW_YELLOW,
  TRANSITION, BORDER,
} from '../styles/colors'
import Icon from '../components/Icon'
import SubjectTile from '../components/SubjectTile'
import { subjectTheme } from '../styles/subjectThemes'
import NavBar from '../components/NavBar'
import PublicNav from '../components/PublicNav'
import Footer from '../components/Footer'
import { isNativeApp } from '../lib/platform'
import heroImg from '../assets/images/hero.png'
import usePageMeta from '../hooks/usePageMeta'
import PullToRefresh from '../components/PullToRefresh'

const toMin = (t) => { const [h, m] = t.slice(0, 5).split(':').map(Number); return h * 60 + m }

const shade = (hex, pct) => {
  const n = parseInt(String(hex).replace('#', ''), 16)
  const r = Math.round(((n >> 16) & 255) * (1 - pct))
  const g = Math.round(((n >> 8) & 255) * (1 - pct))
  const b = Math.round((n & 255) * (1 - pct))
  return `rgb(${r}, ${g}, ${b})`
}

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(window.innerWidth < 769)
  useEffect(() => {
    const handler = () => setIsMobile(window.innerWidth < 769)
    window.addEventListener('resize', handler)
    return () => window.removeEventListener('resize', handler)
  }, [])
  return isMobile
}

function useCountdown(targetDate) {
  const [timeLeft, setTimeLeft] = useState(null)
  useEffect(() => {
    const calc = () => {
      const diff = new Date(targetDate) - new Date()
      if (diff <= 0) { setTimeLeft(null); return }
      setTimeLeft({
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((diff / (1000 * 60)) % 60),
        seconds: Math.floor((diff / 1000) % 60),
      })
    }
    calc()
    const interval = setInterval(calc, 1000)
    return () => clearInterval(interval)
  }, [targetDate])
  return timeLeft
}

function Countdown({ targetDate }) {
  const t = useCountdown(targetDate)
  if (!t) return (
    <span style={{ fontSize: '12px', background: '#F5F5F5', color: '#0B0B0B', padding: '4px 12px', borderRadius: '50px', fontWeight: '800' }}>
      Starting soon
    </span>
  )
  const pad = n => String(n).padStart(2, '0')
  const units = t.days > 0
    ? [['D', t.days], ['H', t.hours], ['M', t.minutes]]
    : [['H', t.hours], ['M', t.minutes], ['S', t.seconds]]
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
      <span style={{ fontSize: '11px', color: TEXT_MUTED, fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Starts in</span>
      <div style={{ display: 'flex', gap: '4px' }}>
        {units.map(([label, val]) => (
          <div key={label} style={{ background: '#F5F5F5', borderRadius: '8px', padding: '5px 8px', textAlign: 'center', minWidth: '38px', boxShadow: SHADOW_BLUE }}>
            <div style={{ fontFamily: 'Inter, system-ui, sans-serif', fontSize: '15px', fontWeight: '700', color: '#0B0B0B', lineHeight: 1 }}>{pad(val)}</div>
            <div style={{ fontSize: '8px', color: 'rgba(0,0,0,0.7)', textTransform: 'uppercase', fontWeight: '700', letterSpacing: '0.5px', marginTop: '2px' }}>{label}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

function SpotsMeter({ spotsLeft, maxSpots }) {
  const pct = Math.max(0, Math.min(100, (spotsLeft / maxSpots) * 100))
  const color = spotsLeft === 0 ? '#6B7280' : spotsLeft <= 3 ? '#0B0B0B' : '#6D28D9'
  const bg = spotsLeft === 0 ? '#F5F5F5' : spotsLeft <= 3 ? '#F5F5F5' : '#F5F5F5'
  const textColor = spotsLeft === 0 ? '#6B7280' : spotsLeft <= 3 ? '#0B0B0B' : '#0B0B0B'
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: '12px', color: textColor, fontWeight: '700', background: bg, padding: '2px 9px', borderRadius: '50px' }}>
          {spotsLeft === 0 ? 'Full' : `${spotsLeft} spot${spotsLeft !== 1 ? 's' : ''} left`}
        </span>
        <span style={{ fontSize: '11px', color: TEXT_MUTED, fontWeight: '500' }}>{maxSpots} max</span>
      </div>
      <div style={{ height: '6px', background: '#E2E8F0', borderRadius: '50px', overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${pct}%`, background: color, borderRadius: '50px', transition: 'width 0.4s ease' }} />
      </div>
    </div>
  )
}

export default function LiveSessions() {
  usePageMeta('Live Sessions', 'Join live online classes with verified teachers from anywhere.')

  const { user, profile } = useAuth()
  const promptLogin = useLoginPrompt()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const isMobile = useIsMobile()
  const [sessions, setSessions] = useState([])
  const [myEnrollments, setMyEnrollments] = useState({})
  const [enrollmentCounts, setEnrollmentCounts] = useState({})
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [enrolling, setEnrolling] = useState(null)
  const [children, setChildren] = useState([])
  const [enrollPickerId, setEnrollPickerId] = useState(null)
  const [pickedIds, setPickedIds] = useState([])
  const [message, setMessage] = useState('')
  const [tab, setTab] = useState('upcoming')
  const [search, setSearch] = useState('')
  const [filterSubject, setFilterSubject] = useState(searchParams.get('subject') || '')
  const [filterTeacher, setFilterTeacher] = useState('')
  const [priceMin, setPriceMin] = useState('')
  const [priceMax, setPriceMax] = useState('')
  const [showPricePop, setShowPricePop] = useState(false)
  const [form, setForm] = useState({ title: '', subject: '', session_date: '', start_time: '', end_time: '', max_spots: 20, price: 0 })

  useEffect(() => { fetchSessions(); if (user) fetchMyEnrollments() }, [user])

  useEffect(() => {
    if (!user) return
    if (profile?.role === 'parent') {
      supabase.from('profiles').select('id, full_name, grade').eq('parent_id', user.id).then(({ data }) => {
        setChildren(data || [])
      })
    }
    fetchMyEnrollments()
  }, [user, profile])

  const fetchSessions = async () => {
    let query = supabase
      .from('live_sessions')
      .select(`*, teachers (id, hourly_rate, profiles (full_name, avatar_url), reviews (rating))`)
      .is('deleted_at', null)
      .order('session_date', { ascending: true })
    if (profile?.role === 'teacher' && user) query = query.eq('teacher_id', user.id)
    const { data, error } = await query
    if (!error && data) {
      setSessions(data)
      if (data.length > 0) {
        const { data: countData } = await supabase.from('session_enrollment_counts').select('session_id, enrolled_count').in('session_id', data.map(s => s.id))
        const counts = {}
        countData?.forEach(c => { counts[c.session_id] = c.enrolled_count })
        setEnrollmentCounts(counts)
      }
    }
    setLoading(false)
  }

  const fetchMyEnrollments = async () => {
    if (profile?.role === 'parent') {
      const { data: kids } = await supabase.from('profiles').select('id').eq('parent_id', user.id)
      const ids = (kids || []).map(k => k.id)
      if (ids.length === 0) { setMyEnrollments({}); return }
      const { data } = await supabase.from('enrollments').select('session_id, user_id, payment_status').in('user_id', ids)
      const map = {}
      data?.forEach(e => { (map[e.session_id] = map[e.session_id] || []).push(e.user_id) })
      setMyEnrollments(map)
      return
    }
    const { data } = await supabase.from('enrollments').select('session_id, payment_status').eq('user_id', user.id)
    const map = {}
    data?.forEach(e => { map[e.session_id] = e.payment_status })
    setMyEnrollments(map)
  }

  const createSession = async (e) => {
    e.preventDefault()
    try {
      const start = toMin(form.start_time), end = toMin(form.end_time)
      if (end <= start) { setMessage('End time must be after the start time.'); window.scrollTo({ top: 0, behavior: 'smooth' }); return }

      // A teacher can't be in two places at once — check both his live sessions
      // and his private bookings on that date for an overlap.
      const [{ data: liveSame }, { data: bookingsSame }] = await Promise.all([
        supabase.from('live_sessions').select('title, start_time, end_time').eq('teacher_id', user.id).eq('session_date', form.session_date).is('deleted_at', null),
        supabase.from('bookings').select('start_time, profiles:client_id (full_name)').eq('teacher_id', user.id).eq('session_date', form.session_date).in('status', ['pending', 'confirmed']),
      ])
      const liveConflict = (liveSame || []).find(s => start < toMin(s.end_time) && toMin(s.start_time) < end)
      if (liveConflict) { setMessage(`You cannot hold this session at this time — it clashes with your live session "${liveConflict.title}".`); window.scrollTo({ top: 0, behavior: 'smooth' }); return }
      const bookingConflict = (bookingsSame || []).find(b => { const bs = toMin(b.start_time); return start < bs + 60 && bs < end })
      if (bookingConflict) { setMessage(`You cannot hold this session at this time — you have a Private Session with ${bookingConflict.profiles?.full_name || 'a learner'}.`); window.scrollTo({ top: 0, behavior: 'smooth' }); return }

      const roomId = 'stuumo-session-' + user.id.slice(0, 8) + '-' + Date.now()
      const { error } = await supabase.from('live_sessions').insert({
        ...form, teacher_id: user.id,
        max_spots: parseInt(form.max_spots), price: parseFloat(form.price) || 0, room_id: roomId
      })
      if (error) throw error
      setMessage('✅ Session created successfully!')
      setShowForm(false)
      setForm({ title: '', subject: '', session_date: '', start_time: '', end_time: '', max_spots: 20, price: 0 })
      fetchSessions()
    } catch (err) {
      setMessage(err?.message?.includes('schedule_conflict') ? 'You already have a session booked at this time. Please pick another slot.' : 'Error: ' + err.message)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  const finalizeEnrollment = async (session, reference, learnerIds) => {
    try {
      // Enrollment (and any payment) is verified and recorded server-side.
      const { data, error } = await supabase.functions.invoke('verify-payment', {
        body: { type: 'enrollment', session_id: session.id, reference: reference || null, learner_ids: learnerIds || null },
      })
      if (error || !data?.ok) {
        let detail = data?.error || ''
        try { if (error?.context?.json) { const b = await error.context.json(); detail = b?.error || detail } } catch (e) {}
        console.log('Enrollment verification failed', error || data, detail)
        setMessage(detail ? ('Enrollment failed: ' + detail) : 'We couldn\'t confirm your enrollment. If you were charged, contact support.')
        return
      }
      setMessage('✅ Enrolled successfully!')
      setEnrollPickerId(null); setPickedIds([])
      fetchSessions(); fetchMyEnrollments()
    } catch (err) { setMessage('Error: ' + err.message) }
    finally { setEnrolling(null) }
  }

  const openPicker = (session) => {
    if (!user) return promptLogin('Log in or sign up to enrol in live sessions.')
    if (children.length === 0) return setMessage('Add a child to your account first, then enrol them.')
    setPickedIds([])
    setEnrollPickerId(session.id)
  }
  const togglePick = (id) => setPickedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])

  const enrollChildren = async (session, ids) => {
    if (!user) return promptLogin('Log in or sign up to enrol in live sessions.')
    if (!ids || ids.length === 0) return setMessage('Select at least one child.')
    setEnrolling(session.id)
    try {
      if (!session.price || session.price <= 0) {
        await finalizeEnrollment(session, null, ids); return
      }
      if (!window.PaystackPop) {
        setMessage('Payment system not available. Please refresh and try again.')
        setEnrolling(null); return
      }
      const total = (Number(session.price) || 0) * ids.length
      const handler = window.PaystackPop.setup({
        key: import.meta.env.VITE_PAYSTACK_PUBLIC_KEY,
        email: user.email,
        amount: total * 100,
        currency: 'GHS',
        ref: 'TM-SESS-' + Date.now() + '-' + session.id.slice(0, 8),
        callback: r => finalizeEnrollment(session, r.reference, ids),
        onClose: () => setEnrolling(null)
      })
      handler.openIframe()
    } catch (err) {
      setMessage('Error: ' + err.message)
      setEnrolling(null)
    }
  }

  const today = new Date().toISOString().split('T')[0]
  const isTeacher = profile?.role === 'teacher'
  const isParent = profile?.role === 'parent'
  const upcomingSessions = sessions.filter(s => s.session_date >= today).sort((a, b) => (a.session_date + a.start_time).localeCompare(b.session_date + b.start_time))
  const completedSessions = sessions.filter(s => s.session_date < today).sort((a, b) => (b.session_date + b.start_time).localeCompare(a.session_date + a.start_time))
  const baseSessions = tab === 'upcoming' ? upcomingSessions : completedSessions
  const allSubjects = [...new Set(sessions.map(s => s.subject).filter(Boolean))].sort()
  const allTeachers = [...new Set(sessions.map(s => s.teachers?.profiles?.full_name).filter(Boolean))].sort()
  const hasPrice = priceMin !== '' || priceMax !== ''
  const ctrlStyle = (active) => ({ padding: '11px 14px', background: active ? '#F2ECFD' : (isNativeApp() ? '#F3F2F7' : '#fff'), border: `1.5px solid ${active ? '#6D28D9' : '#ECEAF1'}`, borderRadius: '50px', fontSize: '13px', fontWeight: active ? '700' : '600', fontFamily: 'inherit', color: active ? '#6D28D9' : TEXT, cursor: 'pointer', outline: 'none', flexShrink: 0, boxShadow: isNativeApp() ? 'none' : '0 1px 6px rgba(0,0,0,0.05)' })
  const priceInp = { width: '100%', padding: '10px 12px', border: '1px solid #E2E8F0', borderRadius: '10px', fontSize: '14px', fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box', color: TEXT, background: '#fff' }

  const displayed = baseSessions.filter(s => {
    if (search && !s.title?.toLowerCase().includes(search.toLowerCase()) &&
      !s.subject?.toLowerCase().includes(search.toLowerCase()) &&
      !s.teachers?.profiles?.full_name?.toLowerCase().includes(search.toLowerCase())) return false
    if (filterSubject && s.subject !== filterSubject) return false
    if (filterTeacher && s.teachers?.profiles?.full_name !== filterTeacher) return false
    const price = s.price || 0
    if (priceMin !== '' && price < parseFloat(priceMin || '0')) return false
    if (priceMax !== '' && price > parseFloat(priceMax || '0')) return false
    return true
  })

  const myEnrolledSessions = !isTeacher ? sessions.filter(s => myEnrollments[s.id] && s.session_date >= today) : []

  return (
    <div style={{ minHeight: '100vh', background: GREY_BG, fontFamily: 'Inter, system-ui, sans-serif', display: 'flex', flexDirection: 'column' }}>

      {!isNativeApp() && (user ? <NavBar /> : <PublicNav />)}
      <PullToRefresh onRefresh={fetchSessions} />

      {/* HERO */}
      <div style={{ background: '#FFFFFF', borderBottom: '1px solid #E2E8F0', position: isNativeApp() ? 'sticky' : 'static', top: 0, zIndex: 20 }}>
        <div style={{ position: 'relative', zIndex: 2, padding: isNativeApp() ? 'calc(env(safe-area-inset-top, 0px) + 14px) 1.25rem 1.25rem' : (isMobile ? '2.5rem 1.25rem' : '3.5rem 2.5rem'), maxWidth: '920px', margin: '0 auto' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem', marginBottom: isNativeApp() ? (!isTeacher ? '0.85rem' : 0) : (!isTeacher ? '1.75rem' : 0), flexWrap: 'wrap' }}>
            <div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#F5F5F5', border: '1px solid #E2E8F0', color: YELLOW, fontSize: '11px', fontWeight: '700', letterSpacing: '0.08em', textTransform: 'uppercase', padding: '4px 14px', borderRadius: '50px', marginBottom: '12px', display: isNativeApp() ? 'none' : 'inline-flex' }}>
                <Icon name="video" size={16} style={{marginRight:7,verticalAlign:'-2px'}} />{isTeacher ? 'Teacher dashboard' : `${upcomingSessions.length} upcoming session${upcomingSessions.length !== 1 ? 's' : ''}`}
              </div>
              <h1 style={{ fontFamily: 'Inter, system-ui, sans-serif', fontSize: isNativeApp() ? '25px' : (isMobile ? '28px' : '42px'), color: '#0B0B0B', marginBottom: isNativeApp() ? '0' : '8px', fontWeight: '800', letterSpacing: '-0.02em', lineHeight: '1.15' }}>
                {isTeacher ? 'My Live Sessions' : 'Live Online Sessions'}
              </h1>
              <p style={{ fontSize: isMobile ? '14px' : '16px', color: 'rgba(0,0,0,0.75)', margin: 0, lineHeight: '1.6', maxWidth: '480px', display: isNativeApp() ? 'none' : 'block' }}>
                {isTeacher ? 'Create and manage your group sessions with enrolled students' : 'Join live classes with verified teachers from anywhere'}
              </p>
            </div>
            {isTeacher && (
              <button onClick={() => setShowForm(!showForm)}
                style={{ padding: isMobile ? '11px 18px' : '13px 24px', background: showForm ? '#F5F5F5' : YELLOW, color: showForm ? '#0B0B0B' : '#fff', border: showForm ? '1px solid #E2E8F0' : 'none', borderRadius: '50px', fontSize: '14px', cursor: 'pointer', fontFamily: 'inherit', fontWeight: '800', flexShrink: 0, boxShadow: showForm ? 'none' : SHADOW_YELLOW, transition: TRANSITION }}>
                {showForm ? '✕ Cancel' : '+ Create session'}
              </button>
            )}
          </div>

          {!isTeacher && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', background: isNativeApp() ? '#F3F2F7' : '#fff', borderRadius: isNativeApp() ? '13px' : '50px', padding: '0 16px', boxShadow: isNativeApp() ? 'none' : SHADOW_XL }}>
                <Icon name="search" size={16} color={TEXT_MUTED} style={{ marginRight: '8px' }} />
                <input
                  style={{ flex: 1, border: 'none', outline: 'none', fontSize: '14px', fontFamily: 'inherit', padding: '13px 0', color: TEXT, background: 'transparent', minWidth: 0 }}
                  placeholder="Search sessions, subjects, teachers…"
                  value={search} onChange={e => setSearch(e.target.value)}
                />
                {search && <button onClick={() => setSearch('')} style={{ background: 'none', border: 'none', fontSize: '18px', color: TEXT_MUTED, cursor: 'pointer', padding: 0 }}>×</button>}
              </div>
              <div className="hide-scroll" style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '2px' }}>
                <select value={filterSubject} onChange={e => setFilterSubject(e.target.value)} style={ctrlStyle(!!filterSubject)}>
                  <option value="">All subjects</option>
                  {allSubjects.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
                <select value={filterTeacher} onChange={e => setFilterTeacher(e.target.value)} style={ctrlStyle(!!filterTeacher)}>
                  <option value="">All teachers</option>
                  {allTeachers.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
                <button type="button" onClick={() => setShowPricePop(v => !v)} style={{ ...ctrlStyle(hasPrice), whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  {hasPrice ? `GH₵ ${priceMin || '0'}–${priceMax || '∞'}` : 'Price'}<Icon name="chevronDown" size={13} color={hasPrice ? '#6D28D9' : TEXT_MUTED} style={{ transform: showPricePop ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
                </button>
              </div>
              {showPricePop && (
                <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-end', background: isNativeApp() ? '#F8F7FB' : '#fff', border: '1px solid #ECEAF1', borderRadius: '14px', padding: '12px 14px', boxShadow: isNativeApp() ? 'none' : '0 4px 16px rgba(0,0,0,0.06)' }}>
                  <div style={{ flex: 1 }}><div style={{ fontSize: '11px', fontWeight: '700', color: TEXT_MUTED, marginBottom: '5px' }}>Min (GH₵)</div><input type="number" inputMode="numeric" placeholder="0" value={priceMin} onChange={e => setPriceMin(e.target.value)} style={priceInp} /></div>
                  <div style={{ flex: 1 }}><div style={{ fontSize: '11px', fontWeight: '700', color: TEXT_MUTED, marginBottom: '5px' }}>Max (GH₵)</div><input type="number" inputMode="numeric" placeholder="Any" value={priceMax} onChange={e => setPriceMax(e.target.value)} style={priceInp} /></div>
                  <button onClick={() => { setPriceMin(''); setPriceMax('') }} style={{ padding: '10px 12px', background: 'none', border: 'none', color: TEXT_MUTED, fontSize: '13px', fontWeight: '700', fontFamily: 'inherit', cursor: 'pointer' }}>Clear</button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div style={{ maxWidth: '920px', margin: '0 auto', padding: isMobile ? '1.25rem' : '1.75rem 2rem', flex: 1, width: '100%', boxSizing: 'border-box' }}>

        {message && (
          <div style={{ background: message.startsWith('✅') ? '#F5F5F5' : '#F5F5F5', color: message.startsWith('✅') ? '#0B0B0B' : '#DC2626', padding: '12px 16px', borderRadius: '12px', fontSize: '14px', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: '600' }}>
            <span style={{ flex: 1 }}>{message}</span>
            <button onClick={() => setMessage('')} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '18px', color: 'inherit', opacity: 0.6, padding: 0 }}>×</button>
          </div>
        )}

        {showForm && (
          <div style={{ background: '#fff', borderRadius: '20px', border: BORDER, overflow: 'hidden', marginBottom: '1.5rem', boxShadow: SHADOW_XL }}>
            <div style={{ background: '#F5F5F5', padding: '1.25rem 1.5rem', display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: 'rgba(0,0,0,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, color: '#fff' }}><Icon name="video" size={22} /></div>
              <div>
                <h3 style={{ color: '#0B0B0B', fontSize: '16px', fontWeight: '700', margin: 0 }}>Create a new live session</h3>
                <p style={{ color: 'rgba(0,0,0,0.7)', fontSize: '13px', margin: 0 }}>A video call room is auto-created</p>
              </div>
            </div>
            <form onSubmit={createSession} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: '14px' }}>
                <div>
                  <label style={lbl}>Session title</label>
                  <input style={inp} placeholder="e.g. Advanced Mathematics — Calculus" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} required />
                </div>
                <div>
                  <label style={lbl}>Subject</label>
                  <input style={inp} placeholder="e.g. Mathematics" value={form.subject} onChange={e => setForm({ ...form, subject: e.target.value })} required />
                </div>
              </div>
              <div>
                <label style={lbl}>Date</label>
                <input style={inp} type="date" min={new Date().toISOString().split('T')[0]} max="2100-12-31" value={form.session_date} onChange={e => setForm({ ...form, session_date: e.target.value })} required />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '14px' }}>
                <div>
                  <label style={lbl}>Start time</label>
                  <input style={inp} type="time" value={form.start_time} onChange={e => setForm({ ...form, start_time: e.target.value })} required />
                </div>
                <div>
                  <label style={lbl}>End time</label>
                  <input style={inp} type="time" value={form.end_time} onChange={e => setForm({ ...form, end_time: e.target.value })} required />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '14px' }}>
                <div>
                  <label style={lbl}>Max spots</label>
                  <input style={inp} type="number" min="1" max="100" value={form.max_spots} onChange={e => setForm({ ...form, max_spots: e.target.value })} required />
                </div>
                <div>
                  <label style={lbl}>Price (GH₵) — 0 for free</label>
                  <input style={inp} type="number" min="0" step="0.01" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} required />
                </div>
              </div>
              <div style={{ background: LIGHT_BLUE, borderRadius: '12px', padding: '12px 16px', fontSize: '13px', color: BLUE, display: 'flex', alignItems: 'center', gap: '10px', border: '1px solid rgba(0,0,0,0.15)' }}>
                <Icon name="video" size={18} color="#6D28D9" style={{ flexShrink: 0 }} />
                A video call room will be automatically created for this session.
              </div>
              <button type="submit" style={{ padding: '14px', background: YELLOW, color: '#FFFFFF', border: 'none', borderRadius: '50px', fontSize: '15px', cursor: 'pointer', fontFamily: 'inherit', fontWeight: '800', boxShadow: SHADOW_YELLOW, transition: TRANSITION }}>
                Create session →
              </button>
            </form>
          </div>
        )}

        {!isTeacher && myEnrolledSessions.length > 0 && (
          <div style={{ marginBottom: '1.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
              <h2 style={{ fontSize: '16px', fontWeight: '800', color: TEXT, margin: 0 }}>My enrolled sessions</h2>
              <span style={{ fontSize: '12px', background: GRADIENT_BLUE, color: '#fff', padding: '2px 10px', borderRadius: '50px', fontWeight: '800', boxShadow: SHADOW_BLUE }}>{myEnrolledSessions.length}</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {myEnrolledSessions.map(session => (
                <div key={session.id} style={{ background: '#fff', borderRadius: '16px', border: '2px solid #6D28D9', padding: '1rem 1.25rem', display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', boxShadow: '0 4px 16px rgba(0,0,0,0.06)' }}>
                  {(() => { const av = session.teachers?.profiles?.avatar_url; return av ? (
                    <img src={av} alt="" style={{ width: '50px', height: '50px', borderRadius: '13px', objectFit: 'cover', flexShrink: 0 }} />
                  ) : (
                    <SubjectTile subject={session.subject} variant="tile" size={50} />
                  ) })()}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '15px', fontWeight: '700', color: TEXT, marginBottom: '4px' }}>{session.title}</div>
                    <div style={{ fontSize: '12px', color: TEXT_MUTED, display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>{session.subject && <SubjectTile subject={session.subject} size={11} />}<span>{new Date(session.session_date).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })} · {session.start_time} – {session.end_time}</span></div>
                  </div>
                  <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexShrink: 0, flexWrap: 'wrap' }}>
                    <Countdown targetDate={`${session.session_date}T${session.start_time}`} />
                    {session.room_id && (
                      <Link to={`/call/${session.room_id}`} style={{ padding: '9px 18px', background: 'linear-gradient(135deg, #6D28D9 0%, #6D28D9 100%)', color: '#fff', borderRadius: '50px', fontSize: '13px', textDecoration: 'none', fontWeight: '800', boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }}>
                        <Icon name="video" size={14} color="#fff" style={{marginRight:6,verticalAlign:'-2px'}} />Join
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div style={{ display: 'flex', gap: '4px', marginBottom: '1.25rem', background: '#fff', padding: '4px', borderRadius: '24px', border: BORDER, maxWidth: '100%', flexWrap: 'wrap', boxShadow: SHADOW_LG }}>
          {[['upcoming', 'Upcoming', upcomingSessions.length], ['completed', 'Completed', completedSessions.length]].map(([key, label, count]) => (
            <button key={key} onClick={() => setTab(key)}
              style={{ padding: '9px 22px', border: 'none', borderRadius: '50px', fontSize: '13px', cursor: 'pointer', fontFamily: 'inherit', background: tab === key ? '#6D28D9' : 'transparent', color: tab === key ? '#fff' : TEXT_MUTED, fontWeight: tab === key ? '700' : '400', display: 'flex', alignItems: 'center', gap: '7px', boxShadow: tab === key ? SHADOW_BLUE : 'none', transition: TRANSITION }}>
              {label}
              <span style={{ background: tab === key ? 'rgba(0,0,0,0.25)' : GREY_LIGHT, color: tab === key ? '#fff' : TEXT_MUTED, borderRadius: '50px', padding: '1px 8px', fontSize: '11px', fontWeight: '800' }}>{count}</span>
            </button>
          ))}
        </div>

        {!loading && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: '6px' }}>
            <p style={{ fontSize: '14px', color: TEXT_MUTED, margin: 0 }}>
              <strong style={{ color: TEXT, fontWeight: '700' }}>{displayed.length}</strong> session{displayed.length !== 1 ? 's' : ''} found
              {filterSubject && <span style={{ color: BLUE, fontWeight: '600' }}> · {filterSubject}</span>}
              {hasPrice && <span style={{ color: BLUE, fontWeight: '600' }}> · GH₵ {priceMin || '0'}–{priceMax || '∞'}</span>}
            </p>
            {(search || filterSubject || filterTeacher || priceMin !== '' || priceMax !== '') && (
              <button onClick={() => { setSearch(''); setFilterSubject(''); setFilterTeacher(''); setPriceMin(''); setPriceMax('') }}
                style={{ fontSize: '12px', color: BLUE, background: LIGHT_BLUE, border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontWeight: '700', padding: '4px 12px', borderRadius: '50px' }}>
                Clear filters ×
              </button>
            )}
          </div>
        )}

        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {[1, 2, 3].map(i => (
              <div key={i} style={{ background: '#fff', borderRadius: '20px', border: BORDER, padding: '1.5rem', display: 'flex', gap: '1rem', animation: 'pulse 1.5s infinite' }}>
                <div style={{ width: '54px', height: '68px', background: GREY_BG, borderRadius: '12px', flexShrink: 0 }} />
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ height: '18px', background: GREY_BG, borderRadius: '6px', width: '55%' }} />
                  <div style={{ height: '13px', background: GREY_BG, borderRadius: '6px', width: '35%' }} />
                  <div style={{ height: '13px', background: GREY_BG, borderRadius: '6px', width: '75%' }} />
                </div>
                <style>{`@keyframes pulse{0%,100%{opacity:1}50%{opacity:0.5}}`}</style>
              </div>
            ))}
          </div>
        ) : displayed.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '5rem 2rem', background: '#fff', borderRadius: '20px', border: BORDER, boxShadow: SHADOW_LG }}>
            <div style={{ width: '72px', height: '72px', borderRadius: '50%', background: LIGHT_BLUE, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem', color: '#6D28D9' }}><Icon name="calendar" size={36} /></div>
            <h3 style={{ fontSize: '20px', fontWeight: '700', color: TEXT, marginBottom: '8px' }}>
              {isTeacher ? `No ${tab} sessions` : 'No sessions found'}
            </h3>
            <p style={{ fontSize: '14px', color: TEXT_MUTED, marginBottom: '1.5rem', lineHeight: '1.6' }}>
              {isTeacher ? 'Create a new session to get started.' : 'Try adjusting your search or check back soon.'}
            </p>
            {isTeacher && (
              <button onClick={() => setShowForm(true)}
                style={{ padding: '12px 28px', background: YELLOW, color: '#FFFFFF', border: 'none', borderRadius: '50px', fontSize: '14px', cursor: 'pointer', fontFamily: 'inherit', fontWeight: '800', boxShadow: SHADOW_YELLOW }}>
                + Create your first session
              </button>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {isParent && children.length === 0 && (
              <div style={{ background: '#fff', borderRadius: '16px', border: BORDER, padding: '14px 18px', display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', boxShadow: SHADOW_LG }}>
                <Icon name="user" size={15} color="#6D28D9" />
                <span style={{ fontSize: '13px', color: TEXT_MUTED }}>Add a child to your account to enrol them in live sessions.</span>
                <Link to="/progress" style={{ fontSize: '13px', fontWeight: '800', color: BLUE, textDecoration: 'none' }}>Add a child →</Link>
              </div>
            )}
            {displayed.map((session, idx) => {
              const enrolledCount = enrollmentCounts[session.id] || 0
              const spotsLeft = session.max_spots - enrolledCount
              const isFull = spotsLeft <= 0
              const enrolledKids = isParent ? (myEnrollments[session.id] || []) : []
              const isEnrolled = isParent ? enrolledKids.length > 0 : !!myEnrollments[session.id]
              const eligibleKids = isParent ? children.filter(c => !enrolledKids.includes(c.id)) : []
              const pickerOpen = enrollPickerId === session.id
              const kidNames = enrolledKids.map(id => children.find(c => c.id === id)?.full_name).filter(Boolean).join(', ')
              const canSeeLink = isTeacher || isEnrolled
              const reviews = session.teachers?.reviews || []
              const avgRating = reviews.length > 0 ? (reviews.reduce((a, r) => a + r.rating, 0) / reviews.length).toFixed(1) : null
              const isUpcoming = session.session_date >= today
              const isFree = !session.price || session.price <= 0
              const avatar = session.teachers?.profiles?.avatar_url
              const th = subjectTheme(session.subject)
              const isHero = tab === 'upcoming' && idx === 0
              const startDt = new Date(`${session.session_date}T${session.start_time}`)
              const endDt = new Date(`${session.session_date}T${session.end_time}`)
              const nowDt = new Date()
              const minsToStart = (startDt - nowDt) / 60000
              const isLive = isUpcoming && nowDt >= startDt && nowDt <= endDt
              const bannerLive = isLive || (minsToStart > 0 && minsToStart <= 60)
              const cdDays = Math.floor(minsToStart / 1440)
              const cdHours = Math.floor(minsToStart / 60)
              const bannerBadge = isLive ? 'LIVE NOW'
                : (minsToStart > 0 && minsToStart <= 60) ? `LIVE IN ${Math.max(1, Math.round(minsToStart))} MIN`
                : minsToStart <= 0 ? 'STARTING SOON'
                : cdDays >= 1 ? `IN ${cdDays} DAY${cdDays > 1 ? 'S' : ''}`
                : `IN ${cdHours} HR${cdHours > 1 ? 'S' : ''}`

              return (
                <Fragment key={session.id}>
                {tab === 'upcoming' && idx === 1 && (
                  <div style={{ fontSize: '11px', fontWeight: '800', color: TEXT_MUTED, textTransform: 'uppercase', letterSpacing: '0.08em', margin: '2px 2px 0' }}>More sessions</div>
                )}
                <div
                  style={{ background: (!isHero && isUpcoming && !isEnrolled) ? th.tint : '#fff', borderRadius: '20px', border: `1px solid ${isEnrolled ? '#6D28D9' : (!isHero && isUpcoming ? th.color + '2E' : GREY_LIGHT)}`, overflow: 'hidden', boxShadow: isEnrolled ? '0 4px 16px rgba(0,0,0,0.06)' : SHADOW_LG, transition: TRANSITION }}
                  onMouseEnter={e => { e.currentTarget.style.boxShadow = isEnrolled ? '0 8px 28px rgba(0,0,0,0.07)' : SHADOW_BLUE; e.currentTarget.style.transform = 'translateY(-2px)' }}
                  onMouseLeave={e => { e.currentTarget.style.boxShadow = isEnrolled ? '0 4px 16px rgba(0,0,0,0.06)' : SHADOW_LG; e.currentTarget.style.transform = 'translateY(0)' }}
                >
                  {isEnrolled && (
                    <div style={{ background: 'rgba(109,40,217,0.1)', padding: '7px 18px', fontSize: '12px', fontWeight: '800', color: '#6D28D9', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#6D28D9" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg> {isParent ? `${kidNames} enrolled in this session` : "You're enrolled in this session"}
                    </div>
                  )}
                  {isFull && !isEnrolled && (
                    <div style={{ background: '#F5F5F5', padding: '7px 18px', fontSize: '12px', fontWeight: '800', color: '#6B7280' }}>
                      This session is full
                    </div>
                  )}

                  {isHero && (
                    <div style={{ position: 'relative', overflow: 'hidden', minHeight: '92px', display: 'flex', alignItems: 'flex-end', padding: '13px 1.5rem 12px', background: `linear-gradient(120deg, ${shade(th.color, 0.4)}, ${th.color} 78%)` }}>
                      <div style={{ position: 'absolute', right: '-14px', top: '-18px', opacity: 0.16, pointerEvents: 'none' }}>
                        <Icon name={th.icon} size={120} color="#fff" strokeWidth={1.4} />
                      </div>
                      <div style={{ position: 'absolute', top: '13px', left: '1.5rem', display: 'flex', alignItems: 'center', gap: '6px', background: 'rgba(10,8,14,0.48)', color: '#fff', fontSize: '10.5px', fontWeight: '800', letterSpacing: '0.04em', padding: '5px 10px 5px 8px', borderRadius: '50px', border: '1px solid rgba(255,255,255,0.18)' }}>
                        {bannerLive && <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#FB3B6B' }} />}{bannerBadge}
                      </div>
                      <div style={{ position: 'absolute', top: '13px', right: '1.5rem', fontSize: '10.5px', fontWeight: '800', letterSpacing: '0.03em', padding: '5px 11px', borderRadius: '50px', background: 'rgba(10,8,14,0.4)', color: '#fff', border: '1px solid rgba(255,255,255,0.18)' }}>
                        {isFree ? 'FREE' : `GH₵ ${session.price}`}
                      </div>
                      <span style={{ fontSize: '11px', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'rgba(255,255,255,0.92)', position: 'relative' }}>{session.subject || th.label}</span>
                    </div>
                  )}
                  <div style={{ padding: isHero ? '15px 1.5rem 1.3rem' : '1.3rem 1.5rem' }}>
                    {isHero ? (
                      <h4 style={{ fontSize: '21px', fontWeight: '800', color: TEXT, margin: 0, lineHeight: '1.2', letterSpacing: '-0.015em' }}>{session.title}</h4>
                    ) : (
                      <div style={{ display: 'flex', gap: '14px', alignItems: 'center' }}>
                        <SubjectTile subject={session.subject} variant="tile" size={56} muted={!isUpcoming} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: '11px', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.06em', color: isUpcoming ? th.color : TEXT_MUTED }}>{session.subject || th.label}</div>
                          <h4 style={{ fontSize: '17px', fontWeight: '800', color: TEXT, margin: '2px 0 0', lineHeight: '1.25', letterSpacing: '-0.01em' }}>{session.title}</h4>
                        </div>
                        {!isUpcoming ? (
                          <span style={{ fontSize: '12px', fontWeight: '800', color: '#6B7280', background: '#F5F5F5', padding: '4px 12px', borderRadius: '50px', flexShrink: 0 }}>Completed</span>
                        ) : isFree ? (
                          <span style={{ fontSize: '13px', fontWeight: '800', color: '#0B0B0B', background: '#F5F5F5', padding: '4px 12px', borderRadius: '50px', flexShrink: 0 }}>Free</span>
                        ) : (
                          <div style={{ textAlign: 'right', flexShrink: 0 }}>
                            <div style={{ fontFamily: 'Inter, system-ui, sans-serif', fontSize: '20px', fontWeight: '700', color: BLUE, letterSpacing: '-0.01em', lineHeight: 1 }}>GH₵ {session.price}</div>
                            <div style={{ fontSize: '10px', color: TEXT_MUTED, marginTop: '2px' }}>per seat</div>
                          </div>
                        )}
                      </div>
                    )}
                    <div style={{ height: '1px', background: '#EFEDF4', margin: '14px 0 13px' }} />

                      {/* Teacher + when */}
                      <div style={{ display: 'flex', gap: '11px', alignItems: 'center', marginBottom: '12px' }}>
                        {session.teachers?.profiles?.full_name && (
                          avatar ? (
                            <img src={avatar} alt="" style={{ width: '40px', height: '40px', borderRadius: '12px', objectFit: 'cover', flexShrink: 0, filter: isUpcoming ? 'none' : 'grayscale(0.5)' }} />
                          ) : (
                            <div style={{ width: '40px', height: '40px', borderRadius: '12px', flexShrink: 0, background: GRADIENT_BLUE, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '15px', fontWeight: '800', color: '#fff' }}>{session.teachers.profiles.full_name.charAt(0)}</div>
                          )
                        )}
                        <div style={{ flex: 1, minWidth: 0 }}>
                          {session.teachers?.profiles?.full_name && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '7px', marginBottom: '2px' }}>
                              <span style={{ fontSize: '14px', color: TEXT, fontWeight: '700' }}>{session.teachers.profiles.full_name}</span>
                              {avgRating && <span style={{ fontSize: '12px', color: '#0B0B0B', fontWeight: '700', background: '#F5F5F5', padding: '1px 7px', borderRadius: '50px' }}><Icon name="star" size={11} color="#6D28D9" style={{marginRight:3,verticalAlign:'-1px'}} />{avgRating}</span>}
                            </div>
                          )}
                          <div style={{ fontSize: '12.5px', color: TEXT_MUTED, fontWeight: '500', display: 'flex', alignItems: 'flex-start', gap: '6px' }}>
                            <Icon name="calendar" size={13} color={TEXT_MUTED} style={{ flexShrink: 0, marginTop: '2px' }} />
                            <span style={{ minWidth: 0, lineHeight: 1.45 }}>{new Date(session.session_date).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })} · {session.start_time?.slice(0, 5)} – {session.end_time?.slice(0, 5)}{isUpcoming && profile?.role === 'teacher' ? ` · ${enrolledCount}/${session.max_spots} enrolled` : ''}</span>
                          </div>
                        </div>
                      </div>

                      {isUpcoming && isTeacher && (
                        <div style={{ marginBottom: '14px' }}>
                          <SpotsMeter spotsLeft={spotsLeft} maxSpots={session.max_spots} />
                        </div>
                      )}

                      {isUpcoming && (
                        <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap', paddingTop: '14px', borderTop: '1px solid #F1EFF6' }}>
                          <Countdown targetDate={`${session.session_date}T${session.start_time}`} />
                          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginLeft: 'auto' }}>
                            {canSeeLink && session.room_id && (
                              <Link to={`/call/${session.room_id}`}
                                style={{ padding: '10px 20px', background: isLive ? 'linear-gradient(135deg, #E11D48 0%, #BE123C 100%)' : 'linear-gradient(135deg, #6D28D9 0%, #6D28D9 100%)', color: '#fff', borderRadius: '50px', fontSize: '13px', fontWeight: '800', textDecoration: 'none', boxShadow: isLive ? '0 4px 14px rgba(225,29,72,0.4)' : '0 4px 12px rgba(0,0,0,0.15)', transition: TRANSITION, display: 'inline-flex', alignItems: 'center' }}>
                                {isLive ? <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#fff', marginRight: '7px' }} /> : <Icon name="video" size={14} color="#fff" style={{marginRight:6,verticalAlign:'-2px'}} />}{isLive ? 'LIVE · Join now' : 'Join call'}
                              </Link>
                            )}
                            {!isTeacher && isParent && !pickerOpen && eligibleKids.length > 0 && (
                              <button onClick={() => openPicker(session)} disabled={isFull}
                                style={{ padding: '10px 20px', background: isFull ? GREY_BG : YELLOW, color: isFull ? TEXT_MUTED : '#fff', border: 'none', borderRadius: '50px', fontSize: '13px', cursor: isFull ? 'not-allowed' : 'pointer', fontFamily: 'inherit', fontWeight: '800', boxShadow: !isFull ? SHADOW_YELLOW : 'none', transition: TRANSITION }}>
                                {isFull ? 'Session full' : isEnrolled ? 'Enrol another child' : (isFree ? 'Enrol a child' : `Enrol a child · GH₵ ${session.price} each`)}
                              </button>
                            )}
                            {!isTeacher && isParent && pickerOpen && (
                              <div style={{ flexBasis: '100%', background: GREY_BG, border: BORDER, borderRadius: '14px', padding: '14px 16px' }}>
                                <div style={{ fontSize: '13px', fontWeight: '800', color: TEXT, marginBottom: '10px' }}>Who is this session for?</div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '12px' }}>
                                  {eligibleKids.map(c => (
                                    <label key={c.id} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', background: '#fff', border: `1px solid ${pickedIds.includes(c.id) ? BLUE : GREY_LIGHT}`, borderRadius: '10px', cursor: 'pointer', fontSize: '14px', fontWeight: '600', color: TEXT }}>
                                      <input type="checkbox" checked={pickedIds.includes(c.id)} onChange={() => togglePick(c.id)} style={{ width: '16px', height: '16px', accentColor: '#6D28D9', cursor: 'pointer' }} />
                                      {c.full_name}{c.grade ? ` · ${c.grade}` : ''}
                                    </label>
                                  ))}
                                </div>
                                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                                  <button onClick={() => enrollChildren(session, pickedIds)} disabled={pickedIds.length === 0 || isFull || enrolling === session.id}
                                    style={{ padding: '10px 20px', background: (pickedIds.length === 0 || isFull) ? GREY_BG : YELLOW, color: (pickedIds.length === 0 || isFull) ? TEXT_MUTED : '#fff', border: 'none', borderRadius: '50px', fontSize: '13px', cursor: (pickedIds.length === 0 || isFull) ? 'not-allowed' : 'pointer', fontFamily: 'inherit', fontWeight: '800', boxShadow: (pickedIds.length === 0 || isFull) ? 'none' : SHADOW_YELLOW }}>
                                    {enrolling === session.id ? '⏳ Processing...' : isFree ? `Enrol ${pickedIds.length || ''} ${pickedIds.length === 1 ? 'child' : 'children'}`.replace('  ', ' ').trim() : `Pay GH₵ ${session.price * pickedIds.length} · enrol ${pickedIds.length === 1 ? 'child' : 'children'}`}
                                  </button>
                                  <button onClick={() => { setEnrollPickerId(null); setPickedIds([]) }}
                                    style={{ padding: '10px 18px', background: '#fff', border: BORDER, borderRadius: '50px', fontSize: '13px', cursor: 'pointer', fontFamily: 'inherit', fontWeight: '700', color: TEXT_MUTED }}>
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            )}
                            {!isTeacher && !isParent && !isEnrolled && (
                              <button onClick={() => enrollChildren(session, [user.id])} disabled={isFull || enrolling === session.id}
                                style={{ padding: '10px 20px', background: isFull ? GREY_BG : YELLOW, color: isFull ? TEXT_MUTED : '#fff', border: 'none', borderRadius: '50px', fontSize: '13px', cursor: isFull ? 'not-allowed' : 'pointer', fontFamily: 'inherit', fontWeight: '800', boxShadow: !isFull ? SHADOW_YELLOW : 'none', transition: TRANSITION }}>
                                {enrolling === session.id ? 'Processing…' : isFull ? 'Session full' : isFree ? 'Enroll free' : `Enroll · GH₵ ${session.price}`}
                              </button>
                            )}
                            {isEnrolled && (
                              <span style={{ fontSize: '13px', color: '#6D28D9', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '6px', background: 'rgba(109,40,217,0.1)', padding: '10px 16px', borderRadius: '50px' }}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#6D28D9" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg> Enrolled</span>
                            )}
                          </div>
                        </div>
                      )}

                      {!isUpcoming && (
                        <span style={{ fontSize: '12px', color: TEXT_MUTED, background: '#F5F5F5', padding: '5px 12px', borderRadius: '50px', fontWeight: '600' }}>Session completed</span>
                      )}
                  </div>
                </div>
                </Fragment>
              )
            })}
          </div>
        )}

        {!isTeacher && !loading && displayed.length > 0 && (
          <div style={{ background: '#fff', borderRadius: '16px', padding: '1rem 1.25rem', marginTop: '1.25rem', border: BORDER, display: 'flex', gap: '12px', alignItems: 'flex-start', boxShadow: SHADOW_LG }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: LIGHT_BLUE, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, color: '#6D28D9' }}><Icon name="lock" size={18} /></div>
            <p style={{ fontSize: '13px', color: TEXT_MUTED, margin: 0, lineHeight: '1.7' }}>
              Video call links are only visible to enrolled students. Enroll to access the session link and join the class live.
            </p>
          </div>
        )}
      </div>
      {!isNativeApp() && <Footer />}
    </div>
  )
}

const lbl = { fontSize: '11px', fontWeight: '800', color: TEXT_MUTED, display: 'block', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.07em' }
const inp = { width: '100%', padding: '12px 16px', border: BORDER, borderRadius: '12px', fontSize: '14px', fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box', color: TEXT, background: '#fff', transition: TRANSITION }