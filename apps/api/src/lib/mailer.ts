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
