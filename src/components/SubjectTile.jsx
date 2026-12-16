import Icon from './Icon'
import { subjectTheme } from '../styles/subjectThemes'

// Subject theming (Option C — soft tinted).
//  variant="tag"  (default): pale pill with group icon + subject name
//  variant="tile":           pale square with just the group icon (for cards that already show the subject as a title)
export default function SubjectTile({ subject, variant = 'tag', size, muted = false }) {
  if (!subject) return null
  const th = subjectTheme(subject)
  const bg = muted ? '#F1F0F3' : th.tint
  const fg = muted ? '#9A94A6' : th.color

  if (variant === 'strip') {
    const s = size || 84
    return (
      <div style={{ width: `${s}px`, alignSelf: 'stretch', flexShrink: 0, background: bg, color: fg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={th.icon} size={Math.round(s * 0.4)} color={fg} strokeWidth={1.8} />
      </div>
    )
  }

  if (variant === 'tile') {
    const s = size || 46
    return (
      <div style={{ width: `${s}px`, height: `${s}px`, borderRadius: `${Math.round(s * 0.26)}px`, flexShrink: 0, background: bg, color: fg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={th.icon} size={Math.round(s * 0.5)} color={fg} strokeWidth={1.9} />
      </div>
    )
  }

  const fs = size || 12
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', background: bg, color: fg, padding: '3px 11px 3px 8px', borderRadius: '50px', fontWeight: '700', fontSize: `${fs}px`, lineHeight: 1.4 }}>
      <Icon name={th.icon} size={fs + 2} color={fg} strokeWidth={1.9} />
      {subject}
    </span>
  )
}
