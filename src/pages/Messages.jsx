import { useState, useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { detectContactShare } from '../lib/contactFilter'
import {
  BLUE, YELLOW, DARK_BLUE, LIGHT_BLUE, GREY_BG, GREY_LIGHT,
  TEXT, TEXT_MUTED, GRADIENT_BLUE, GRADIENT_HERO,
  SHADOW_LG, SHADOW_BLUE, TRANSITION, BORDER,
} from '../styles/colors'
import Icon from '../components/Icon'
import NavBar from '../components/NavBar'
import Footer from '../components/Footer'
import usePageMeta from '../hooks/usePageMeta'
import { isNativeApp } from '../lib/platform'

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(window.innerWidth < 769)
  useEffect(() => {
    const handler = () => setIsMobile(window.innerWidth < 769)
    window.addEventListener('resize', handler)
    return () => window.removeEventListener('resize', handler)
  }, [])
  return isMobile
}

function formatTime(date) {
  return new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function formatDate(date) {
  const d = new Date(date)
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)
  if (d.toDateString() === today.toDateString()) return 'Today'
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday'
  return d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })
}

function groupMessagesByDate(messages) {
  const groups = []
  let currentDate = null
  messages.forEach(msg => {
    const msgDate = new Date(msg.created_at).toDateString()
    if (msgDate !== currentDate) {
      currentDate = msgDate
      groups.push({ type: 'date', label: formatDate(msg.created_at), key: msg.created_at + '_date' })
    }
    groups.push({ type: 'message', ...msg })
  })
  return groups
}

