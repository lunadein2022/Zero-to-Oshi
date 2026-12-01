/// <reference types="vite/client" />
declare module 'virtual:skin' {
  const files: string[];
  export default files;
}
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  readonly VITE_AUTH_PROVIDERS?: string;
}
