import { useEffect, useState, useRef, useCallback } from 'react'
import Logo from '../components/Logo'
import Icon from '../components/Icon'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import { TRANSITION } from '../styles/colors'
import { isNativeApp } from '../lib/platform'
import { Room, RoomEvent, Track, VideoPresets } from 'livekit-client'

// One participant's video + audio, attached from their LiveKit tracks.
function ParticipantTile({ participant, isLocal, tick, isScreen = false }) {
  const videoRef = useRef(null)
  const audioRef = useRef(null)
  const attachedVid = useRef(null)
  const attachedAud = useRef(null)
  const [camOff, setCamOff] = useState(true)

  useEffect(() => {
    const source = isScreen ? Track.Source.ScreenShare : Track.Source.Camera
    const vidPub = participant.getTrackPublication(source)
    const vidTrack = (vidPub && !vidPub.isMuted) ? vidPub.track : null
    setCamOff(!vidTrack)

    // Attach only when the track actually changes. Re-attaching on every
    // re-render tears the <video> down each frame, which blanks the local
    // self-preview and can feed an event->render loop.
    if (vidTrack && videoRef.current && attachedVid.current !== vidTrack) {
      if (attachedVid.current) attachedVid.current.detach(videoRef.current)
      vidTrack.attach(videoRef.current)
      attachedVid.current = vidTrack
    } else if (!vidTrack && attachedVid.current && videoRef.current) {
      attachedVid.current.detach(videoRef.current)
      attachedVid.current = null
    }

    // Participant mic: attach on their camera tile only (never the screen
    // tile), so one person's audio is never played twice.
    const micPub = (!isLocal && !isScreen) ? participant.getTrackPublication(Track.Source.Microphone) : null
    const micTrack = (micPub && !micPub.isMuted) ? micPub.track : null
    if (micTrack && audioRef.current && attachedAud.current !== micTrack) {
      if (attachedAud.current) attachedAud.current.detach(audioRef.current)
      micTrack.attach(audioRef.current)
      attachedAud.current = micTrack
    } else if (!micTrack && attachedAud.current && audioRef.current) {
      attachedAud.current.detach(audioRef.current)
      attachedAud.current = null
    }
  }, [participant, isLocal, isScreen, tick])

  // Detach for good only when the tile unmounts.
  useEffect(() => () => {
    if (attachedVid.current) attachedVid.current.detach()
    if (attachedAud.current) attachedAud.current.detach()
    attachedVid.current = null
    attachedAud.current = null
  }, [])

  const name = participant.name || (isLocal ? 'You' : 'Guest')
  const initial = (name || '?').charAt(0).toUpperCase()
  const micPub = participant.getTrackPublication(Track.Source.Microphone)
  const muted = !micPub || micPub.isMuted
  const label = isScreen ? `${name}'s screen` : `${name}${isLocal ? ' (you)' : ''}`

  return (
    <div style={{ position: 'relative', gridColumn: isScreen ? '1 / -1' : 'auto', background: isScreen ? '#000' : '#141019', borderRadius: '16px', overflow: 'hidden', aspectRatio: isScreen ? '16 / 9' : '16 / 10', border: isScreen ? '1px solid rgba(109,40,217,0.5)' : '1px solid rgba(255,255,255,0.08)', minWidth: 0 }}>
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={isLocal || isScreen}
        style={{ width: '100%', height: '100%', objectFit: isScreen ? 'contain' : 'cover', display: camOff ? 'none' : 'block', transform: (isLocal && !isScreen) ? 'scaleX(-1)' : 'none' }}
      />
      {!isLocal && !isScreen && <audio ref={audioRef} autoPlay />}
      {camOff && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ width: '72px', height: '72px', borderRadius: '50%', background: 'linear-gradient(135deg,#6D28D9,#5B21B6)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800', color: '#fff' }}>{isScreen ? <Icon name="monitor" size={30} color="#fff" /> : initial}</div>
        </div>
      )}
      <div style={{ position: 'absolute', left: '10px', bottom: '10px', display: 'flex', alignItems: 'center', gap: '6px', background: 'rgba(0,0,0,0.55)', borderRadius: '50px', padding: '4px 10px' }}>
        {isScreen && <Icon name="monitor" size={12} color="#fff" />}
        {!isScreen && muted && <Icon name="micOff" size={12} color="#fff" />}
        <span style={{ fontSize: '12px', color: '#fff', fontWeight: '600', maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</span>
      </div>
    </div>
  )
}

