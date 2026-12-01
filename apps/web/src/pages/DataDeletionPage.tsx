import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Trash2, ArrowLeft, Mail, Send, ShieldCheck, Archive, Clock } from 'lucide-react';

const SCHOOL_NAME = 'MAN 2 Lombok Timur';
const APP_NAME = 'MANDALOTIM App';
const ADMIN_EMAIL = 'man2lotim@gmail.com';
const LAST_UPDATED = '1 Desember 2026';

const MAILTO_LINK = `mailto:${ADMIN_EMAIL}?subject=${encodeURIComponent(`Permintaan Penghapusan Data ${APP_NAME}`)}&body=${encodeURIComponent(`Yth. Admin ${APP_NAME},

Saya mengajukan permintaan terkait akun/data berikut:
Nama lengkap:
Peran (pegawai/orang tua/wali):
Email atau NISN akun:
Jenis permintaan (penonaktifan akun/koreksi/penghapusan data):
Keterangan:

Saya bersedia melakukan verifikasi identitas/kewenangan sesuai prosedur madrasah.`)}`;

export const DataDeletionPage = () => {
  const navigate = useNavigate();
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-red-50/20 dark:from-[#0a0a0a] dark:to-red-950/5">
      {/* Header */}
      <header className="sticky top-0 z-10 border-b border-gray-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0a0a0a]/80 backdrop-blur-xl">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Kembali"
            className="p-2 -ml-2 rounded-lg text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2">
            <Trash2 className="w-5 h-5 text-red-500 dark:text-red-400" />
            <h1 className="text-lg font-semibold text-gray-900 dark:text-white">Permintaan Penghapusan Data</h1>
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="bg-white dark:bg-white/5 rounded-2xl border border-gray-200/80 dark:border-white/10 shadow-sm overflow-hidden">
          <div className="px-6 sm:px-8 py-6 border-b border-gray-100 dark:border-white/5">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Pengguna dapat meminta penonaktifan akun, koreksi, atau penghapusan data yang memenuhi syarat melalui prosedur resmi {SCHOOL_NAME}.
            </p>
            <p className="text-xs text-gray-400 dark:text-gray-500 mt-2">
              Terakhir diperbarui: {LAST_UPDATED}
            </p>
          </div>

          <div className="px-6 sm:px-8 py-6 space-y-8 text-[15px] leading-relaxed text-gray-700 dark:text-gray-300">
            {/* How to request */}
            <section>
              <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                <Send className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                Cara mengajukan permintaan
              </h2>
              <ol className="list-decimal list-inside space-y-2 text-gray-600 dark:text-gray-400 ml-1">
                <li>
                  Kirim email dari alamat yang dapat diverifikasi ke{' '}
                  <a href={MAILTO_LINK} className="text-emerald-600 dark:text-emerald-400 hover:underline font-medium">
                    {ADMIN_EMAIL}
                  </a>.
                </li>
                <li>Cantumkan nama, peran, email/NISN akun, jenis permintaan, dan penjelasan singkat.</li>
                <li>Admin dapat meminta verifikasi identitas atau kewenangan sebagai orang tua/wali untuk mencegah penghapusan oleh pihak yang tidak berhak.</li>
                <li>Setelah diverifikasi, madrasah akan menginformasikan hasil dan tindakan yang dapat dilakukan.</li>
              </ol>

              {/* CTA Button */}
              <div className="mt-5">
                <a
                  href={MAILTO_LINK}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-sm transition-colors shadow-sm"
                >
                  <Mail className="w-4 h-4" />
                  Buat Email Permintaan
                </a>
              </div>
            </section>

            {/* What can be deleted */}
            <section>
              <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-2 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                Data yang dapat dihapus atau dinonaktifkan
              </h2>
              <p>
                Sesuai hasil verifikasi dan kewajiban madrasah, tindakan dapat berupa penonaktifan akun, penghapusan sesi dan token notifikasi, penghapusan data profil yang tidak lagi diperlukan, koreksi data, atau anonimisasi data tertentu.
              </p>
            </section>

            {/* Data retention */}
            <section>
              <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-2 flex items-center gap-2">
                <Archive className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                Data yang mungkin perlu dipertahankan
              </h2>
              <p>
                Arsip akademik, kehadiran, administrasi, transaksi, surat, catatan audit, atau data lain yang diwajibkan oleh peraturan dan kepentingan penyelenggaraan pendidikan dapat dipertahankan selama masa retensi yang berlaku. Jika data tidak dapat dihapus, madrasah akan menjelaskan alasan dan, bila memungkinkan, membatasi akses atau melakukan anonimisasi.
              </p>
            </section>

            {/* Timeline */}
            <section>
              <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-2 flex items-center gap-2">
                <Clock className="w-4 h-4 text-blue-500 dark:text-blue-400" />
                Perkiraan penanganan
              </h2>
              <p>
                Permintaan akan ditinjau setelah identitas dan kewenangan pemohon terverifikasi. Waktu penyelesaian bergantung pada jenis data, kebutuhan koordinasi, serta kewajiban retensi yang berlaku.
              </p>
            </section>

            {/* Contact */}
            <section className="pt-4 border-t border-gray-100 dark:border-white/5">
              <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-2">Kontak pengelola data</h2>
              <p>
                Hubungi {SCHOOL_NAME} melalui{' '}
                <a
                  href={`mailto:${ADMIN_EMAIL}`}
                  className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 hover:underline font-medium"
                >
                  <Mail className="w-3.5 h-3.5" />
                  {ADMIN_EMAIL}
                </a>.
              </p>
            </section>
          </div>
        </div>

        {/* Back to privacy link */}
        <div className="mt-6 text-center">
          <Link
            to="/privacy"
            className="text-sm text-gray-500 dark:text-gray-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
          >
            ← Kembali ke Kebijakan Privasi
          </Link>
        </div>
      </main>
    </div>
  );
};
