// Subject theme system (LOCKED 2026-12-16) — group-level colour + icon.
// One source of truth: map a subject -> group, and each group -> { label, icon, color, tint }.
// Treatment: Option C (soft tinted tile) — pale tint bg, icon/label in the full group colour.

const GROUPS = {
  maths:      ['Mathematics', 'Core Mathematics', 'Elective Mathematics', 'Statistics'],
  science:    ['Science', 'Integrated Science', 'Physics', 'Chemistry', 'Biology'],
  tech:       ['Computing/ICT', 'Computer Science', 'IT & Programming', 'Data Analysis'],
  finance:    ['Economics', 'Accounting', 'Accounting & Taxation', 'Finance', 'Finance & Investment', 'Banking', 'Insurance'],
  business:   ['Business Management', 'Business Administration', 'Human Resources', 'Project Management', 'Business Analysis', 'Marketing & Sales', 'Entrepreneurship', 'Supply Chain & Logistics', 'Real Estate'],
  languages:  ['English', 'English Language', 'Literature in English', 'Literature', 'French', 'Ghanaian Language'],
  humanities: ['Social Studies', 'Geography', 'History', 'Government', 'Political Science', 'Religious & Moral Education', 'Psychology', 'Sociology', 'Law', 'Education'],
  arts:       ['Creative Arts', 'Creative Arts & Design', 'Visual Arts', 'Music'],
  technical:  ['Career Technology', 'Basic Design & Technology', 'Technical Drawing', 'Engineering'],
}

// reverse lookup, normalised (lowercase + trimmed)
const SUBJECT_TO_GROUP = {}
Object.entries(GROUPS).forEach(([g, subs]) => subs.forEach(s => { SUBJECT_TO_GROUP[s.toLowerCase()] = g }))

export const THEME = {
  maths:      { label: 'Mathematics', icon: 'pi',        color: '#3730A3', tint: '#ECEBF8' },
  science:    { label: 'Sciences',    icon: 'atom',      color: '#047857', tint: '#E1F0EB' },
  tech:       { label: 'Technology',  icon: 'code',      color: '#1D4ED8', tint: '#E6EDFB' },
  finance:    { label: 'Finance',     icon: 'coins',     color: '#B45309', tint: '#FAF0DC' },
  business:   { label: 'Business',    icon: 'briefcase', color: '#C2410C', tint: '#FCEADF' },
  languages:  { label: 'Languages',   icon: 'speechA',      color: '#BE123C', tint: '#FCE7EC' },
  humanities: { label: 'Humanities',  icon: 'globe',     color: '#92400E', tint: '#F3E9DF' },
  arts:       { label: 'Arts',        icon: 'palette',   color: '#A21CAF', tint: '#F7E6F9' },
  technical:  { label: 'Technical',   icon: 'wrench',      color: '#0F766E', tint: '#DEF0EE' },
  default:    { label: 'Course',      icon: 'cap',       color: '#6D28D9', tint: '#F2ECFD' },
}

export function subjectGroup(subject) {
  if (!subject) return 'default'
  const first = String(subject).split(',')[0].trim().toLowerCase()
  return SUBJECT_TO_GROUP[first] || 'default'
}

export function subjectTheme(subject) {
  return THEME[subjectGroup(subject)]
}