export default function VideoCall() {
  // Dark call screen → white status-bar text; restore on leave.
  useEffect(() => {
    if (!isNativeApp()) return
    let mod
    import('@capacitor/status-bar').then(m => { mod = m; m.StatusBar.setStyle({ style: m.Style.Dark }).catch(() => {}) }).catch(() => {})
    return () => { if (mod) mod.StatusBar.setStyle({ style: mod.Style.Light }).catch(() => {}) }
  }, [])
  const { roomId } = useParams()
  const { user, profile } = useAuth()
  const navigate = useNavigate()

  const roomRef = useRef(null)
  const [status, setStatus] = useState('connecting') // connecting | connected | error
  const [errorMsg, setErrorMsg] = useState('')
  const [tiles, setTiles] = useState([])
  const [tick, setTick] = useState(0)
  const [micOn, setMicOn] = useState(true)
  const [camOn, setCamOn] = useState(true)
  const [screenOn, setScreenOn] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [gateStart, setGateStart] = useState(null)

  const displayName = profile?.full_name || 'Guest'

  useEffect(() => {
    if (!user) navigate('/login')
  }, [user])

  const refresh = useCallback((room) => {
    const list = [{ p: room.localParticipant, isLocal: true }]
    room.remoteParticipants.forEach((p) => list.push({ p, isLocal: false }))
    setTiles(list)
    const sp = room.localParticipant.getTrackPublication(Track.Source.ScreenShare)
    setScreenOn(!!(sp && sp.track && !sp.isMuted))
    setTick((t) => t + 1)
  }, [])

  useEffect(() => {
    if (!user) return
    let cancelled = false
    let room

    async function connect() {
      try {
        // Join-time gate: the teacher may join anytime; learners only from 1 hour before start.
        let gTeacher = null, gStart = null
        const { data: gbk } = await supabase.from('bookings').select('teacher_id, session_date, start_time').eq('room_id', roomId).maybeSingle()
        if (gbk) { gTeacher = gbk.teacher_id; if (gbk.session_date) gStart = new Date(gbk.session_date + 'T' + (gbk.start_time || '00:00')) }
        else { const { data: gls } = await supabase.from('live_sessions').select('teacher_id, session_date, start_time').eq('room_id', roomId).maybeSingle(); if (gls) { gTeacher = gls.teacher_id; if (gls.session_date) gStart = new Date(gls.session_date + 'T' + (gls.start_time || '00:00')) } }
        const gIsTeacher = gTeacher && user.id === gTeacher
        if (!gIsTeacher && gStart && !isNaN(gStart.getTime()) && Date.now() < gStart.getTime() - 60 * 60 * 1000) {
          if (!cancelled) { setGateStart(gStart); setStatus('locked') }
          return
        }
        const { data, error } = await supabase.functions.invoke('livekit-token', {
          body: { room: roomId, displayName },
        })
        if (error) throw new Error('Could not reach the video service.')
        if (!data?.ok) throw new Error(data?.error || 'Could not start the call.')
        if (cancelled) return

        room = new Room({
          adaptiveStream: true,
          dynacast: true,
          // Ghana-tuned: cap capture at 360p, simulcast down to 180p for weak
          // receivers, and keep audio robust on lossy 3G (DTX + redundant audio).
          videoCaptureDefaults: { resolution: VideoPresets.h360.resolution },
          publishDefaults: {
            simulcast: true,
            videoSimulcastLayers: [VideoPresets.h180, VideoPresets.h360],
            videoCodec: 'vp8',
            videoEncoding: VideoPresets.h360.encoding,
            dtx: true,
            red: true,
          },
        })
        roomRef.current = room

        const bump = () => !cancelled && refresh(room)
        room
          .on(RoomEvent.ParticipantConnected, bump)
          .on(RoomEvent.ParticipantDisconnected, bump)
          .on(RoomEvent.TrackSubscribed, bump)
          .on(RoomEvent.TrackUnsubscribed, bump)
          .on(RoomEvent.TrackMuted, bump)
          .on(RoomEvent.TrackUnmuted, bump)
          .on(RoomEvent.LocalTrackPublished, bump)
          .on(RoomEvent.LocalTrackUnpublished, bump)
          .on(RoomEvent.Disconnected, () => { if (!cancelled) navigate(-1) })

        await room.connect(data.url, data.token)
        if (cancelled) { room.disconnect(); return }

        await room.localParticipant.setCameraEnabled(true)
        await room.localParticipant.setMicrophoneEnabled(true)
        setMicOn(true); setCamOn(true)
        setStatus('connected')
        refresh(room)
      } catch (e) {
        if (!cancelled) { setErrorMsg(e?.message || 'Something went wrong.'); setStatus('error') }
      }
    }

    connect()
    return () => {
      cancelled = true
      if (room) room.disconnect()
      roomRef.current = null
    }
  }, [user?.id, roomId]) // eslint-disable-line react-hooks/exhaustive-deps -- id, not the object, so an auth refresh on tab focus doesn't reconnect the room

  // Session timer (runs once connected)
  useEffect(() => {
    if (status !== 'connected') return
    const t = setInterval(() => setElapsed((e) => e + 1), 1000)
    return () => clearInterval(t)
  }, [status])


  const toggleMic = async () => {
    const room = roomRef.current; if (!room) return
    const next = !micOn
    await room.localParticipant.setMicrophoneEnabled(next)
    setMicOn(next); setTick((t) => t + 1)
  }
  const toggleCam = async () => {
    const room = roomRef.current; if (!room) return
    const next = !camOn
    await room.localParticipant.setCameraEnabled(next)
    setCamOn(next); setTick((t) => t + 1)
  }
  const toggleScreen = async () => {
    const room = roomRef.current; if (!room) return
    try {
      await room.localParticipant.setScreenShareEnabled(!screenOn)
      // screenOn is re-derived in refresh() from LocalTrackPublished/Unpublished,
      // so it stays correct whether stopped here or via the browser own bar.
    } catch (e) {
      // getDisplayMedia picker cancelled or blocked - nothing to do.
    }
    setTick((t) => t + 1)
  }
  const canScreenShare = typeof navigator !== 'undefined' && !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia)
  const leave = () => {
    if (window.confirm('Leave this session? The call will continue for other participants.')) {
      if (roomRef.current) roomRef.current.disconnect()
      navigate(-1)
    }
  }

  const formatTime = (secs) => {
    const h = Math.floor(secs / 3600)
    const m = Math.floor((secs % 3600) / 60)
    const s = secs % 60
    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }

  if (!user) return null

  const renderTiles = []
  tiles.forEach(({ p, isLocal }) => {
    renderTiles.push({ p, isLocal, isScreen: false, key: (p.sid || p.identity) + ':cam' })
    const sp = p.getTrackPublication(Track.Source.ScreenShare)
    if (sp && sp.track && !sp.isMuted) {
      renderTiles.push({ p, isLocal, isScreen: true, key: (p.sid || p.identity) + ':screen' })
    }
  })
  const cols = tiles.length <= 1 ? 1 : tiles.length <= 4 ? 2 : 3

  return (
    <div style={{ height: '100vh', background: '#0B0B0B', fontFamily: 'Inter, system-ui, sans-serif', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

      {/* HEADER */}
      <div style={{ background: '#0B0B0B', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', paddingTop: 'calc(env(safe-area-inset-top, 0px) + 12px)', paddingBottom: '12px', paddingLeft: 'max(16px, env(safe-area-inset-left, 0px))', paddingRight: 'max(16px, env(safe-area-inset-right, 0px))', flexShrink: 0, zIndex: 10, borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
          <Link to="/dashboard" style={{ display: 'inline-block', textDecoration: 'none', flexShrink: 0 }}>
            <Logo variant="blue" height={22} />
          </Link>
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px', background: 'rgba(109,40,217,0.15)', border: '1px solid rgba(109,40,217,0.3)', borderRadius: '50px', padding: '4px 12px' }}>
            <div style={{ width: '7px', height: '7px', borderRadius: '50%', background: status === 'connected' ? '#6D28D9' : '#6B7280', animation: status === 'connected' ? 'blink 1s ease-in-out infinite' : 'none', flexShrink: 0 }} />
            <span style={{ fontSize: '11px', fontWeight: '800', color: '#6D28D9', letterSpacing: '0.07em', textTransform: 'uppercase' }}>{status === 'connected' ? 'Live' : 'Connecting'}</span>
          </div>
          {status === 'connected' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '50px', padding: '4px 12px' }}>
              <Icon name="clock" size={12} color="#6B7280" />
              <span style={{ fontSize: '12px', fontFamily: 'monospace', color: '#9CA3AF', fontWeight: '600', letterSpacing: '0.05em' }}>{formatTime(elapsed)}</span>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
          {profile?.avatar_url ? (
            <img src={profile.avatar_url} alt="" style={{ width: '30px', height: '30px', borderRadius: '50%', objectFit: 'cover' }} />
          ) : (
            <div style={{ width: '30px', height: '30px', borderRadius: '50%', background: '#141019', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: '800', color: '#FFFFFF' }}>{profile?.full_name?.charAt(0)}</div>
          )}
          <button onClick={leave} style={{ padding: '8px 18px', background: '#6D28D9', color: '#FFFFFF', border: 'none', borderRadius: '50px', fontSize: '13px', cursor: 'pointer', fontFamily: 'inherit', fontWeight: '700', transition: TRANSITION, boxShadow: '0 2px 8px rgba(0,0,0,0.17)' }}>Leave call</button>
        </div>
      </div>

      {/* STAGE */}
      <div style={{ flex: 1, position: 'relative', background: '#0B0B0B', overflow: 'hidden' }}>

        {status === 'locked' && (
          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}>
            <div style={{ background: '#111827', border: '1px solid #374151', borderRadius: '16px', padding: '1.75rem', maxWidth: '380px', textAlign: 'center' }}>
              <div style={{ marginBottom: '12px', display: 'flex', justifyContent: 'center', color: '#A78BFA' }}><Icon name="clock" size={34} /></div>
              <div style={{ fontSize: '17px', fontWeight: '700', color: '#fff', marginBottom: '8px' }}>The session isn’t open yet</div>
              <div style={{ fontSize: '14px', color: '#9CA3AF', lineHeight: 1.6, marginBottom: '18px' }}>Learners can join from <strong style={{ color: '#fff' }}>{gateStart ? new Date(gateStart.getTime() - 60 * 60 * 1000).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : 'one hour before the start'}</strong> — that’s one hour before it begins. Please come back then.</div>
              <button onClick={() => navigate(-1)} style={{ padding: '11px 22px', background: '#6D28D9', color: '#fff', border: 'none', borderRadius: '10px', fontSize: '14px', fontWeight: '700', cursor: 'pointer', fontFamily: 'inherit' }}>Go back</button>
            </div>
          </div>
        )}

        {status === 'connecting' && (
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1.5rem' }}>
            <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: 'rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '32px', border: '1px solid rgba(255,255,255,0.15)', color: '#A78BFA' }}><Icon name="video" size={32} /></div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '16px', fontWeight: '700', color: '#FFFFFF', marginBottom: '6px' }}>Connecting to session…</div>
              <div style={{ fontSize: '13px', color: '#6B7280' }}>Please allow camera and microphone access when prompted</div>
            </div>
            <div style={{ display: 'flex', gap: '6px' }}>
              {[0, 1, 2].map((i) => (<div key={i} style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#6D28D9', animation: `dot 1.4s ease-in-out ${i * 0.2}s infinite` }} />))}
            </div>
          </div>
        )}

        {status === 'error' && (
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1.25rem', padding: '2rem' }}>
            <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: 'rgba(192,54,44,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#F87171' }}><Icon name="x" size={30} strokeWidth={2.5} /></div>
            <div style={{ textAlign: 'center', maxWidth: '360px' }}>
              <div style={{ fontSize: '16px', fontWeight: '700', color: '#FFFFFF', marginBottom: '6px' }}>Couldn’t join the call</div>
              <div style={{ fontSize: '13px', color: '#9CA3AF', lineHeight: 1.6 }}>{errorMsg}</div>
            </div>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button onClick={() => window.location.reload()} style={{ padding: '10px 20px', background: '#6D28D9', color: '#fff', border: 'none', borderRadius: '50px', fontSize: '13px', fontWeight: '700', cursor: 'pointer', fontFamily: 'inherit' }}>Try again</button>
              <button onClick={() => navigate(-1)} style={{ padding: '10px 20px', background: 'transparent', color: '#9CA3AF', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '50px', fontSize: '13px', fontWeight: '700', cursor: 'pointer', fontFamily: 'inherit' }}>Go back</button>
            </div>
          </div>
        )}

        {status === 'connected' && (
          <div style={{ position: 'absolute', inset: 0, padding: '16px', overflowY: 'auto' }}>
            {tiles.length <= 1 && (
              <div style={{ position: 'absolute', top: '16px', left: 0, right: 0, textAlign: 'center', color: '#6B7280', fontSize: '13px', zIndex: 1 }}>Waiting for others to join…</div>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: '14px', maxWidth: '1100px', margin: '0 auto', minHeight: '100%', alignContent: 'center' }}>
              {renderTiles.map(({ p, isLocal, isScreen, key }) => (
                <ParticipantTile key={key} participant={p} isLocal={isLocal} isScreen={isScreen} tick={tick} />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* CONTROL BAR */}
      {status === 'connected' && (
        <div style={{ background: '#0B0B0B', padding: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', flexShrink: 0 }}>
          <button onClick={toggleMic} title={micOn ? 'Mute' : 'Unmute'} style={ctrlStyle(!micOn)}>
            <Icon name={micOn ? 'mic' : 'micOff'} size={19} color="#fff" />
          </button>
          <button onClick={toggleCam} title={camOn ? 'Turn camera off' : 'Turn camera on'} style={ctrlStyle(!camOn)}>
            <Icon name={camOn ? 'video' : 'camOff'} size={19} color="#fff" />
          </button>
          {canScreenShare && (
            <button onClick={toggleScreen} title={screenOn ? 'Stop sharing' : 'Share screen'} style={{ ...ctrlStyle(false), background: screenOn ? '#6D28D9' : 'rgba(255,255,255,0.1)' }}>
              <Icon name="monitor" size={19} color="#fff" />
            </button>
          )}
          <button onClick={leave} title="Leave" style={{ ...ctrlStyle(false), background: '#C0362C', width: 'auto', padding: '0 20px', gap: '8px' }}>
            <Icon name="phone" size={17} color="#fff" />
            <span style={{ fontSize: '13px', color: '#fff', fontWeight: '700' }}>Leave</span>
          </button>
        </div>
      )}

      {/* PRIVACY BAR */}
      <div style={{ background: '#0B0B0B', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '8px', paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 8px)', paddingLeft: 'max(16px, env(safe-area-inset-left, 0px))', paddingRight: 'max(16px, env(safe-area-inset-right, 0px))', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', flexShrink: 0 }}>
        <Icon name="lock" size={12} color="#6B7280" style={{ flexShrink: 0 }} />
        <span style={{ fontSize: '11px', color: '#6B7280', fontWeight: '500' }}>Private &amp; secure · Never share personal contact details · Keep all communication on Stuumo</span>
      </div>

      <style>{`
        @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0.2} }
        @keyframes dot   { 0%,80%,100%{transform:scale(0.6);opacity:0.4} 40%{transform:scale(1);opacity:1} }
      `}</style>
    </div>
  )
}

function ctrlStyle(active) {
  return {
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    width: '48px', height: '48px', borderRadius: '50px',
    background: active ? '#C0362C' : 'rgba(255,255,255,0.1)',
    border: '1px solid rgba(255,255,255,0.12)', cursor: 'pointer',
    fontFamily: 'inherit', transition: 'background 0.15s',
  }
}
