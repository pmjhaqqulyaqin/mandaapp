import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Shield, ArrowLeft, Mail } from 'lucide-react';

const SCHOOL_NAME = 'MAN 2 Lombok Timur';
const APP_NAME = 'MANDALOTIM App';
const ADMIN_EMAIL = 'man2lotim@gmail.com';
const LAST_UPDATED = '1 Desember 2026';

export const PrivacyPolicyPage = () => {
  const navigate = useNavigate();
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-emerald-50/30 dark:from-[#0a0a0a] dark:to-emerald-950/10">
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
            <Shield className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <h1 className="text-lg font-semibold text-gray-900 dark:text-white">Kebijakan Privasi</h1>
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="bg-white dark:bg-white/5 rounded-2xl border border-gray-200/80 dark:border-white/10 shadow-sm overflow-hidden">
          <div className="px-6 sm:px-8 py-6 border-b border-gray-100 dark:border-white/5">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Dokumen ini menjelaskan data yang diproses oleh {APP_NAME}, alasan pemrosesan, cara data dilindungi, serta pilihan yang tersedia bagi pengguna.
            </p>
            <p className="text-xs text-gray-400 dark:text-gray-500 mt-2">
              Terakhir diperbarui: {LAST_UPDATED}
            </p>
          </div>

          <div className="px-6 sm:px-8 py-6 space-y-8 text-[15px] leading-relaxed text-gray-700 dark:text-gray-300">
            {/* Section 1 */}
            <section>
              <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-2">1. Pengelola aplikasi</h2>
              <p>
                {APP_NAME} adalah sistem informasi layanan madrasah yang dikelola oleh {SCHOOL_NAME}. Aplikasi digunakan untuk mendukung kegiatan administrasi, akademik, kesiswaan, kehadiran, komunikasi dengan orang tua/wali, pengelolaan dokumen, dan layanan internal madrasah.
              </p>
            </section>

            {/* Section 2 */}
            <section>
              <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-2">2. Data yang diproses</h2>
              <p className="mb-2">Jenis data bergantung pada peran dan fitur yang digunakan, dan dapat meliputi:</p>
              <ul className="list-disc list-inside space-y-1 text-gray-600 dark:text-gray-400 ml-1">
                <li>identitas pengguna, pegawai, siswa, dan orang tua/wali;</li>
                <li>alamat email, nomor telepon/WhatsApp, serta informasi akun dan peran;</li>
                <li>data akademik, kelas, jadwal, nilai, kehadiran, kegiatan, dan kedisiplinan;</li>
                <li>foto, tanda tangan, dokumen PDF/Office, serta berkas yang dipilih pengguna;</li>
                <li>informasi komunikasi, saran, pengumuman, dan respons orang tua/wali;</li>
                <li>informasi administrasi keuangan madrasah dan bukti yang dikirim pengguna;</li>
                <li>informasi teknis seperti alamat IP, jenis perangkat/browser, catatan aktivitas, token notifikasi, dan status jaringan;</li>
                <li>kamera atau lokasi perangkat hanya ketika pengguna secara sadar menjalankan fitur yang membutuhkannya dan memberikan izin sistem.</li>
              </ul>
            </section>

            {/* Section 3 */}
            <section>
              <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-2">3. Tujuan penggunaan data</h2>
              <p>
                Data digunakan untuk menyediakan layanan madrasah, autentikasi dan pengaturan hak akses, pencatatan kegiatan akademik/administratif, komunikasi resmi, pembuatan laporan dan dokumen, pengiriman notifikasi, keamanan sistem, audit, pencegahan penyalahgunaan, serta pemenuhan kewajiban penyelenggaraan pendidikan.
              </p>
            </section>

            {/* Section 4 */}
            <section>
              <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-2">4. Dasar dan batas pemrosesan</h2>
              <p>
                Akun umumnya disediakan atau diaktifkan oleh madrasah sesuai hubungan pengguna dengan {SCHOOL_NAME}. Pengguna hanya boleh mengakses data sesuai tugas, peran, dan kewenangannya. Aplikasi tidak menjual data pribadi dan tidak menggunakan data pengguna untuk periklanan bertarget.
              </p>
            </section>

            {/* Section 5 */}
            <section>
              <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-2">5. Penyimpanan dan pihak penyedia layanan</h2>
              <p>
                Data dapat diproses pada infrastruktur yang digunakan {SCHOOL_NAME}, termasuk layanan hosting, basis data, penyimpanan berkas, pengiriman notifikasi, dan layanan komunikasi. Penyedia tersebut digunakan sebatas untuk menjalankan fungsi aplikasi dan tunduk pada pengaturan keamanan serta ketentuan layanan masing-masing.
              </p>
            </section>

            {/* Section 6 */}
            <section>
              <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-2">6. Keamanan data</h2>
              <p>
                Koneksi produksi menggunakan HTTPS. Akses dibatasi melalui autentikasi, sesi, peran, dan izin fitur. Kami menerapkan pencatatan aktivitas serta pembatasan akses sesuai kebutuhan. Walaupun perlindungan yang wajar diterapkan, tidak ada sistem elektronik yang dapat menjamin keamanan mutlak.
              </p>
            </section>

            {/* Section 7 */}
            <section>
              <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-2">7. Retensi dan penghapusan</h2>
              <p>
                Data disimpan selama diperlukan untuk layanan pendidikan, administrasi, audit, dan kewajiban hukum/kelembagaan. Sebagian data akademik atau arsip resmi mungkin perlu dipertahankan meskipun akun dinonaktifkan. Untuk meminta peninjauan, koreksi, atau penghapusan data yang memenuhi syarat, gunakan halaman{' '}
                <Link to="/data-deletion" className="text-emerald-600 dark:text-emerald-400 hover:underline font-medium">
                  Permintaan Penghapusan Data
                </Link>.
              </p>
            </section>

            {/* Section 8 */}
            <section>
              <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-2">8. Notifikasi dan izin perangkat</h2>
              <p>
                Pengguna dapat menolak atau menonaktifkan notifikasi, kamera, dan izin perangkat melalui pengaturan Android. Penolakan izin hanya memengaruhi fitur yang memerlukan izin tersebut. Token notifikasi dapat dihapus ketika pengguna keluar atau meminta penghentian notifikasi.
              </p>
            </section>

            {/* Section 9 */}
            <section>
              <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-2">9. Pengguna usia sekolah</h2>
              <p>
                Aplikasi dapat memproses data siswa sebagai bagian dari penyelenggaraan layanan pendidikan. Akses siswa/orang tua dibatasi pada portal dan informasi yang relevan. Orang tua/wali dapat menghubungi madrasah untuk pertanyaan atau permintaan mengenai data siswa yang berada dalam tanggung jawabnya.
              </p>
            </section>

            {/* Section 10 */}
            <section>
              <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-2">10. Perubahan kebijakan</h2>
              <p>
                Kebijakan ini dapat diperbarui untuk menyesuaikan fitur, praktik keamanan, atau ketentuan yang berlaku. Tanggal pembaruan terbaru dicantumkan di bagian atas halaman.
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
      </main>
    </div>
  );
};
