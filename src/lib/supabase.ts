import { createClient } from "@supabase/supabase-js";


const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/+$/, "");
const supabaseKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim();

if (!supabaseUrl || !supabaseKey) {
  throw new Error("Missing Supabase config. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local");
}

export const supabase = createClient(supabaseUrl, supabaseKey);