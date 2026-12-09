export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
export const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** Hasta que se cree el proyecto en Supabase, la app corre con datos de ejemplo. */
export const supabaseConfigurado = Boolean(supabaseUrl && supabaseAnonKey);
