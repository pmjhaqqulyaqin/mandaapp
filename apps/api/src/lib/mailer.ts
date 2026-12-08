import nodemailer from 'nodemailer';

export const sendServiceEmail = async (
  to: string, 
  ticketId: string, 
  status: string, 
  adminReply: string | undefined, 
  applicantName: string,
  serviceType: string
) => {
  // To use this, the user must set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS in .env
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.warn(`[MAILER] SMTP_USER or SMTP_PASS not set in .env! Skipping email to ${to} for ticket ${ticketId}`);
    return;
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '465'),
    secure: process.env.SMTP_PORT === '465', 
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });

  const getStatusText = () => {
    switch (status) {
      case 'completed': return 'Selesai / Disetujui';
      case 'rejected': return 'Ditolak / Divalidasi Ulang';
      case 'processing': return 'Sedang Diproses';
      default: return 'Menunggu Antrean';
    }
  };

  const statusColor = status === 'completed' ? '#10b981' : status === 'rejected' ? '#ef4444' : '#3b82f6';

  const htmlContent = `
    <div style="font-family: Arial, sans-serif; max-w: 600px; margin: 0 auto; color: #333;">
      <h2 style="color: #1a73e8; border-bottom: 2px solid #f0f0f0; padding-bottom: 10px;">MAN 2 LOTIM - Update Layanan Anda</h2>
      <p>Halo <strong>${applicantName}</strong>,</p>
      <p>Berikut adalah pembaruan status untuk permohonan <strong>${serviceType}</strong> Anda:</p>
      
      <div style="background-color: #f8fafc; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 5px solid ${statusColor};">
        <p style="margin: 0 0 10px 0;"><strong>Nomor Resi:</strong> ${ticketId}</p>
        <p style="margin: 0 0 10px 0;"><strong>Status Terkini:</strong> <span style="color: ${statusColor}; font-weight: bold;">${getStatusText()}</span></p>
        ${adminReply ? `<p style="margin: 15px 0 0 0; padding-top: 15px; border-top: 1px dashed #cbd5e1;"><strong>Catatan dari Admin:</strong><br/><span style="display:inline-block; margin-top:5px; white-space: pre-wrap;">${adminReply}</span></p>` : ''}
      </div>

      <p style="font-size: 13px; color: #64748b;">
        Anda dapat melacak status terkini secara langsung melalui portal Pelayanan Terpadu di website sekolah kami.
      </p>
      <p style="font-size: 12px; color: #94a3b8; margin-top: 30px; border-top: 1px solid #f0f0f0; padding-top: 20px; text-align: center;">
        Ini adalah pesan otomatis dari sistem E-PTSP MAN 2 LOMBOK TIMUR.<br/>Harap tidak merespons email ini.
      </p>
    </div>
  `;

  try {
    const info = await transporter.sendMail({
      from: `"Pusat Layanan MAN 2 LOTIM" <${process.env.SMTP_USER}>`,
      to,
      subject: `Update Permohonan [${ticketId}] - ${getStatusText()}`,
      html: htmlContent
    });
    console.log(`[MAILER] Notification sent for ticket ${ticketId}: ${info.messageId}`);
  } catch (err: any) {
    console.error(`[MAILER] Failed to send email for ticket ${ticketId}:`, err);
  }
};

