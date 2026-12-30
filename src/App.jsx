import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom'
import Logo from './components/Logo'
import { AuthProvider, useAuth } from './context/AuthContext'
import { LoginPromptProvider } from './context/LoginPrompt'
import { lazy, Suspense, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BLUE } from './styles/colors'
import NotFound from './pages/NotFound'
import AppWelcome from './pages/AppWelcome'
import BottomTabBar from './components/BottomTabBar'
import { isNativeApp } from './lib/platform'
import { Analytics } from '@vercel/analytics/react'
import { capturePageview } from './lib/analytics'

// ─── LAZY LOADED PAGES ───────────────────────────────────────────
const Home = lazy(() => import('./pages/Home'))
const About = lazy(() => import('./pages/About'))
const HowItWorks = lazy(() => import('./pages/HowItWorks'))
const Support = lazy(() => import('./pages/Support'))
const Account = lazy(() => import('./pages/Account'))
const EditProfile = lazy(() => import('./pages/EditProfile'))
const ForTeachers = lazy(() => import('./pages/ForTeachers'))
const Login = lazy(() => import('./pages/Login'))
const Register = lazy(() => import('./pages/Register'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Teachers = lazy(() => import('./pages/Teachers'))
const TeacherProfile = lazy(() => import('./pages/TeacherProfile'))
const LiveSessions = lazy(() => import('./pages/LiveSessions'))
const Booking = lazy(() => import('./pages/Booking'))
const BookingRequests = lazy(() => import('./pages/BookingRequests'))
const Messages = lazy(() => import('./pages/Messages'))
const Assignments = lazy(() => import('./pages/Assignments'))
const Certificates = lazy(() => import('./pages/Certificates'))
const VerifyCertificate = lazy(() => import('./pages/VerifyCertificate'))
const Referrals = lazy(() => import('./pages/Referrals'))
const Progress = lazy(() => import('./pages/Progress'))
const VideoCall = lazy(() => import('./pages/VideoCall'))
const TeacherApplication = lazy(() => import('./pages/TeacherApplication'))
const Terms = lazy(() => import('./pages/Terms'))
const Privacy = lazy(() => import('./pages/Privacy'))
const RefundPolicy = lazy(() => import('./pages/RefundPolicy'))
const SetPassword = lazy(() => import('./pages/SetPassword'))

// ─── LOADING FALLBACK ─────────────────────────────────────────────
function PageLoader() {
  return (
    <div style={{ minHeight: '100vh', background: '#F5F5F5', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', fontFamily: 'Tahoma, Geneva, sans-serif', gap: '16px' }}>
      <Logo variant="yellow" height={32} />
      <div style={{ display: 'flex', gap: '6px' }}>
        {[0, 1, 2].map(i => (
          <div key={i} style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#6D28D9', animation: `bounce 1.2s ease-in-out ${i * 0.2}s infinite` }} />
        ))}
      </div>
      <style>{`
        @keyframes bounce {
          0%, 80%, 100% { transform: scale(0.6); opacity: 0.4; }
          40% { transform: scale(1); opacity: 1; }
        }
      `}</style>
    </div>
  )
}

// ─── PROTECTED ROUTE ──────────────────────────────────────────────
const ProtectedRoute = ({ children }) => {
  const { user } = useAuth()
  const location = useLocation()
  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/login?next=${next}`} replace />
  }
  return children
}

// ─── REFERRAL CAPTURE ─────────────────────────────────────────────
function ReferralCapture() {
  const [searchParams] = useSearchParams()
  useEffect(() => {
    const ref = searchParams.get('ref')
    if (ref) localStorage.setItem('stuumo_referral', ref)
  }, [searchParams])
  return null
}

// ─── ROUTES ───────────────────────────────────────────────────────
function ScrollToHash() {
  const { hash, pathname } = useLocation()
  useEffect(() => {
    if (!hash) return
    const id = hash.slice(1)
    let tries = 0, timer
    const tryScroll = () => {
      const el = document.getElementById(id)
      if (el) {
        const y = el.getBoundingClientRect().top + window.scrollY - 80
        window.scrollTo({ top: y, behavior: 'smooth' })
      } else if (tries++ < 20) {
        timer = setTimeout(tryScroll, 100)
      }
    }
    timer = setTimeout(tryScroll, 60)
    return () => clearTimeout(timer)
  }, [hash, pathname])
  return null
}

function RootRoute() {
  const { user, profile } = useAuth()
  if (!isNativeApp()) return <Home />
  if (!user) return <AppWelcome />
  if (!profile) return <PageLoader />
  const home = profile.role === 'teacher' ? '/dashboard' : profile.role === 'parent' ? '/progress' : '/dashboard'
  return <Navigate to={home} replace />
}

function AppRoutes() {
  return (
    <>
      <ReferralCapture />
      <ScrollToHash />
      <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* PUBLIC */}
          <Route path="/" element={<RootRoute />} />
          <Route path="/login" element={<Login />} />
          <Route path="/reset-password" element={<SetPassword />} />
          <Route path="/register" element={<Register />} />
          <Route path="/about" element={<About />} />
          <Route path="/how-it-works" element={<HowItWorks />} />
          <Route path="/support" element={<Support />} />
          <Route path="/account" element={<ProtectedRoute><Account /></ProtectedRoute>} />
          <Route path="/edit-profile" element={<ProtectedRoute><EditProfile /></ProtectedRoute>} />
          <Route path="/for-teachers" element={<ForTeachers />} />
          <Route path="/teachers" element={<Teachers />} />
          <Route path="/teachers/:id" element={<TeacherProfile />} />
          <Route path="/sessions" element={<LiveSessions />} />
          <Route path="/verify/:code" element={<VerifyCertificate />} />
          <Route path="/call/:roomId" element={<VideoCall />} />
          <Route path="/apply" element={<TeacherApplication />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/refund-policy" element={<RefundPolicy />} />

          {/* PROTECTED */}
          <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/booking" element={<ProtectedRoute><Booking /></ProtectedRoute>} />
          <Route path="/booking-requests" element={<ProtectedRoute><BookingRequests /></ProtectedRoute>} />
          <Route path="/messages" element={<ProtectedRoute><Messages /></ProtectedRoute>} />
          <Route path="/assignments" element={<ProtectedRoute><Assignments /></ProtectedRoute>} />
          <Route path="/certificates" element={<ProtectedRoute><Certificates /></ProtectedRoute>} />
          <Route path="/referrals" element={<ProtectedRoute><Referrals /></ProtectedRoute>} />
          <Route path="/progress" element={<ProtectedRoute><Progress /></ProtectedRoute>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </>
  )
}

// Android hardware back button: navigate within the app instead of exiting.
function NativeBackButton() {
  const navigate = useNavigate()
  useEffect(() => {
    if (!isNativeApp()) return
    let sub
    const ROOTS = ['/', '/dashboard', '/progress', '/teachers', '/booking', '/sessions', '/messages', '/booking-requests', '/referrals']
    import('@capacitor/app').then(({ App }) => {
      App.addListener('backButton', () => {
        if (ROOTS.includes(window.location.pathname)) App.exitApp()
        else navigate(-1)
      }).then(h => { sub = h })
    }).catch(() => {})
    return () => { if (sub) sub.remove() }
  }, [navigate])
  return null
}

// Captures a PostHog pageview on every SPA route change (no-op without a key).
function RouteTracker() {
  const location = useLocation()
  useEffect(() => { capturePageview(window.location.href) }, [location.pathname, location.search])
  return null
}

// ─── APP ──────────────────────────────────────────────────────────
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <LoginPromptProvider>
          <RouteTracker />
          <NativeBackButton />
          <AppRoutes />
          <BottomTabBar />
          {!isNativeApp() && <Analytics />}
        </LoginPromptProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}