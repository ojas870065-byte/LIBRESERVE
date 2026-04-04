import React, { useState, useEffect, useCallback, useRef } from 'react';
import { io } from 'socket.io-client';
import toast from 'react-hot-toast';
import API from './api';
import SeatMatrix from './components/LayoutGrid';
import { BrowserMultiFormatReader, BarcodeFormat, DecodeHintType } from '@zxing/library';

const SOCKET_URL = 'http://localhost:5001';

// ─── Helpers ──────────────────────────────────────────────────────
function getStoredAdmin() {
  try {
    const a = localStorage.getItem('lib_admin');
    return a ? JSON.parse(a) : null;
  } catch { return null; }
}

// ─── Admin Login Modal ────────────────────────────────────────────
function AdminLoginModal({ onClose, onLogin }) {
  const [adminId, setAdminId] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await API.post('/auth/login', { adminId: adminId.trim(), password });
      localStorage.setItem('lib_token', res.data.token);
      localStorage.setItem('lib_admin', JSON.stringify(res.data.admin));
      onLogin(res.data.admin);
      toast.success(`Welcome, ${res.data.admin.name}!`);
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed. Check credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 380 }} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
          <div style={{
            width: 40, height: 40, borderRadius: 10,
            background: 'var(--pastel-purple)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20
          }}>🔐</div>
          <div>
            <h2 style={{ fontSize: 17, margin: 0 }}>Admin Portal</h2>
            <p style={{ fontSize: 12, color: 'var(--text2)', margin: 0 }}>Sign in to manage seats and rooms</p>
          </div>
        </div>

        {error && (
          <div style={{
            background: '#fdf0f0', border: '1.5px solid #f0a8a8',
            borderRadius: 8, padding: '10px 14px',
            fontSize: 13, color: 'var(--red-text)', marginBottom: 14,
            display: 'flex', gap: 6, alignItems: 'center'
          }}>
            ⚠️ {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="input-group">
            <label className="input-label">Admin ID</label>
            <input
              autoFocus
              className="input-field"
              placeholder="e.g. admin"
              value={adminId}
              onChange={(e) => setAdminId(e.target.value)}
              required
            />
          </div>
          <div className="input-group">
            <label className="input-label">Password</label>
            <input
              type="password"
              className="input-field"
              placeholder="Enter password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <div className="modal-actions">
            <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Signing in…' : '→ Sign In'}
            </button>
          </div>
        </form>

        <p style={{ marginTop: 16, fontSize: 11, color: 'var(--text3)', textAlign: 'center' }}>
          Default credentials: <strong>admin</strong> / <strong>admin123</strong>
        </p>
      </div>
    </div>
  );
}

// ─── Reserve Modal (Admin only) ───────────────────────────────────
function ReserveModal({ seat, room, onClose, onDone }) {
  const [roll, setRoll] = useState('');
  const [loading, setLoading] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const videoRef = useRef(React.useRef(null).current); // Using a more stable ref pattern for SSR safety
  const readerRef = useRef(null);

  // Correcting ref usage for inside a functional component
  const internalVideoRef = React.useRef(null);

  useEffect(() => {
    if (isScanning) {
      startScanner();
    } else {
      stopScanner();
    }
    return () => stopScanner();
  }, [isScanning]);

  const startScanner = async () => {
    try {
      const hints = new Map();
      const formats = [
        BarcodeFormat.CODE_128,
        BarcodeFormat.CODE_39,
        BarcodeFormat.EAN_13,
        BarcodeFormat.ITF,
        BarcodeFormat.QR_CODE
      ];
      hints.set(DecodeHintType.POSSIBLE_FORMATS, formats);
      hints.set(DecodeHintType.TRY_HARDER, true);

      const reader = new BrowserMultiFormatReader(hints);
      readerRef.current = reader;

      const videoDevices = await reader.listVideoInputDevices();
      const selectedDevice = videoDevices[0].deviceId;

      reader.decodeFromVideoDevice(selectedDevice, internalVideoRef.current, (result) => {
        if (result) {
          const text = result.getText();
          if (text) {
            setRoll(text);
            setIsScanning(false);
            toast.success('ID Detected: ' + text);
          }
        }
      });
    } catch (err) {
      console.error(err);
      toast.error('Unable to access camera.');
      setIsScanning(false);
    }
  };

  const stopScanner = () => {
    if (readerRef.current) {
      readerRef.current.reset();
      readerRef.current = null;
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const v = roll.trim().toLowerCase();
    if (!v) return toast.error('Please enter a roll number.');
    setLoading(true);
    try {
      const res = await API.post('/seats/reserve', { seatId: seat.seatId, studentId: v });
      onDone(res.data);
      toast.success(`Seat ${seat.seatId} reserved for ${v}`);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not reserve seat.');
    } finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-tag green">🟢 Available</div>
          <h2>Reserve Seat {seat.seatId}</h2>
          <p className="modal-sub">
            {room.name} · Row {seat.row} · Col {seat.col}
          </p>
        </div>

        {isScanning && (
          <div className="scanner-view fade-in">
            <video ref={internalVideoRef} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            <div className="scanner-laser" />
            <button
              onClick={() => setIsScanning(false)}
              style={{
                position: 'absolute', bottom: 12, right: 12, zIndex: 20,
                background: 'rgba(0,0,0,0.6)', color: 'white', border: 'none',
                padding: '6px 12px', borderRadius: 6, cursor: 'pointer', fontSize: 12
              }}
            >
              ✕ Stop Scan
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="input-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <label className="input-label" style={{ marginBottom: 0 }}>Student Roll Number</label>
              {!isScanning && (
                <button
                  type="button"
                  onClick={() => setIsScanning(true)}
                  style={{
                    background: 'none', border: 'none', color: 'var(--blue)',
                    fontSize: 12, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4
                  }}
                >
                  📷 Scan ID Card
                </button>
              )}
            </div>
            <input
              autoFocus
              className="input-field"
              placeholder="e.g. 25bec100"
              value={roll}
              onChange={(e) => setRoll(e.target.value)}
              maxLength={20}
            />
          </div>
          <div className="modal-actions">
            <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Reserving…' : '✓ Confirm'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Release Modal (Admin only) ───────────────────────────────────
function ReleaseModal({ seat, room, onClose, onDone }) {
  const [loading, setLoading] = useState(false);

  const handleRelease = async () => {
    setLoading(true);
    try {
      const res = await API.post('/seats/release', { seatId: seat.seatId });
      onDone(res.data);
      toast.success(`Seat ${seat.seatId} is now free.`);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not release seat.');
    } finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-tag red">🔴 Reserved</div>
          <h2>Release Seat {seat.seatId}</h2>
          <p className="modal-sub">{room.name} · Row {seat.row} · Col {seat.col}</p>
        </div>
        <div className="student-block">
          <div className="student-avatar">{seat.currentStudentId?.[0]?.toUpperCase()}</div>
          <div>
            <strong>{seat.currentStudentId}</strong>
            <small>Currently occupying this seat</small>
          </div>
        </div>
        <div className="info-grid">
          <div className="info-item"><label>Seat ID</label><span>{seat.seatId}</span></div>
          <div className="info-item"><label>Room</label><span>Room {room.roomNo}</span></div>
          <div className="info-item"><label>Row</label><span>{seat.row}</span></div>
          <div className="info-item"><label>Column</label><span>{seat.col}</span></div>
        </div>
        <div className="modal-actions">
          <button className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-danger" onClick={handleRelease} disabled={loading}>
            {loading ? 'Releasing…' : '↩ Release Seat'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Rooms List Page ──────────────────────────────────────────────
function RoomsPage({ onSelectRoom, isAdmin }) {
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const fetchRooms = async () => {
    try {
      const res = await API.get('/rooms');
      setRooms(res.data);
    } catch {
      toast.error('Could not load rooms. Is the backend running?');
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchRooms(); }, []);

  // Socket for real-time room list updates
  useEffect(() => {
    const socket = io(SOCKET_URL);
    socket.on('roomListUpdate', fetchRooms);
    socket.on('roomUpdate', ({ roomNo, isLocked }) => {
      setRooms((prev) => prev.map((r) => r.roomNo === roomNo ? { ...r, isLocked } : r));
    });
    return () => socket.disconnect();
  }, []);

  const seedRooms = async () => {
    setSeeding(true);
    try {
      await API.post('/rooms/seed');
      toast.success('3 rooms created!');
      await fetchRooms();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Seeding failed.');
    } finally { setSeeding(false); }
  };

  if (loading) return (
    <div className="page"><p style={{ color: 'var(--text2)', fontSize: 14 }}>Loading rooms…</p></div>
  );

  return (
    <div className="page fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 28 }}>
        <div>
          <h1 className="page-title">Library Rooms</h1>
          <p className="page-subtitle">
            {isAdmin
              ? 'Admin mode — click a room to manage seats.'
              : 'Select a room to view seat availability.'}
          </p>
        </div>
        {isAdmin && rooms.length === 0 && (
          <button className="btn btn-primary" onClick={seedRooms} disabled={seeding}>
            {seeding ? 'Setting up…' : '⚡ Setup Default Rooms'}
          </button>
        )}
      </div>

      {rooms.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">🏛</div>
          <h3>No Rooms Found</h3>
          <p>
            {isAdmin
              ? 'Click "Setup Default Rooms" to create the initial 3 rooms.'
              : 'No rooms have been set up yet. Please ask your library admin.'}
          </p>
          {isAdmin && (
            <button className="btn btn-primary" onClick={seedRooms} disabled={seeding}>
              {seeding ? 'Setting up…' : '⚡ Setup Default Rooms'}
            </button>
          )}
        </div>
      ) : (
        <div className="rooms-grid">
          {rooms.map((room) => (
            <div key={room.roomNo} className="room-card" onClick={() => onSelectRoom(room)}>
              <div className="room-card-accent" />
              <div className="room-card-header">
                <div>
                  <div className="room-number">Room {room.roomNo}</div>
                  <div className="room-name">{room.name}</div>
                  <div className="room-desc">{room.description}</div>
                </div>
                <span className="room-card-arrow">→</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div className="room-stats">
                  <span className="room-stat total">🪑 {room.stats?.total ?? '—'}</span>
                  <span className="room-stat avail">🟢 {room.stats?.available ?? '—'}</span>
                  <span className="room-stat used">🔴 {room.stats?.reserved ?? '—'}</span>
                </div>
                {room.isLocked && <span className="room-locked-badge">🔒 Locked</span>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Room Detail Page ─────────────────────────────────────────────
function RoomDetailPage({ room: initialRoom, onBack, isAdmin }) {
  const [room, setRoom]           = useState(initialRoom);
  const [seats, setSeats]         = useState([]);
  const [loading, setLoading]     = useState(true);
  const [selected, setSelected]   = useState(null);
  const [modalMode, setModalMode] = useState(null);
  const [lockLoading, setLockLoading] = useState(false);

  const fetchSeats = useCallback(async () => {
    setLoading(true);
    try {
      const res = await API.get(`/seats/${room.roomNo}`);
      setSeats(res.data);
    } catch { toast.error('Could not load seats.'); }
    finally { setLoading(false); }
  }, [room.roomNo]);

  useEffect(() => { fetchSeats(); }, [fetchSeats]);

  useEffect(() => {
    const socket = io(SOCKET_URL);
    socket.on('seatUpdate', (updated) => {
      setSeats((prev) => prev.map((s) => s.seatId === updated.seatId ? updated : s));
    });
    socket.on('roomUpdate', ({ roomNo, isLocked }) => {
      if (roomNo === room.roomNo) setRoom((r) => ({ ...r, isLocked }));
    });
    return () => socket.disconnect();
  }, [room.roomNo]);

  const handleSeatClick = (seat) => {
    if (!isAdmin) return; // Public users can only view
    if (seat.status === 'maintenance') return;
    if (room.isLocked) { toast.error('Room is locked. Unlock it first.'); return; }
    setSelected(seat);
    setModalMode(seat.status === 'reserved' ? 'release' : 'reserve');
  };

  const handleSeatDone = (updated) => {
    setSeats((prev) => prev.map((s) => s.seatId === updated.seatId ? updated : s));
  };

  const toggleLock = async () => {
    setLockLoading(true);
    try {
      await API.put(`/rooms/${room.roomNo}/lock`, { isLocked: !room.isLocked });
      toast.success(room.isLocked ? 'Room unlocked!' : 'Room locked.');
    } catch (err) {
      toast.error('Failed to update lock.');
    } finally { setLockLoading(false); }
  };

  const total     = seats.length;
  const available = seats.filter((s) => s.status === 'available').length;
  const reserved  = seats.filter((s) => s.status === 'reserved').length;

  return (
    <div className="page fade-in">
      {/* Header */}
      <div className="room-detail-header">
        <button className="btn-back" onClick={onBack}>← Back</button>
        <div style={{ flex: 1 }}>
          <h1 className="page-title" style={{ marginBottom: 0 }}>
            Room {room.roomNo} — {room.name}
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text2)', marginTop: 4 }}>{room.description}</p>
        </div>

        {/* Admin-only: Lock/Unlock */}
        {isAdmin && (
          <button
            className={`btn ${room.isLocked ? 'btn-warning' : 'btn-outline'}`}
            onClick={toggleLock}
            disabled={lockLoading}
          >
            {room.isLocked ? '🔓 Unlock Room' : '🔒 Lock Room'}
          </button>
        )}
      </div>

      {/* Admin mode banner */}
      {isAdmin && (
        <div style={{
          background: 'var(--pastel-purple)', border: '1.5px solid #c8b8f0',
          borderRadius: 10, padding: '10px 16px', marginTop: 16,
          fontSize: 13, fontWeight: 600, color: '#5a3fa8',
          display: 'flex', alignItems: 'center', gap: 8
        }}>
          🔐 Admin Mode — Click any seat to reserve or release it.
        </div>
      )}

      {/* Public view info */}
      {!isAdmin && (
        <div style={{
          background: '#eef4fd', border: '1.5px solid var(--pastel-blue)',
          borderRadius: 10, padding: '10px 16px', marginTop: 16,
          fontSize: 13, color: 'var(--blue-text)',
          display: 'flex', alignItems: 'center', gap: 8
        }}>
          👁 View Only — Contact the library admin to reserve a seat.
        </div>
      )}

      {/* Stats */}
      <div className="detail-stats">
        <div className="detail-stat">
          <label>Total Seats</label>
          <div className="num blue">{total}</div>
        </div>
        <div className="detail-stat">
          <label>Available</label>
          <div className="num green">{available}</div>
        </div>
        <div className="detail-stat">
          <label>Reserved</label>
          <div className="num red">{reserved}</div>
        </div>
        <div className="detail-stat">
          <label>Layout</label>
          <div className="num" style={{ fontSize: 20, color: 'var(--text2)' }}>
            {room.matrixConfig.rows} × {room.matrixConfig.columns}
          </div>
        </div>
      </div>

      {/* Lock notice */}
      {room.isLocked && (
        <div className="locked-notice">
          🔒 This room is currently locked. Seat reservations are disabled.
        </div>
      )}

      {/* Seat Matrix */}
      <div className="matrix-wrap">
        <div className="matrix-top">
          <h3>
            Seat Layout
            {!isAdmin && <span style={{ fontSize: 12, fontWeight: 400, color: 'var(--text2)', marginLeft: 8 }}>(View Only)</span>}
          </h3>
          <div className="legend">
            <div className="legend-item"><div className="legend-dot green" /> Available</div>
            <div className="legend-item"><div className="legend-dot red"   /> Reserved</div>
            <div className="legend-item"><div className="legend-dot gray"  /> Maintenance</div>
            <div className="legend-item">⚡ Charging strip</div>
          </div>
        </div>

        {loading ? (
          <p style={{ color: 'var(--text2)', fontSize: 14, padding: '30px 0' }}>Loading seats…</p>
        ) : (
          <SeatMatrix
            room={room}
            seats={seats}
            onSeatClick={handleSeatClick}
            isAdmin={isAdmin}
          />
        )}
      </div>

      {/* Modals — Admin only */}
      {modalMode === 'reserve' && selected && isAdmin && (
        <ReserveModal seat={selected} room={room} onClose={() => setModalMode(null)} onDone={handleSeatDone} />
      )}
      {modalMode === 'release' && selected && isAdmin && (
        <ReleaseModal seat={selected} room={room} onClose={() => setModalMode(null)} onDone={handleSeatDone} />
      )}
    </div>
  );
}

// ─── Root App ─────────────────────────────────────────────────────
export default function App() {
  const [admin, setAdmin]           = useState(getStoredAdmin);
  const [currentRoom, setCurrentRoom] = useState(null);
  const [showLogin, setShowLogin]   = useState(false);

  const isAdmin = !!admin;

  const handleLogin = (adminData) => {
    setAdmin(adminData);
  };

  const handleLogout = () => {
    localStorage.removeItem('lib_token');
    localStorage.removeItem('lib_admin');
    setAdmin(null);
    toast('Logged out of admin mode.');
  };

  return (
    <>
      {/* ── Navbar ── */}
      <nav className="navbar">
        <div className="navbar-brand" onClick={() => setCurrentRoom(null)} style={{ cursor: 'pointer' }}>
          <div className="brand-icon">
            <img src="/favicon.svg" alt="logo" style={{ width: '28px', height: '28px', display: 'block' }} />
          </div>
          <span className="brand-name">Lib<span>Reserve</span></span>
        </div>

        <div className="navbar-right">
          {currentRoom && (
            <span style={{ color: 'var(--text2)', fontSize: 13 }}>
              Room {currentRoom.roomNo} — {currentRoom.name}
            </span>
          )}

          {isAdmin ? (
            // Admin logged in
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '5px 12px', background: 'var(--pastel-purple)',
                borderRadius: 99, fontSize: 12, fontWeight: 600, color: '#5a3fa8'
              }}>
                🔐 {admin.name || admin.adminId}
              </div>
              <button className="btn btn-outline btn-sm" onClick={handleLogout}>
                Sign Out
              </button>
            </div>
          ) : (
            // Not logged in
            <button className="btn btn-outline btn-sm" onClick={() => setShowLogin(true)}>
              🔐 Admin Login
            </button>
          )}
        </div>
      </nav>

      {/* ── Pages ── */}
      {currentRoom ? (
        <RoomDetailPage
          room={currentRoom}
          onBack={() => setCurrentRoom(null)}
          isAdmin={isAdmin}
        />
      ) : (
        <RoomsPage
          onSelectRoom={setCurrentRoom}
          isAdmin={isAdmin}
        />
      )}

      {/* ── Admin Login Modal ── */}
      {showLogin && (
        <AdminLoginModal
          onClose={() => setShowLogin(false)}
          onLogin={handleLogin}
        />
      )}
    </>
  );
}
