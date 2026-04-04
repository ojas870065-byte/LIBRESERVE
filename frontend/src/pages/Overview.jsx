import React, { useState, useEffect, useCallback, useRef } from 'react';
import { io } from 'socket.io-client';
import toast from 'react-hot-toast';
import API from '../api';
import { useAuth } from '../context/Security';
import SeatMatrix from '../components/LayoutGrid';
import { BrowserMultiFormatReader, BarcodeFormat, DecodeHintType } from '@zxing/library';

const SOCKET_URL = 'http://localhost:5000';

// ── Reserve Modal ────────────────────────────────────────────────
function ReserveModal({ seat, room, onClose, onSuccess }) {
  const [studentId, setStudentId] = useState('');
  const [loading, setLoading] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const inputRef = useRef(null);
  const videoRef = useRef(null);
  const readerRef = useRef(null);

  useEffect(() => { inputRef.current?.focus(); }, []);

  // UseEffect to start/stop scanner based on isScanning state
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

      reader.decodeFromVideoDevice(selectedDevice, videoRef.current, (result, err) => {
        if (result) {
          const text = result.getText();
          console.log('[Scanner] Result:', text);
          if (text) {
            setStudentId(text);
            setIsScanning(false);
            toast.success('ID Decoded: ' + text);
          }
        }
      });
    } catch (err) {
      console.error(err);
      toast.error('Could not start camera. Check permissions.');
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
    const val = studentId.trim().toLowerCase();
    if (!val) return toast.error('Enter a student roll number.');
    if (!/^[0-9]{2}[a-z]{3}[0-9]{3}$/i.test(val)) return toast.error('Format: 25bec100 (2 digits + 3 letters + 3 digits)');

    setLoading(true);
    try {
      const res = await API.post('/seats/reserve', { seatId: seat.seatId, studentId: val });
      onSuccess(res.data);
      toast.success(`Seat ${seat.seatId} reserved for ${val}`);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to reserve seat.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="modal-badge green">🟢 Available Seat</div>
        <h2>Reserve Seat {seat.seatId}</h2>
        <p className="modal-subtitle">
          Room {room.roomNo} · Row {seat.row} · Column {seat.col}
        </p>

        {isScanning && (
          <div className="scanner-view fade-in">
            <video ref={videoRef} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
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
              ref={inputRef}
              type="text"
              className="input-field"
              placeholder="e.g. 25bec100"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              maxLength={20}
            />
          </div>
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Reserving…' : '✓ Confirm Booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Release Modal ────────────────────────────────────────────────
function ReleaseModal({ seat, room, onClose, onSuccess }) {
  const [loading, setLoading] = useState(false);

  const handleRelease = async () => {
    setLoading(true);
    try {
      const res = await API.post('/seats/release', { seatId: seat.seatId });
      onSuccess(res.data);
      toast.success(`Seat ${seat.seatId} released.`);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to release seat.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="modal-badge red">🔴 Reserved Seat</div>
        <h2>Release Seat {seat.seatId}</h2>
        <p className="modal-subtitle">
          Room {room.roomNo} · Row {seat.row} · Column {seat.col}
        </p>

        <div className="student-info-block">
          <div className="student-avatar">
            {seat.currentStudentId?.charAt(0).toUpperCase()}
          </div>
          <div>
            <strong>{seat.currentStudentId}</strong>
            <small>Reserved by Student</small>
          </div>
        </div>

        <div className="seat-info-grid">
          <div className="seat-info-item">
            <label>Seat ID</label>
            <span>{seat.seatId}</span>
          </div>
          <div className="seat-info-item">
            <label>Room</label>
            <span>{room.name}</span>
          </div>
          <div className="seat-info-item">
            <label>Row / Col</label>
            <span>R{seat.row} C{seat.col}</span>
          </div>
          <div className="seat-info-item">
            <label>Charging</label>
            <span>{seat.hasChargingPoint ? '⚡ Yes' : '✕ No'}</span>
          </div>
        </div>

        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-danger" onClick={handleRelease} disabled={loading}>
            {loading ? 'Releasing…' : '↩ Release Seat'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main Dashboard ───────────────────────────────────────────────
export default function Dashboard() {
  const { admin, logout } = useAuth();

  const [rooms, setRooms] = useState([]);
  const [activeRoom, setActiveRoom] = useState(null);
  const [seats, setSeats] = useState([]);
  const [loadingSeats, setLoadingSeats] = useState(false);
  const [selectedSeat, setSelectedSeat] = useState(null);
  const [modalMode, setModalMode] = useState(null); // 'reserve' | 'release'
  const [lockLoading, setLockLoading] = useState(false);
  const [seeding, setSeeding] = useState(false);

  // ── Fetch rooms ──────────────────────────────────────────────
  const fetchRooms = useCallback(async () => {
    try {
      const res = await API.get('/rooms');
      setRooms(res.data);
      if (!activeRoom && res.data.length > 0) {
        setActiveRoom(res.data[0]);
      }
    } catch (err) {
      toast.error('Failed to load rooms.');
    }
  }, [activeRoom]);

  // ── Fetch seats ──────────────────────────────────────────────
  const fetchSeats = useCallback(async (roomNo) => {
    setLoadingSeats(true);
    try {
      const res = await API.get(`/seats/${roomNo}`);
      setSeats(res.data);
    } catch (err) {
      toast.error('Failed to load seats.');
    } finally {
      setLoadingSeats(false);
    }
  }, []);

  useEffect(() => { fetchRooms(); }, []);
  useEffect(() => {
    if (activeRoom) fetchSeats(activeRoom.roomNo);
  }, [activeRoom]);

  // ── Socket.io for real-time ──────────────────────────────────
  useEffect(() => {
    const socket = io(SOCKET_URL);

    socket.on('seatUpdate', (updatedSeat) => {
      setSeats((prev) =>
        prev.map((s) => (s.seatId === updatedSeat.seatId ? updatedSeat : s))
      );
      // Also update stats in rooms list
      setRooms((prev) =>
        prev.map((r) => {
          if (r.roomNo !== updatedSeat.roomNo) return r;
          const currentStats = r.stats || { total: 0, available: 0, reserved: 0 };
          const wasReserved = updatedSeat.status === 'reserved';
          return {
            ...r,
            stats: {
              ...currentStats,
              available: wasReserved ? currentStats.available - 1 : currentStats.available + 1,
              reserved:  wasReserved ? currentStats.reserved  + 1 : currentStats.reserved  - 1,
            }
          };
        })
      );
    });

    socket.on('roomUpdate', ({ roomNo, isLocked }) => {
      setRooms((prev) =>
        prev.map((r) => (r.roomNo === roomNo ? { ...r, isLocked } : r))
      );
      setActiveRoom((prev) =>
        prev?.roomNo === roomNo ? { ...prev, isLocked } : prev
      );
    });

    socket.on('roomListUpdate', () => { fetchRooms(); });

    return () => socket.disconnect();
  }, []);

  // ── Seat click ───────────────────────────────────────────────
  const handleSeatClick = (seat) => {
    if (seat.status === 'maintenance') return;
    if (activeRoom?.isLocked) {
      toast.error('This room is locked. Unlock it first.');
      return;
    }
    setSelectedSeat(seat);
    setModalMode(seat.status === 'reserved' ? 'release' : 'reserve');
  };

  const closeModal = () => { setSelectedSeat(null); setModalMode(null); };

  const handleSeatUpdated = (updatedSeat) => {
    setSeats((prev) => prev.map((s) => (s.seatId === updatedSeat.seatId ? updatedSeat : s)));
  };

  // ── Lock / Unlock ────────────────────────────────────────────
  const toggleLock = async () => {
    if (!activeRoom) return;
    setLockLoading(true);
    try {
      await API.put(`/rooms/${activeRoom.roomNo}/lock`, { isLocked: !activeRoom.isLocked });
      toast.success(activeRoom.isLocked ? 'Room unlocked.' : 'Room locked.');
    } catch (err) {
      toast.error('Failed to update lock status.');
    } finally {
      setLockLoading(false);
    }
  };

  // ── Seed default rooms ───────────────────────────────────────
  const seedRooms = async () => {
    setSeeding(true);
    try {
      await API.post('/rooms/seed');
      toast.success('3 default rooms seeded!');
      await fetchRooms();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Seeding failed.');
    } finally {
      setSeeding(false);
    }
  };

  // ── Derived stats ────────────────────────────────────────────
  const activeStats = activeRoom?.stats || {};
  const total     = activeStats.total     ?? seats.length;
  const available = activeStats.available ?? seats.filter((s) => s.status === 'available').length;
  const reserved  = activeStats.reserved  ?? seats.filter((s) => s.status === 'reserved').length;

  return (
    <div className="app-layout">
      {/* ── Sidebar ── */}
      <aside className="sidebar">
        <div className="sidebar-logo">
          <div className="logo-icon">
            <img src="/favicon.svg" alt="logo" style={{ width: '32px', height: '32px' }} />
          </div>
          <h1>LibReserve</h1>
          <p>Library Management System</p>
        </div>

        <div className="sidebar-section-label">Rooms</div>

        {rooms.length === 0 ? (
          <div style={{ padding: '16px', color: 'var(--text-muted)', fontSize: '13px' }}>
            No rooms yet.
          </div>
        ) : (
          rooms.map((r) => (
            <div
              key={r.roomNo}
              className={`room-nav-item ${activeRoom?.roomNo === r.roomNo ? 'active' : ''}`}
              onClick={() => setActiveRoom(r)}
            >
              <div className="room-nav-icon">
                <img src="/favicon.svg" alt="room" style={{ width: '18px', height: '18px', filter: 'grayscale(1) opacity(0.7)' }} />
              </div>
              <div className="room-nav-info">
                <strong>Room {r.roomNo} — {r.name}</strong>
                <span>
                  {r.stats?.available ?? '?'} available · {r.stats?.reserved ?? '?'} reserved
                </span>
              </div>
              {r.isLocked && <span className="room-nav-lock">🔒</span>}
            </div>
          ))
        )}

        <div className="sidebar-footer">
          <div style={{ marginBottom: '8px', fontSize: '12px', color: 'var(--text-muted)' }}>
            Signed in as <strong style={{ color: 'var(--text-secondary)' }}>{admin?.adminId}</strong>
          </div>
          <button className="btn-logout" onClick={logout}>
            <span>↩</span> Sign Out
          </button>
        </div>
      </aside>

      {/* ── Main ── */}
      <div className="main-content">
        {/* Topbar */}
        <div className="topbar">
          <div className="topbar-left">
            <h2>
              {activeRoom ? `Room ${activeRoom.roomNo} — ${activeRoom.name}` : 'Dashboard'}
            </h2>
            <p>
              {activeRoom
                ? `${activeRoom.matrixConfig.rows} rows × ${activeRoom.matrixConfig.columns} columns · ${activeRoom.description || ''}`
                : 'Select a room to manage seats'}
            </p>
          </div>

          <div className="topbar-actions">
            {rooms.length === 0 && (
              <button className="btn btn-primary" onClick={seedRooms} disabled={seeding}>
                {seeding ? 'Seeding…' : '⚡ Seed Default Rooms'}
              </button>
            )}
            {activeRoom && (
              <button
                className={`btn ${activeRoom.isLocked ? 'btn-warning' : 'btn-ghost'}`}
                onClick={toggleLock}
                disabled={lockLoading}
              >
                {activeRoom.isLocked ? '🔓 Unlock Room' : '🔒 Lock Room'}
              </button>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="page-body">
          {/* Stats */}
          {activeRoom && (
            <div className="stats-row fade-in">
              <div className="stat-card">
                <div className="stat-icon blue">🪑</div>
                <div className="stat-info">
                  <label>Total Seats</label>
                  <div className="stat-num blue">{total}</div>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon green">✅</div>
                <div className="stat-info">
                  <label>Available</label>
                  <div className="stat-num green">{available}</div>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon red">🔴</div>
                <div className="stat-info">
                  <label>Reserved</label>
                  <div className="stat-num red">{reserved}</div>
                </div>
              </div>
            </div>
          )}

          {/* Matrix */}
          {activeRoom ? (
            <div className={`matrix-section fade-in ${activeRoom.isLocked ? 'locked-overlay' : ''}`}>
              <div className="matrix-header">
                <h3>
                  Seat Layout
                  {activeRoom.isLocked && (
                    <span className="tag yellow" style={{ marginLeft: '12px' }}>🔒 Locked</span>
                  )}
                </h3>
                <div className="legend">
                  <div className="legend-item">
                    <div className="legend-dot green" /> Available
                  </div>
                  <div className="legend-item">
                    <div className="legend-dot red" /> Reserved
                  </div>
                  <div className="legend-item">
                    <div className="legend-dot gray" /> Maintenance
                  </div>
                  <div className="legend-item">
                    <div className="legend-dot yellow" /> ⚡ Charging
                  </div>
                </div>
              </div>

              {loadingSeats ? (
                <div style={{ textAlign: 'center', padding: '60px', color: 'var(--text-muted)' }}>
                  Loading seats…
                </div>
              ) : (
                <SeatMatrix
                  room={activeRoom}
                  seats={seats}
                  onSeatClick={handleSeatClick}
                />
              )}
            </div>
          ) : (
            <div className="empty-state">
              <div className="empty-icon">📚</div>
              <h3>No Room Selected</h3>
              <p>
                {rooms.length === 0
                  ? 'Click "Seed Default Rooms" to create the initial 3 rooms, then select one.'
                  : 'Select a room from the sidebar to view and manage its seats.'}
              </p>
              {rooms.length === 0 && (
                <button className="btn btn-primary" onClick={seedRooms} disabled={seeding}>
                  {seeding ? 'Seeding…' : '⚡ Seed Default Rooms'}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── Modals ── */}
      {modalMode === 'reserve' && selectedSeat && (
        <ReserveModal
          seat={selectedSeat}
          room={activeRoom}
          onClose={closeModal}
          onSuccess={handleSeatUpdated}
        />
      )}

      {modalMode === 'release' && selectedSeat && (
        <ReleaseModal
          seat={selectedSeat}
          room={activeRoom}
          onClose={closeModal}
          onSuccess={handleSeatUpdated}
        />
      )}
    </div>
  );
}