export const sendSurveyEmail = async (
  to: string, 
  applicantName: string,
) => {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.warn(`[MAILER] SMTP_USER or SMTP_PASS not set in .env! Skipping survey email to ${to}`);
    return;
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '465'),
    secure: process.env.SMTP_PORT === '465', 
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });

  const htmlContent = `
    <div style="font-family: Arial, sans-serif; max-w: 600px; margin: 0 auto; color: #333;">
      <h2 style="color: #10b981; border-bottom: 2px solid #f0f0f0; padding-bottom: 10px;">Terima Kasih, ${applicantName}!</h2>
      <p style="font-size: 15px; line-height: 1.6; color: #334155;">
        Terima kasih banyak telah meluangkan waktu berharga Anda untuk berpartisipasi memberikan rating pelayanan pada aplikasi SALAM MANDA.
      </p>
      <p style="font-size: 15px; line-height: 1.6; color: #334155;">
        Kami menyampaikan apresiasi setinggi-tingginya atas setiap penilaian dan masukan yang Anda berikan. Umpan balik dari Anda adalah fondasi utama bagi kami untuk terus mengevaluasi dan meningkatkan standar kualitas layanan Satu Pintu di MAN 2 Lombok Timur.
      </p>
      <p style="font-size: 15px; line-height: 1.6; color: #334155; font-weight: bold;">
        Kami berkomitmen untuk selalu menghadirkan pelayanan yang lebih cepat, mudah, dan prima ke depannya.
      </p>
      <p style="font-size: 12px; color: #94a3b8; margin-top: 30px; border-top: 1px solid #f0f0f0; padding-top: 20px; text-align: center;">
        Ini adalah pesan otomatis dari sistem E-PTSP MAN 2 LOMBOK TIMUR.<br/>Harap tidak merespons email ini.
      </p>
    </div>
  `;

  try {
    const info = await transporter.sendMail({
      from: `"Pusat Layanan MAN 2 LOTIM" <${process.env.SMTP_USER}>`,
      to,
      subject: `Terima Kasih Atas Partisipasi Anda di SALAM MANDA`,
      html: htmlContent
    });
    console.log(`[MAILER] Survey thank you email sent to: ${to}`);
  } catch (err: any) {
    console.error(`[MAILER] Failed to send survey email to ${to}:`, err);
  }
};

export const sendPMBAdminNotificationEmail = async (
  pendaftar: {
    namaLengkap: string;
    tempatLahir: string;
    tanggalLahir: string;
    noPendaftaran: string;
    jenisKelamin: string;
    asalSekolah: string;
    jalurNama: string;
  },
  adminEmail: string
) => {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.warn(`[MAILER] SMTP_USER or SMTP_PASS not set in .env! Skipping PMB Admin notification email.`);
    return;
  }

  // Support comma-separated emails for multiple recipients
  const to = adminEmail.split(',').map(e => e.trim()).filter(Boolean).join(', ');

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '465'),
    secure: process.env.SMTP_PORT === '465', 
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });

  function formatDateIndonesia(dateString: string) {
    if (!dateString) return '';
    try {
      const date = new Date(dateString);
      return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      }).format(date);
    } catch {
      return dateString;
    }
  }

  const ttl = `${pendaftar.tempatLahir}, ${formatDateIndonesia(pendaftar.tanggalLahir)}`;
  const jk = pendaftar.jenisKelamin?.toLowerCase() === 'perempuan' ? 'Perempuan' : 'Laki-Laki';

  const htmlContent = `
    <div style="font-family: Arial, sans-serif; max-w: 600px; margin: 0 auto; color: #333;">
      <h2 style="color: #1a73e8; border-bottom: 2px solid #f0f0f0; padding-bottom: 10px;">Notifikasi Pendaftar Baru - SIMPMB</h2>
      <p>Halo Panitia PMB,</p>
      <p>Terdapat pendaftar baru yang berhasil masuk ke sistem Aplikasi SIMPMB MAN 2 LOMBOK TIMUR melalui <strong>${pendaftar.jalurNama}</strong>. Berikut adalah rincian pendaftar tersebut:</p>
      
      <div style="background-color: #f8fafc; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 5px solid #10b981;">
        <p style="margin: 0 0 10px 0;"><strong>Nomor Pendaftaran:</strong> ${pendaftar.noPendaftaran}</p>
        <p style="margin: 0 0 10px 0;"><strong>Nama Lengkap:</strong> ${pendaftar.namaLengkap}</p>
        <p style="margin: 0 0 10px 0;"><strong>TTL:</strong> ${ttl}</p>
        <p style="margin: 0 0 10px 0;"><strong>Jenis Kelamin:</strong> ${jk}</p>
        <p style="margin: 0 0 10px 0;"><strong>Asal Sekolah:</strong> ${pendaftar.asalSekolah}</p>
      </div>

      <p style="font-size: 13px; color: #64748b;">
        Silakan login ke panel administrator untuk meninjau detail lengkap berkas dan data pendaftar ini.
      </p>
      <p style="font-size: 12px; color: #94a3b8; margin-top: 30px; border-top: 1px solid #f0f0f0; padding-top: 20px; text-align: center;">
        Ini adalah pesan otomatis dari sistem PMB MAN 2 LOMBOK TIMUR.<br/>Harap tidak merespons email ini.
      </p>
    </div>
  `;

  try {
    const info = await transporter.sendMail({
      from: `"Sistem SIMPMB MAN 2 LOTIM" <${process.env.SMTP_USER}>`,
      to,
      subject: `[PMB-Baru] ${pendaftar.namaLengkap} - ${pendaftar.asalSekolah}`,
      html: htmlContent
    });
    console.log(`[MAILER] PMB Admin Notification sent to ${to}: ${info.messageId}`);
  } catch (err: any) {
    console.error(`[MAILER] Failed to send PMB Admin Notification email:`, err);
  }
};

