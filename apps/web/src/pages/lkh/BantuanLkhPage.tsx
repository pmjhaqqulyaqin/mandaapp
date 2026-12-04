import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  ChevronDown,
  FileSpreadsheet,
  HelpCircle,
  Search,
  Sparkles,
  WifiOff,
} from 'lucide-react';

interface FaqItem {
  id: string;
  category: string;
  question: string;
  answer: string;
}

const FAQ_LIST: FaqItem[] = [
  {
    id: 'faq-1',
    category: 'Generator LKH',
    question: 'Bagaimana cara menyusun LKH harian dalam 1 menit?',
    answer:
      'Buka menu Generator LKH, pastikan tanggal sudah sesuai, lalu pada Tahap 2 cukup klik "+ Tambah" pada Agenda, Jadwal Mengajar/Kerja, Jurnal KBM, Tugas Tambahan, atau Template yang relevan. Uraian terisi otomatis dan dapat langsung Anda rapikan sebelum klik Simpan Laporan.',
  },
  {
    id: 'faq-2',
    category: 'Sumber Data Otomatis',
    question: 'Mengapa Jadwal Mengajar KBM atau Tugas Tambahan saya belum muncul?',
    answer:
      'Pastikan akun MandaApp Anda sudah tertaut dengan NIP GTK pada menu Profil (pojok kanan atas). Untuk Tendik/Staf Tata Usaha, Anda dapat menambahkan Jadwal Kerja Rutin/Piket di menu Tugas -> tab Jadwal Kerja agar muncul otomatis setiap minggu.',
  },
  {
    id: 'faq-3',
    category: 'Duplikasi',
    question: 'Apakah mengambil sumber agenda atau jadwal yang sama berkali-kali membuat LKH ganda?',
    answer:
      'Tidak. Sistem menandai sumber yang sudah masuk ke tanggal terpilih dengan badge "Sudah Masuk LKH" sehingga tidak terjadi duplikasi aktivitas dari sumber yang sama secara tidak sengaja.',
  },
  {
    id: 'faq-4',
    category: 'Offline & PWA',
    question: 'Apakah LKH Generator tetap bisa dipakai saat sinyal internet mati?',
    answer:
      'Ya! Anda tetap dapat mencatat aktivitas manual, menyusun draf LKH, mengubah agenda pribadi, maupun memakai template saat offline. Data disimpan aman di penyimpanan lokal browser (IndexedDB) khusus untuk akun Anda, dan akan tersinkron otomatis ketika perangkat kembali online.',
  },
  {
    id: 'faq-5',
    category: 'Offline & PWA',
    question: 'Bagaimana jika saya mengedit LKH yang sama dari HP dan Laptop saat offline?',
    answer:
      'Jika versi di server berubah ketika perangkat Anda offline, sistem akan mendeteksi konflik saat sinkronisasi dan memunculkan dialog pemilihan: simpan versi Lokal (HP/Laptop ini), ambil versi Server, atau simpan keduanya sebagai entri terpisah.',
  },
  {
    id: 'faq-6',
    category: 'Laporan & Ekspor',
    question: 'Format dokumen apa saja yang tersedia untuk dikumpulkan akhir bulan?',
    answer:
      'Menu Ekspor menyediakan pratinjau ukuran kertas A4 lengkap dengan identitas pegawai dan tanda tangan digital yang dapat langsung dicetak ke PDF (Cetak PDF), diunduh sebagai Microsoft Word (.doc), atau Microsoft Excel (.xlsx).',
  },
  {
    id: 'faq-7',
    category: 'Profil & TTD',
    question: 'Bagaimana cara menambahkan tanda tangan digital di dokumen LKH?',
    answer:
      'Buka menu Pengaturan -> bagian Manajemen Tanda Tangan Digital. Anda dapat menggambar tanda tangan langsung menggunakan mouse/layar sentuh atau mengunggah gambar tanda tangan berformat PNG transparan.',
  },
];

export const BantuanLkhPage: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [openId, setOpenId] = useState<string>('faq-1');

  const filteredFaq = useMemo(() => {
    if (!searchQuery.trim()) return FAQ_LIST;
    const q = searchQuery.toLowerCase();
    return FAQ_LIST.filter(
      (f) =>
        f.question.toLowerCase().includes(q) ||
        f.answer.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111916] p-4 shadow-sm space-y-3">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <HelpCircle size={19} className="text-teal-600" />
            Bantuan & Panduan Modul LKH Generator
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Panduan ringkas penggunaan LKH Generator MandaApp bagi Guru, Wali Kelas, Tendik, dan Pimpinan MAN 2 Lombok Timur.
          </p>
        </div>

        <div className="relative max-w-md">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari topik panduan atau FAQ..."
            className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
          />
        </div>
      </div>

      {/* 3 Quick Highlight Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20 p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-extrabold text-xs">
            <Sparkles size={16} /> 5 Tahap Cepat Harian
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Pilih Tanggal → Ambil Sumber Otomatis → Susun & Urutkan → Preview → Simpan atau Simpan & Lanjut.
          </p>
          <Link to="/dashboard/lkh-generator/buat" className="inline-block text-xs font-extrabold text-emerald-700 dark:text-emerald-300 hover:underline pt-1">
            Buka Generator LKH →
          </Link>
        </div>

        <div className="rounded-2xl border border-blue-200/80 dark:border-blue-900/50 bg-blue-50/40 dark:bg-blue-950/20 p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-blue-700 dark:text-blue-300 font-extrabold text-xs">
            <FileSpreadsheet size={16} /> Cetak & Ekspor Resmi
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Format LKH bulanan otomatis menggabungkan tanggal aktif, atasan penandatangan, dan TTD digital ke PDF/Word/Excel.
          </p>
          <Link to="/dashboard/lkh-generator/laporan" className="inline-block text-xs font-extrabold text-blue-700 dark:text-blue-300 hover:underline pt-1">
            Lihat Menu Ekspor →
          </Link>
        </div>

        <div className="rounded-2xl border border-amber-200/80 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/20 p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300 font-extrabold text-xs">
            <WifiOff size={16} /> Aman Dipakai Offline
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Jangan takut kehilangan ketikan saat jaringan madrasah lemah; draf & catatan tetap tersimpan di perangkat Anda.
          </p>
        </div>
      </div>

      {/* FAQ Accordion */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111916] divide-y divide-slate-100 dark:divide-slate-800 shadow-sm">
        <div className="px-4 py-3 flex items-center gap-2">
          <BookOpen size={16} className="text-emerald-600" />
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Pertanyaan Yang Sering Diajukan (FAQ)</h3>
        </div>
        {filteredFaq.length === 0 ? (
          <p className="p-6 text-xs text-slate-500 text-center">Tidak ada FAQ yang cocok dengan kata kunci pencarian.</p>
        ) : (
          filteredFaq.map((faq) => {
            const isOpen = openId === faq.id;
            return (
              <div key={faq.id} className="p-4">
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? '' : faq.id)}
                  className="w-full flex items-center justify-between gap-3 text-left"
                >
                  <div className="space-y-0.5">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                      {faq.category}
                    </span>
                    <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">{faq.question}</p>
                  </div>
                  <ChevronDown
                    size={16}
                    className={`shrink-0 text-slate-400 transition-transform ${isOpen ? 'rotate-180 text-emerald-600' : ''}`}
                  />
                </button>
                {isOpen && (
                  <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-900/50 rounded-xl p-3">
                    {faq.answer}
                  </p>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
