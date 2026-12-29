import { DerajatCode, MockDraftType, MockupDraftState, ParafLogItem } from './types';

export interface DraftTypeMeta {
  code: MockDraftType;
  label: string;
  categoryLabel: string;
  formalTitle: string;
  usesExternalHeader: boolean;
  usesDerajatStamp: boolean;
  tujuanLabel: string;
  dasarLabel?: string;
  petugasLabel?: string;
  isiLabel: string;
}

export const DRAFT_TYPE_LIST: DraftTypeMeta[] = [
  {
    code: 'SD',
    label: 'Surat Dinas (Eksternal)',
    categoryLabel: 'Korespondensi Eksternal',
    formalTitle: 'SURAT DINAS',
    usesExternalHeader: true,
    usesDerajatStamp: true,
    tujuanLabel: 'Tujuan Surat (Yth.)',
    isiLabel: 'Batang Tubuh Surat (Arial 12pt)',
  },
  {
    code: 'ND',
    label: 'Nota Dinas (Internal)',
    categoryLabel: 'Korespondensi Internal',
    formalTitle: 'NOTA DINAS',
    usesExternalHeader: false,
    usesDerajatStamp: true,
    tujuanLabel: 'Yth. (Penerima Internal)',
    isiLabel: 'Uraian Nota Dinas (Arial 12pt)',
  },
  {
    code: 'ST',
    label: 'Surat Tugas / Perintah',
    categoryLabel: 'Arahan — Penugasan',
    formalTitle: 'SURAT TUGAS',
    usesExternalHeader: false,
    usesDerajatStamp: false,
    tujuanLabel: 'Unit / Lokasi Tujuan Tugas',
    dasarLabel: 'Menimbang & Dasar Penugasan',
    petugasLabel: 'Daftar Pegawai yang Ditugaskan (1 baris per orang)',
    isiLabel: 'Maksud / Keperluan Penugasan (Untuk)',
  },
  {
    code: 'SKet',
    label: 'Surat Keterangan (SKet)',
    categoryLabel: 'Naskah Khusus',
    formalTitle: 'SURAT KETERANGAN',
    usesExternalHeader: false,
    usesDerajatStamp: false,
    tujuanLabel: 'Peruntukan Keterangan',
    petugasLabel: 'Identitas Pihak yang Diterangkan (1 baris per field)',
    isiLabel: 'Isi Keterangan Resmi',
  },
  {
    code: 'BA',
    label: 'Berita Acara (BA)',
    categoryLabel: 'Naskah Khusus',
    formalTitle: 'BERITA ACARA',
    usesExternalHeader: false,
    usesDerajatStamp: false,
    tujuanLabel: 'Pihak Kesatu (Instansi/Pejabat)',
    petugasLabel: 'Pihak Kedua / Para Saksi (1 baris per item)',
    dasarLabel: 'Pembuka Hari, Tanggal & Tempat Pelaksanaan',
    isiLabel: 'Poin Kesepakatan / Hasil Kegiatan',
  },
  {
    code: 'SE',
    label: 'Surat Edaran (SE)',
    categoryLabel: 'Arahan — Pengaturan',
    formalTitle: 'SURAT EDARAN',
    usesExternalHeader: false,
    usesDerajatStamp: false,
    tujuanLabel: 'Sasaran Edaran (Yth.)',
    dasarLabel: 'Ketentuan Dasar Edaran',
    isiLabel: 'Sistematika & Isi Edaran',
  },
  {
    code: 'SPTJM',
    label: 'SPTJM / Pernyataan Mutlak',
    categoryLabel: 'Naskah Lainnya',
    formalTitle: 'SURAT PERNYATAAN TANGGUNG JAWAB MUTLAK',
    usesExternalHeader: false,
    usesDerajatStamp: false,
    tujuanLabel: 'Unit / Program Terkait',
    petugasLabel: 'Rincian Data / Anggaran / Dokumen Pertanggungjawaban',
    isiLabel: 'Pernyataan Tanggung Jawab Mutlak',
  },
];

