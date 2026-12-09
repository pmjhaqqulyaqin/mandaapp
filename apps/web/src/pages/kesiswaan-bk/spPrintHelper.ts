export const SP_STATUS_META: Record<string, { label: string; badgeClass: string }> = {
  diusulkan_bk: {
    label: 'Menunggu Guru BK',
    badgeClass: 'bg-sky-100 text-sky-800 dark:bg-sky-900/30 dark:text-sky-300',
  },
  ditolak_bk: {
    label: 'Ditolak Guru BK',
    badgeClass: 'bg-rose-100 text-rose-800 dark:bg-rose-900/30 dark:text-rose-300',
  },
  menunggu_ttd: {
    label: 'Menunggu TTD Kamad',
    badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
  },
  terbit: {
    label: 'Terbit & Ditandatangani',
    badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300',
  },
  diterima_ortu: {
    label: 'Diterima Orang Tua',
    badgeClass: 'bg-teal-100 text-teal-800 dark:bg-teal-900/30 dark:text-teal-300',
  },
  selesai: {
    label: 'Selesai',
    badgeClass: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200',
  },
  draft: {
    label: 'Draft',
    badgeClass: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
  },
};

export function getSpStatusMeta(status?: string) {
  return SP_STATUS_META[status || ''] || {
    label: status || '-',
    badgeClass: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
  };
}