export const sendPMBRegistrantNotificationEmail = async (
  pendaftar: {
    email: string;
    namaLengkap: string;
    noPendaftaran: string;
    jalurNama: string;
  }
) => {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.warn(`[MAILER] SMTP_USER or SMTP_PASS not set in .env! Skipping PMB Registrant notification email.`);
    return;
  }
  
  if (!pendaftar.email) return;

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '465'),
    secure: process.env.SMTP_PORT === '465', 
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });

  const htmlContent = `
    <div style="font-family: Arial, sans-serif; max-w: 600px; margin: 0 auto; color: #333;">
      <h2 style="color: #10b981; border-bottom: 2px solid #f0f0f0; padding-bottom: 10px;">Pendaftaran Anda Berhasil!</h2>
      <p>Halo <strong>${pendaftar.namaLengkap}</strong>,</p>
      <p>Terima kasih telah mendaftar di MAN 2 Lombok Timur melalui jalur <strong>${pendaftar.jalurNama}</strong>. Data Anda telah berhasil masuk ke sistem kami dan saat ini sedang menunggu proses verifikasi oleh panitia.</p>
      
      <div style="background-color: #f8fafc; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 5px solid #1a73e8;">
        <p style="margin: 0 0 10px 0; font-size: 13px; color: #64748b; text-transform: uppercase; font-weight: bold;">Nomor Pendaftaran Anda:</p>
        <p style="margin: 0; font-size: 24px; font-weight: 900; color: #1e293b; letter-spacing: 1px;">${pendaftar.noPendaftaran}</p>
      </div>

      <p style="font-size: 14px; line-height: 1.6; color: #475569;">
        Silakan simpan Nomor Pendaftaran ini dengan baik. Anda dapat menggunakannya bersama NISN Anda untuk mengecek status pendaftaran & kelulusan di website setiap saat.
      </p>
      
      <p style="font-size: 14px; line-height: 1.6; color: #475569;">
        Semoga sukses!
      </p>
      
      <p style="font-size: 12px; color: #94a3b8; margin-top: 30px; border-top: 1px solid #f0f0f0; padding-top: 20px; text-align: center;">
        Ini adalah pesan otomatis dari sistem PMB MAN 2 LOMBOK TIMUR.<br/>Harap tidak merespons email ini.
      </p>
    </div>
  `;

  try {
    const info = await transporter.sendMail({
      from: `"Panitia PMB MAN 2 LOTIM" <${process.env.SMTP_USER}>`,
      to: pendaftar.email,
      subject: `Berhasil Mendaftar - SIMPMB MAN 2 LOTIM [${pendaftar.noPendaftaran}]`,
      html: htmlContent
    });
    console.log(`[MAILER] PMB Registrant successful notification sent to ${pendaftar.email}: ${info.messageId}`);
  } catch (err: any) {
    console.error(`[MAILER] Failed to send PMB Registrant notification email:`, err);
  }
};

