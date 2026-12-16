import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useDispatch } from 'react-redux';
import { login, register as registerThunk } from '../redux/authSlice.js';
import { api, errMsg, fieldErrors } from '../services/api.js';
import { toast } from '../redux/store.js';
import { Button, Field } from '../components/ui.jsx';

const Shell = ({ title, sub, children }) => (
  <div className="mx-auto max-w-md px-4 py-10">
    <div className="card p-6">
      <h1 className="text-2xl font-extrabold">{title}</h1>
      <p className="mb-5 mt-1 text-sm text-slate-500">{sub}</p>
      {children}
    </div>
  </div>
);

export function Login() {
  const { register, handleSubmit, formState: { errors } } = useForm();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const from = useLocation().state?.from || '/dashboard';
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  const onSubmit = async (v) => {
    setBusy(true); setFormError('');
    const r = await dispatch(login(v));
    setBusy(false);
    if (login.fulfilled.match(r)) navigate(from, { replace: true });
    else setFormError(r.payload || 'Could not sign in');
  };
  return (
    <Shell title="Welcome back" sub="Sign in to your TradeX account.">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label="Email" error={errors.email?.message}><input type="email" autoComplete="email" className="input" {...register('email', { required: 'Enter your email' })} /></Field>
        <Field label="Password" error={errors.password?.message}><input type="password" autoComplete="current-password" className="input" {...register('password', { required: 'Enter your password' })} /></Field>
        {formError && <p role="alert" className="text-sm font-semibold text-loss">{formError}</p>}
        <Button type="submit" loading={busy} className="w-full">Sign in</Button>
      </form>
      <div className="mt-4 flex justify-between text-sm">
        <Link to="/forgot-password" className="link">Forgot password?</Link>
        <Link to="/register" className="link">Create account</Link>
      </div>
      <p className="mt-5 rounded-xl border border-line bg-soft p-3 text-xs text-slate-500">Local demo account after seeding: <b>demo@tradex.local</b> / <b>Demo@12345</b></p>
    </Shell>
  );
}

export function Register() {
  const { register, handleSubmit, setError, formState: { errors } } = useForm();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  const onSubmit = async (v) => {
    setBusy(true);
    const r = await dispatch(registerThunk({ email: v.email, password: v.password, fullName: v.fullName, phone: v.phone || undefined }));
    setBusy(false);
    if (registerThunk.fulfilled.match(r)) { toast.success('Account created. Your virtual funds are ready.'); navigate('/dashboard', { replace: true }); return; }
    toast.error(r.payload || 'Could not create the account');
  };
  return (
    <Shell title="Create your account" sub="You will get virtual funds to practise with. No real money involved.">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label="Full name" error={errors.fullName?.message}><input className="input" {...register('fullName', { required: 'Enter your name', minLength: { value: 2, message: 'Too short' } })} /></Field>
        <Field label="Email" error={errors.email?.message}><input type="email" className="input" {...register('email', { required: 'Enter your email', pattern: { value: /^\S+@\S+\.\S+$/, message: 'Enter a valid email' } })} /></Field>
        <Field label="Phone (optional)" error={errors.phone?.message}><input className="input" placeholder="+919876543210" {...register('phone', { pattern: { value: /^\+?[0-9]{10,13}$/, message: 'Enter a valid phone number' } })} /></Field>
        <Field label="Password" error={errors.password?.message} hint="8+ characters with upper-case, lower-case and a number">
          <input type="password" autoComplete="new-password" className="input" {...register('password', { required: 'Choose a password', minLength: { value: 8, message: 'At least 8 characters' }, validate: (x) => (/[a-z]/.test(x) && /[A-Z]/.test(x) && /\d/.test(x)) || 'Use upper-case, lower-case and a number' })} />
        </Field>
        <Button type="submit" loading={busy} className="w-full">Create account</Button>
      </form>
      <p className="mt-4 text-sm">Already registered? <Link to="/login" className="link">Sign in</Link></p>
    </Shell>
  );
}

export function ForgotPassword() {
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const a = useForm(); const b = useForm();

  const send = async (v) => {
    setBusy(true);
    try { await api.post('/auth/forgot-password', v); setEmail(v.email); setStep(2); toast.info('If that email is registered, a code was sent. In development, check the server console.'); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const reset = async (v) => {
    setBusy(true);
    try { await api.post('/auth/reset-password', { email, code: v.code, newPassword: v.newPassword }); toast.success('Password updated. Sign in with your new password.'); navigate('/login'); }
    catch (e) { toast.error(fieldErrors(e)[0]?.message || errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <Shell title="Reset your password" sub={step === 1 ? 'Enter your email and we will send a 6-digit code.' : `Enter the code sent to ${email} and choose a new password.`}>
      {step === 1 ? (
        <form onSubmit={a.handleSubmit(send)} className="space-y-4" noValidate>
          <Field label="Email" error={a.formState.errors.email?.message}><input type="email" className="input" {...a.register('email', { required: 'Enter your email' })} /></Field>
          <Button type="submit" loading={busy} className="w-full">Send code</Button>
        </form>
      ) : (
        <form onSubmit={b.handleSubmit(reset)} className="space-y-4" noValidate>
          <Field label="6-digit code" error={b.formState.errors.code?.message}><input inputMode="numeric" maxLength={6} className="input" {...b.register('code', { required: 'Enter the code', pattern: { value: /^\d{6}$/, message: '6 digits' } })} /></Field>
          <Field label="New password" error={b.formState.errors.newPassword?.message}><input type="password" className="input" {...b.register('newPassword', { required: 'Choose a password', minLength: { value: 8, message: 'At least 8 characters' } })} /></Field>
          <Button type="submit" loading={busy} className="w-full">Update password</Button>
        </form>
      )}
      <p className="mt-4 text-sm"><Link to="/login" className="link">Back to sign in</Link></p>
    </Shell>
  );
}
