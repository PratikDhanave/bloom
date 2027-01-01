import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { setToken } from '../hooks/useAuth';

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) {
        setError('Invalid credentials');
        return;
      }
      const data = await res.json() as { token?: string };
      if (!data.token) {
        setError('Invalid credentials');
        return;
      }
      setToken(data.token);
      navigate('/');
    } catch {
      setError('Network error — please try again');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-google-50">
      <div className="w-full max-w-sm">
        {/* Branding - Google-style */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-google-500 text-white text-2xl font-bold mb-3 shadow-sm">
            B
          </div>
          <h1 className="text-2xl font-semibold text-google-800 dark:text-gray-900">Bloom</h1>
          <p className="text-sm text-google-400 dark:text-gray-500 mt-1">Manifestation App</p>
        </div>

        {/* Form card - Google Material style */}
        <div className="card">
          <div className="card-body space-y-4">
            <div>
              <h2 className="text-lg font-medium text-google-800 dark:text-gray-900">Sign in</h2>
            </div>

            <form onSubmit={(e) => { void handleSubmit(e); }} className="space-y-4">
              {/* Email */}
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-google-700 dark:text-gray-700 mb-1">
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 border border-google-300 dark:border-gray-300 rounded-md text-sm text-google-800 dark:text-gray-900 placeholder-google-300 focus:outline-none focus:ring-2 focus:ring-google-500 focus:border-transparent"
                  placeholder="user@bloom.app"
                />
              </div>

              {/* Password */}
              <div>
                <label htmlFor="password" className="block text-sm font-medium text-google-700 dark:text-gray-700 mb-1">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3 py-2 pr-10 border border-google-300 dark:border-gray-300 rounded-md text-sm text-google-800 dark:text-gray-900 placeholder-google-300 focus:outline-none focus:ring-2 focus:ring-google-500 focus:border-transparent"
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute inset-y-0 right-0 px-3 flex items-center text-google-400 dark:text-gray-500 hover:text-google-600 dark:hover:text-gray-700"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              {/* Error message - Google error style */}
              {error && (
                <div className="rounded-md bg-googleDanger-50 border border-googleDanger-200 px-3 py-2 text-sm text-googleDanger-700">
                  {error}
                </div>
              )}

              {/* Submit button - Google Material style */}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2 px-4 bg-google-500 text-white text-sm font-medium rounded-md hover:bg-google-600 focus:outline-none focus:ring-2 focus:ring-google-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {loading ? 'Signing in…' : 'Sign in'}
              </button>
            </form>
          </div>
        </div>

        {/* Disclaimer */}
        <p className="text-center text-xs text-google-400 dark:text-gray-500 mt-6">
          Personal manifestation app — all data stays on your device.
        </p>
      </div>
    </div>
  );
}