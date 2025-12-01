import React, { useState } from 'react';
import { Lock, ArrowRight, AlertCircle } from 'lucide-react';

interface LoginPageProps {
  onLoginSuccess: () => void;
}

const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess }) => {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [shake, setShake] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (code === 'NULVO6814') {
      onLoginSuccess();
    } else {
      setError('Access Denied: Invalid Authorization Code');
      setShake(true);
      setTimeout(() => setShake(false), 500);
    }
  };

  return (
    <div className="min-h-screen bg-kick-dark flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Background Decor */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none opacity-20">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-kick-green blur-[150px] rounded-full mix-blend-screen animate-float"></div>
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-purple-600 blur-[150px] rounded-full mix-blend-screen animate-float-delayed"></div>
      </div>

      <div className={`relative z-10 w-full max-w-md bg-kick-gray border border-gray-800 rounded-2xl shadow-2xl p-8 backdrop-blur-xl animate-scale-in duration-500 ${shake ? 'animate-[shake_0.5s_ease-in-out]' : ''}`}>
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-black/50 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-gray-700 shadow-inner">
            <Lock className="w-8 h-8 text-kick-green animate-pulse-glow" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-2 tracking-tight">Restricted Access</h1>
          <p className="text-gray-400 text-sm">Enter your unique authorization code to unlock the Kick Chat Simulator.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Access Code</label>
            <input
              type="password"
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                setError('');
              }}
              placeholder="•••••••••"
              className="w-full bg-black/50 border border-gray-700 rounded-lg py-3 px-4 text-white placeholder-gray-600 focus:outline-none focus:border-kick-green focus:ring-1 focus:ring-kick-green transition-all text-center tracking-[0.5em] font-mono text-lg"
              autoFocus
            />
          </div>

          {error && (
            <div className="flex items-center justify-center gap-2 text-red-500 text-sm font-medium animate-slide-down">
              <AlertCircle size={16} />
              {error}
            </div>
          )}

          <button
            type="submit"
            className="w-full group bg-kick-green hover:bg-green-400 text-black font-bold py-3.5 px-4 rounded-lg transition-all transform hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2 shadow-lg shadow-kick-green/20"
          >
            Authenticate System
            <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
          </button>
        </form>
        
        <div className="mt-8 text-center">
            <p className="text-xs text-gray-600">Secure Environment v1.0.0</p>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;