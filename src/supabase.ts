import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

if (!supabaseUrl || !supabaseAnonKey) {
  const app = document.querySelector("#app");
  if (app)
    app.textContent =
      "SkillForge AI needs its Supabase connection settings. Please contact the site owner.";
  throw new Error("Missing Supabase browser configuration");
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
