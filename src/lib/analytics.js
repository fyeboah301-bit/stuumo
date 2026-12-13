// Product analytics (PostHog). No-op until VITE_POSTHOG_KEY is set, so this is
// safe to ship before the key exists. Captures funnel events we instrument by
// hand plus manual SPA pageviews.
import posthog from 'posthog-js'

const KEY = import.meta.env.VITE_POSTHOG_KEY
const HOST = import.meta.env.VITE_POSTHOG_HOST || 'https://us.i.posthog.com'
let enabled = false

export function initAnalytics() {
  if (enabled || !KEY) return
  try {
    posthog.init(KEY, {
      api_host: HOST,
      capture_pageview: false, // we capture pageviews manually on route change (SPA)
      autocapture: true,
      persistence: 'localStorage',
    })
    enabled = true
  } catch (e) { /* no-op */ }
}

export function capture(event, props) {
  if (!enabled) return
  try { posthog.capture(event, props) } catch (e) { /* no-op */ }
}

export function identifyUser(id, props) {
  if (!enabled || !id) return
  try { posthog.identify(id, props) } catch (e) { /* no-op */ }
}

export function resetAnalytics() {
  if (!enabled) return
  try { posthog.reset() } catch (e) { /* no-op */ }
}

export function capturePageview(path) {
  if (!enabled) return
  try { posthog.capture('$pageview', path ? { $current_url: path } : undefined) } catch (e) { /* no-op */ }
}
