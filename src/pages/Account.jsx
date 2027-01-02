import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import { isNativeApp } from '../lib/platform'
import usePageMeta from '../hooks/usePageMeta'
import Icon from '../components/Icon'
import NavBar from '../components/NavBar'
import { GREY_BG, TEXT, TEXT_MUTED } from '../styles/colors'

const COLUMN = { name: 'full_name', phone: 'phone', city: 'city', country: 'country' }

export default function Account() {
  usePageMeta('Account')
  const { user, profile, refreshProfile, signOut } = useAuth()
  const navigate = useNavigate()
  const [loggingOut, setLoggingOut] = useState(false)
  const [editingField, setEditingField] = useState(null)
  const [fieldVal, setFieldVal] = useState('')
  const [savingField, setSavingField] = useState(false)
  const [detecting, setDetecting] = useState(false)

  const role = profile?.role
  const isTeacher = role === 'teacher'
  const roleLabel = isTeacher ? 'Teacher' : role === 'parent' ? 'Parent' : 'Learner'
  const roleIcon = isTeacher ? 'cap' : role === 'parent' ? 'users' : 'book'

  const goHome = () => navigate(profile?.role === 'parent' ? '/progress' : '/dashboard')

  const detectLocation = () => {
    if (!navigator.geolocation) return
    setDetecting(true)
    navigator.geolocation.getCurrentPosition(async (pos) => {
      try {
        const { latitude, longitude } = pos.coords
        const res = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`)
        const d = await res.json()
        const GH_CAPITALS = { 'greater accra': 'Accra', 'ashanti': 'Kumasi', 'western': 'Sekondi-Takoradi', 'western north': 'Sefwi Wiawso', 'central': 'Cape Coast', 'eastern': 'Koforidua', 'volta': 'Ho', 'oti': 'Dambai', 'northern': 'Tamale', 'savannah': 'Damongo', 'north east': 'Nalerigu', 'upper east': 'Bolgatanga', 'upper west': 'Wa', 'bono': 'Sunyani', 'bono east': 'Techiman', 'ahafo': 'Goaso' }
        const region = (d.principalSubdivision || '').toLowerCase().replace(/ region$/, '').trim()
        const city = GH_CAPITALS[region] || d.city || d.locality || d.principalSubdivision || ''
        const country = d.countryName || ''
        await supabase.from('profiles').update({ city: city || null, country: country || null }).eq('id', user.id)
        await refreshProfile()
      } catch { /* ignore */ }
      setDetecting(false)
    }, () => setDetecting(false), { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 })
  }

  const handleLogout = async () => {
    setLoggingOut(true)
    try { await signOut() } finally { navigate('/') }
  }

  const startEdit = (key, current) => { setEditingField(key); setFieldVal(current || '') }
  const saveField = async () => {
    if (!editingField) return
    const col = COLUMN[editingField]
    const val = fieldVal.trim()
    setSavingField(true)
    try {
      await supabase.from('profiles').update({ [col]: val || null }).eq('id', user.id)
      await refreshProfile()
    } catch { /* ignore */ }
    setSavingField(false)
    setEditingField(null)
  }

  const rowStyle = { display: 'flex', alignItems: 'center', gap: '13px', padding: '13px 2px', borderBottom: '1px solid #F3F1F7', minHeight: '54px' }
  const iconBox = (danger) => ({ width: '34px', height: '34px', borderRadius: '10px', background: danger ? '#FEECEC' : '#F3F2F7', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 })
  const groupStyle = { background: '#fff', borderRadius: '16px', padding: '2px 14px', boxShadow: '0 2px 10px rgba(23,16,40,0.05)' }
  const grpLabel = { fontSize: '11.5px', fontWeight: '800', color: '#9A94A6', letterSpacing: '0.06em', margin: '18px 4px 7px' }

  const EditRow = ({ icon, label, fieldKey, value, placeholder }) => {
    const active = editingField === fieldKey
    return (
      <div style={rowStyle}>
        <div style={iconBox(false)}><Icon name={icon} size={17} color="#6D28D9" /></div>
        {active ? (
          <>
            <input autoFocus value={fieldVal} onChange={e => setFieldVal(e.target.value)} placeholder={placeholder}
              onKeyDown={e => { if (e.key === 'Enter') saveField() }}
              style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', fontSize: '15px', fontFamily: 'inherit', color: TEXT, background: 'transparent', fontWeight: '600' }} />
            <button onClick={() => setEditingField(null)} style={{ fontSize: '13px', fontWeight: '600', color: TEXT_MUTED, background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0 }}>Cancel</button>
            <button onClick={saveField} disabled={savingField} style={{ fontSize: '13px', fontWeight: '800', color: '#fff', background: '#6D28D9', border: 'none', borderRadius: '50px', padding: '7px 16px', cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0 }}>{savingField ? '…' : 'Save'}</button>
          </>
        ) : (
          <div onClick={() => startEdit(fieldKey, value)} style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, cursor: 'pointer', minWidth: 0 }}>
            <span style={{ fontSize: '14.5px', fontWeight: '600', color: TEXT, flexShrink: 0 }}>{label}</span>
            <span style={{ marginLeft: 'auto', fontSize: '13.5px', color: value ? TEXT_MUTED : '#9A94A6', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '55%', textAlign: 'right' }}>{value || placeholder}</span>
            <Icon name="edit" size={15} color="#C9C4D4" />
          </div>
        )}
      </div>
    )
  }

  const ReadRow = ({ icon, label, value }) => (
    <div style={rowStyle}>
      <div style={iconBox(false)}><Icon name={icon} size={17} color="#6D28D9" /></div>
      <span style={{ fontSize: '14.5px', fontWeight: '600', color: TEXT }}>{label}</span>
      <span style={{ marginLeft: 'auto', fontSize: '13.5px', color: TEXT_MUTED, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '55%', textAlign: 'right' }}>{value}</span>
    </div>
  )

  const NavRow = ({ icon, label, onClick, value, soon, danger }) => (
    <div onClick={onClick} style={{ ...rowStyle, cursor: onClick ? 'pointer' : 'default' }}>
      <div style={iconBox(danger)}><Icon name={icon} size={17} color={danger ? '#DC2626' : '#6D28D9'} /></div>
      <span style={{ fontSize: '14.5px', fontWeight: '600', color: danger ? '#DC2626' : TEXT }}>{label}</span>
      <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '8px' }}>
        {value && <span style={{ fontSize: '13.5px', color: TEXT_MUTED }}>{value}</span>}
        {soon && <span style={{ fontSize: '10.5px', fontWeight: '700', color: '#8A8594', background: '#F1EFF6', padding: '2px 8px', borderRadius: '50px' }}>Soon</span>}
        {onClick && <Icon name="chevronRight" size={18} color="#C9C4D4" />}
      </div>
    </div>
  )

  const body = (
    <>
      <div style={{ background: '#fff', borderRadius: '20px', padding: '18px 16px', display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '4px', boxShadow: '0 4px 16px rgba(23,16,40,0.06)' }}>
        {profile?.avatar_url
          ? <img src={profile.avatar_url} alt="" style={{ width: '60px', height: '60px', borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} />
          : <div style={{ width: '60px', height: '60px', borderRadius: '50%', background: 'linear-gradient(135deg,#7C3AED,#5B21B6)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: '800', fontSize: '24px', flexShrink: 0 }}>{profile?.full_name?.charAt(0)}</div>}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: '18px', fontWeight: '800', color: TEXT, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{profile?.full_name}</div>
          <div style={{ display: 'flex', gap: '6px', marginTop: '5px', flexWrap: 'wrap' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', fontWeight: '700', color: '#6D28D9', background: '#F2ECFD', padding: '4px 11px', borderRadius: '50px' }}><Icon name={roleIcon} size={11} color="#6D28D9" />{roleLabel}</span>
            {isTeacher && profile?.is_verified && <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', fontWeight: '700', color: '#0B7A4B', background: '#E6F4EC', padding: '4px 11px', borderRadius: '50px' }}><Icon name="check" size={11} color="#0B7A4B" />Verified</span>}
          </div>
        </div>
      </div>

      <div style={grpLabel}>PERSONAL DETAILS</div>
      <div style={groupStyle}>
        {isTeacher
          ? <ReadRow icon="user" label="Full name" value={profile?.full_name || 'Not set'} />
          : <EditRow icon="user" label="Full name" fieldKey="name" value={profile?.full_name} placeholder="Add your name" />}
        <ReadRow icon="mail" label="Email" value={profile?.email || user?.email} />
        <EditRow icon="phone" label="Phone" fieldKey="phone" value={profile?.phone} placeholder="Add phone" />
        <ReadRow icon="pin" label="City" value={profile?.city || 'Not set'} />
        <ReadRow icon="globe" label="Country" value={profile?.country || 'Not set'} />
        <NavRow icon="pin" label={detecting ? 'Detecting your location…' : 'Update location automatically'} onClick={detecting ? undefined : detectLocation} />
      </div>
      <div style={{ fontSize: '11.5px', color: TEXT_MUTED, margin: '7px 4px 0', lineHeight: '1.5' }}>{isTeacher ? 'Tap phone to update it. Your name, city and country are verified and managed by Stuumo. Your profile photo is reviewed before going live.' : 'Tap name or phone to edit. Your city and country are set from your device location.'}</div>

      <div style={grpLabel}>SETTINGS</div>
      <div style={groupStyle}>
        <NavRow icon="bell" label="Notifications" soon />
        <NavRow icon="lock" label="Change password" onClick={() => navigate('/reset-password')} />
        <NavRow icon="globe" label="Language" value="English" soon />
      </div>

      <div style={grpLabel}>PRIVACY &amp; SUPPORT</div>
      <div style={groupStyle}>
        <NavRow icon="chat" label="Help &amp; Support" onClick={() => navigate('/support')} />
        <NavRow icon="shield" label="Request data changes" onClick={() => navigate('/support?topic=data')} />
        <NavRow icon="doc" label="Terms &amp; Privacy" onClick={() => navigate('/terms')} />
      </div>

      <button onClick={handleLogout} disabled={loggingOut}
        style={{ width: '100%', marginTop: '16px', padding: '14px', fontSize: '14.5px', fontWeight: '800', background: '#FEECEC', color: '#DC2626', border: 'none', borderRadius: '14px', fontFamily: 'inherit', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
        <Icon name="logout" size={17} color="#DC2626" />{loggingOut ? 'Logging out…' : 'Log out'}
      </button>
      <div style={{ textAlign: 'center', fontSize: '11px', color: '#B5B0C0', margin: '12px 0 4px' }}>Stuumo v1.0.0</div>
    </>
  )

  if (isNativeApp()) {
    return (
      <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 'calc(64px + env(safe-area-inset-bottom, 0px))', background: GREY_BG, fontFamily: 'Inter, system-ui, sans-serif', display: 'flex', flexDirection: 'column', zIndex: 1 }}>
        <div style={{ padding: 'calc(env(safe-area-inset-top, 0px) + 8px) 18px 10px', display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
          <button onClick={goHome} style={{ background: 'none', border: 'none', color: '#6D28D9', cursor: 'pointer', padding: '2px', display: 'flex' }}><Icon name="chevronLeft" size={26} color="#6D28D9" /></button>
          <div style={{ fontSize: '19px', fontWeight: '800', color: TEXT }}>Account</div>
        </div>
        <div style={{ flex: 1, overflowY: 'auto', padding: '0 18px 24px' }}>{body}</div>
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100vh', background: GREY_BG, fontFamily: 'Inter, system-ui, sans-serif' }}>
      <NavBar />
      <div style={{ maxWidth: '600px', margin: '0 auto', padding: '1.5rem 1.25rem 3rem' }}>
        <h1 style={{ fontSize: '26px', fontWeight: '800', color: TEXT, letterSpacing: '-0.02em', margin: '0 0 1.25rem' }}>Account</h1>
        {body}
      </div>
    </div>
  )
}