export const DRAFT_TYPE_META_MAP: Record<MockDraftType, DraftTypeMeta> = DRAFT_TYPE_LIST.reduce(
  (acc, item) => {
    acc[item.code] = item;
    return acc;
  },
  {} as Record<MockDraftType, DraftTypeMeta>
);

export function inferDraftTypeFromSurat(surat?: any | null): MockDraftType {
  const code = String(
    surat?.jenis_surats?.kodeNaskah || surat?.jenis_surats?.kodeJenis || ''
  )
    .trim()
    .toUpperCase();

  if (code === 'ND') return 'ND';
  if (code === 'ST') return 'ST';
  if (code === 'SKET') return 'SKet';
  if (code === 'BA') return 'BA';
  if (code === 'SE') return 'SE';
  if (code === 'SPTJM' || code === 'SPER') return 'SPTJM';
  return 'SD';
}

export function buildDefaultSampleNomor(draftType: MockDraftType, kodeSatker = 'MA.18.07', derajat: DerajatCode = 'B'): string {
  const satker = kodeSatker.trim() || 'MA.18.07';
  const now = new Date();
  const bulan = String(now.getMonth() + 1).padStart(2, '0');
  const tahun = String(now.getFullYear());

  switch (draftType) {
    case 'ND':
      return `19/${satker}/OT.01/${bulan}/${tahun}`;
    case 'ST':
      return `18/${satker}/KP.01/${bulan}/${tahun}`;
    case 'SKet':
      return `20/${satker}/KS.00/SKet/${bulan}/${tahun}`;
    case 'BA':
      return `21/${satker}/OT.01/BA/${bulan}/${tahun}`;
    case 'SE':
      return `22/${satker}/OT.01/SE/${bulan}/${tahun}`;
    case 'SPTJM':
      return `23/${satker}/KU.00/SPTJM/${bulan}/${tahun}`;
    case 'SD':
    default:
      return `${derajat}/17/${satker}/HM.01/${bulan}/${tahun}`;
  }
}

