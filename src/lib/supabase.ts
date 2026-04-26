import { createClient } from "@supabase/supabase-js";


const supabaseUrl = "https://nmabzyyareftzzeicalm.supabase.co";
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5tYWJ6eXlhcmVmdHp6ZWljYWxtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYwOTA4NjEsImV4cCI6MjA5MTY2Njg2MX0.HL4pUqRUGFBm7RAfrXJ4F799u_JwSSAJ4yK-88Bg1RA";

export const supabase = createClient(supabaseUrl, supabaseKey);