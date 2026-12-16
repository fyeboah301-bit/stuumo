import Icon from './Icon'
import { subjectTheme } from '../styles/subjectThemes'

// Soft tinted subject tag — pale group tint + group icon + subject name (Option C).
// Reusable on session cards, booking cards, anywhere a subject appears.
export default function SubjectTile({ subject, size = 12 }) {
  if (!subject) return null
  const th = subjectTheme(subject)
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', background: th.tint, color: th.color, padding: '3px 11px 3px 8px', borderRadius: '50px', fontWeight: '700', fontSize: `${size}px`, lineHeight: 1.4 }}>
      <Icon name={th.icon} size={size + 2} color={th.color} strokeWidth={1.9} />
      {subject}
    </span>
  )
}
