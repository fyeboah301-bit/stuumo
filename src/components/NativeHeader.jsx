import { useNavigate } from 'react-router-dom'
import Icon from './Icon'

// Sticky native sub-page header: back chevron + title (+ optional right slot).
export default function NativeHeader({ title, right = null, onBack }) {
  const navigate = useNavigate()
  return (
    <div style={{ position: 'sticky', top: 0, zIndex: 30, background: '#fff', borderBottom: '1px solid #ECEAF1', paddingTop: 'calc(env(safe-area-inset-top, 0px) + 8px)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '0 10px 10px', minHeight: '40px' }}>
        <button onClick={onBack || (() => navigate(-1))} aria-label="Back" style={{ background: 'none', border: 'none', color: '#6D28D9', cursor: 'pointer', padding: '4px', display: 'flex', flexShrink: 0 }}>
          <Icon name="chevronLeft" size={26} color="#6D28D9" />
        </button>
        <div style={{ flex: 1, fontSize: '18px', fontWeight: '800', color: '#17141D', letterSpacing: '-0.01em', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</div>
        {right && <div style={{ flexShrink: 0 }}>{right}</div>}
      </div>
    </div>
  )
}
