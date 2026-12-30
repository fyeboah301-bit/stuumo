import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { isNativeApp } from './lib/platform'
import { initAnalytics } from './lib/analytics'

// Native WebView (WKWebView especially) pans horizontally no matter what
// overflow-x is set on #root. Tagging <html> lets index.css lock the WebView's
// own scroll view and make #root the only scroller. Web is left untouched.
if (isNativeApp()) {
  document.documentElement.classList.add('native-app')
  ;(async () => {
    try {
      const { StatusBar, Style } = await import('@capacitor/status-bar')
      await StatusBar.setOverlaysWebView({ overlay: true })
      await StatusBar.setStyle({ style: Style.Light })
    } catch { /* plugin unavailable */ }
    try {
      const { Keyboard, KeyboardResize } = await import('@capacitor/keyboard')
      await Keyboard.setResizeMode({ mode: KeyboardResize.Native })
      await Keyboard.setScroll({ isDisabled: true })
    } catch { /* plugin unavailable */ }
    try {
      const { SplashScreen } = await import('@capacitor/splash-screen')
      await SplashScreen.hide()
    } catch { /* plugin unavailable */ }
  })()
}

initAnalytics()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
