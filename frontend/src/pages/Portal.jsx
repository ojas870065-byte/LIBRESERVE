import React, { useState } from 'react';
import { useAuth } from '../context/Security';
import toast from 'react-hot-toast';

export default function LoginPage() {
  const { login } = useAuth();
  const [adminId, setAdminId] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(adminId.trim(), password);
      toast.success('Welcome back!');
    } catch (err) {
      const msg = err.response?.data?.error || 'Login failed. Please try again.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-bg-glow" />
      <div className="login-card fade-in">
        <div className="login-logo">
          <div className="login-logo-icon">
            <img src="/favicon.svg" alt="logo" style={{ width: '40px', height: '40px' }} />
          </div>
          <div className="login-logo-text">
            <h1>LibReserve</h1>
            <p>Library Seat Management System</p>
          </div>
        </div>

        <p className="login-title">Admin Portal — Sign In</p>

        {error && (
          <div className="login-error">
            <span>⚠️</span> {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="input-group">
            <label className="input-label">Admin ID</label>
            <input
              type="text"
              className="input-field"
              placeholder="e.g. admin"
              value={adminId}
              onChange={(e) => setAdminId(e.target.value)}
              required
              autoFocus
            />
          </div>

          <div className="input-group">
            <label className="input-label">Password</label>
            <input
              type="password"
              className="input-field"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button type="submit" className="btn-login" disabled={loading}>
            {loading ? 'Signing in…' : 'Sign In →'}
          </button>
        </form>

        <p style={{ marginTop: '24px', fontSize: '11px', color: 'var(--text-muted)', textAlign: 'center' }}>
          First time? Hit <strong style={{ color: 'var(--accent)' }}>Setup</strong> on the
          backend to create the default admin account.
        </p>
      </div>
    </div>
  );
}