export function getPresetContentForType(
  draftType: MockDraftType,
  perihalInput?: string,
  tujuanInput?: string
): Pick<MockupDraftState, 'perihal' | 'tujuan' | 'dariNota' | 'dasarNaskah' | 'petugasList' | 'isiDraft' | 'tembusanList'> {
  const perihalBase = perihalInput?.trim();
  const tujuanBase = tujuanInput?.trim();

  switch (draftType) {
    case 'ND':
      return {
        perihal: perihalBase || 'Usulan Penjadwalan Rapat Koordinasi Evaluasi KBM',
        tujuan: tujuanBase || 'Seluruh Wakil Kepala Madrasah MAN 2 Lombok Timur',
        dariNota: 'Kepala Urusan Tata Usaha',
        dasarNaskah: '',
        petugasList: '',
        isiDraft:
          'Sehubungan dengan persiapan pelaksanaan asesmen dan evaluasi pembelajaran semester berjalan, dimohon kehadiran Bapak/Ibu dalam rapat koordinasi internal guna menyelaraskan agenda akademik dan administrasi madrasah.\n\nAtas perhatian dan kerja sama Bapak/Ibu disampaikan terima kasih.',
        tembusanList: 'Kepala MAN 2 Lombok Timur',
      };
    case 'ST':
      return {
        perihal: perihalBase || 'Mengikuti Bimbingan Teknis Tata Naskah Dinas PMA 12/2026',
        tujuan: tujuanBase || 'Aula Kantor Kementerian Agama Kabupaten Lombok Timur',
        dariNota: '',
        dasarNaskah:
          'Surat Undangan Kepala Kantor Kementerian Agama Kabupaten Lombok Timur perihal Bimbingan Teknis Tata Naskah Dinas dan Kearsipan Elektronik.',
        petugasList:
          'Ahmad Fauzi | NIP. 198805122015031002 | Guru Madya / Wakamad Kurikulum\nSiti Aminah | NIP. 199103202019032011 | Pengelola Administrasi Persuratan',
        isiDraft:
          'Mengikuti kegiatan Bimbingan Teknis Implementasi Tata Naskah Dinas sesuai PMA Nomor 12 Tahun 2026 dan melaporkan hasilnya kepada Kepala Madrasah paling lambat 3 (tiga) hari setelah pelaksanaan tugas.',
        tembusanList: 'Kepala Kantor Kementerian Agama Kabupaten Lombok Timur\nArsip Tata Usaha',
      };
    case 'SKet':
      return {
        perihal: perihalBase || 'Keterangan Aktif Peserta Didik / Pegawai Madrasah',
        tujuan: tujuanBase || 'Instansi / Pihak Penerima Terkait',
        dariNota: '',
        dasarNaskah: '',
        petugasList:
          'Nama Lengkap: Muhammad Zaki Pratama\nNIS / NISN: 240118 / 0087654321\nKelas / Status: XII Fase F-1 — Siswa Aktif TA 2026/2027',
        isiDraft:
          'Adalah benar tercatat aktif pada Madrasah Aliyah Negeri 2 Lombok Timur sampai dengan surat keterangan ini diterbitkan dan berkelakuan baik.\n\nDemikian surat keterangan ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya.',
        tembusanList: '',
      };
    case 'BA':
      return {
        perihal: perihalBase || 'Serah Terima Arsip Persuratan & Inventaris Digital Madrasah',
        tujuan: tujuanBase || 'Kepala Urusan Tata Usaha MAN 2 Lombok Timur (Pihak Kesatu)',
        dariNota: '',
        dasarNaskah: 'Pada hari ini Selasa tanggal dua puluh sembilan bulan Desember tahun dua ribu dua puluh enam, bertempat di MAN 2 Lombok Timur, kami yang bertanda tangan di bawah ini:',
        petugasList: 'Koordinator Pengelola Arsip & Operator EMIS/E-Office (Pihak Kedua)',
        isiDraft:
          'Pihak Kesatu telah menyerahkan kepada Pihak Kedua seluruh buku register penomoran surat keluar, arsip surat masuk digital, dan perangkat pengelola persuratan dalam keadaan baik dan lengkap.\n\nDemikian Berita Acara ini dibuat dengan sesungguhnya untuk dipergunakan sebagaimana mestinya.',
        tembusanList: 'Kepala MAN 2 Lombok Timur',
      };
    case 'SE':
      return {
        perihal: perihalBase || 'Tertib Tata Naskah Dinas & Penggunaan Sistem E-Office Sesuai PMA Nomor 12 Tahun 2026',
        tujuan: tujuanBase || 'Seluruh Pendidik, Tenaga Kependidikan, dan Unit Kerja di Lingkungan MAN 2 Lombok Timur',
        dariNota: '',
        dasarNaskah: 'Peraturan Menteri Agama RI Nomor 12 Tahun 2026 tentang Tata Naskah Dinas pada Kementerian Agama.',
        petugasList: '',
        isiDraft:
          '1. Umum\nDalam rangka tertib administrasi persuratan dinas pada lingkungan madrasah, seluruh pengajuan penomoran dan disposisi surat dilaksanakan secara terintegrasi melalui sistem E-Office.\n\n2. Maksud dan Tujuan\nMenyeragamkan format kop dinas 1 logo Kementerian Agama, klasifikasi keamanan surat (SR/R/T/B), dan kode klasifikasi arsip (KKA).\n\n3. Ruang Lingkup\nBerlaku bagi seluruh pimpinan, wali kelas, pembina, dan staf tata usaha di MAN 2 Lombok Timur.',
        tembusanList: 'Kepala Kantor Kementerian Agama Kabupaten Lombok Timur',
      };
    case 'SPTJM':
      return {
        perihal: perihalBase || 'Pertanggungjawaban Keabsahan Data Administrasi dan Penomoran Naskah',
        tujuan: tujuanBase || 'Pengelola Tata Usaha & Kearsipan MAN 2 Lombok Timur',
        dariNota: '',
        dasarNaskah: '',
        petugasList: 'Program: Penyelenggaraan Layanan Tata Naskah & Pelaporan Madrasah Tahun 2026',
        isiDraft:
          'Menyatakan bertanggung jawab secara penuh atas kebenaran dan keabsahan seluruh dokumen pendukung yang dilampirkan. Apabila di kemudian hari ditemukan ketidaksesuaian data, saya bersedia mempertanggungjawabkan sesuai ketentuan peraturan perundang-undangan yang berlaku.',
        tembusanList: '',
      };
    case 'SD':
    default:
      return {
        perihal: perihalBase || 'Permohonan Koordinasi Program Pembelajaran Madrasah',
        tujuan: tujuanBase || 'Kepala Kantor Kementerian Agama Kabupaten Lombok Timur\ndi Selong',
        dariNota: '',
        dasarNaskah: '',
        petugasList: '',
        isiDraft:
          'Dengan hormat,\n\nSehubungan dengan permohonan koordinasi program pembelajaran madrasah, dengan ini kami sampaikan permohonan dukungan serta fasilitasi pelaksanaan kegiatan di lingkungan Madrasah Aliyah Negeri 2 Lombok Timur sesuai ketentuan tata naskah dinas yang berlaku.\n\nDemikian disampaikan, atas perhatian dan kerja sama Bapak/Ibu kami ucapkan terima kasih.',
        tembusanList: 'Kepala Kantor Wilayah Kementerian Agama Provinsi NTB',
      };
  }
}

