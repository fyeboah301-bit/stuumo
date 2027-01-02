import { useState, useEffect, useRef } from 'react'
import Logo from '../components/Logo'
import { useAuth } from '../context/AuthContext'
import NavBar from '../components/NavBar'
import PublicNav from '../components/PublicNav'
import Footer from '../components/Footer'
import { supabase } from '../lib/supabase'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import usePageMeta from '../hooks/usePageMeta'
import { isNativeApp } from '../lib/platform'
import {
  BLUE, YELLOW, DARK_BLUE, LIGHT_BLUE, GREY_BG, GREY_LIGHT,
  TEXT, TEXT_MUTED, GRADIENT_BLUE, SHADOW_LG, SHADOW_XL,
  SHADOW_BLUE, SHADOW_YELLOW, TRANSITION, BORDER,
} from '../styles/colors'
import Icon from '../components/Icon'
import MultiSelectFilter from '../components/MultiSelectFilter'
import { subjectTheme } from '../styles/subjectThemes'
import teacherImg from '../assets/images/teacher.png'

const SUBJECTS = ['Mathematics', 'English', 'Physics', 'Chemistry', 'Biology', 'ICT', 'French', 'Economics', 'History', 'Geography']
const LEVELS = ['Primary', 'JHS', 'SHS', 'University', 'Adult Learning']

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(window.innerWidth < 900)
  useEffect(() => {
    const handler = () => setIsMobile(window.innerWidth < 900)
    window.addEventListener('resize', handler)
    return () => window.removeEventListener('resize', handler)
  }, [])
  return isMobile
}

