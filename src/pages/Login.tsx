import { useState } from "react";
import { supabase } from "../lib/supabase";

export default function Login() {
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [isSignupMode, setIsSignupMode] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState<string>("");

  const handleAuth = async () => {
    setIsSubmitting(true);
    setMessage("");
    try {
      if (isSignupMode) {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        setMessage("Account created. Check your inbox to verify, then login.");
        setIsSignupMode(false);
        return;
      }
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      window.location.reload();
    } catch (error: any) {
      setMessage(error?.message || "Authentication failed");
    } finally {
      setIsSubmitting(false);
    }
  };


  return (
    <div className="min-h-screen bg-[#0B1220] text-[#E5E7EB] flex items-center justify-center px-4">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-24 left-6 h-72 w-72 rounded-full bg-blue-500/15 blur-[110px]" />
        <div className="absolute bottom-0 right-0 h-96 w-96 rounded-full bg-violet-500/10 blur-[120px]" />
      </div>
      <form
        className="relative z-10 w-full max-w-md rounded-2xl border border-white/10 bg-[#111827]/90 backdrop-blur-xl p-8 shadow-[0_16px_45px_rgba(2,6,23,0.45)]"
        onSubmit={(e) => {
          e.preventDefault();
          void handleAuth();
        }}
      >
        <h1 className="text-2xl font-semibold tracking-tight uppercase">ALETHIC Access</h1>
        <p className="text-xs uppercase tracking-[0.18em] text-[#9CA3AF] mt-2">
          Active Defense Command Center
        </p>

        <div className="mt-6 space-y-3">
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full rounded-lg border border-white/10 bg-[#0f172a] px-3 py-2.5 text-sm outline-none focus:border-blue-500/60"
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="w-full rounded-lg border border-white/10 bg-[#0f172a] px-3 py-2.5 text-sm outline-none focus:border-blue-500/60"
          />
        </div>

        {message && (
          <p className="mt-4 text-xs text-[#FCA5A5]">{message}</p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className={`mt-6 w-full rounded-lg px-3 py-2.5 text-xs uppercase font-bold tracking-[0.14em] transition-all ${
            isSubmitting
              ? "bg-[#1d2a48] text-[#7d8eb6] cursor-not-allowed"
              : "bg-[#3B82F6] text-white hover:bg-[#2563EB]"
          }`}
        >
          {isSubmitting ? "Processing..." : isSignupMode ? "Create Account" : "Login"}
        </button>

        <button
          type="button"
          onClick={() => {
            setIsSignupMode((prev) => !prev);
            setMessage("");
          }}
          className="mt-4 w-full text-xs text-[#9CA3AF] hover:text-[#E5E7EB] transition-colors"
        >
          {isSignupMode ? "Already have an account? Login" : "Need an account? Create one"}
        </button>
      </form>
    </div>
  );
}