export default function Messages() {
  usePageMeta('Messages')

  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const [searchParams] = useSearchParams()
  const [conversations, setConversations] = useState([])
  const [conversationMeta, setConversationMeta] = useState({})
  const [activeBooking, setActiveBooking] = useState(null)
  const [messages, setMessages] = useState([])
  const [newMessage, setNewMessage] = useState('')
  const [blockWarning, setBlockWarning] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [search, setSearch] = useState('')
  const [showList, setShowList] = useState(true)
  const [childIds, setChildIds] = useState([])
  const messagesEndRef = useRef(null)
  const inputRef = useRef(null)

  const isTeacher = profile?.role === 'teacher'
  const myIds = [user?.id, ...childIds].filter(Boolean)
  const childLabel = (conv) => (profile?.role === 'parent' ? conv.profiles?.full_name : null)

  useEffect(() => {
    if (!user) { navigate('/login'); return }
    if (profile?.role === 'parent') {
      supabase.from('profiles').select('id').eq('parent_id', user.id).then(({ data }) => {
        setChildIds((data || []).map(k => k.id))
      })
    } else {
      setChildIds([])
    }
  }, [user, profile])

  useEffect(() => {
    if (user) fetchConversations()
  }, [user, childIds])

  useEffect(() => {
    const bookingId = searchParams.get('booking')
    if (bookingId && conversations.length > 0) {
      const conv = conversations.find(c => c.id === bookingId)
      if (conv) openConversation(conv)
    }
  }, [conversations, searchParams])

  useEffect(() => {
    if (!activeBooking) return
    fetchMessages(activeBooking.id)
    const channel = supabase.channel(`messages-${activeBooking.id}`)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'messages',
        filter: `booking_id=eq.${activeBooking.id}`
      }, payload => {
        setMessages(prev => prev.some(m => m.id === payload.new.id) ? prev : [...prev, payload.new])
        if (payload.new.receiver_id === user.id || childIds.includes(payload.new.receiver_id)) {
          supabase.from('messages').update({ read: true }).eq('id', payload.new.id)
        }
      }).subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [activeBooking])

  // Track the open conversation so the inbox subscription reads a fresh value.
  const activeBookingRef = useRef(null)
  useEffect(() => { activeBookingRef.current = activeBooking }, [activeBooking])

  // Keep the conversation list live for messages arriving in ANY conversation,
  // not just the one that's currently open.
  useEffect(() => {
    if (!user) return
    const channel = supabase.channel(`inbox-${user.id}`)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'messages',
        filter: `receiver_id=eq.${user.id}`
      }, payload => {
        const msg = payload.new
        const isOpen = activeBookingRef.current?.id === msg.booking_id
        setConversationMeta(prev => {
          const existing = prev[msg.booking_id] || { unread: 0, lastMessage: null }
          return {
            ...prev,
            [msg.booking_id]: {
              lastMessage: msg,
              unread: isOpen ? 0 : (existing.unread || 0) + 1,
            },
          }
        })
      }).subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [user])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const fetchConversations = async () => {
    const { data } = await supabase
  .from('bookings')
  .select('*, profiles:client_id (full_name, avatar_url), teachers (id, profiles (full_name, avatar_url))')
  .eq('status', 'confirmed')
  .or('payment_status.eq.paid,amount.eq.0')
  .or(`client_id.in.(${myIds.join(',')}),teacher_id.eq.${user.id}`)
  .order('created_at', { ascending: false })
    const convs = data || []
    setConversations(convs)
    const meta = {}
    await Promise.all(convs.map(async conv => {
      const { data: msgs } = await supabase.from('messages').select('*').eq('booking_id', conv.id).order('created_at', { ascending: false }).limit(1)
      const { count } = await supabase.from('messages').select('*', { count: 'exact', head: true }).eq('booking_id', conv.id).in('receiver_id', myIds).eq('read', false)
      meta[conv.id] = { lastMessage: msgs?.[0] || null, unread: count || 0 }
    }))
    setConversationMeta(meta)
    setLoading(false)
  }

  const fetchMessages = async (bookingId) => {
    const { data } = await supabase.from('messages').select('*').eq('booking_id', bookingId).order('created_at', { ascending: true })
    setMessages(data || [])
    await supabase.from('messages').update({ read: true }).eq('booking_id', bookingId).in('receiver_id', myIds)
    setConversationMeta(prev => ({ ...prev, [bookingId]: { ...prev[bookingId], unread: 0 } }))
  }

  const openConversation = (conv) => {
    setActiveBooking(conv)
    if (isMobile) setShowList(false)
    setTimeout(() => inputRef.current?.focus(), 100)
  }

  const getOtherPersonId     = (conv) => conv.teacher_id === user.id ? conv.client_id : conv.teacher_id
  const getOtherPersonName   = (conv) => conv.teacher_id === user.id ? conv.profiles?.full_name : conv.teachers?.profiles?.full_name
  const getOtherPersonAvatar = (conv) => conv.teacher_id === user.id ? conv.profiles?.avatar_url : conv.teachers?.profiles?.avatar_url

  const sendMessage = async (e) => {
    e.preventDefault()
    if (!newMessage.trim() || !activeBooking) return
    const messageText = newMessage.trim()
    // Also scan the sender's recent messages together, to catch contact details
    // deliberately split across many small messages ("Whats" "App" "0" "2" "4" ...).
    const nowTs = Date.now()
    const recentMine = messages
      .filter(m => m.sender_id === user.id && m.created_at && (nowTs - new Date(m.created_at).getTime()) < 5 * 60 * 1000)
      .slice(-12)
      .map(m => m.content || '')
    const windowSpaced = [...recentMine, messageText].join(' ')
    const windowTight = [...recentMine, messageText].join('')
    const contactCheck = detectContactShare(messageText).blocked ? detectContactShare(messageText)
      : detectContactShare(windowSpaced).blocked ? detectContactShare(windowSpaced)
      : detectContactShare(windowTight)
    if (contactCheck.blocked) {
      setBlockWarning(contactCheck.reason)
      supabase.from('flagged_messages').insert({ user_id: user.id, booking_id: activeBooking.id, content: messageText, reason: 'contact_attempt' }).then(() => {}, () => {})
      return
    }
    setBlockWarning('')
    setSending(true)
    setNewMessage('')
    try {
      const receiverId = getOtherPersonId(activeBooking)
      const { data, error } = await supabase.from('messages').insert({
        booking_id: activeBooking.id, sender_id: user.id, receiver_id: receiverId, content: messageText
      }).select().single()
      if (error) throw error
      setMessages(prev => prev.some(m => m.id === data.id) ? prev : [...prev, data])
      await supabase.from('notifications').insert({
        user_id: receiverId, title: 'New message',
        message: `${profile?.full_name}: ${messageText.slice(0, 60)}`,
        type: 'message', link: `/messages?booking=${activeBooking.id}`
      })
      setConversationMeta(prev => ({ ...prev, [activeBooking.id]: { ...prev[activeBooking.id], lastMessage: data } }))
    } catch (err) {
      console.log(err)
      setNewMessage(messageText)
      if (String(err?.message || '').includes('CONTACT_BLOCKED')) {
        setBlockWarning("To keep everyone safe, you can't share phone numbers, emails, or links here — keep chats on Stuumo.")
        supabase.from('flagged_messages').insert({ user_id: user.id, booking_id: activeBooking.id, content: messageText, reason: 'server_block' }).then(() => {}, () => {})
      }
    }
    finally { setSending(false) }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(e) }
  }

  const filteredConversations = conversations.filter(conv => {
    const name    = getOtherPersonName(conv)?.toLowerCase() || ''
    const subject = conv.subject?.toLowerCase() || ''
    const q       = search.toLowerCase()
    return name.includes(q) || subject.includes(q)
  })

  const totalUnread = Object.values(conversationMeta).reduce((sum, m) => sum + (m.unread || 0), 0)
  const grouped     = groupMessagesByDate(messages)

  function Avatar({ url, name, size = 44, color = GRADIENT_BLUE }) {
    return url ? (
      <img src={url} alt="" style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} />
    ) : (
      <div style={{ width: size, height: size, borderRadius: '50%', background: color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: Math.round(size * 0.36), fontWeight: '800', color: '#0B0B0B', flexShrink: 0 }}>
        {name?.charAt(0)}
      </div>
    )
  }

  const ConversationList = () => (
    <div style={{ background: '#fff', borderRadius: isMobile ? 0 : '20px', border: isMobile ? 'none' : BORDER, overflow: 'hidden', display: 'flex', flexDirection: 'column', height: '100%', boxShadow: isMobile ? 'none' : SHADOW_LG }}>
      <div style={{ background: GRADIENT_HERO, padding: '1.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
          <h2 style={{ fontFamily: 'Inter, system-ui, sans-serif', fontSize: '18px', color: '#0B0B0B', margin: 0, fontWeight: '700', letterSpacing: '-0.01em', display: 'flex', alignItems: 'center', gap: '8px' }}>
            Messages
            {totalUnread > 0 && (
              <span style={{ fontSize: '12px', background: YELLOW, color: '#FFFFFF', padding: '2px 10px', borderRadius: '50px', fontWeight: '800' }}>{totalUnread}</span>
            )}
          </h2>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', background: 'rgba(0,0,0,0.12)', borderRadius: '50px', padding: '0 14px', border: '1px solid rgba(0,0,0,0.2)' }}>
          <Icon name="search" size={15} color={TEXT_MUTED} style={{ marginRight: '8px' }} />
          <input
            style={{ flex: 1, padding: '9px 0', border: 'none', fontSize: '13px', fontFamily: 'inherit', outline: 'none', background: 'transparent', color: '#0B0B0B' }}
            placeholder="Search conversations..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          {search && <button onClick={() => setSearch('')} style={{ background: 'none', border: 'none', color: 'rgba(0,0,0,0.7)', cursor: 'pointer', fontSize: '16px', padding: 0 }}>×</button>}
        </div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto' }}>
        {loading ? (
          <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {[1, 2, 3].map(i => (
              <div key={i} style={{ display: 'flex', gap: '12px', padding: '12px', animation: 'pulse 1.5s infinite' }}>
                <div style={{ width: '44px', height: '44px', borderRadius: '50%', background: GREY_BG, flexShrink: 0 }} />
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ height: '14px', background: GREY_BG, borderRadius: '6px', width: '60%' }} />
                  <div style={{ height: '12px', background: GREY_BG, borderRadius: '6px', width: '85%' }} />
                </div>
              </div>
            ))}
            <style>{`@keyframes pulse{0%,100%{opacity:1}50%{opacity:0.5}}`}</style>
          </div>
        ) : filteredConversations.length === 0 ? (
          <div style={{ padding: '3rem 1.5rem', textAlign: 'center' }}>
            <div style={{ width: '56px', height: '56px', borderRadius: '50%', background: LIGHT_BLUE, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem', color: '#6D28D9' }}><Icon name="chat" size={28} /></div>
            {search ? (
              <>
                <p style={{ fontSize: '14px', fontWeight: '600', color: TEXT, marginBottom: '6px' }}>No results</p>
                <p style={{ fontSize: '13px', color: TEXT_MUTED, lineHeight: '1.6' }}>Try a different search term.</p>
              </>
            ) : isTeacher ? (
              <>
                <p style={{ fontSize: '14px', fontWeight: '600', color: TEXT, marginBottom: '6px' }}>No messages yet</p>
                <p style={{ fontSize: '13px', color: TEXT_MUTED, lineHeight: '1.6' }}>
                  Learners and parents will message you here once they confirm a booking with you.
                </p>
              </>
            ) : (
              <>
                <p style={{ fontSize: '14px', fontWeight: '600', color: TEXT, marginBottom: '6px' }}>No conversations yet</p>
                <p style={{ fontSize: '13px', color: TEXT_MUTED, lineHeight: '1.6', marginBottom: '1rem' }}>
                  Messaging unlocks once a booking is confirmed.
                </p>
                <Link to="/teachers" style={{ fontSize: '13px', color: '#fff', fontWeight: '700', textDecoration: 'none', background: GRADIENT_BLUE, padding: '9px 20px', borderRadius: '50px', display: 'inline-block', boxShadow: SHADOW_BLUE }}>
                  Find a teacher →
                </Link>
              </>
            )}
          </div>
        ) : filteredConversations.map(conv => {
          const isActive = activeBooking?.id === conv.id
          const meta     = conversationMeta[conv.id] || {}
          const lastMsg  = meta.lastMessage
          const unread   = meta.unread || 0
          const name     = getOtherPersonName(conv)
          const avatar   = getOtherPersonAvatar(conv)
          return (
            <div key={conv.id} onClick={() => openConversation(conv)}
              style={{ padding: '0.875rem 1.25rem', borderBottom: BORDER, cursor: 'pointer', background: isActive ? LIGHT_BLUE : '#fff', transition: TRANSITION, display: 'flex', gap: '12px', alignItems: 'center' }}
              onMouseEnter={e => { if (!isActive) e.currentTarget.style.background = GREY_BG }}
              onMouseLeave={e => { if (!isActive) e.currentTarget.style.background = '#fff' }}
            >
              <div style={{ position: 'relative', flexShrink: 0 }}>
                <Avatar url={avatar} name={name} size={46} color={isActive ? GRADIENT_BLUE : '#6D28D9'} />
                {unread > 0 && (
                  <div style={{ position: 'absolute', top: '-2px', right: '-2px', background: '#6D28D9', color: '#FFFFFF', borderRadius: '50%', width: '18px', height: '18px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', fontWeight: '800', border: '2px solid #fff' }}>
                    {unread > 9 ? '9+' : unread}
                  </div>
                )}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                  <span style={{ fontSize: '14px', fontWeight: unread > 0 ? '800' : '600', color: isActive ? BLUE : TEXT, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span>
                  {lastMsg && <span style={{ fontSize: '10px', color: TEXT_MUTED, flexShrink: 0, marginLeft: '6px', fontWeight: '500' }}>{formatTime(lastMsg.created_at)}</span>}
                </div>
                <div style={{ fontSize: '12px', color: unread > 0 ? TEXT : TEXT_MUTED, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginBottom: '5px', fontWeight: unread > 0 ? '600' : '400' }}>
                  {lastMsg ? (
                    <>{lastMsg.sender_id === user.id ? 'You: ' : ''}{lastMsg.content}</>
                  ) : (
                    <span style={{ fontStyle: 'italic', color: TEXT_MUTED }}>No messages yet — say hello!</span>
                  )}
                </div>
                <span style={{ fontSize: '11px', background: isActive ? 'rgba(0,0,0,0.15)' : GREY_BG, color: isActive ? BLUE : TEXT_MUTED, padding: '2px 9px', borderRadius: '50px', fontWeight: '600' }}>
                  {conv.subject}{childLabel(conv) ? ` · for ${childLabel(conv)}` : ''}
                </span>
              </div>
              {unread > 0 && !isActive && (
                <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#6D28D9', flexShrink: 0 }} />
              )}
            </div>
          )
        })}
      </div>
    </div>
  )

  const ChatWindow = () => (
    <div style={{ background: '#fff', borderRadius: isMobile ? 0 : '20px', border: isMobile ? 'none' : BORDER, overflow: 'hidden', display: 'flex', flexDirection: 'column', height: '100%', boxShadow: isMobile ? 'none' : SHADOW_LG }}>
      {activeBooking ? (
        <>
          <div style={{ background: GRADIENT_HERO, padding: '0.875rem 1.25rem', display: 'flex', alignItems: 'center', gap: '12px' }}>
            {isMobile && (
              <button onClick={() => setShowList(true)} style={{ background: 'rgba(0,0,0,0.1)', border: 'none', color: '#0B0B0B', cursor: 'pointer', fontSize: '16px', padding: '6px 10px', borderRadius: '50px', flexShrink: 0, fontFamily: 'inherit' }}>←</button>
            )}
            <Avatar url={getOtherPersonAvatar(activeBooking)} name={getOtherPersonName(activeBooking)} size={40} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: '15px', fontWeight: '700', color: '#0B0B0B', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', letterSpacing: '-0.01em' }}>
                {getOtherPersonName(activeBooking)}
              </div>
              <div style={{ fontSize: '12px', color: 'rgba(0,0,0,0.65)', marginTop: '1px', display: 'flex', alignItems: 'center', gap: '5px' }}><Icon name="book" size={12} color="rgba(0,0,0,0.65)" />{activeBooking.subject}{childLabel(activeBooking) ? ` · for ${childLabel(activeBooking)}` : ''}</div>
            </div>
            <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
              <Link to={`/support?topic=user&context=chat&ref=${activeBooking.id}`} title="Report" aria-label="Report" style={{ padding: '7px 10px', background: 'rgba(0,0,0,0.08)', color: '#0B0B0B', borderRadius: '50px', textDecoration: 'none', fontWeight: '600', border: '1px solid rgba(0,0,0,0.2)', display: 'flex', alignItems: 'center' }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 21V4m0 1 2-.6a7 7 0 0 1 5.5.8 7 7 0 0 0 5.5.8L19 6v9l-2 .4a7 7 0 0 1-5.5-.8 7 7 0 0 0-5.5-.8"/></svg>
              </Link>
              {activeBooking.room_id && (
                <Link to={`/call/${activeBooking.room_id}`} style={{ padding: '7px 14px', background: '#6D28D9', color: '#FFFFFF', borderRadius: '50px', fontSize: '12px', textDecoration: 'none', fontWeight: '700', boxShadow: '0 2px 8px rgba(0,0,0,0.15)' }}>
                  <Icon name="video" size={15} style={{marginRight:6,verticalAlign:'-2px'}} />Call
                </Link>
              )}
              <Link to="/booking" style={{ padding: '7px 14px', background: 'rgba(0,0,0,0.12)', color: '#0B0B0B', borderRadius: '50px', fontSize: '12px', textDecoration: 'none', fontWeight: '600', border: '1px solid rgba(0,0,0,0.2)' }}>
                <Icon name="clipboard" size={15} style={{marginRight:6,verticalAlign:'-2px'}} />Booking
              </Link>
            </div>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '2px', background: GREY_BG }}>
            {messages.length === 0 ? (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px', padding: '3rem' }}>
                <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: LIGHT_BLUE, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#6D28D9' }}><Icon name="chat" size={32} /></div>
                <div style={{ textAlign: 'center' }}>
                  <p style={{ fontSize: '15px', fontWeight: '700', color: TEXT, marginBottom: '6px', letterSpacing: '-0.01em' }}>Say hello!</p>
                  <p style={{ fontSize: '13px', color: TEXT_MUTED, lineHeight: '1.6', margin: 0 }}>
                    No messages yet. Start the conversation with {getOtherPersonName(activeBooking)}.
                  </p>
                </div>
              </div>
            ) : grouped.map((item, idx) => {
              if (item.type === 'date') {
                return (
                  <div key={item.key} style={{ textAlign: 'center', margin: '14px 0 10px' }}>
                    <span style={{ fontSize: '11px', background: '#E2E8F0', color: '#6B7280', padding: '4px 14px', borderRadius: '50px', fontWeight: '600', letterSpacing: '0.03em' }}>{item.label}</span>
                  </div>
                )
              }
              const isMe = item.sender_id === user.id
              const myAvatar    = profile?.avatar_url
              const theirAvatar = getOtherPersonAvatar(activeBooking)
              const nextItem = grouped[idx + 1]
              const showAvatar     = !isMe && (nextItem?.type === 'date' || nextItem?.sender_id !== item.sender_id || !nextItem)
              const isFirstInGroup = idx === 0 || grouped[idx - 1]?.type === 'date' || grouped[idx - 1]?.sender_id !== item.sender_id
              return (
                <div key={item.id} style={{ display: 'flex', flexDirection: isMe ? 'row-reverse' : 'row', alignItems: 'flex-end', gap: '8px', marginBottom: showAvatar ? '10px' : '2px' }}>
                  {!isMe && (
                    <div style={{ width: '30px', height: '30px', flexShrink: 0, visibility: showAvatar ? 'visible' : 'hidden' }}>
                      <Avatar url={theirAvatar} name={getOtherPersonName(activeBooking)} size={30} />
                    </div>
                  )}
                  <div style={{ maxWidth: '68%', display: 'flex', flexDirection: 'column', alignItems: isMe ? 'flex-end' : 'flex-start', gap: '3px' }}>
                    {isFirstInGroup && !isMe && (
                      <span style={{ fontSize: '11px', color: TEXT_MUTED, paddingLeft: '4px', fontWeight: '600' }}>
                        {getOtherPersonName(activeBooking)?.split(' ')[0]}
                      </span>
                    )}
                    <div style={{ background: isMe ? GRADIENT_BLUE : '#fff', color: isMe ? '#fff' : TEXT, padding: '10px 16px', borderRadius: isMe ? '20px 20px 6px 20px' : '20px 20px 20px 6px', fontSize: '14px', lineHeight: '1.6', boxShadow: isMe ? SHADOW_BLUE : '0 1px 4px rgba(0,0,0,0.06)', border: isMe ? 'none' : BORDER, wordBreak: 'break-word', letterSpacing: '0.01em' }}>
                      {item.content}
                    </div>
                    <div style={{ fontSize: '10px', color: TEXT_MUTED, display: 'flex', alignItems: 'center', gap: '4px', paddingLeft: isMe ? 0 : '4px', paddingRight: isMe ? '4px' : 0 }}>
                      {formatTime(item.created_at)}
                      {isMe && <span style={{ color: item.read ? '#0B0B0B' : '#9CA3AF', fontSize: '11px' }}>{item.read ? '✓✓' : '✓'}</span>}
                    </div>
                  </div>
                  {isMe && (
                    <div style={{ width: '30px', height: '30px', flexShrink: 0 }}>
                      <Avatar url={myAvatar} name={profile?.full_name} size={30} color={GRADIENT_BLUE} />
                    </div>
                  )}
                </div>
              )
            })}
            <div ref={messagesEndRef} />
          </div>

          <div style={{ padding: '6px 1.25rem', background: '#F5F5F5', borderTop: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Icon name="lock" size={12} color={TEXT_MUTED} style={{ flexShrink: 0 }} />
            <p style={{ fontSize: '11px', color: '#0B0B0B', margin: 0, fontWeight: '500' }}>
              Never share personal contact details. Keep all communication on Stuumo.
            </p>
          </div>

          {blockWarning && (
            <div style={{ margin: '0 1.25rem 0.5rem', padding: '10px 14px', background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '12px', fontSize: '13px', color: '#B91C1C', display: 'flex', justifyContent: 'space-between', gap: '10px', alignItems: 'flex-start' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><Icon name="lock" size={12} />{blockWarning}</span>
              <button onClick={() => setBlockWarning('')} style={{ background: 'none', border: 'none', color: '#B91C1C', cursor: 'pointer', fontSize: '16px', lineHeight: 1, padding: 0, flexShrink: 0 }}>×</button>
            </div>
          )}

          <form onSubmit={sendMessage} style={{ padding: '0.875rem 1.25rem', borderTop: BORDER, display: 'flex', gap: '10px', alignItems: 'flex-end', background: '#fff' }}>
            <div style={{ flex: 1, display: 'flex', alignItems: 'flex-end', background: GREY_BG, borderRadius: '20px', border: `1px solid ${newMessage.trim() ? BLUE : GREY_LIGHT}`, padding: '0 14px', transition: TRANSITION }}>
              <textarea
                ref={inputRef}
                style={{ flex: 1, padding: '11px 0', border: 'none', fontSize: '14px', fontFamily: 'inherit', outline: 'none', resize: 'none', maxHeight: '100px', minHeight: '22px', overflowY: 'auto', lineHeight: '1.5', boxSizing: 'border-box', background: 'transparent', color: TEXT }}
                placeholder="Type a message… (Enter to send)"
                value={newMessage}
                onChange={e => setNewMessage(e.target.value)}
                onKeyDown={handleKeyDown}
                rows={1}
              />
            </div>
            <button type="submit" disabled={sending || !newMessage.trim()}
              style={{ width: '44px', height: '44px', background: newMessage.trim() ? GRADIENT_BLUE : GREY_LIGHT, color: newMessage.trim() ? '#fff' : TEXT_MUTED, border: 'none', borderRadius: '50%', fontSize: '18px', cursor: newMessage.trim() ? 'pointer' : 'not-allowed', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, transition: TRANSITION, boxShadow: newMessage.trim() ? SHADOW_BLUE : 'none' }}>
              {sending ? '⏳' : '➤'}
            </button>
          </form>
        </>
      ) : (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: GREY_BG, gap: '16px', padding: '3rem' }}>
          <div style={{ width: '80px', height: '80px', borderRadius: '50%', background: LIGHT_BLUE, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#6D28D9' }}><Icon name="chat" size={36} /></div>
          <div style={{ textAlign: 'center' }}>
            <h3 style={{ fontSize: '18px', fontWeight: '700', color: TEXT, marginBottom: '8px', letterSpacing: '-0.01em' }}>Your messages</h3>
            {conversations.length > 0 ? (
              <p style={{ fontSize: '14px', color: TEXT_MUTED, maxWidth: '260px', lineHeight: '1.7', margin: '0 auto' }}>
                Select a conversation on the left to start chatting
              </p>
            ) : isTeacher ? (
              <p style={{ fontSize: '14px', color: TEXT_MUTED, maxWidth: '280px', lineHeight: '1.7', margin: '0 auto' }}>
                Messages will appear here once a learner or parent confirms a booking with you.
              </p>
            ) : (
              <>
                <p style={{ fontSize: '14px', color: TEXT_MUTED, maxWidth: '260px', lineHeight: '1.7', margin: '0 auto 1.5rem' }}>
                  Confirm a booking with a teacher to unlock messaging.
                </p>
                <Link to="/teachers" style={{ padding: '11px 24px', background: GRADIENT_BLUE, color: '#fff', borderRadius: '50px', fontSize: '13px', textDecoration: 'none', fontWeight: '700', boxShadow: SHADOW_BLUE, display: 'inline-block' }}>
                  Find a teacher →
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )

  if (isNativeApp()) {
    const SAFE_TOP = 'env(safe-area-inset-top, 0px)'
    const sendSvg = (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></svg>
    )
    const showChat = activeBooking && !showList
    return (
      <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 'calc(64px + env(safe-area-inset-bottom, 0px))', background: GREY_BG, fontFamily: 'Inter, system-ui, sans-serif', display: 'flex', flexDirection: 'column', zIndex: 1 }}>
        {!showChat ? (
          <>
            <div style={{ background: '#fff', paddingTop: `calc(${SAFE_TOP} + 10px)`, borderBottom: `1px solid ${GREY_LIGHT}` }}>
              <div style={{ padding: '0 20px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                <h1 style={{ fontSize: '30px', fontWeight: '800', color: TEXT, letterSpacing: '-0.03em', margin: 0 }}>Messages</h1>
                {totalUnread > 0 && <span style={{ fontSize: '12px', background: '#6D28D9', color: '#fff', padding: '3px 10px', borderRadius: '50px', fontWeight: '800' }}>{totalUnread}</span>}
              </div>
              <div style={{ padding: '12px 20px 14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '9px', background: '#E7E7EC', borderRadius: '13px', padding: '10px 14px' }}>
                  <Icon name="search" size={18} color={TEXT_MUTED} />
                  <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search conversations" style={{ border: 'none', background: 'none', outline: 'none', fontSize: '15px', color: TEXT, flex: 1, fontFamily: 'inherit' }} />
                  {search && <button onClick={() => setSearch('')} style={{ border: 'none', background: 'none', color: TEXT_MUTED, fontSize: '18px', cursor: 'pointer' }}>&times;</button>}
                </div>
              </div>
            </div>
            <div style={{ flex: 1, overflowY: 'auto', background: '#fff' }}>
              {loading ? (
                <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {[1, 2, 3].map(i => (
                    <div key={i} style={{ display: 'flex', gap: '12px', padding: '10px 4px' }}>
                      <div style={{ width: '52px', height: '52px', borderRadius: '50%', background: GREY_BG, flexShrink: 0 }} />
                      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px', justifyContent: 'center' }}>
                        <div style={{ height: '14px', background: GREY_BG, borderRadius: '6px', width: '55%' }} />
                        <div style={{ height: '12px', background: GREY_BG, borderRadius: '6px', width: '80%' }} />
                      </div>
                    </div>
                  ))}
                </div>
              ) : filteredConversations.length === 0 ? (
                <div style={{ padding: '4rem 2rem', textAlign: 'center' }}>
                  <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: LIGHT_BLUE, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem', color: '#6D28D9' }}><Icon name="chat" size={30} /></div>
                  {search ? (
                    <p style={{ fontSize: '14px', color: TEXT_MUTED }}>No conversations match &ldquo;{search}&rdquo;.</p>
                  ) : isTeacher ? (
                    <><p style={{ fontSize: '15px', fontWeight: '700', color: TEXT, margin: '0 0 6px' }}>No messages yet</p><p style={{ fontSize: '13.5px', color: TEXT_MUTED, lineHeight: '1.6', margin: 0 }}>Learners and parents can message you once they confirm a booking.</p></>
                  ) : (
                    <><p style={{ fontSize: '15px', fontWeight: '700', color: TEXT, margin: '0 0 6px' }}>No conversations yet</p><p style={{ fontSize: '13.5px', color: TEXT_MUTED, lineHeight: '1.6', margin: '0 0 1.25rem' }}>Messaging unlocks once a booking is confirmed.</p><button onClick={() => navigate('/teachers')} style={{ fontSize: '14px', color: '#fff', fontWeight: '700', background: '#6D28D9', padding: '11px 24px', borderRadius: '50px', border: 'none', fontFamily: 'inherit' }}>Find a tutor</button></>
                  )}
                </div>
              ) : filteredConversations.map(conv => {
                const meta = conversationMeta[conv.id] || {}
                const lastMsg = meta.lastMessage
                const unread = meta.unread || 0
                const name = getOtherPersonName(conv)
                const avatar = getOtherPersonAvatar(conv)
                return (
                  <div key={conv.id} onClick={() => openConversation(conv)} style={{ padding: '13px 20px', borderBottom: `1px solid ${GREY_LIGHT}`, cursor: 'pointer', display: 'flex', gap: '13px', alignItems: 'center' }}>
                    <div style={{ position: 'relative', flexShrink: 0 }}>
                      <Avatar url={avatar} name={name} size={52} color={'#6D28D9'} />
                      {unread > 0 && <div style={{ position: 'absolute', top: '-2px', right: '-2px', background: '#6D28D9', color: '#fff', borderRadius: '50%', minWidth: '19px', height: '19px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10.5px', fontWeight: '800', border: '2px solid #fff', padding: '0 4px' }}>{unread > 9 ? '9+' : unread}</div>}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2px' }}>
                        <span style={{ fontSize: '15.5px', fontWeight: unread > 0 ? '800' : '700', color: TEXT, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span>
                        {lastMsg && <span style={{ fontSize: '11px', color: TEXT_MUTED, flexShrink: 0, marginLeft: '8px', fontWeight: '500' }}>{formatTime(lastMsg.created_at)}</span>}
                      </div>
                      <div style={{ fontSize: '13px', color: unread > 0 ? TEXT : TEXT_MUTED, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginBottom: '4px', fontWeight: unread > 0 ? '600' : '400' }}>
                        {lastMsg ? (<>{lastMsg.sender_id === user.id ? 'You: ' : ''}{lastMsg.content}</>) : (<span style={{ fontStyle: 'italic' }}>No messages yet &mdash; say hello!</span>)}
                      </div>
                      <span style={{ fontSize: '11px', background: '#F3F2F7', color: '#4A4458', padding: '3px 10px', borderRadius: '50px', fontWeight: '600' }}>{conv.subject}{childLabel(conv) ? ` \u00b7 for ${childLabel(conv)}` : ''}</span>
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        ) : (
          <>
            <div style={{ background: '#fff', paddingTop: SAFE_TOP, borderBottom: `1px solid ${GREY_LIGHT}`, display: 'flex', alignItems: 'center', gap: '11px', padding: `calc(${SAFE_TOP} + 8px) 14px 10px` }}>
              <button onClick={() => setShowList(true)} style={{ background: 'none', border: 'none', color: '#6D28D9', cursor: 'pointer', padding: '4px', display: 'flex', flexShrink: 0, fontFamily: 'inherit' }}>
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
              </button>
              <Avatar url={getOtherPersonAvatar(activeBooking)} name={getOtherPersonName(activeBooking)} size={40} color={'#6D28D9'} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: '16px', fontWeight: '800', color: TEXT, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', letterSpacing: '-0.01em' }}>{getOtherPersonName(activeBooking)}</div>
                <div style={{ fontSize: '12px', color: TEXT_MUTED, marginTop: '1px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{activeBooking.subject}{childLabel(activeBooking) ? ` \u00b7 for ${childLabel(activeBooking)}` : ''}</div>
              </div>
              {activeBooking.room_id && (
                <button onClick={() => navigate(`/call/${activeBooking.room_id}`)} style={{ width: '38px', height: '38px', borderRadius: '50%', background: '#6D28D9', color: '#fff', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, cursor: 'pointer' }}><Icon name="video" size={18} color="#fff" /></button>
              )}
              <button onClick={() => navigate(`/support?topic=user&context=chat&ref=${activeBooking.id}`)} title="Report" aria-label="Report" style={{ width: '38px', height: '38px', borderRadius: '50%', background: '#F3F2F7', color: '#4A4458', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, cursor: 'pointer' }}>
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 21V4m0 1 2-.6a7 7 0 0 1 5.5.8 7 7 0 0 0 5.5.8L19 6v9l-2 .4a7 7 0 0 1-5.5-.8 7 7 0 0 0-5.5-.8" /></svg>
              </button>
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: '16px', display: 'flex', flexDirection: 'column', gap: '2px', background: GREY_BG }}>
              {messages.length === 0 ? (
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px', padding: '3rem' }}>
                  <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: LIGHT_BLUE, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#6D28D9' }}><Icon name="chat" size={30} /></div>
                  <div style={{ textAlign: 'center' }}>
                    <p style={{ fontSize: '15px', fontWeight: '700', color: TEXT, margin: '0 0 6px', letterSpacing: '-0.01em' }}>Say hello!</p>
                    <p style={{ fontSize: '13px', color: TEXT_MUTED, lineHeight: '1.6', margin: 0 }}>Start the conversation with {getOtherPersonName(activeBooking)?.split(' ')[0]}.</p>
                  </div>
                </div>
              ) : grouped.map((item, idx) => {
                if (item.type === 'date') {
                  return (<div key={item.key} style={{ textAlign: 'center', margin: '14px 0 10px' }}><span style={{ fontSize: '11px', background: '#E2E8F0', color: '#6B7280', padding: '4px 14px', borderRadius: '50px', fontWeight: '600', letterSpacing: '0.03em' }}>{item.label}</span></div>)
                }
                const isMe = item.sender_id === user.id
                const theirAvatar = getOtherPersonAvatar(activeBooking)
                const nextItem = grouped[idx + 1]
                const showAvatar = !isMe && (nextItem?.type === 'date' || nextItem?.sender_id !== item.sender_id || !nextItem)
                const isFirstInGroup = idx === 0 || grouped[idx - 1]?.type === 'date' || grouped[idx - 1]?.sender_id !== item.sender_id
                return (
                  <div key={item.id} style={{ display: 'flex', flexDirection: isMe ? 'row-reverse' : 'row', alignItems: 'flex-end', gap: '8px', marginBottom: showAvatar ? '10px' : '2px' }}>
                    {!isMe && (<div style={{ width: '30px', height: '30px', flexShrink: 0, visibility: showAvatar ? 'visible' : 'hidden' }}><Avatar url={theirAvatar} name={getOtherPersonName(activeBooking)} size={30} color={'#6D28D9'} /></div>)}
                    <div style={{ maxWidth: '72%', display: 'flex', flexDirection: 'column', alignItems: isMe ? 'flex-end' : 'flex-start', gap: '3px' }}>
                      {isFirstInGroup && !isMe && (<span style={{ fontSize: '11px', color: TEXT_MUTED, paddingLeft: '4px', fontWeight: '600' }}>{getOtherPersonName(activeBooking)?.split(' ')[0]}</span>)}
                      <div style={{ background: isMe ? '#6D28D9' : '#fff', color: isMe ? '#fff' : TEXT, padding: '10px 15px', borderRadius: isMe ? '20px 20px 6px 20px' : '20px 20px 20px 6px', fontSize: '14.5px', lineHeight: '1.5', boxShadow: isMe ? '0 2px 8px rgba(109,40,217,0.25)' : '0 1px 4px rgba(0,0,0,0.06)', wordBreak: 'break-word' }}>{item.content}</div>
                      <div style={{ fontSize: '10px', color: TEXT_MUTED, display: 'flex', alignItems: 'center', gap: '4px', paddingLeft: isMe ? 0 : '4px', paddingRight: isMe ? '4px' : 0 }}>{formatTime(item.created_at)}{isMe && <span style={{ color: item.read ? '#6D28D9' : '#9CA3AF', fontSize: '11px' }}>{item.read ? '\u2713\u2713' : '\u2713'}</span>}</div>
                    </div>
                  </div>
                )
              })}
              <div ref={messagesEndRef} />
            </div>

            <div style={{ padding: '5px 16px', background: '#F5F5F5', borderTop: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Icon name="lock" size={11} color={TEXT_MUTED} style={{ flexShrink: 0 }} />
              <p style={{ fontSize: '10.5px', color: TEXT_MUTED, margin: 0, fontWeight: '500' }}>Keep all communication on Stuumo &mdash; never share personal contact details.</p>
            </div>
            {blockWarning && (
              <div style={{ margin: '6px 16px 0', padding: '10px 14px', background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '12px', fontSize: '13px', color: '#B91C1C', display: 'flex', justifyContent: 'space-between', gap: '10px', alignItems: 'flex-start' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><Icon name="lock" size={12} />{blockWarning}</span>
                <button onClick={() => setBlockWarning('')} style={{ background: 'none', border: 'none', color: '#B91C1C', cursor: 'pointer', fontSize: '16px', lineHeight: 1, padding: 0, flexShrink: 0 }}>&times;</button>
              </div>
            )}
            <form onSubmit={sendMessage} style={{ padding: '10px 14px 12px', display: 'flex', gap: '9px', alignItems: 'flex-end', background: '#fff', borderTop: `1px solid ${GREY_LIGHT}` }}>
              <div style={{ flex: 1, display: 'flex', alignItems: 'flex-end', background: '#F3F2F7', borderRadius: '22px', padding: '0 15px' }}>
                <textarea ref={inputRef} style={{ flex: 1, padding: '11px 0', border: 'none', fontSize: '15px', fontFamily: 'inherit', outline: 'none', resize: 'none', maxHeight: '100px', minHeight: '22px', overflowY: 'auto', lineHeight: '1.5', boxSizing: 'border-box', background: 'transparent', color: TEXT }} placeholder="Message&hellip;" value={newMessage} onChange={e => setNewMessage(e.target.value)} onKeyDown={handleKeyDown} rows={1} />
              </div>
              <button type="submit" disabled={sending || !newMessage.trim()} style={{ width: '44px', height: '44px', background: newMessage.trim() ? '#6D28D9' : GREY_LIGHT, color: newMessage.trim() ? '#fff' : TEXT_MUTED, border: 'none', borderRadius: '50%', cursor: newMessage.trim() ? 'pointer' : 'not-allowed', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, paddingLeft: '2px' }}>{sendSvg}</button>
            </form>
          </>
        )}
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100vh', background: GREY_BG, fontFamily: 'Inter, system-ui, sans-serif', display: 'flex', flexDirection: 'column' }}>
      <NavBar />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: isMobile ? 0 : '1.25rem 1.5rem', boxSizing: 'border-box' }}>
        {isMobile ? (
          <div style={{ flex: 1, height: 'calc(100vh - 60px)' }}>
            {showList ? ConversationList() : ChatWindow()}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: '1.25rem', height: 'calc(100vh - 110px)', maxWidth: '1100px', margin: '0 auto', width: '100%' }}>
            {ConversationList()}
            {ChatWindow()}
          </div>
        )}
      </div>
      {!isMobile && <Footer />}
    </div>
  )
}