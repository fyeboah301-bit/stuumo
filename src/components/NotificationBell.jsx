import { useState, useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { BLUE, YELLOW, GREY_BG, GREY_LIGHT, TEXT_MUTED } from '../styles/colors'
import Icon from './Icon'
import { useNavigate } from 'react-router-dom'

export default function NotificationBell() {
  const { user, profile } = useAuth()
  const [notifications, setNotifications] = useState([])
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const scopeRef = useRef([])
  const navigate = useNavigate()

  useEffect(() => {
    if (!user) return
    let cancelled = false
    const setup = async () => {
      let ids = [user.id]
      if (profile?.role === 'parent') {
        const { data: kids } = await supabase.from('profiles').select('id').eq('parent_id', user.id)
        ids = [user.id, ...((kids || []).map(k => k.id))]
      }
      if (cancelled) return
      scopeRef.current = ids
      fetchNotifications()
    }
    setup()

    // Real-time subscription (own notifications; children's refresh on open)
    const channel = supabase
      .channel(`notifications:${user.id}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${user.id}`
      }, () => fetchNotifications())
      .subscribe()

    return () => { cancelled = true; supabase.removeChannel(channel) }
  }, [user, profile])

  useEffect(() => { if (open) fetchNotifications() }, [open])

  useEffect(() => {
    const handleClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  const fetchNotifications = async () => {
    const ids = scopeRef.current.length ? scopeRef.current : [user.id]
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .in('user_id', ids)
      .order('created_at', { ascending: false })
      .limit(20)
    setNotifications(data || [])
  }

  const markAllRead = async () => {
    await supabase.from('notifications').update({ read: true }).in('user_id', scopeRef.current.length ? scopeRef.current : [user.id]).eq('read', false)
    setNotifications(prev => prev.map(n => ({ ...n, read: true })))
  }

  const handleClick = async (notification) => {
    if (!notification.read) {
      await supabase.from('notifications').update({ read: true }).eq('id', notification.id)
      setNotifications(prev => prev.map(n => n.id === notification.id ? { ...n, read: true } : n))
    }
    setOpen(false)
    if (notification.link) navigate(notification.link)
  }

  const unreadCount = notifications.filter(n => !n.read).length

  const typeIcon = (type) => {
    if (type === 'booking_new' || type === 'new_booking_teacher') return 'calendar'
    if (type === 'booking_confirmed') return 'checkCircle'
    if (type === 'booking_declined') return 'x'
    if (type === 'enrollment') return 'video'
    if (type === 'message') return 'chat'
    if (type === 'application') return 'upload'
    if (type === 'profile') return 'user'
    return 'bell'
  }

  const timeAgo = (dateStr) => {
    const secs = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000)
    if (secs < 60) return 'just now'
    const mins = Math.floor(secs / 60)
    if (mins < 60) return `${mins}m ago`
    const hrs = Math.floor(mins / 60)
    if (hrs < 24) return `${hrs}h ago`
    const days = Math.floor(hrs / 24)
    if (days < 7) return `${days}d ago`
    return new Date(dateStr).toLocaleDateString()
  }

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        onClick={() => { setOpen(o => !o); if (!open && unreadCount > 0) {} }}
        style={{ position: 'relative', background: 'none', border: 'none', cursor: 'pointer', padding: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      >
        <Icon name="bell" size={21} />
        {unreadCount > 0 && (
          <span style={{ position: 'absolute', top: '0px', right: '0px', background: '#6D28D9', color: '#FFFFFF', borderRadius: '50%', width: '18px', height: '18px', fontSize: '10px', fontWeight: '700', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid #fff' }}>
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div style={{ position: 'absolute', right: 0, top: 'calc(100% + 8px)', width: 'min(340px, calc(100vw - 24px))', background: '#fff', borderRadius: '12px', boxShadow: '0 8px 30px rgba(0,0,0,0.12)', border: `1px solid ${GREY_LIGHT}`, zIndex: 1000, overflow: 'hidden' }}>
          {/* HEADER */}
          <div style={{ padding: '1rem 1.25rem', borderBottom: `1px solid ${GREY_LIGHT}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: GREY_BG }}>
            <span style={{ fontSize: '14px', fontWeight: '700', color: '#0B0B0B' }}>Notifications {unreadCount > 0 && <span style={{ fontSize: '12px', background: '#6D28D9', color: '#FFFFFF', padding: '1px 7px', borderRadius: '20px', marginLeft: '6px' }}>{unreadCount}</span>}</span>
            {unreadCount > 0 && (
              <button onClick={markAllRead} style={{ fontSize: '12px', color: BLUE, background: 'none', border: 'none', cursor: 'pointer', fontWeight: '600' }}>Mark all read</button>
            )}
          </div>

          {/* LIST */}
          <div style={{ maxHeight: '380px', overflowY: 'auto' }}>
            {notifications.length === 0 ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: TEXT_MUTED }}>
                <div style={{ marginBottom: '8px', color: '#C4B5FD', display: 'flex', justifyContent: 'center' }}><Icon name="bell" size={30} strokeWidth={1.5} /></div>
                <p style={{ fontSize: '13px' }}>No notifications yet</p>
              </div>
            ) : notifications.map(n => (
              <div
                key={n.id}
                onClick={() => handleClick(n)}
                style={{ padding: '12px 16px', borderBottom: `1px solid ${GREY_LIGHT}`, cursor: n.link ? 'pointer' : 'default', background: n.read ? '#fff' : '#F5F5F5', display: 'flex', gap: '12px', alignItems: 'flex-start' }}
              >
                <span style={{ flexShrink: 0, marginTop: '2px', color: '#6D28D9', display: 'flex' }}><Icon name={typeIcon(n.type)} size={19} /></span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '13px', fontWeight: n.read ? '500' : '700', color: '#0B0B0B', marginBottom: '2px' }}>{n.title}</div>
                  <div style={{ fontSize: '12px', color: TEXT_MUTED, lineHeight: '1.4' }}>{n.message}</div>
                  <div style={{ fontSize: '11px', color: '#9CA3AF', marginTop: '4px' }}>{timeAgo(n.created_at)}</div>
                </div>
                {!n.read && <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#6D28D9', flexShrink: 0, marginTop: '6px' }} />}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}