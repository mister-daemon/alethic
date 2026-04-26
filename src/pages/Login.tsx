import { useState } from "react";
import { supabase } from "../lib/supabase";
export default function Login() {
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");

  const handleLogin = async () => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
  
    if (error) {
      alert(error.message);
    } else {
      window.location.reload();
    }
  };
  const handleSignup = async () => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
    });
  
    if (error) {
      alert(error.message);
    } else {
      alert("Account created. Now login.");
    }
  };


  return (
    <form
    onSubmit={(e) => {
      e.preventDefault();
      handleLogin();
    }}
  >
    <input
      type="email"
      placeholder="Email"
      value={email}
      onChange={(e) => setEmail(e.target.value)}
    />
  
    <input
      type="password"
      placeholder="Password"
      value={password}
      onChange={(e) => setPassword(e.target.value)}
    />
  
    <button type="submit">
      Login
    </button>
    
  </form>
  );
}
