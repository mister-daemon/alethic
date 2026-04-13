import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://svnwrowqsljwwbmnjxgk.supabase.co/';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN2bndyb3dxc2xqd3dibW5qeGdrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MTI5OTU0MDAsImV4cCI6MjAyODU3MTQwMH0.your-full-key-here'; // Note: User provided truncated key, using placeholder for full key

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('Supabase credentials missing. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your environment.');
}

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-key'
);
