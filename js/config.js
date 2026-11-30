/* =========================================================================
   SI 2026 — konfigurasi opsional
   Isi bagian supabase kalau ingin menfess tersimpan di database (bukan hanya
   di browser pengunjung). Selama kosong, situs berjalan dalam mode demo lokal.
   Lihat README untuk skema tabel & kebijakan RLS.
   ========================================================================= */
window.SI_CONFIG = {
  supabase: {
    url: "https://hdgbmingfyeqogtihnjz.supabase.co",   // Project Settings → API → Project URL
    anonKey: "sb_publishable_KhqSNU9ehTcYv-GpckeNbA_PTAl4vGk",   // publishable key (aman dipakai di frontend dengan RLS)
    table: "menfess"
  },
  menfess: {
    maxLength: 280,
    cooldownSeconds: 30
  }
};
