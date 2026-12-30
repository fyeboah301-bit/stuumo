import { useNavigate } from 'react-router-dom'
import { isNativeApp } from '../lib/platform'
import ProfileEditor from '../components/ProfileEditor'
import NavBar from '../components/NavBar'
import Icon from '../components/Icon'
import usePageMeta from '../hooks/usePageMeta'
import { GREY_BG, TEXT } from '../styles/colors'

export default function EditProfile() {
  usePageMeta('Edit profile')
  const navigate = useNavigate()

  if (isNativeApp()) {
    return (
      <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 'calc(64px + env(safe-area-inset-bottom, 0px))', background: GREY_BG, display: 'flex', flexDirection: 'column', zIndex: 1, fontFamily: 'Inter, system-ui, sans-serif' }}>
        <div style={{ padding: 'calc(env(safe-area-inset-top, 0px) + 8px) 18px 10px', display: 'flex', alignItems: 'center', gap: '8px', background: '#fff', borderBottom: '1px solid #ECEAF1', flexShrink: 0 }}>
          <button onClick={() => navigate(-1)} style={{ background: 'none', border: 'none', color: '#6D28D9', cursor: 'pointer', padding: '2px', display: 'flex' }}><Icon name="chevronLeft" size={26} color="#6D28D9" /></button>
          <div style={{ fontSize: '19px', fontWeight: '800', color: TEXT }}>Edit profile</div>
        </div>
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px' }}><ProfileEditor /></div>
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100vh', background: GREY_BG, fontFamily: 'Inter, system-ui, sans-serif' }}>
      <NavBar />
      <div style={{ maxWidth: '640px', margin: '0 auto', padding: '1.5rem 1.25rem 3rem' }}>
        <h1 style={{ fontSize: '26px', fontWeight: '800', color: TEXT, letterSpacing: '-0.02em', margin: '0 0 1.25rem' }}>Edit profile</h1>
        <ProfileEditor />
      </div>
    </div>
  )
}