export const sendParentAttendanceEmail = async (
  to: string,
  parentName: string,
  studentName: string,
  className: string,
  status: string, // Terlambat, Alpa
  date: string,
  time?: string,
  portalUrl?: string,
) => {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.warn(`[MAILER] SMTP not configured. Skipping parent attendance email to ${to}`);
    return;
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '465'),
    secure: process.env.SMTP_PORT === '465',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  });

  const statusColor = status === 'Terlambat' ? '#f59e0b' : '#ef4444';
  const statusLabel = status === 'Terlambat' ? '⏰ TERLAMBAT' : '❌ TIDAK HADIR (ALPA)';

  const htmlContent = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
      <h2 style="color: ${statusColor}; border-bottom: 2px solid #f0f0f0; padding-bottom: 10px;">
        Notifikasi Kehadiran Siswa
      </h2>
      <p>Assalamualaikum Wr. Wb.</p>
      <p>Yth. <strong>${parentName}</strong>,</p>
      <p>Kami informasikan bahwa putra/putri Anda tercatat sebagai berikut:</p>
      
      <div style="background-color: #f8fafc; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 5px solid ${statusColor};">
        <p style="margin: 0 0 10px 0;"><strong>Nama Siswa:</strong> ${studentName}</p>
        <p style="margin: 0 0 10px 0;"><strong>Kelas:</strong> ${className}</p>
        <p style="margin: 0 0 10px 0;"><strong>Status:</strong> <span style="color: ${statusColor}; font-weight: bold;">${statusLabel}</span></p>
        <p style="margin: 0 0 10px 0;"><strong>Tanggal:</strong> ${new Date(date).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
        ${time ? `<p style="margin: 0;"><strong>Waktu Scan:</strong> ${time}</p>` : ''}
      </div>

      ${portalUrl ? `
      <p style="font-size: 13px; color: #64748b;">
        Pantau kehadiran lengkap anak Anda di Portal Orang Tua:<br/>
        <a href="${portalUrl}" style="color: #6366f1; font-weight: bold;">${portalUrl}</a>
      </p>
      ` : ''}

      <p style="font-size: 13px; color: #64748b;">
        Jika ada pertanyaan, silakan hubungi wali kelas atau pihak sekolah.
      </p>
      <p style="font-size: 12px; color: #94a3b8; margin-top: 30px; border-top: 1px solid #f0f0f0; padding-top: 20px; text-align: center;">
        Ini adalah pesan otomatis dari sistem MANDALOTIM App MAN 2 LOMBOK TIMUR.<br/>Harap tidak merespons email ini.
      </p>
    </div>
  `;

  try {
    const info = await transporter.sendMail({
      from: `"MANDALOTIM App" <${process.env.SMTP_USER}>`,
      to,
      subject: `[Kehadiran] ${studentName} - ${statusLabel} (${date})`,
      html: htmlContent
    });
    console.log(`[MAILER] Parent attendance email sent to ${to}: ${info.messageId}`);
  } catch (err: any) {
    console.error(`[MAILER] Failed to send parent attendance email to ${to}:`, err);
  }
};

function escapeEmailHtml(val: string): string {
  return String(val || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function createSmtpTransporter() {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    return null;
  }
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '465'),
    secure: process.env.SMTP_PORT === '465',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
}

export interface EmailSendResult {
  sent: boolean;
  messageId?: string;
  reason?: string;
}

export const sendPegawaiRegistrationReceiptEmail = async (params: {
  to: string;
  fullName: string;
  nip?: string | null;
  phoneWa?: string | null;
  schoolName: string;
  adminWaDisplay?: string | null;
  adminWaUrl?: string | null;
  appUrl: string;
}): Promise<EmailSendResult> => {
  const transporter = createSmtpTransporter();
  if (!transporter) {
    console.warn(`[MAILER] SMTP not configured. Skipping registration receipt email to ${params.to}`);
    return { sent: false, reason: 'SMTP_NOT_CONFIGURED' };
  }

  const submittedAt = new Date().toLocaleString('id-ID', {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone: 'Asia/Makassar',
  });

  const htmlContent = `
    <div style="font-family: Arial, Helvetica, sans-serif; max-width: 620px; margin: 0 auto; color: #1e293b; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden;">
      <div style="background: linear-gradient(135deg, #065f46, #0d9488); padding: 24px 28px; color: #ffffff;">
        <p style="margin: 0; font-size: 11px; letter-spacing: 1px; text-transform: uppercase; opacity: 0.9;">Bukti Pendaftaran Akun Pegawai</p>
        <h2 style="margin: 6px 0 0 0; font-size: 20px;">${escapeEmailHtml(params.schoolName)} • MANDALOTIM App</h2>
      </div>
      <div style="padding: 24px 28px;">
        <p style="margin-top: 0;">Assalamu'alaikum Wr. Wb.</p>
        <p>Yth. <strong>${escapeEmailHtml(params.fullName)}</strong>,</p>
        <p>Pengajuan registrasi akun pegawai Anda telah <strong>berhasil diterima oleh sistem</strong> dan saat ini sedang menunggu verifikasi serta persetujuan Admin madrasah.</p>

        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-left: 4px solid #0d9488; border-radius: 10px; padding: 16px 18px; margin: 18px 0;">
          <p style="margin: 0 0 8px 0; font-size: 13px;"><strong>Nama Lengkap:</strong> ${escapeEmailHtml(params.fullName)}</p>
          <p style="margin: 0 0 8px 0; font-size: 13px;"><strong>Email Login (Google):</strong> ${escapeEmailHtml(params.to)}</p>
          ${params.nip ? `<p style="margin: 0 0 8px 0; font-size: 13px;"><strong>NIP / NUPTK:</strong> ${escapeEmailHtml(params.nip)}</p>` : ''}
          ${params.phoneWa ? `<p style="margin: 0 0 8px 0; font-size: 13px;"><strong>No. WhatsApp Anda:</strong> ${escapeEmailHtml(params.phoneWa)}</p>` : ''}
          <p style="margin: 0 0 8px 0; font-size: 13px;"><strong>Waktu Pengajuan:</strong> ${escapeEmailHtml(submittedAt)} WITA</p>
          <p style="margin: 0; font-size: 13px;"><strong>Status Saat Ini:</strong> <span style="display: inline-block; padding: 2px 10px; border-radius: 999px; background: #fef3c7; color: #92400e; font-weight: 700;">Menunggu Persetujuan Admin</span></p>
        </div>

        <div style="background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 10px; padding: 16px 18px; margin: 18px 0;">
          <p style="margin: 0 0 8px 0; font-size: 13px; font-weight: 700; color: #065f46;">📌 Petunjuk Selanjutnya:</p>
          <ol style="margin: 0; padding-left: 18px; font-size: 13px; color: #064e3b; line-height: 1.65;">
            <li>Akun Anda belum dapat mengakses Dashboard sebelum disetujui oleh Admin madrasah.</li>
            <li>Untuk mempercepat verifikasi, silakan hubungi Admin/Operator melalui tombol WhatsApp di bawah ini dan sebutkan nama serta email pendaftaran Anda.</li>
            <li>Setelah disetujui, Anda akan menerima email pemberitahuan berisi rincian akun dan dapat langsung masuk menggunakan Google maupun Email &amp; Password yang telah Anda buat.</li>
          </ol>
          ${params.adminWaUrl ? `
            <div style="margin-top: 14px;">
              <a href="${escapeEmailHtml(params.adminWaUrl)}" target="_blank" rel="noopener noreferrer" style="display: inline-block; background: #16a34a; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 13px; padding: 11px 18px; border-radius: 9px;">
                💬 Hubungi Admin Madrasah via WhatsApp${params.adminWaDisplay ? ` (${escapeEmailHtml(params.adminWaDisplay)})` : ''}
              </a>
            </div>
            <p style="margin: 8px 0 0 0; font-size: 11px; color: #047857;">Jika tombol tidak berfungsi, salin link berikut ke browser: <a href="${escapeEmailHtml(params.adminWaUrl)}" style="color: #065f46;">${escapeEmailHtml(params.adminWaUrl)}</a></p>
          ` : ''}
        </div>

        <p style="font-size: 12px; color: #64748b; margin-top: 22px; border-top: 1px solid #f1f5f9; padding-top: 14px; text-align: center;">
          Simpan email ini sebagai bukti pengajuan registrasi resmi di ${escapeEmailHtml(params.schoolName)} (${escapeEmailHtml(params.appUrl)}).
        </p>
      </div>
    </div>
  `;

  try {
    const info = await transporter.sendMail({
      from: `"MANDALOTIM App - ${params.schoolName}" <${process.env.SMTP_USER}>`,
      to: params.to,
      subject: `[Bukti Registrasi Pegawai] Menunggu Persetujuan Admin - ${params.schoolName}`,
      html: htmlContent,
    });
    console.log(`[MAILER] Registration receipt sent to ${params.to}: ${info.messageId}`);
    return { sent: true, messageId: info.messageId };
  } catch (err: any) {
    console.error(`[MAILER] Failed to send registration receipt to ${params.to}:`, err);
    return { sent: false, reason: err?.message || 'SMTP_SEND_ERROR' };
  }
};

export const sendPegawaiRegistrationApprovedEmail = async (params: {
  to: string;
  fullName: string;
  plainPassword?: string | null;
  roleLabel: string;
  schoolName: string;
  loginUrl: string;
}): Promise<EmailSendResult> => {
  const transporter = createSmtpTransporter();
  if (!transporter) {
    console.warn(`[MAILER] SMTP not configured. Skipping approval email to ${params.to}`);
    return { sent: false, reason: 'SMTP_NOT_CONFIGURED' };
  }

  const htmlContent = `
    <div style="font-family: Arial, Helvetica, sans-serif; max-width: 620px; margin: 0 auto; color: #1e293b; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden;">
      <div style="background: linear-gradient(135deg, #059669, #0d9488); padding: 24px 28px; color: #ffffff;">
        <p style="margin: 0; font-size: 11px; letter-spacing: 1px; text-transform: uppercase; opacity: 0.9;">Akun Pegawai Telah Aktif</p>
        <h2 style="margin: 6px 0 0 0; font-size: 20px;">Registrasi Disetujui • ${escapeEmailHtml(params.schoolName)}</h2>
      </div>
      <div style="padding: 24px 28px;">
        <p style="margin-top: 0;">Assalamu'alaikum Wr. Wb.</p>
        <p>Yth. <strong>${escapeEmailHtml(params.fullName)}</strong>,</p>
        <p>Selamat! Pengajuan akun pegawai Anda di <strong>MANDALOTIM App (${escapeEmailHtml(params.schoolName)})</strong> telah <strong>DISETUJUI</strong> oleh Admin.</p>

        <div style="background: #f8fafc; border: 1px solid #cbd5e1; border-left: 4px solid #059669; border-radius: 10px; padding: 16px 18px; margin: 18px 0;">
          <p style="margin: 0 0 8px 0; font-size: 13px;"><strong>Nama Pengguna:</strong> ${escapeEmailHtml(params.fullName)}</p>
          <p style="margin: 0 0 8px 0; font-size: 13px;"><strong>Email / Username Login:</strong> ${escapeEmailHtml(params.to)}</p>
          ${params.plainPassword ? `
            <p style="margin: 0 0 8px 0; font-size: 13px;"><strong>Password yang Anda Buat:</strong> <code style="background: #ecfdf5; color: #065f46; padding: 3px 8px; border-radius: 6px; font-weight: 700; font-size: 13px;">${escapeEmailHtml(params.plainPassword)}</code></p>
          ` : `
            <p style="margin: 0 0 8px 0; font-size: 13px;"><strong>Password:</strong> Sesuai password yang Anda buat saat pendaftaran.</p>
          `}
          <p style="margin: 0; font-size: 13px;"><strong>Peran / Role Aktif:</strong> ${escapeEmailHtml(params.roleLabel)}</p>
        </div>

        <div style="background: #fffbeb; border: 1px solid #fde68a; border-radius: 10px; padding: 12px 16px; margin: 16px 0; font-size: 12px; color: #92400e;">
          🔒 <strong>Penting:</strong> Mohon simpan informasi nama pengguna dan password Anda di tempat yang aman serta jangan bagikan ke siapa pun. Password awal telah dihapus dari penyimpanan sementara demi keamanan akun Anda.
        </div>

        <div style="margin: 22px 0; text-align: center;">
          <a href="${escapeEmailHtml(params.loginUrl)}" target="_blank" rel="noopener noreferrer" style="display: inline-block; background: #0f766e; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 14px; padding: 12px 24px; border-radius: 10px;">
            Masuk ke Dashboard Pegawai →
          </a>
        </div>

        <p style="font-size: 12px; color: #64748b; text-align: center; margin-bottom: 0;">
          Anda sekarang bebas masuk menggunakan tombol <strong>Masuk dengan Google</strong> maupun <strong>Email &amp; Password</strong>.
        </p>
      </div>
    </div>
  `;

  try {
    const info = await transporter.sendMail({
      from: `"MANDALOTIM App - ${params.schoolName}" <${process.env.SMTP_USER}>`,
      to: params.to,
      subject: `[Disetujui] Akun Pegawai MANDALOTIM App Aktif - ${params.fullName}`,
      html: htmlContent,
    });
    console.log(`[MAILER] Approval notification sent to ${params.to}: ${info.messageId}`);
    return { sent: true, messageId: info.messageId };
  } catch (err: any) {
    console.error(`[MAILER] Failed to send approval email to ${params.to}:`, err);
    return { sent: false, reason: err?.message || 'SMTP_SEND_ERROR' };
  }
};

export const sendPegawaiRegistrationRejectedEmail = async (params: {
  to: string;
  fullName: string;
  reason?: string | null;
  schoolName: string;
  adminWaUrl?: string | null;
  adminWaDisplay?: string | null;
}): Promise<EmailSendResult> => {
  const transporter = createSmtpTransporter();
  if (!transporter) {
    console.warn(`[MAILER] SMTP not configured. Skipping rejection email to ${params.to}`);
    return { sent: false, reason: 'SMTP_NOT_CONFIGURED' };
  }

  const htmlContent = `
    <div style="font-family: Arial, Helvetica, sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden;">
      <div style="background: #b91c1c; padding: 20px 26px; color: #ffffff;">
        <h2 style="margin: 0; font-size: 18px;">Pemberitahuan Registrasi Pegawai • ${escapeEmailHtml(params.schoolName)}</h2>
      </div>
      <div style="padding: 24px 26px;">
        <p style="margin-top: 0;">Assalamu'alaikum Wr. Wb.</p>
        <p>Yth. <strong>${escapeEmailHtml(params.fullName)}</strong>,</p>
        <p>Mohon maaf, pengajuan registrasi akun pegawai Anda untuk email <strong>${escapeEmailHtml(params.to)}</strong> belum dapat disetujui oleh Admin.</p>
        ${params.reason ? `
          <div style="background: #fef2f2; border: 1px solid #fecaca; border-left: 4px solid #dc2626; border-radius: 8px; padding: 12px 16px; margin: 16px 0; font-size: 13px; color: #991b1b;">
            <strong>Catatan Admin:</strong><br/>${escapeEmailHtml(params.reason)}
          </div>
        ` : ''}
        ${params.adminWaUrl ? `
          <p style="font-size: 13px;">Silakan hubungi Admin madrasah untuk konfirmasi atau klarifikasi lebih lanjut:</p>
          <a href="${escapeEmailHtml(params.adminWaUrl)}" target="_blank" rel="noopener noreferrer" style="display: inline-block; background: #16a34a; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 13px; padding: 10px 16px; border-radius: 8px;">
            💬 Hubungi Admin via WhatsApp${params.adminWaDisplay ? ` (${escapeEmailHtml(params.adminWaDisplay)})` : ''}
          </a>
        ` : ''}
      </div>
    </div>
  `;

  try {
    const info = await transporter.sendMail({
      from: `"MANDALOTIM App - ${params.schoolName}" <${process.env.SMTP_USER}>`,
      to: params.to,
      subject: `[Ditolak] Status Registrasi Akun Pegawai - ${params.schoolName}`,
      html: htmlContent,
    });
    return { sent: true, messageId: info.messageId };
  } catch (err: any) {
    console.error(`[MAILER] Failed to send rejection email to ${params.to}:`, err);
    return { sent: false, reason: err?.message || 'SMTP_SEND_ERROR' };
  }
};
