'use client';

import React, { useEffect, useState } from 'react';
import { X, Mail, Lock, User, Loader2, AlertCircle, Cloud, Eye, EyeOff } from 'lucide-react';
import { AuthReadyStatus, ClientAuthUser } from '@/lib/types';

interface AuthModalProps {
  isOpen: boolean;
  authReady: AuthReadyStatus;
  initialError?: string | null;
  onClose: () => void;
  onAuthSuccess: (user: ClientAuthUser) => void;
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export function AuthModal({
  isOpen,
  authReady,
  initialError = null,
  onClose,
  onAuthSuccess,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(initialError);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          password,
          ...(mode === 'register' ? { name } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.detail || data.error || '驗證失敗，請重試');
        return;
      }
      onAuthSuccess(data.user as ClientAuthUser);
      onClose();
    } catch {
      setError('網路連線發生錯誤，請稍後再試');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="帳號登入與註冊">
      <div className="bottom-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="sheet-header">
          <div>
            <h2 className="sheet-title">
              {mode === 'login' ? '登入血壓隨手記' : '建立個人雲端帳號'}
            </h2>
            <p className="sheet-sub">跨手機自動同步血壓紀錄、月曆與警戒值設定</p>
          </div>
          <button
            type="button"
            className="icon-circle-btn"
            onClick={onClose}
            aria-label="關閉登入視窗"
          >
            <X size={18} />
          </button>
        </div>

        {!authReady.db && (
          <div className="auth-setup-notice">
            <Cloud size={16} />
            <span>
              提醒：尚未在 Cloudflare Worker 綁定 <code>DB</code>（D1 資料庫），完成綁定後即可正式啟用帳號登入與雲端同步。
            </span>
          </div>
        )}

        <div className="auth-mode-tabs">
          <button
            type="button"
            className={`auth-mode-btn ${mode === 'login' ? 'active' : ''}`}
            onClick={() => {
              setMode('login');
              setError(null);
            }}
          >
            Email 帳號登入
          </button>
          <button
            type="button"
            className={`auth-mode-btn ${mode === 'register' ? 'active' : ''}`}
            onClick={() => {
              setMode('register');
              setError(null);
            }}
          >
            註冊新帳號
          </button>
        </div>

        <form className="bp-form" onSubmit={handleSubmit}>
          {mode === 'register' && (
            <label className="auth-input-wrap">
              <User size={16} className="auth-input-icon" />
              <input
                type="text"
                placeholder="您的暱稱（例如：王先生）"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={32}
              />
            </label>
          )}

          <label className="auth-input-wrap">
            <Mail size={16} className="auth-input-icon" />
            <input
              id="input-auth-email"
              type="email"
              placeholder="電子郵件信箱"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              maxLength={160}
              autoComplete="email"
            />
          </label>

          <label className="auth-input-wrap">
            <Lock size={16} className="auth-input-icon" />
            <input
              id="input-auth-password"
              type={showPwd ? 'text' : 'password'}
              placeholder={mode === 'register' ? '設定密碼（至少 8 碼）' : '密碼'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={mode === 'register' ? 8 : 6}
              maxLength={128}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            />
            <button
              type="button"
              onClick={() => setShowPwd((v) => !v)}
              aria-label={showPwd ? '隱藏密碼' : '顯示密碼'}
              style={{
                background: 'none',
                border: 'none',
                color: '#6B7280',
                cursor: 'pointer',
                padding: '4px',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </label>

          {error && (
            <div className="ai-result-err" style={{ padding: '4px 2px' }}>
              <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{error}</span>
            </div>
          )}

          <button
            id="btn-auth-submit"
            type="submit"
            className="btn-primary-full"
            disabled={submitting}
          >
            {submitting ? <Loader2 size={17} className="spin" /> : null}
            <span>{mode === 'login' ? '登入並同步資料' : '註冊並開始使用'}</span>
          </button>
        </form>

        <div className="auth-divider">
          <span>或使用 Google 帳號（同信箱自動關聯）</span>
        </div>

        <a
          id="btn-google-signin"
          href="/api/auth/google"
          className="google-oauth-btn"
          onClick={(e) => {
            if (!authReady.db || !authReady.google) {
              e.preventDefault();
              setError(
                !authReady.db
                  ? '尚未綁定 Cloudflare D1 資料庫（變數名稱 DB），請先於 Cloudflare 後台完成綁定。'
                  : '尚未設定 GOOGLE_CLIENT_ID 與 GOOGLE_CLIENT_SECRET，請於 Cloudflare Worker 的 Variables and Secrets 新增後再試。'
              );
            }
          }}
        >
          <GoogleIcon />
          <span>使用 Google 帳號繼續</span>
        </a>
      </div>
    </div>
  );
}