export default function Teachers() {
  usePageMeta('Find Teachers', 'Browse verified, certificate-checked teachers across Ghana. Filter by subject, level, city and rating.')

  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const [searchParams, setSearchParams] = useSearchParams()
  const [teachers, setTeachers] = useState([])
  const [loading, setLoading] = useState(true)
  const [showMobileFilters, setShowMobileFilters] = useState(false)
  const [focusFilter, setFocusFilter] = useState(null)
  const [focusQ, setFocusQ] = useState('')

  // Read initial state from URL
  const [selectedSubjects, setSelectedSubjects] = useState((searchParams.get('subject') || '').split(',').filter(Boolean))
  const [search, setSearch] = useState(searchParams.get('q') || '')
  const [filters, setFilters] = useState({
    hasVideos: searchParams.get('videos') === '1',
    hasCerts: searchParams.get('certs') === '1',
    eduLevels: (searchParams.get('edu') || '').split(',').filter(Boolean),
    minRating: searchParams.get('minRating') || '',
    maxPrice: searchParams.get('maxPrice') || '',
    minPrice: searchParams.get('minPrice') || '',
    city: (searchParams.get('city') || '').split(',').filter(Boolean),
    country: searchParams.get('country') || '',
    teachingLevel: searchParams.get('level') || '',
    sortBy: searchParams.get('sort') || 'default',
  })

  // Sync state to URL whenever filters/search/subject change
  useEffect(() => {
    const params = {}
    if (search) params.q = search
    if (selectedSubjects.length) params.subject = selectedSubjects.join(',')
    if (filters.hasVideos) params.videos = '1'
    if (filters.hasCerts) params.certs = '1'
    if (filters.eduLevels.length) params.edu = filters.eduLevels.join(',')
    if (filters.minRating) params.minRating = filters.minRating
    if (filters.minPrice) params.minPrice = filters.minPrice
    if (filters.maxPrice) params.maxPrice = filters.maxPrice
    if (filters.city.length) params.city = filters.city.join(',')
    if (filters.country) params.country = filters.country
    if (filters.teachingLevel) params.level = filters.teachingLevel
    if (filters.sortBy !== 'default') params.sort = filters.sortBy
    setSearchParams(params, { replace: true })
  }, [search, selectedSubjects, filters])

  useEffect(() => {
    if (profile?.role === 'teacher') navigate('/dashboard')
  }, [profile])

  useEffect(() => { fetchTeachers() }, [])

  const fetchTeachers = async () => {
    const { data } = await supabase
      .from('teachers')
      .select(`*, profiles (full_name, city, country, avatar_url, status, created_at), certificates (certificate_name, status, certificate_type), pitch_videos (title, video_url, status, deleted_at), reviews (rating), teaching_levels`)
    setTeachers(data || [])
    setLoading(false)
  }

  const setFilter = (key, val) => setFilters(prev => ({ ...prev, [key]: val }))

  const clearFilters = () => {
    setFilters({
      hasVideos: false, hasCerts: false, eduLevels: [],
      minRating: '', maxPrice: '', minPrice: '',
      city: [], country: '', teachingLevel: '', sortBy: 'default'
    })
    setSearch('')
    setSelectedSubjects([])
  }

  const cities = [...new Set(teachers.map(t => t.profiles?.city).filter(Boolean))].sort()
  const allSubjects = [...new Set(teachers.flatMap(t => t.subjects || []))].sort()

  const activeFilterCount = [
    filters.hasVideos, filters.hasCerts, filters.eduLevels.length,
    filters.minRating, filters.maxPrice, filters.minPrice,
    filters.city.length, filters.country, filters.teachingLevel,
    filters.sortBy !== 'default'
  ].filter(Boolean).length

  const filtered = teachers
    .filter(t => {
      if (t.profiles?.status === 'suspended') return false
      if (t.ghana_card_expiry && new Date(t.ghana_card_expiry) < new Date()) return false
      const avg = t.reviews?.length > 0 ? t.reviews.reduce((s, r) => s + r.rating, 0) / t.reviews.length : 0
      if (selectedSubjects.length && !selectedSubjects.some(ss => t.subjects?.includes(ss))) return false
      if (search) {
        const q = search.toLowerCase()
        if (!t.profiles?.full_name?.toLowerCase().includes(q) &&
          !t.subjects?.join(' ').toLowerCase().includes(q) &&
          !t.profiles?.city?.toLowerCase().includes(q)) return false
      }
      if (filters.hasVideos && !(t.pitch_videos?.some(v => v.status === 'approved' && !v.deleted_at))) return false
      if (filters.hasCerts && !(t.certificates?.some(c => c.status === 'approved' && c.certificate_type === 'teaching'))) return false
      if (filters.eduLevels.length && !filters.eduLevels.includes(t.education_level)) return false
      if (filters.minRating && avg < parseFloat(filters.minRating)) return false
      if (filters.minPrice && (t.hourly_rate || 0) < parseFloat(filters.minPrice)) return false
      if (filters.maxPrice && (t.hourly_rate || 0) > parseFloat(filters.maxPrice)) return false
      if (filters.city.length && !filters.city.includes(t.profiles?.city)) return false
      if (filters.country && t.profiles?.country !== filters.country) return false
      if (filters.teachingLevel && !(t.teaching_levels || []).includes(filters.teachingLevel)) return false
      return true
    })
    .sort((a, b) => {
      const avgA = a.reviews?.length > 0 ? a.reviews.reduce((s, r) => s + r.rating, 0) / a.reviews.length : 0
      const avgB = b.reviews?.length > 0 ? b.reviews.reduce((s, r) => s + r.rating, 0) / b.reviews.length : 0
      if (filters.sortBy === 'rating') return avgB - avgA
      if (filters.sortBy === 'price_asc') return (a.hourly_rate || 0) - (b.hourly_rate || 0)
      if (filters.sortBy === 'price_desc') return (b.hourly_rate || 0) - (a.hourly_rate || 0)
      if (filters.sortBy === 'reviews') return (b.reviews?.length || 0) - (a.reviews?.length || 0)
      if (b.is_verified !== a.is_verified) return b.is_verified ? 1 : -1
      return (b.reviews?.length || 0) - (a.reviews?.length || 0)
    })

  const FilterPanel = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div>
        <div style={sectionLabel}>Sort by</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          {[['default', 'Recommended'], ['rating', 'Highest rated'], ['reviews', 'Most reviewed'], ['price_asc', 'Price: low → high'], ['price_desc', 'Price: high → low']].map(([val, label]) => (
            <label key={val} style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', padding: '8px 10px', borderRadius: '8px', background: filters.sortBy === val ? LIGHT_BLUE : 'transparent', transition: TRANSITION }}>
              <div style={{ width: '16px', height: '16px', borderRadius: '50%', border: `2px solid ${filters.sortBy === val ? BLUE : GREY_LIGHT}`, background: filters.sortBy === val ? '#6D28D9' : '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, transition: TRANSITION }}>
                {filters.sortBy === val && <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#fff' }} />}
              </div>
              <span style={{ fontSize: '14px', color: filters.sortBy === val ? BLUE : TEXT_MUTED, fontWeight: filters.sortBy === val ? '600' : '400' }}>{label}</span>
              <input type="radio" name="sort" checked={filters.sortBy === val} onChange={() => setFilter('sortBy', val)} style={{ display: 'none' }} />
            </label>
          ))}
        </div>
      </div>

      <div style={{ height: '1px', background: GREY_LIGHT }} />

      <div>
        <div style={sectionLabel}>Minimum rating</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          {[['', 'Any rating'], ['4.5', '⭐ 4.5 and above'], ['4', '⭐ 4.0 and above'], ['3', '⭐ 3.0 and above']].map(([val, label]) => (
            <label key={val} style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', padding: '8px 10px', borderRadius: '8px', background: filters.minRating === val ? LIGHT_BLUE : 'transparent', transition: TRANSITION }}>
              <div style={{ width: '16px', height: '16px', borderRadius: '50%', border: `2px solid ${filters.minRating === val ? BLUE : GREY_LIGHT}`, background: filters.minRating === val ? '#6D28D9' : '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, transition: TRANSITION }}>
                {filters.minRating === val && <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#fff' }} />}
              </div>
              <span style={{ fontSize: '14px', color: filters.minRating === val ? BLUE : TEXT_MUTED, fontWeight: filters.minRating === val ? '600' : '400' }}>{label}</span>
              <input type="radio" name="rating" checked={filters.minRating === val} onChange={() => setFilter('minRating', val)} style={{ display: 'none' }} />
            </label>
          ))}
        </div>
      </div>

      <div style={{ height: '1px', background: GREY_LIGHT }} />

      <div>
        <div style={sectionLabel}>Price (GH₵/hr)</div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <input type="number" placeholder="Min" value={filters.minPrice} onChange={e => setFilter('minPrice', e.target.value)} style={filterInput} />
          <span style={{ color: TEXT_MUTED, fontSize: '14px', flexShrink: 0 }}>–</span>
          <input type="number" placeholder="Max" value={filters.maxPrice} onChange={e => setFilter('maxPrice', e.target.value)} style={filterInput} />
        </div>
      </div>

      <div style={{ height: '1px', background: GREY_LIGHT }} />

      <div>
        <div style={sectionLabel}>Teaching level</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          {[['', 'All levels'], ...LEVELS.map(l => [l, l])].map(([val, label]) => (
            <label key={val} style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', padding: '8px 10px', borderRadius: '8px', background: filters.teachingLevel === val ? LIGHT_BLUE : 'transparent', transition: TRANSITION }}>
              <div style={{ width: '16px', height: '16px', borderRadius: '50%', border: `2px solid ${filters.teachingLevel === val ? BLUE : GREY_LIGHT}`, background: filters.teachingLevel === val ? '#6D28D9' : '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, transition: TRANSITION }}>
                {filters.teachingLevel === val && <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#fff' }} />}
              </div>
              <span style={{ fontSize: '14px', color: filters.teachingLevel === val ? BLUE : TEXT_MUTED, fontWeight: filters.teachingLevel === val ? '600' : '400' }}>{label}</span>
              <input type="radio" name="level" checked={filters.teachingLevel === val} onChange={() => setFilter('teachingLevel', val)} style={{ display: 'none' }} />
            </label>
          ))}
        </div>
      </div>

      <div style={{ height: '1px', background: GREY_LIGHT }} />

      <div>
        <div style={sectionLabel}>Location</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <MultiSelectFilter label="All cities" options={cities} value={filters.city} onChange={v => setFilter('city', v)} minWidth={'100%'} />
        </div>
      </div>

      <div style={{ height: '1px', background: GREY_LIGHT }} />

      <div>
        <div style={sectionLabel}>Teacher type</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          {[['hasCerts', 'Has teaching license'], ['hasVideos', 'Has introductory video']].map(([key, label]) => (
            <label key={key} style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', padding: '8px 10px', borderRadius: '8px', background: filters[key] ? LIGHT_BLUE : 'transparent', transition: TRANSITION }}>
              <div style={{ width: '18px', height: '18px', borderRadius: '5px', border: `2px solid ${filters[key] ? BLUE : GREY_LIGHT}`, background: filters[key] ? '#6D28D9' : '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, transition: TRANSITION }}>
                {filters[key] && <span style={{ color: '#0B0B0B', fontSize: '11px', fontWeight: '800', lineHeight: 1 }}>✓</span>}
              </div>
              <span style={{ fontSize: '14px', color: filters[key] ? BLUE : TEXT_MUTED, fontWeight: filters[key] ? '600' : '400' }}>{label}</span>
              <input type="checkbox" checked={filters[key]} onChange={e => setFilter(key, e.target.checked)} style={{ display: 'none' }} />
            </label>
          ))}
        </div>
      </div>

      <div style={{ height: '1px', background: GREY_LIGHT }} />

      <div>
        <div style={sectionLabel}>Education level</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          {['SHS Graduate', 'Bachelors Degree', 'Masters Degree', 'PhD'].map(lvl => {
            const on = filters.eduLevels.includes(lvl)
            return (
              <label key={lvl} style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', padding: '8px 10px', borderRadius: '8px', background: on ? LIGHT_BLUE : 'transparent', transition: TRANSITION }}>
                <div style={{ width: '18px', height: '18px', borderRadius: '5px', border: `2px solid ${on ? BLUE : GREY_LIGHT}`, background: on ? '#6D28D9' : '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, transition: TRANSITION }}>
                  {on && <span style={{ color: '#fff', fontSize: '11px', fontWeight: '800', lineHeight: 1 }}>✓</span>}
                </div>
                <span style={{ fontSize: '14px', color: on ? BLUE : TEXT_MUTED, fontWeight: on ? '600' : '400' }}>{lvl}</span>
                <input type="checkbox" checked={on} onChange={() => setFilter('eduLevels', on ? filters.eduLevels.filter(x => x !== lvl) : [...filters.eduLevels, lvl])} style={{ display: 'none' }} />
              </label>
            )
          })}
        </div>
      </div>

      {activeFilterCount > 0 && (
        <>
          <div style={{ height: '1px', background: GREY_LIGHT }} />
          <button onClick={clearFilters} style={{ padding: '10px', background: '#F5F5F5', color: '#6D28D9', border: '1px solid #E2E8F0', borderRadius: '10px', fontSize: '14px', cursor: 'pointer', fontFamily: 'inherit', fontWeight: '700' }}>
            Clear all filters
          </button>
        </>
      )}
    </div>
  )

  const SORT_LABEL = { default: 'Recommended', rating: 'Top rated', reviews: 'Most reviewed', price_asc: 'Price: low to high', price_desc: 'Price: high to low' }
  const nchip = (label, active, onClick) => (
    <button onClick={onClick} style={{ fontSize: '13.5px', fontWeight: '600', padding: '8px 15px', borderRadius: '50px', background: active ? '#6D28D9' : '#fff', color: active ? '#fff' : '#3B3646', whiteSpace: 'nowrap', border: 'none', boxShadow: '0 1px 4px rgba(0,0,0,0.05)', flexShrink: 0, fontFamily: 'inherit' }}>{label}</button>
  )

  if (isNativeApp()) {
    return (
      <div style={{ minHeight: '100vh', background: GREY_BG, fontFamily: 'Inter, system-ui, sans-serif', display: 'flex', flexDirection: 'column' }}>
        <div style={{ position: 'sticky', top: 0, zIndex: 20, background: GREY_BG, paddingTop: 'calc(env(safe-area-inset-top, 0px) + 10px)' }}>
          <div style={{ padding: '0 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h1 style={{ fontSize: '30px', fontWeight: '800', color: TEXT, letterSpacing: '-0.03em', margin: 0 }}>Tutors</h1>
            <button onClick={() => setShowMobileFilters(true)} style={{ width: '40px', height: '40px', borderRadius: '50%', background: '#fff', border: 'none', boxShadow: '0 2px 8px rgba(0,0,0,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
              <Icon name="settings" size={19} color={TEXT} />
              {activeFilterCount > 0 && <span style={{ position: 'absolute', top: '-2px', right: '-2px', background: '#6D28D9', color: '#fff', borderRadius: '50%', minWidth: '18px', height: '18px', fontSize: '10px', fontWeight: '800', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 4px' }}>{activeFilterCount}</span>}
            </button>
          </div>
          <div style={{ padding: '12px 20px 10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '9px', background: '#E7E7EC', borderRadius: '13px', padding: '11px 14px' }}>
              <Icon name="search" size={18} color={TEXT_MUTED} />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, subject or city" style={{ border: 'none', background: 'none', outline: 'none', fontSize: '15px', color: TEXT, flex: 1, fontFamily: 'inherit' }} />
              {search && <button onClick={() => setSearch('')} style={{ border: 'none', background: 'none', color: TEXT_MUTED, fontSize: '18px', cursor: 'pointer' }}>&times;</button>}
            </div>
          </div>
          <div className="hide-scroll" style={{ display: 'flex', gap: '8px', overflowX: 'auto', padding: '0 20px 12px' }}>
            {nchip('All subjects', selectedSubjects.length > 0, () => setFocusFilter('subjects'))}
            {nchip('City', filters.city.length > 0, () => setFocusFilter('city'))}
            {nchip('Top rated', !!filters.minRating, () => setFilter('minRating', filters.minRating ? '' : '4.5'))}
            {nchip('Verified', filters.hasCerts, () => setFilter('hasCerts', !filters.hasCerts))}
            {nchip('Price', !!(filters.minPrice || filters.maxPrice), () => setFocusFilter('price'))}
          </div>
        </div>

        <div style={{ flex: 1, padding: '0 16px calc(env(safe-area-inset-bottom, 0px) + 96px)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 6px 12px' }}>
            <span style={{ fontSize: '13px', fontWeight: '700', color: TEXT_MUTED }}>{loading ? '\u2026' : `${filtered.length} tutor${filtered.length !== 1 ? 's' : ''}`}</span>
            <button onClick={() => setShowMobileFilters(true)} style={{ fontSize: '13px', fontWeight: '600', color: BLUE, background: 'none', border: 'none', display: 'flex', alignItems: 'center', gap: '4px', fontFamily: 'inherit' }}>{SORT_LABEL[filters.sortBy] || 'Recommended'} &#9662;</button>
          </div>
          {loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '13px' }}>{[1, 2, 3, 4].map(i => <div key={i} style={{ height: '150px', background: '#fff', borderRadius: '20px', opacity: 0.6 }} />)}</div>
          ) : filtered.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '4rem 2rem' }}>
              <div style={{ color: '#C4B5FD', marginBottom: '1rem', display: 'flex', justifyContent: 'center' }}><Icon name="search" size={44} strokeWidth={1.5} /></div>
              <h3 style={{ fontSize: '18px', fontWeight: '800', color: TEXT, margin: '0 0 6px' }}>No tutors found</h3>
              <p style={{ fontSize: '14px', color: TEXT_MUTED, margin: '0 0 1.25rem' }}>Try adjusting your search or filters</p>
              <button onClick={clearFilters} style={{ padding: '11px 26px', background: '#6D28D9', color: '#fff', border: 'none', borderRadius: '50px', fontSize: '14px', fontWeight: '700', fontFamily: 'inherit' }}>Reset filters</button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '13px' }}>
              {filtered.map(t => <NativeTeacherCard key={t.id} teacher={t} selectedSubjects={selectedSubjects} setSelectedSubjects={setSelectedSubjects} />)}
            </div>
          )}
        </div>

        {showMobileFilters && (
          <div style={{ position: 'fixed', inset: 0, zIndex: 300, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
            <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.45)' }} onClick={() => setShowMobileFilters(false)} />
            <div style={{ position: 'relative', background: '#fff', borderRadius: '22px 22px 0 0', maxHeight: '85vh', overflowY: 'auto', padding: '8px 20px calc(env(safe-area-inset-bottom, 0px) + 92px)' }}>
              <div style={{ width: '40px', height: '4px', borderRadius: '2px', background: '#D9D4E6', margin: '8px auto 14px' }} />
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                <span style={{ fontSize: '18px', fontWeight: '800', color: TEXT }}>Filters</span>
                <button onClick={() => setShowMobileFilters(false)} style={{ fontSize: '15px', fontWeight: '700', color: BLUE, background: 'none', border: 'none', fontFamily: 'inherit' }}>Done</button>
              </div>
              <div style={{ marginBottom: '18px' }}>
                <div style={sectionLabel}>Subjects</div>
                <MultiSelectFilter label="All subjects" options={allSubjects} value={selectedSubjects} onChange={setSelectedSubjects} minWidth={'100%'} />
              </div>
              <div style={{ height: '1px', background: GREY_LIGHT, marginBottom: '18px' }} />
              <FilterPanel />
              <button onClick={() => setShowMobileFilters(false)} style={{ width: '100%', marginTop: '18px', padding: '14px', background: '#6D28D9', color: '#fff', border: 'none', borderRadius: '13px', fontSize: '15px', fontWeight: '800', fontFamily: 'inherit' }}>Show {filtered.length} tutor{filtered.length !== 1 ? 's' : ''}</button>
            </div>
          </div>
        )}

        {focusFilter && (() => {
          const isSub = focusFilter === 'subjects', isCity = focusFilter === 'city', isPrice = focusFilter === 'price'
          const title = isSub ? 'Subjects' : isCity ? 'City' : 'Price range'
          const opts = isSub ? allSubjects : isCity ? cities : []
          const sel = isSub ? selectedSubjects : isCity ? filters.city : []
          const toggle = (o) => { const next = sel.includes(o) ? sel.filter(x => x !== o) : [...sel, o]; if (isSub) setSelectedSubjects(next); else setFilter('city', next) }
          const list = opts.filter(o => o.toLowerCase().includes(focusQ.toLowerCase().trim()))
          const close = () => { setFocusFilter(null); setFocusQ('') }
          return (
            <div style={{ position: 'fixed', inset: 0, zIndex: 300, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
              <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.45)' }} onClick={close} />
              <div style={{ position: 'relative', background: '#fff', borderRadius: '22px 22px 0 0', maxHeight: '80vh', overflowY: 'auto', padding: '8px 20px calc(env(safe-area-inset-bottom, 0px) + 92px)' }}>
                <div style={{ width: '40px', height: '4px', borderRadius: '2px', background: '#D9D4E6', margin: '8px auto 14px' }} />
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                  <span style={{ fontSize: '18px', fontWeight: '800', color: TEXT }}>{title}</span>
                  <button onClick={close} style={{ fontSize: '15px', fontWeight: '700', color: BLUE, background: 'none', border: 'none', fontFamily: 'inherit' }}>Done</button>
                </div>
                {isPrice ? (
                  <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-end' }}>
                    <div style={{ flex: 1 }}><div style={sectionLabel}>Min (GH₵)</div><input type="number" inputMode="numeric" placeholder="0" value={filters.minPrice} onChange={e => setFilter('minPrice', e.target.value)} style={filterInput} /></div>
                    <div style={{ flex: 1 }}><div style={sectionLabel}>Max (GH₵)</div><input type="number" inputMode="numeric" placeholder="Any" value={filters.maxPrice} onChange={e => setFilter('maxPrice', e.target.value)} style={filterInput} /></div>
                  </div>
                ) : (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 12px', marginBottom: '8px', border: `1px solid ${GREY_LIGHT}`, borderRadius: '12px' }}>
                      <Icon name="search" size={15} color={TEXT_MUTED} />
                      <input autoFocus value={focusQ} onChange={e => setFocusQ(e.target.value)} placeholder={`Search ${title.toLowerCase()}…`} style={{ flex: 1, border: 'none', outline: 'none', fontSize: '14px', fontFamily: 'inherit', background: 'transparent', color: TEXT, minWidth: 0 }} />
                    </div>
                    {sel.length > 0 && <button onClick={() => isSub ? setSelectedSubjects([]) : setFilter('city', [])} style={{ background: 'none', border: 'none', color: TEXT_MUTED, fontSize: '13px', fontWeight: '600', fontFamily: 'inherit', padding: '2px 2px 10px', cursor: 'pointer' }}>Clear selection</button>}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      {list.length === 0 ? <div style={{ padding: '14px 4px', fontSize: '14px', color: TEXT_MUTED }}>No matches</div> : list.map(o => {
                        const on = sel.includes(o)
                        return (
                          <button key={o} onClick={() => toggle(o)} style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '13px 12px', background: on ? '#F2ECFD' : 'transparent', border: 'none', borderRadius: '12px', fontSize: '14.5px', fontWeight: on ? '700' : '500', color: on ? '#6D28D9' : TEXT, fontFamily: 'inherit', textAlign: 'left', cursor: 'pointer' }}>
                            <span>{o}</span>{on && <Icon name="check" size={16} strokeWidth={3} color="#6D28D9" />}
                          </button>
                        )
                      })}
                    </div>
                  </>
                )}
                <button onClick={close} style={{ width: '100%', marginTop: '18px', padding: '14px', background: '#6D28D9', color: '#fff', border: 'none', borderRadius: '13px', fontSize: '15px', fontWeight: '800', fontFamily: 'inherit' }}>Show {filtered.length} tutor{filtered.length !== 1 ? 's' : ''}</button>
              </div>
            </div>
          )
        })()}
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100vh', background: GREY_BG, fontFamily: 'Inter, system-ui, sans-serif', display: 'flex', flexDirection: 'column' }}>

      {user ? <NavBar /> : <PublicNav />}

      <div style={{ background: '#FFFFFF', borderBottom: '1px solid #E2E8F0' }}>
        <div style={{ position: 'relative', zIndex: 2, padding: isMobile ? '2.5rem 1.25rem' : '3.5rem 2.5rem', maxWidth: '1100px', margin: '0 auto' }}>
          <p style={{ fontSize: '12px', fontWeight: '700', color: YELLOW, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '10px' }}>Verified teachers</p>
          <h1 style={{ fontFamily: 'Inter, system-ui, sans-serif', fontSize: isMobile ? '28px' : '44px', fontWeight: '700', color: '#0B0B0B', marginBottom: '8px', letterSpacing: '-0.02em', lineHeight: '1.15' }}>
            Find your perfect teacher
          </h1>
          <p style={{ fontSize: isMobile ? '14px' : '16px', color: 'rgba(0,0,0,0.75)', marginBottom: '1.75rem', maxWidth: '480px', lineHeight: '1.6' }}>
            Search from verified, certificate-checked teachers across Ghana
          </p>
          <div style={{ background: '#fff', borderRadius: '16px', display: 'flex', alignItems: 'center', boxShadow: SHADOW_XL, overflow: 'hidden', maxWidth: '600px' }}>
            <div style={{ padding: '0 14px 0 16px', color: TEXT_MUTED, flexShrink: 0, display: 'flex' }}><Icon name="search" size={18} color={TEXT_MUTED} /></div>
            <input
              style={{ flex: 1, padding: '16px 0', border: 'none', fontSize: '15px', fontFamily: 'inherit', outline: 'none', color: TEXT, background: 'transparent' }}
              placeholder="Search by name, subject or city..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
            {search && (
              <button onClick={() => setSearch('')} style={{ padding: '0 16px', background: 'none', border: 'none', fontSize: '18px', color: TEXT_MUTED, cursor: 'pointer', flexShrink: 0 }}>×</button>
            )}
          </div>
        </div>
      </div>

      <div style={{ background: '#fff', borderBottom: `1px solid ${GREY_LIGHT}`, boxShadow: '0 1px 4px rgba(0,0,0,0.04)' }}>
        <div style={{ maxWidth: '1100px', margin: '0 auto', padding: '0 1.25rem' }}>
          <div style={{ padding: '12px 0' }}>
            <div style={{ maxWidth: '320px' }}><MultiSelectFilter label="All subjects" options={allSubjects} value={selectedSubjects} onChange={setSelectedSubjects} minWidth={'100%'} /></div>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: '1100px', margin: '0 auto', padding: isMobile ? '1.25rem' : '1.75rem 2rem', flex: 1, width: '100%', boxSizing: 'border-box' }}>
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '260px 1fr', gap: '1.75rem', alignItems: 'start' }}>

          {!isMobile && (
<div style={{ background: '#fff', borderRadius: '16px', border: BORDER, padding: '1.5rem', position: 'sticky', top: '80px', boxShadow: SHADOW_LG, maxHeight: 'calc(100vh - 100px)', overflowY: 'auto' }}>              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', paddingBottom: '1rem', borderBottom: `1px solid ${GREY_LIGHT}` }}>
                <span style={{ fontSize: '15px', fontWeight: '700', color: TEXT }}>Filters</span>
                {activeFilterCount > 0 && (
                  <span style={{ fontSize: '11px', background: '#6D28D9', color: '#fff', padding: '2px 8px', borderRadius: '50px', fontWeight: '700' }}>{activeFilterCount}</span>
                )}
              </div>
              <FilterPanel />
            </div>
          )}

          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: '8px' }}>
              <div style={{ fontSize: '14px', color: TEXT_MUTED }}>
                <strong style={{ color: TEXT, fontWeight: '700' }}>{loading ? '...' : filtered.length}</strong> teacher{filtered.length !== 1 ? 's' : ''} found
                {selectedSubjects.length > 0 && <span style={{ color: BLUE, fontWeight: '600' }}> · {selectedSubjects.length === 1 ? selectedSubjects[0] : `${selectedSubjects.length} subjects`}</span>}
              </div>
              {isMobile && (
                <button onClick={() => setShowMobileFilters(true)}
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '9px 16px', background: '#fff', border: BORDER, borderRadius: '50px', fontSize: '13px', cursor: 'pointer', fontFamily: 'inherit', fontWeight: '600', color: TEXT, boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
                  <Icon name="settings" size={15} /> Filters {activeFilterCount > 0 && <span style={{ background: '#6D28D9', color: '#fff', borderRadius: '50%', width: '18px', height: '18px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', fontWeight: '800' }}>{activeFilterCount}</span>}
                </button>
              )}
            </div>

            {activeFilterCount > 0 && (
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '1rem' }}>
                {filters.hasCerts && <FilterChip label="Teaching license" onRemove={() => setFilter('hasCerts', false)} />}
                {filters.eduLevels.map(lvl => <FilterChip key={lvl} label={lvl} onRemove={() => setFilter('eduLevels', filters.eduLevels.filter(x => x !== lvl))} />)}
                {filters.hasVideos && <FilterChip label="Has video" onRemove={() => setFilter('hasVideos', false)} />}
                {filters.minRating && <FilterChip label={`⭐ ${filters.minRating}+`} onRemove={() => setFilter('minRating', '')} />}
                {filters.city.map(c => <FilterChip key={c} label={c} onRemove={() => setFilter('city', filters.city.filter(x => x !== c))} />)}
                {filters.teachingLevel && <FilterChip label={filters.teachingLevel} onRemove={() => setFilter('teachingLevel', '')} />}
                {(filters.minPrice || filters.maxPrice) && <FilterChip label={`GH₵ ${filters.minPrice || '0'}–${filters.maxPrice || '∞'}`} onRemove={() => { setFilter('minPrice', ''); setFilter('maxPrice', '') }} />}
                {filters.sortBy !== 'default' && <FilterChip label={`Sort: ${filters.sortBy.replace('_', ' ')}`} onRemove={() => setFilter('sortBy', 'default')} />}
                <button onClick={clearFilters} style={{ fontSize: '12px', color: BLUE, background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontWeight: '700', padding: '4px 8px' }}>Clear all</button>
              </div>
            )}

            {loading ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {[1, 2, 3, 4].map(i => <SkeletonCard key={i} />)}
              </div>
            ) : filtered.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '5rem 2rem', background: '#fff', borderRadius: '20px', border: BORDER, boxShadow: SHADOW_LG }}>
                <div style={{ marginBottom: '1rem', color: '#C4B5FD', display: 'flex', justifyContent: 'center' }}><Icon name="search" size={48} strokeWidth={1.5} /></div>
                <h3 style={{ fontSize: '20px', fontWeight: '700', color: TEXT, marginBottom: '8px', letterSpacing: '-0.01em' }}>No teachers found</h3>
                <p style={{ fontSize: '14px', color: TEXT_MUTED, marginBottom: '1.5rem' }}>Try adjusting your search or filters</p>
                <button onClick={clearFilters}
                  style={{ padding: '11px 28px', background: GRADIENT_BLUE, color: '#fff', border: 'none', borderRadius: '50px', fontSize: '14px', cursor: 'pointer', fontFamily: 'inherit', fontWeight: '700', boxShadow: SHADOW_BLUE }}>
                  Reset filters
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {filtered.map(teacher => <TeacherCard key={teacher.id} teacher={teacher} selectedSubjects={selectedSubjects} setSelectedSubjects={setSelectedSubjects} />)}
              </div>
            )}
          </div>
        </div>
      </div>

      {isMobile && showMobileFilters && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 300, display: 'flex' }}>
          <div style={{ flex: 1, background: 'rgba(0,0,0,0.5)' }} onClick={() => setShowMobileFilters(false)} />
          <div style={{ width: '85%', maxWidth: '360px', background: '#fff', height: '100%', overflowY: 'auto', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem', boxShadow: '-8px 0 40px rgba(0,0,0,0.15)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
              <h3 style={{ fontSize: '18px', fontWeight: '800', margin: 0, color: TEXT, letterSpacing: '-0.01em' }}>Filters</h3>
              <button onClick={() => setShowMobileFilters(false)} style={{ background: GREY_BG, border: 'none', fontSize: '18px', cursor: 'pointer', color: TEXT_MUTED, width: '32px', height: '32px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>×</button>
            </div>
            <FilterPanel />
            <button onClick={() => setShowMobileFilters(false)}
              style={{ padding: '14px', background: GRADIENT_BLUE, color: '#fff', border: 'none', borderRadius: '50px', fontSize: '15px', cursor: 'pointer', fontFamily: 'inherit', fontWeight: '700', marginTop: '1rem', boxShadow: SHADOW_BLUE }}>
              Show {filtered.length} teacher{filtered.length !== 1 ? 's' : ''}
            </button>
          </div>
        </div>
      )}

      <Footer />
    </div>
  )
}

function SubjectSelect({ value, onChange }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const ref = useRef(null)
  useEffect(() => {
    const onDoc = (e) => { if (ref.current && !ref.current.contains(e.target)) { setOpen(false); setQ('') } }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])
  const options = ['All', ...SUBJECTS]
  const filtered = q.trim() ? options.filter(o => o.toLowerCase().includes(q.trim().toLowerCase())) : options
  const label = value === 'All' ? 'All subjects' : value
  return (
    <div ref={ref} style={{ position: 'relative', maxWidth: '320px' }}>
      <button onClick={() => { setOpen(o => !o); setQ('') }}
        style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', padding: '10px 16px', borderRadius: '12px', border: `1px solid ${value !== 'All' ? '#6D28D9' : GREY_LIGHT}`, background: '#fff', fontSize: '14px', color: TEXT, cursor: 'pointer', fontFamily: 'inherit', fontWeight: value !== 'All' ? '700' : '500' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          <Icon name="search" size={15} color={TEXT_MUTED} />{label}
        </span>
        <span style={{ color: TEXT_MUTED, fontSize: '12px', transform: open ? 'rotate(180deg)' : 'none', transition: TRANSITION }}>▾</span>
      </button>
      {open && (
        <div style={{ position: 'absolute', top: 'calc(100% + 6px)', left: 0, right: 0, zIndex: 50, background: '#fff', border: `1px solid ${GREY_LIGHT}`, borderRadius: '12px', boxShadow: SHADOW_LG, overflow: 'hidden' }}>
          <div style={{ padding: '8px' }}>
            <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Search subjects…"
              style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', border: `1px solid ${GREY_LIGHT}`, borderRadius: '9px', fontSize: '13px', color: TEXT, outline: 'none', fontFamily: 'inherit' }} />
          </div>
          <div style={{ maxHeight: '260px', overflowY: 'auto', paddingBottom: '6px' }}>
            {filtered.length === 0 ? (
              <div style={{ padding: '10px 16px', fontSize: '13px', color: TEXT_MUTED }}>No match</div>
            ) : filtered.map(o => (
              <button key={o} onClick={() => { onChange(o); setOpen(false); setQ('') }}
                style={{ width: '100%', textAlign: 'left', padding: '10px 16px', border: 'none', background: value === o ? '#EDE9FE' : 'transparent', color: value === o ? '#5B21B6' : TEXT, fontSize: '14px', fontWeight: value === o ? '700' : '500', cursor: 'pointer', fontFamily: 'inherit' }}>
                {o === 'All' ? 'All subjects' : o}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function FilterChip({ label, onRemove }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '12px', background: LIGHT_BLUE, color: BLUE, padding: '4px 12px', borderRadius: '50px', fontWeight: '700', border: '1px solid rgba(0,0,0,0.15)' }}>
      {label}
      <button onClick={onRemove} style={{ background: 'none', border: 'none', cursor: 'pointer', color: BLUE, fontSize: '14px', lineHeight: 1, padding: 0, display: 'flex', alignItems: 'center', marginLeft: '2px', opacity: 0.7 }}>×</button>
    </span>
  )
}

function SkeletonCard() {
  return (
    <div style={{ background: '#fff', borderRadius: '20px', border: `1px solid ${GREY_LIGHT}`, padding: '1.5rem', display: 'flex', gap: '1.25rem', animation: 'pulse 1.5s ease-in-out infinite' }}>
      <div style={{ width: '88px', height: '88px', borderRadius: '50%', background: GREY_BG, flexShrink: 0 }} />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ height: '18px', background: GREY_BG, borderRadius: '6px', width: '55%' }} />
        <div style={{ height: '13px', background: GREY_BG, borderRadius: '6px', width: '35%' }} />
        <div style={{ height: '13px', background: GREY_BG, borderRadius: '6px', width: '75%' }} />
        <div style={{ height: '13px', background: GREY_BG, borderRadius: '6px', width: '50%' }} />
      </div>
      <style>{`@keyframes pulse{0%,100%{opacity:1}50%{opacity:0.5}}`}</style>
    </div>
  )
}

function NativeTeacherCard({ teacher, selectedSubjects, setSelectedSubjects }) {
  const navigate = useNavigate()
  const th = subjectTheme(teacher.subjects?.[0])
  const avgRating = teacher.reviews?.length > 0 ? (teacher.reviews.reduce((x, r) => x + r.rating, 0) / teacher.reviews.length).toFixed(1) : null
  const approvedCerts = teacher.certificates?.filter(c => c.status === 'approved') || []
  const isVerifiedPro = teacher.is_verified && approvedCerts.length > 0
  const isTopRated = avgRating && parseFloat(avgRating) >= 4.5 && teacher.reviews?.length >= 3
  const memberSince = teacher.profiles?.created_at ? new Date(teacher.profiles.created_at) : null
  const isNew = memberSince && (new Date() - memberSince) < 60 * 24 * 60 * 60 * 1000
  const subs = teacher.subjects?.slice(0, 3) || []
  const more = (teacher.subjects?.length || 0) - subs.length
  const name = teacher.profiles?.full_name || ''
  const go = (e, to) => { e.stopPropagation(); navigate(to) }
  const bookBtn = (
    <button onClick={e => go(e, `/booking?teacher=${teacher.id}`)} style={{ fontSize: '13px', fontWeight: '800', color: '#fff', background: '#6D28D9', border: 'none', padding: '9px 20px', borderRadius: '50px', boxShadow: '0 4px 12px rgba(109,40,217,0.3)', fontFamily: 'inherit' }}>Book</button>
  )
  return (
    <div onClick={() => navigate(`/teachers/${teacher.id}`)} style={{ background: th.tint, borderRadius: '20px', padding: '15px 16px', border: `1px solid ${th.color}2E`, boxShadow: '0 4px 16px rgba(23,16,40,0.05)', cursor: 'pointer' }}>
      <div style={{ display: 'flex', gap: '13px', alignItems: 'flex-start' }}>
        <div style={{ position: 'relative', flexShrink: 0 }}>
          {teacher.profiles?.avatar_url ? (
            <img src={teacher.profiles.avatar_url} alt="" style={{ width: '56px', height: '56px', borderRadius: '17px', objectFit: 'cover', display: 'block' }} />
          ) : (
            <div style={{ width: '56px', height: '56px', borderRadius: '17px', background: GRADIENT_BLUE, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: '800', fontSize: '20px' }}>{name.charAt(0)}</div>
          )}
          {teacher.is_verified && (
            <div style={{ position: 'absolute', bottom: '-3px', right: '-3px', width: '21px', height: '21px', borderRadius: '50%', background: '#6D28D9', border: '2.5px solid #fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={12} color="#fff" strokeWidth={3} /></div>
          )}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: '16.5px', fontWeight: '800', color: TEXT, letterSpacing: '-0.01em', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12.5px', color: TEXT_MUTED, fontWeight: '500', marginTop: '3px' }}>
            <Icon name="pin" size={12} color={TEXT_MUTED} />{teacher.profiles?.city}
            {avgRating && (<><span>&middot;</span><Icon name="star" size={12} color="#F59E0B" /><span style={{ color: TEXT, fontWeight: '700' }}>{avgRating}</span><span>({teacher.reviews.length})</span></>)}
          </div>
        </div>
        <div style={{ textAlign: 'right', flexShrink: 0 }}>
          {teacher.hourly_rate > 0 ? (
            <><div style={{ fontSize: '17px', fontWeight: '800', color: th.color, letterSpacing: '-0.02em' }}>GH&#8373; {teacher.hourly_rate}</div><div style={{ fontSize: '11px', color: TEXT_MUTED, fontWeight: '500' }}>per hour</div></>
          ) : (
            <span style={{ fontSize: '11px', fontWeight: '800', color: '#0B7A4B', background: '#E3F5EC', padding: '4px 9px', borderRadius: '50px', whiteSpace: 'nowrap' }}>Free first lesson</span>
          )}
        </div>
      </div>
      {subs.length > 0 && (
        <div style={{ display: 'flex', gap: '6px', marginTop: '12px', flexWrap: 'wrap' }}>
          {subs.map(sub => (
            <span key={sub} onClick={e => { e.stopPropagation(); setSelectedSubjects(selectedSubjects.includes(sub) ? selectedSubjects.filter(x => x !== sub) : [...selectedSubjects, sub]) }} style={{ fontSize: '11.5px', fontWeight: '600', color: selectedSubjects.includes(sub) ? '#fff' : '#4A4458', background: selectedSubjects.includes(sub) ? '#6D28D9' : '#F3F2F7', padding: '5px 11px', borderRadius: '9px' }}>{sub}</span>
          ))}
          {more > 0 && <span style={{ fontSize: '11.5px', fontWeight: '600', color: TEXT_MUTED, background: '#F3F2F7', padding: '5px 11px', borderRadius: '9px' }}>+{more}</span>}
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '13px', minHeight: '32px' }}>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {isVerifiedPro && <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '10.5px', fontWeight: '800', color: '#6D28D9', background: '#F2ECFD', padding: '4px 9px', borderRadius: '50px' }}><Icon name="shield" size={11} color="#6D28D9" />Verified Pro</span>}
          {isTopRated && <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '10.5px', fontWeight: '800', color: '#B45309', background: '#FEF3E2', padding: '4px 9px', borderRadius: '50px' }}><Icon name="star" size={10} color="#B45309" />Top rated</span>}
          {isNew && <span style={{ fontSize: '10.5px', fontWeight: '800', color: '#1D4ED8', background: '#E6F0FB', padding: '4px 9px', borderRadius: '50px' }}>New</span>}
        </div>
        {bookBtn}
      </div>
    </div>
  )
}

function TeacherCard({ teacher, selectedSubjects, setSelectedSubjects }) {
  const [hovered, setHovered] = useState(false)
  const avgRating = teacher.reviews?.length > 0
    ? (teacher.reviews.reduce((sum, r) => sum + r.rating, 0) / teacher.reviews.length).toFixed(1)
    : null
  const approvedCerts = teacher.certificates?.filter(c => c.status === 'approved') || []
  const isVerifiedPro = teacher.is_verified && approvedCerts.length > 0
  const isTopRated = avgRating && parseFloat(avgRating) >= 4.5 && teacher.reviews?.length >= 3
  const memberSince = teacher.profiles?.created_at ? new Date(teacher.profiles.created_at) : null
  const isNew = memberSince && (new Date() - memberSince) < 60 * 24 * 60 * 60 * 1000

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{ background: '#fff', borderRadius: '20px', border: `1px solid ${hovered ? 'rgba(0,0,0,0.25)' : GREY_LIGHT}`, overflow: 'hidden', boxShadow: hovered ? SHADOW_BLUE : SHADOW_LG, transform: hovered ? 'translateY(-3px)' : 'translateY(0)', transition: TRANSITION }}
    >
      {(isVerifiedPro || isTopRated) && (
        <div style={{ height: '3px', background: isTopRated ? 'linear-gradient(90deg, #6D28D9, #0B0B0B)' : GRADIENT_BLUE }} />
      )}
      <div style={{ padding: '1.5rem' }}>
        {(isVerifiedPro || isTopRated || isNew) && (
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '12px' }}>
            {isVerifiedPro && <span style={{ fontSize: '11px', background: '#F5F5F5', color: '#0B0B0B', padding: '3px 10px', borderRadius: '50px', fontWeight: '800' }}><Icon name="shield" size={11} style={{marginRight:4,verticalAlign:"-1px"}} />Verified Pro</span>}
            {isTopRated && <span style={{ fontSize: '11px', background: '#F5F5F5', color: '#0B0B0B', padding: '3px 10px', borderRadius: '50px', fontWeight: '800' }}><Icon name="star" size={11} style={{marginRight:4,verticalAlign:"-1px"}} />Top Rated</span>}
            {isNew && <span style={{ fontSize: '11px', background: '#F5F5F5', color: '#0B0B0B', padding: '3px 10px', borderRadius: '50px', fontWeight: '800' }}>New</span>}
          </div>
        )}
        <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-start', marginBottom: '14px' }}>
          <div style={{ position: 'relative', flexShrink: 0 }}>
            {teacher.profiles?.avatar_url ? (
              <img src={teacher.profiles.avatar_url} alt="" style={{ width: '88px', height: '88px', borderRadius: '50%', objectFit: 'cover', border: `3px solid ${teacher.is_verified ? '#6D28D9' : GREY_LIGHT}`, display: 'block' }} />
            ) : (
              <div style={{ width: '88px', height: '88px', borderRadius: '50%', background: GRADIENT_BLUE, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '32px', fontWeight: '800', color: '#fff', border: `3px solid ${teacher.is_verified ? '#6D28D9' : GREY_LIGHT}` }}>
                {teacher.profiles?.full_name?.charAt(0)}
              </div>
            )}
            {teacher.is_verified && (
              <div style={{ position: 'absolute', bottom: '2px', right: '2px', background: '#6D28D9', borderRadius: '50%', width: '22px', height: '22px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', border: '2px solid #fff', color: '#FFFFFF' }}><Icon name="check" size={12} strokeWidth={3} /></div>
            )}
            {teacher.years_experience > 0 && (
              <div style={{ position: 'absolute', top: '-4px', right: '-4px', background: YELLOW, borderRadius: '50px', padding: '2px 7px', fontSize: '10px', fontWeight: '800', color: '#FFFFFF', border: '2px solid #fff', whiteSpace: 'nowrap' }}>
                {teacher.years_experience}yr
              </div>
            )}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px', marginBottom: '4px', flexWrap: 'wrap' }}>
              <h3 style={{ fontSize: '18px', fontWeight: '800', color: TEXT, margin: 0, letterSpacing: '-0.01em' }}>{teacher.profiles?.full_name}</h3>
              {teacher.hourly_rate > 0 ? (
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <div style={{ fontFamily: 'Inter, system-ui, sans-serif', fontSize: '20px', fontWeight: '700', color: BLUE, letterSpacing: '-0.02em' }}>GH₵ {teacher.hourly_rate}</div>
                  <div style={{ fontSize: '11px', color: TEXT_MUTED, fontWeight: '500' }}>per hour</div>
                </div>
              ) : (
                <span style={{ fontSize: '12px', color: '#0B0B0B', background: '#F5F5F5', padding: '3px 10px', borderRadius: '50px', fontWeight: '700', flexShrink: 0 }}>Free first lesson</span>
              )}
            </div>
            <div style={{ fontSize: '13px', color: TEXT_MUTED, marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '5px' }}><Icon name="pin" size={13} color={TEXT_MUTED} />{teacher.profiles?.city}, {teacher.profiles?.country}</div>
            {avgRating && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', background: '#F5F5F5', padding: '3px 10px', borderRadius: '50px', border: '1px solid #E2E8F0' }}>
                  <Icon name="star" size={13} color="#6D28D9" />
                  <span style={{ fontSize: '13px', fontWeight: '800', color: '#0B0B0B' }}>{avgRating}</span>
                  <span style={{ fontSize: '12px', color: '#0B0B0B' }}>({teacher.reviews.length})</span>
                </div>
                {approvedCerts.length > 0 && <span style={{ fontSize: '12px', color: TEXT_MUTED, display: 'inline-flex', alignItems: 'center', gap: '4px' }}><Icon name="clipboard" size={12} color={TEXT_MUTED} />{approvedCerts.length} cert{approvedCerts.length !== 1 ? 's' : ''}</span>}
                {teacher.pitch_videos?.some(v => v.status === 'approved' && !v.deleted_at) && <span style={{ fontSize: '12px', color: TEXT_MUTED, display: 'inline-flex', alignItems: 'center', gap: '4px' }}><Icon name="video" size={12} color={TEXT_MUTED} />Video</span>}
                {teacher.languages?.length > 0 && <span style={{ fontSize: '12px', color: TEXT_MUTED }}>🗣 {teacher.languages.slice(0, 2).join(', ')}</span>}
              </div>
            )}
          </div>
        </div>
        {teacher.bio && (
          <p style={{ fontSize: '13px', color: TEXT_MUTED, lineHeight: '1.6', margin: '0 0 12px', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
            {teacher.bio}
          </p>
        )}
        {teacher.subjects?.length > 0 && (
          <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', marginBottom: '8px' }}>
            {teacher.subjects.slice(0, 5).map(s => (
              <span key={s} onClick={() => setSelectedSubjects(selectedSubjects.includes(s) ? selectedSubjects.filter(x => x !== s) : [...selectedSubjects, s])}
                style={{ fontSize: '12px', background: selectedSubjects.includes(s) ? '#6D28D9' : GREY_BG, color: selectedSubjects.includes(s) ? '#fff' : TEXT_MUTED, padding: '4px 11px', borderRadius: '50px', cursor: 'pointer', fontWeight: selectedSubjects.includes(s) ? '700' : '500', border: `1px solid ${selectedSubjects.includes(s) ? '#6D28D9' : GREY_LIGHT}`, transition: TRANSITION }}>
                {s}
              </span>
            ))}
            {teacher.subjects.length > 5 && <span style={{ fontSize: '12px', color: TEXT_MUTED, padding: '4px 6px' }}>+{teacher.subjects.length - 5}</span>}
          </div>
        )}
        {teacher.teaching_levels?.length > 0 && (
          <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', marginBottom: '14px' }}>
            {teacher.teaching_levels.map(level => (
              <span key={level} style={{ fontSize: '11px', background: LIGHT_BLUE, color: BLUE, padding: '3px 9px', borderRadius: '50px', fontWeight: '700' }}>{level}</span>
            ))}
          </div>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '10px', marginTop: '4px' }}>
          <Link to={`/teachers/${teacher.id}`}
            style={{ padding: '11px', background: GREY_BG, color: BLUE, border: `1px solid ${GREY_LIGHT}`, borderRadius: '50px', fontSize: '13px', textDecoration: 'none', fontWeight: '700', textAlign: 'center', transition: TRANSITION }}
            onMouseEnter={e => { e.currentTarget.style.background = LIGHT_BLUE; e.currentTarget.style.borderColor = 'rgba(0,0,0,0.3)' }}
            onMouseLeave={e => { e.currentTarget.style.background = GREY_BG; e.currentTarget.style.borderColor = GREY_LIGHT }}>
            View profile
          </Link>
          <Link to={`/booking?teacher=${teacher.id}`}
            style={{ padding: '11px', background: YELLOW, color: '#FFFFFF', borderRadius: '50px', fontSize: '13px', textDecoration: 'none', fontWeight: '800', textAlign: 'center', boxShadow: hovered ? SHADOW_YELLOW : 'none', transition: TRANSITION }}>
            Book now →
          </Link>
        </div>
      </div>
    </div>
  )
}

const sectionLabel = { fontSize: '11px', fontWeight: '800', color: TEXT_MUTED, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '12px' }
const filterInput = { width: '100%', padding: '9px 12px', border: `1px solid ${GREY_LIGHT}`, borderRadius: '10px', fontSize: '13px', fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box', color: TEXT, background: '#fff', transition: TRANSITION }