export function buildInitialParafLogs(surat?: any | null, settings?: any | null): ParafLogItem[] {
  const existing = Array.isArray(surat?.parafLogsJson) ? surat.parafLogsJson : [];
  if (existing.length > 0) {
    return existing.map((item: any, idx: number) => ({
      id: item.id || `paraf-existing-${idx}`,
      jabatan: String(item.jabatan || `Pemeriksa ${idx + 1}`),
      nama: String(item.nama || 'Pejabat Terkait'),
      status: item.status === 'disetujui' || item.status === 'revisi' ? item.status : 'menunggu',
      timestamp: item.timestamp ? String(item.timestamp) : undefined,
      catatan: item.catatan ? String(item.catatan) : undefined,
    }));
  }

  const nowIso = new Date().toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const namaKonseptor = surat?.pengambil?.name || 'Staf Konseptor TU';
  const namaKaurTu = settings?.namaKaurTuTanpaGelar || 'Kepala Urusan Tata Usaha';
  const namaKamad = settings?.namaKamadTanpaGelar || 'Kepala Madrasah';

  return [
    {
      id: 'step-konseptor',
      jabatan: 'Konseptor / Pengambil Nomor',
      nama: namaKonseptor,
      status: 'disetujui',
      timestamp: nowIso,
      catatan: 'Draf awal disiapkan sesuai pola PMA 12/2026',
    },
    {
      id: 'step-wakamad',
      jabatan: 'Wakamad Bidang Terkait (Paraf Koordinasi)',
      nama: 'Wakil Kepala Madrasah',
      status: 'disetujui',
      timestamp: nowIso,
    },
    {
      id: 'step-kaurtu',
      jabatan: 'Ka. Ur Tata Usaha (Verifikator Naskah)',
      nama: namaKaurTu,
      status: 'disetujui',
      timestamp: nowIso,
    },
    {
      id: 'step-kamad',
      jabatan: 'Kepala Madrasah (Persetujuan Akhir / TTE)',
      nama: namaKamad,
      status: 'menunggu',
    },
  ];
}

export async function computeMockSha256Hex(rawText: string): Promise<string> {
  try {
    if (typeof window !== 'undefined' && window.crypto?.subtle) {
      const encoded = new TextEncoder().encode(rawText);
      const hashBuffer = await window.crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(hashBuffer))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback deterministic non-cryptographic digest when subtle crypto unavailable
  }

  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < rawText.length; i++) {
    const ch = rawText.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  const partA = (h1 >>> 0).toString(16).padStart(8, '0');
  const partB = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${partA}${partB}sim0000pma122026`.padEnd(64, '0').slice(0, 64);
}
