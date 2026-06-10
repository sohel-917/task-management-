import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { UserPlus, ArrowLeft, Laptop } from 'lucide-react';

interface RegisterProps {
  onNavigateToLogin: () => void;
}

export const Register: React.FC<RegisterProps> = ({ onNavigateToLogin }) => {
  const { registerWithEmail, errorMsg, setErrorMsg } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!displayName.trim()) {
      setErrorMsg('Please specify your profile name.');
      return;
    }
    if (!email || !password) {
      setErrorMsg('Please specify both register email and security password.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('The password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      await registerWithEmail(email, password, displayName.trim());
    } catch {
      // Handled in context
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div id="register-screener" className="min-h-screen bg-[#f8fafc] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md space-y-3">
        {/* Brand identity */}
        <div className="flex justify-center">
          <div className="p-3.5 bg-emerald-600 text-white rounded-2xl shadow-sm select-none">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="text-white">
              <line x1="12" y1="1" x2="12" y2="23"></line>
              <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>
            </svg>
          </div>
        </div>
        <h2 className="text-center text-2xl font-extrabold text-slate-900 tracking-tight leading-none">
          Behavioral Finance Analyzer
        </h2>
        <p className="text-center text-xs text-slate-500 font-medium">
          Create safe behavior tracking credentials
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow-sm border border-[#e2e8f0] sm:rounded-2xl sm:px-10">
          
          {errorMsg && (
            <div id="register-error-msg" className="mb-5 bg-rose-50 text-rose-600 text-xs font-semibold p-3.5 rounded-xl border border-rose-100 leading-snug">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Field: Full Name */}
            <div className="space-y-1.5">
              <label htmlFor="reg-name" className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Your Full Name
              </label>
              <input
                id="reg-name"
                type="text"
                required
                placeholder="e.g. Alexis Carter"
                value={displayName}
                onChange={(e) => {
                  if (e.target.value.length <= 100) setDisplayName(e.target.value);
                }}
                className="w-full bg-[#f1f5f9] border border-transparent focus:border-blue-500 focus:bg-white rounded-xl px-4 py-3 text-sm text-slate-800 transition-all outline-hidden font-medium"
              />
            </div>

            {/* Field: Email */}
            <div className="space-y-1.5">
              <label htmlFor="reg-email" className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Email Address
              </label>
              <input
                id="reg-email"
                type="email"
                required
                autoComplete="email"
                placeholder="alexis@domain.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-[#f1f5f9] border border-transparent focus:border-blue-500 focus:bg-white rounded-xl px-4 py-3 text-sm text-slate-800 transition-all outline-hidden font-medium"
              />
            </div>

            {/* Field: Password */}
            <div className="space-y-1.5">
              <label htmlFor="reg-password" className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Security Password (min 6 chars)
              </label>
              <input
                id="reg-password"
                type="password"
                required
                autoComplete="new-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-[#f1f5f9] border border-transparent focus:border-blue-500 focus:bg-white rounded-xl px-4 py-3 text-sm text-slate-800 transition-all outline-hidden font-medium"
              />
            </div>

            {/* Register Trigger button */}
            <button
              id="register-submit-btn"
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 font-bold text-white text-sm transition-all cursor-pointer disabled:opacity-55 flex items-center justify-center gap-1.5 shadow-md active:scale-98"
            >
              <UserPlus className="h-4 w-4" />
              {submitting ? 'Setting up profile...' : 'Build Account'}
            </button>
          </form>

          {/* Quick toggle to return to Login */}
          <div className="mt-8 pt-6 border-t border-[#e2e8f0] flex items-center justify-center">
            <button
              id="switch-to-login-btn"
              onClick={onNavigateToLogin}
              className="text-emerald-600 hover:text-emerald-700 text-xs font-bold flex items-center gap-1.5 group transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5 group-hover:-translate-x-0.5 transition-transform text-emerald-600" />
              Return to Login Panel
            </button>
          </div>

        </div>
      </div>
    </div>
  );
};