export function formatJenisSpLabel(jenisSp?: string) {
  if (jenisSp === 'Pemanggilan_Ortu' || jenisSp === 'Pemanggilan Orang Tua') {
    return 'Pemanggilan Orang Tua / Wali';
  }
  return jenisSp ? `Surat Peringatan (${jenisSp})` : 'Surat Peringatan';
}

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function printSpLetter(sp: any, signers?: any, previewOnly = false) {
  const win = window.open('', '_blank', 'width=850,height=950');
  if (!win) return;

  const kamadName = sp?.penandatanganName || signers?.kepalaMadrasah?.name || 'Kepala Madrasah';
  const kamadNip = signers?.kepalaMadrasah?.nip || '-';
  const isSigned = ['terbit', 'diterima_ortu', 'selesai'].includes(sp?.status);
  const perihal =
    sp?.jenisSp === 'Pemanggilan Orang Tua' || sp?.jenisSp === 'Pemanggilan_Ortu'
      ? 'Pemanggilan Orang Tua / Wali Siswa'
      : `Surat Peringatan (${sp?.jenisSp || 'SP'})`;
  const tanggalCetak = sp?.ditandatanganiAt
    ? new Date(sp.ditandatanganiAt).toLocaleDateString('id-ID', { dateStyle: 'long' })
    : sp?.tanggalTerbit
    ? new Date(`${sp.tanggalTerbit}T00:00:00`).toLocaleDateString('id-ID', { dateStyle: 'long' })
    : new Date().toLocaleDateString('id-ID', { dateStyle: 'long' });

  const hasSchedule = sp?.tanggalPemanggilan && sp.tanggalPemanggilan !== '-';

  win.document.write(`
    <html><head><title>${escapeHtml(perihal)} - ${escapeHtml(sp?.studentName || '')}</title>
    <style>
      body { font-family: "Times New Roman", serif; padding: 36px 48px; color: #111; line-height: 1.55; }
      .banner { background: #FEF3C7; color: #92400E; border: 1px solid #F59E0B; padding: 8px 14px; font-family: sans-serif; font-size: 11px; font-weight: bold; text-align: center; margin-bottom: 18px; border-radius: 6px; }
      .kop { text-align: center; border-bottom: 3px double #111; padding-bottom: 10px; margin-bottom: 22px; }
      .kop h2 { margin: 0; font-size: 16pt; text-transform: uppercase; }
      .kop p { margin: 2px 0; font-size: 10.5pt; }
      .meta { margin: 16px 0; font-size: 11.5pt; }
      .reason { padding: 10px 14px; background: #f8f8f8; border-left: 3px solid #047857; margin: 12px 0; }
      .ttd-wrap { margin-top: 44px; display: flex; justify-content: space-between; align-items: flex-end; gap: 24px; font-size: 11pt; }
      .ttd-left { font-size: 9.5pt; color: #444; max-width: 48%; }
      .ttd-right { width: 44%; text-align: left; font-size: 11.5pt; }
      .esign-box { margin: 8px 0; padding: 6px 10px; border: 1px dashed #059669; border-radius: 6px; background: #ECFDF5; font-family: sans-serif; font-size: 9.5px; color: #065F46; }
      @media print { .no-print { display: none; } }
    </style></head><body>
    ${!isSigned || previewOnly ? `<div class="banner">PRATINJAU DOKUMEN — BELUM DITANDATANGANI RESMI OLEH KEPALA MADRASAH</div>` : ''}
    <div class="kop">
      <p>KEMENTERIAN AGAMA REPUBLIK INDONESIA</p>
      <h2>MADRASAH ALIYAH NEGERI 2 LOMBOK TIMUR</h2>
      <p>Jalan TGKH. Zainuddin Abdul Majid No. 192 Pancor, Selong, Lombok Timur</p>
    </div>
    <div class="meta">
      <div><strong>Nomor</strong>: ${escapeHtml(sp?.nomorSurat || '-')}</div>
      <div><strong>Perihal</strong>: ${escapeHtml(perihal)}</div>
    </div>
    <p>Kepada Yth.<br/><strong>Bapak/Ibu Orang Tua / Wali dari ${escapeHtml(sp?.studentName || 'Peserta Didik')}</strong><br/>Kelas ${escapeHtml(sp?.className || '-')}</p>
    <p>Dengan hormat,<br/>Berdasarkan catatan pembinaan dan kedisiplinan peserta didik serta hasil verifikasi Unit Bimbingan dan Konseling (BK) madrasah pada Tahun Ajaran berjalan, kami sampaikan pemberitahuan resmi dengan dasar pertimbangan sebagai berikut:</p>
    <div class="reason">${escapeHtml(sp?.ringkasanAlasan || '-')}</div>
    ${hasSchedule ? `<p>Sehubungan dengan hal tersebut, kami mengharap kehadiran Bapak/Ibu untuk koordinasi pembinaan pada:<br/><strong>Jadwal:</strong> ${escapeHtml(sp.tanggalPemanggilan)}<br/><strong>Tempat:</strong> ${escapeHtml(sp.lokasiPertemuan || 'Ruang BK MAN 2 Lombok Timur')}</p>` : ''}
    <p>Demikian surat resmi ini disampaikan demi kebaikan dan perkembangan pendidikan ananda. Atas perhatian dan kerja sama Bapak/Ibu kami ucapkan terima kasih.</p>
    <div class="ttd-wrap">
      <div class="ttd-left">
        ${sp?.penerbitBkName ? `<div>Verifikator Unit BK: <strong>${escapeHtml(sp.penerbitBkName)}</strong></div>` : ''}
        ${sp?.verifyToken ? `<div>Kode Verifikasi: <span style="font-family:monospace;font-weight:bold;">${escapeHtml(sp.verifyToken)}</span></div>` : ''}
      </div>
      <div class="ttd-right">
        Pancor, ${escapeHtml(tanggalCetak)}<br/>
        Kepala Madrasah,<br/>
        ${isSigned
          ? `<div class="esign-box">Ditandatangani secara elektronik via MandaApp oleh <strong>${escapeHtml(kamadName)}</strong><br/>Token: ${escapeHtml(sp?.verifyToken || '-')}</div>`
          : `<br/><br/><br/>`}
        <strong>${escapeHtml(kamadName)}</strong><br/>
        NIP. ${escapeHtml(kamadNip)}
      </div>
    </div>
    ${!previewOnly ? `<script>window.onload = () => window.print();</script>` : ''}
    </body></html>
  `);
  win.document.close();
}
