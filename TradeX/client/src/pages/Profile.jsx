import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useDispatch, useSelector } from 'react-redux';
import { api, errMsg } from '../services/api.js';
import { toast } from '../redux/store.js';
import { fetchMe } from '../redux/authSlice.js';
import { setTheme } from '../redux/uiSlice.js';
import { useApi } from '../hooks/useApi.js';
import { Async, Badge, Button, Card, Field } from '../components/ui.jsx';
import { dateTime } from '../utils/format.js';

export default function Profile() {
  const user = useSelector((s) => s.auth.user);
  const theme = useSelector((s) => s.ui.theme);
  const dispatch = useDispatch();
  const sessions = useApi(() => api.get('/users/me/sessions'));
  const [code, setCode] = useState('');

  const p = useForm({ defaultValues: { fullName: user.fullName || '' } });
  const pw = useForm();

  const saveProfile = async (v) => { try { await api.patch('/users/me', { fullName: v.fullName, theme }); await dispatch(fetchMe()); toast.success('Profile updated'); } catch (e) { toast.error(errMsg(e)); } };
  const changePw = async (v) => { try { await api.post('/users/me/change-password', v); toast.success('Password changed. Other devices were signed out.'); pw.reset(); sessions.refresh(); } catch (e) { toast.error(errMsg(e)); } };
  const endSession = async (id) => { try { await api.delete(`/users/me/sessions/${id}`); toast.success('Session ended'); sessions.refresh(); } catch (e) { toast.error(errMsg(e)); } };
  const resend = async () => { try { await api.post('/auth/resend-otp'); toast.info('Code sent (in development, see the server console)'); } catch (e) { toast.error(errMsg(e)); } };
  const verify = async () => { try { await api.post('/auth/verify-email', { code }); toast.success('Email verified'); await dispatch(fetchMe()); } catch (e) { toast.error(errMsg(e)); } };

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">Profile & settings</h1>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Your details">
          <form onSubmit={p.handleSubmit(saveProfile)} className="space-y-4" noValidate>
            <Field label="Full name" error={p.formState.errors.fullName?.message}><input className="input" {...p.register('fullName', { required: 'Enter your name', minLength: { value: 2, message: 'Too short' } })} /></Field>
            <Field label="Email"><input className="input" value={user.email} disabled /></Field>
            <p className="text-sm">Role: <Badge color="blue">{user.role}</Badge> · Email: {user.emailVerified ? <Badge color="green">Verified</Badge> : <Badge color="amber">Not verified</Badge>}</p>
            <Button type="submit">Save changes</Button>
          </form>
          {!user.emailVerified && (
            <div className="mt-5 border-t border-slate-100 pt-4 dark:border-night-line">
              <p className="mb-2 text-sm font-bold">Verify your email</p>
              <div className="flex gap-2"><input className="input" inputMode="numeric" maxLength={6} placeholder="6-digit code" aria-label="Verification code" value={code} onChange={(e) => setCode(e.target.value)} /><Button onClick={verify}>Verify</Button><Button variant="ghost" onClick={resend}>Resend</Button></div>
            </div>)}
        </Card>

        <Card title="Appearance">
          <div className="flex gap-2">{['light', 'dark'].map((t) => <Button key={t} variant={theme === t ? 'primary' : 'ghost'} onClick={() => dispatch(setTheme(t))}>{t === 'light' ? 'Light' : 'Dark'}</Button>)}</div>
        </Card>

        <Card title="Change password">
          <form onSubmit={pw.handleSubmit(changePw)} className="space-y-4" noValidate>
            <Field label="Current password" error={pw.formState.errors.currentPassword?.message}><input type="password" autoComplete="current-password" className="input" {...pw.register('currentPassword', { required: 'Enter your current password' })} /></Field>
            <Field label="New password" error={pw.formState.errors.newPassword?.message} hint="8+ characters with upper-case, lower-case and a number">
              <input type="password" autoComplete="new-password" className="input" {...pw.register('newPassword', { required: 'Enter a new password', minLength: { value: 8, message: 'At least 8 characters' }, validate: (x) => (/[a-z]/.test(x) && /[A-Z]/.test(x) && /\d/.test(x)) || 'Use upper-case, lower-case and a number' })} /></Field>
            <Button type="submit">Update password</Button>
          </form>
        </Card>

        <Card title="Login history & active sessions" pad={false}>
          <Async state={sessions}>{(rows) => (
            <ul>{rows.map((s) => (
              <li key={s.id} className="tr flex items-center justify-between gap-3 px-5 py-3 text-sm">
                <div><p className="font-semibold">{(s.userAgent || 'Unknown device').slice(0, 48)}</p><p className="text-xs text-slate-500">{s.ipAddress || 'unknown IP'} · {dateTime(s.createdAt)}</p></div>
                {s.revokedAt ? <Badge>Ended</Badge> : s.current ? <Badge color="green">This device</Badge> : <Button variant="danger" onClick={() => endSession(s.id)}>End</Button>}
              </li>))}</ul>
          )}</Async>
        </Card>
      </div>
    </div>
  );
}
