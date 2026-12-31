import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSettings } from '../hooks/api/useSettings';
import { settingsService } from '../lib/services/settings';
import { apiClient, API_BASE_URL } from '../lib/api';
import { toast } from 'sonner';
import {
  Home, Image as ImageIcon, Globe, MapPin, Link as LinkIcon,
  Settings as SettingsIcon, Wrench, CalendarRange, ArrowRight, Lock
} from 'lucide-react';
import { ModuleHeaderChips } from '../components/mobile/ModuleHeaderChips';

type TabId = 'identity' | 'logo' | 'social' | 'map' | 'links' | 'system';

interface TabConfig {
  id: TabId;
  label: string;
  icon: React.ReactNode;
}

const tabs: TabConfig[] = [
  {
    id: 'identity',
    label: 'Identitas Madrasah',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
    ),
  },
  {
    id: 'logo',
    label: 'Logo & Kop Dokumen',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>
    ),
  },
  {
    id: 'social',
    label: 'Media Sosial',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/><path d="M2 8c0-2.2.7-4.3 2-6"/><path d="M22 8a10 10 0 0 0-2-6"/></svg>
    ),
  },
  {
    id: 'map',
    label: 'Lokasi & Peta',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
    ),
  },
  {
    id: 'links',
    label: 'Website Terkait',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
    ),
  },
  {
    id: 'system',
    label: 'Pengaturan Sistem',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>
    ),
  },
];

// Field definitions per group
const identityFields = [
  { key: 'school_name', label: 'Nama Sekolah', placeholder: 'MAN 2 Lombok Timur' },
  { key: 'school_subtitle', label: 'Subtitle / Tagline', placeholder: 'Madrasah Aliyah Negeri 2 Lombok Timur' },
  { key: 'address', label: 'Alamat', placeholder: 'Jln. Pendidikan No. 1, Selong' },
  { key: 'postal_code', label: 'Kode Pos', placeholder: '83612' },
  { key: 'district_city', label: 'Kabupaten / Kota', placeholder: 'Lombok Timur' },
  { key: 'province', label: 'Provinsi', placeholder: 'Nusa Tenggara Barat' },
  { key: 'phone', label: 'No. Telepon', placeholder: '0376-21xxx' },
  { key: 'email', label: 'Email Sekolah', placeholder: 'info@mandualotim.sch.id', type: 'email' },
  { key: 'npsn', label: 'NPSN', placeholder: '20xxxxxx' },
  { key: 'nsm', label: 'NSM', placeholder: '131xxxxxxxxxxxxx' },
  { key: 'accreditation', label: 'Akreditasi', placeholder: 'A' },
  { key: 'year_established', label: 'Tahun Berdiri', placeholder: '1990' },
  { key: 'principal_name', label: 'Nama Kepala Sekolah', placeholder: 'Drs. H. ...' },
  { key: 'principal_nip', label: 'NIP Kepala Sekolah', placeholder: '19xxxxxxxxxx' },
];

const socialFields = [
  { key: 'facebook_url', label: 'Facebook', placeholder: 'https://facebook.com/...', icon: '📘' },
  { key: 'instagram_url', label: 'Instagram', placeholder: 'https://instagram.com/...', icon: '📷' },
  { key: 'twitter_url', label: 'Twitter / X', placeholder: 'https://x.com/...', icon: '🐦' },
  { key: 'youtube_url', label: 'YouTube', placeholder: 'https://youtube.com/@...', icon: '🎬' },
  { key: 'tiktok_url', label: 'TikTok', placeholder: 'https://tiktok.com/@...', icon: '🎵' },
  { key: 'whatsapp_number', label: 'WhatsApp', placeholder: '628xxxxxxxxxx', icon: '💬' },
  { key: 'admin_registration_wa', label: 'WhatsApp Admin Verifikator Akun (Terpisah)', placeholder: '628xxxxxxxxxx (khusus konfirmasi registrasi pegawai; jika kosong pakai WA Sekolah)', icon: '🛡️' },
  { key: 'telegram_url', label: 'Telegram', placeholder: 'https://t.me/...', icon: '✈️' },
];

const systemFields = [
  { key: 'site_description', label: 'Deskripsi Website', placeholder: 'Sistem Informasi Manajemen ...' },
  { key: 'meta_keywords', label: 'Meta Keywords (SEO)', placeholder: 'MAN 2 Lombok Timur, sekolah, madrasah' },
  { key: 'footer_credit_text', label: 'Teks Credit Footer', placeholder: 'Powered by Humas Mandalotim' },
  { key: 'primary_color', label: 'Warna Primer', placeholder: '#3B82F6', type: 'color' },
  { key: 'items_per_page', label: 'Items per Page', placeholder: '10', type: 'number' },
  { key: 'maintenance_mode', label: 'Mode Maintenance Aktif', type: 'toggle' },
  { key: 'maintenance_title', label: 'Judul Mode Maintenance', placeholder: 'SITUS SEDANG DALAM PEMELIHARAAN' },
  { key: 'maintenance_message', label: 'Pesan Mode Maintenance', placeholder: 'Kami sedang melakukan pembaruan...', type: 'textarea' },
  { key: 'maintenance_estimate', label: 'Estimasi Waktu', placeholder: '± 30 menit' },
  { key: 'maintenance_contact_text', label: 'Teks Tombol Kontak (Opsional)', placeholder: 'HUBUNGI KAMI' },
  { key: 'maintenance_contact_url', label: 'URL Tombol Kontak (Opsional)', placeholder: 'https://wa.me/...' },
  { key: 'allow_guest_contact', label: 'Izinkan Kontak Tamu', type: 'toggle' },
  { key: 'hero_animation_enabled', label: 'Aktifkan Animasi Kartun (Landing Page)', type: 'toggle' },
  { key: 'hero_slider_duration', label: 'Jeda Geser Banner Slider (Detik)', type: 'number', placeholder: '8' },
];

const MOBILE_UPDATE_KEYS = [
  'mobile_update_enabled',
  'mobile_latest_version_code',
  'mobile_latest_version_name',
  'mobile_min_supported_version_code',
  'mobile_update_title',
  'mobile_update_message',
  'mobile_update_changelog',
  'mobile_playstore_url',
];

const MOBILE_UPDATE_DEFAULTS: Record<string, string> = {
  mobile_update_enabled: 'false',
  mobile_latest_version_code: '11',
  mobile_latest_version_name: '1.0.8',
  mobile_min_supported_version_code: '1',
  mobile_update_title: 'Pembaruan Aplikasi Tersedia',
  mobile_update_message:
    'Agar fitur presensi, e-Office, dan keamanan akun bekerja optimal, perbarui MANDALOTIM App ke versi terbaru lewat Google Play Store.',
  mobile_update_changelog:
    'Kompresi selfie CameraX WebP 640px hemat kuota & cepat saat presensi kegiatan\nManajemen arsip foto & hapus massal/individu pada dashboard Admin dan Pimpinan\nOptimasi penyimpanan VPS, pembersihan berkas yatim otomatis & Android App Links',
  mobile_playstore_url: 'https://play.google.com/store/apps/details?id=id.sch.mandualotim.app',
};

interface WebsiteLink {
  label: string;
  url: string;
}

// ── Standalone components (defined outside to avoid re-mount on every render) ──

const InputField = ({
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
  options,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  type?: string;
  options?: string[];
}) => {
  if (type === 'toggle') {
    return (
      <div className="flex items-center justify-between py-3">
        <label className="text-sm font-medium text-text-primary dark:text-text-darkPrimary">{label}</label>
        <button
          onClick={() => onChange(value === 'true' ? 'false' : 'true')}
          className={`relative w-12 h-6 rounded-full transition-colors duration-200 ${
            value === 'true' ? 'bg-primary' : 'bg-gray-300 dark:bg-gray-600'
          }`}
        >
          <div
            className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-transform duration-200 ${
              value === 'true' ? 'translate-x-6' : 'translate-x-0.5'
            }`}
          />
        </button>
      </div>
    );
  }

  if (type === 'select' && options) {
    return (
      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium text-text-primary dark:text-text-darkPrimary">{label}</label>
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full px-4 py-2.5 rounded-lg border border-border-light dark:border-border-dark bg-white dark:bg-[#111] text-text-primary dark:text-text-darkPrimary text-sm focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none transition-shadow"
        >
          <option value="">— Pilih —</option>
          {options.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      </div>
    );
  }

  if (type === 'color') {
    return (
      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium text-text-primary dark:text-text-darkPrimary">{label}</label>
        <div className="flex items-center gap-3">
          <input
            type="color"
            value={value || '#3B82F6'}
            onChange={(e) => onChange(e.target.value)}
            className="w-10 h-10 rounded-lg border border-border-light dark:border-border-dark cursor-pointer"
          />
          <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="flex-1 px-4 py-2.5 rounded-lg border border-border-light dark:border-border-dark bg-white dark:bg-[#111] text-text-primary dark:text-text-darkPrimary text-sm focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none transition-shadow"
          />
        </div>
      </div>
    );
  }

  if (type === 'textarea') {
    return (
      <div className="flex flex-col gap-1.5 md:col-span-2">
        <label className="text-sm font-medium text-text-primary dark:text-text-darkPrimary">{label}</label>
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          rows={3}
          className="w-full px-4 py-2.5 rounded-lg border border-border-light dark:border-border-dark bg-white dark:bg-[#111] text-text-primary dark:text-text-darkPrimary text-sm focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none transition-shadow resize-y"
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-sm font-medium text-text-primary dark:text-text-darkPrimary">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full px-4 py-2.5 rounded-lg border border-border-light dark:border-border-dark bg-white dark:bg-[#111] text-text-primary dark:text-text-darkPrimary text-sm focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none transition-shadow"
      />
    </div>
  );
};

const SaveButton = ({
  status,
  onClick,
}: {
  status: 'idle' | 'saving' | 'saved' | 'error';
  onClick: () => void;
}) => (
  <button
    onClick={onClick}
    disabled={status === 'saving'}
    className={`px-6 py-2.5 rounded-lg font-medium text-sm transition-colors duration-150 flex items-center gap-2 ${
      status === 'saved'
        ? 'bg-green-500 text-white'
        : status === 'error'
        ? 'bg-red-500 text-white'
        : 'bg-primary text-white hover:bg-primary-hover shadow-sm hover:shadow-md'
    } disabled:opacity-60`}
  >
    {status === 'saving' && (
      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
    )}
    {status === 'saved' && (
      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
    )}
    {status === 'saving' ? 'Menyimpan...' : status === 'saved' ? 'Tersimpan!' : status === 'error' ? 'Gagal!' : 'Simpan Perubahan'}
  </button>
);

const HeroImageSlot = ({
  index,
  value,
  onUpload,
  onRemove,
  isUploading,
}: {
  index: number;
  value: string;
  onUpload: (file: File) => void;
  onRemove: () => void;
  isUploading: boolean;
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-col gap-2">
      <label className="text-sm font-semibold text-text-primary dark:text-text-darkPrimary">Gambar Slide {index}</label>
      <div 
        className="w-full relative rounded-xl border-2 border-dashed border-border-light dark:border-border-dark overflow-hidden bg-gray-50 flex items-center justify-center cursor-pointer hover:border-primary/50 transition-colors"
        style={{ aspectRatio: '16/9' }}
        onClick={() => !value && !isUploading && inputRef.current?.click()}
      >
        <input 
          ref={inputRef} 
          type="file" 
          accept="image/*" 
          className="hidden" 
          onChange={(e) => {
            if (e.target.files?.[0]) onUpload(e.target.files[0]);
            e.target.value = '';
          }} 
        />
        
        {isUploading ? (
          <div className="flex flex-col items-center">
            <div className="w-8 h-8 border-3 border-primary/30 border-t-primary rounded-full animate-spin" />
          </div>
        ) : value ? (
          <>
            <img src={value} alt={`Slide ${index}`} className="w-full h-full object-cover" />
            <button 
              onClick={(e) => { e.stopPropagation(); onRemove(); }}
              className="absolute top-2 right-2 p-1.5 bg-red-500 hover:bg-red-600 text-white rounded-lg shadow-md transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
            </button>
          </>
        ) : (
          <div className="flex flex-col items-center opacity-60">
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mb-2"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>
            <span className="text-xs font-medium">Tambah Gambar</span>
          </div>
        )}
      </div>
    </div>
  );
};

// ── Main Component ──

// Derive server base URL (remove /api suffix)
const SERVER_BASE_URL = API_BASE_URL.replace(/\/api$/, '');

export const DashboardSettings = () => {
  const { queryAll, updateMutation } = useSettings();

  // Derive active tab from URL path (URL-driven tabs for sidebar navigation)
  const location = useLocation();
  const navigate = useNavigate();
  const tabSegment = location.pathname.split('/').filter(Boolean).pop();
  const activeTab: TabId = (['logo', 'social', 'map', 'links', 'system'].includes(tabSegment || ''))
    ? tabSegment as TabId
    : 'identity';
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [websiteLinks, setWebsiteLinks] = useState<WebsiteLink[]>([]);
  const [saveStatus, setSaveStatus] = useState<Record<string, 'idle' | 'saving' | 'saved' | 'error'>>({});
  const [logoUploadStatus, setLogoUploadStatus] = useState<'idle' | 'uploading' | 'done' | 'error'>('idle');
  const [kemenagLogoUploadStatus, setKemenagLogoUploadStatus] = useState<'idle' | 'uploading' | 'done' | 'error'>('idle');
  const [faviconUploadStatus, setFaviconUploadStatus] = useState<'idle' | 'uploading' | 'done' | 'error'>('idle');
  const [heroUploadStatus, setHeroUploadStatus] = useState<Record<number, boolean>>({});
  const [isDragging, setIsDragging] = useState(false);
  const [isDraggingKemenag, setIsDraggingKemenag] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const kemenagInputRef = useRef<HTMLInputElement>(null);
  const faviconInputRef = useRef<HTMLInputElement>(null);

  // Parent portal notification settings
  const [parentNotifEmail, setParentNotifEmail] = useState(true);
  const [parentNotifWa, setParentNotifWa] = useState(false);
  const [parentNotifSaving, setParentNotifSaving] = useState(false);
  const [parentNotifLoaded, setParentNotifLoaded] = useState(false);
  const [activePeriod, setActivePeriod] = useState<{
    tahunAjaran: string;
    semesterLabel: string;
    kodeTahun: string;
    tanggalMulai: string | null;
    tanggalSelesai: string | null;
    isLocked: boolean;
  } | null>(null);

  useEffect(() => {
    apiClient<any>('/academic-periods/active')
      .then((res) => {
        if (res?.tahunAjaran) setActivePeriod(res);
      })
      .catch(() => {});
  }, []);

  // Load settings into form data
  useEffect(() => {
    if (queryAll.data) {
      const data: Record<string, string> = {};
      queryAll.data.forEach((s: any) => {
        data[s.key] = s.value || '';
      });
      for (const [k, defVal] of Object.entries(MOBILE_UPDATE_DEFAULTS)) {
        if (!data[k]) {
          data[k] = defVal;
        }
      }
      setFormData(data);

      // Parse website links
      try {
        const links = JSON.parse(data['related_websites'] || '[]');
        setWebsiteLinks(Array.isArray(links) ? links : []);
      } catch {
        setWebsiteLinks([]);
      }
    }
  }, [queryAll.data]);

  // Load parent notif settings
  useEffect(() => {
    if (!parentNotifLoaded) {
      apiClient<any>('/parent-portal/admin/notif-settings').then(data => {
        setParentNotifEmail(data.emailEnabled);
        setParentNotifWa(data.waEnabled);
        setParentNotifLoaded(true);
      }).catch(() => {});
    }
  }, [parentNotifLoaded]);

  const getValue = (key: string) => formData[key] || '';
  const setValue = (key: string, value: string) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async (group: string, keys: string[]) => {
    setSaveStatus((p) => ({ ...p, [group]: 'saving' }));
    try {
      const settings = keys.map((key) => ({
        key,
        value: formData[key] || null,
        group,
      }));
      await updateMutation.mutateAsync(settings);
      setSaveStatus((p) => ({ ...p, [group]: 'saved' }));
      setTimeout(() => setSaveStatus((p) => ({ ...p, [group]: 'idle' })), 2500);
    } catch {
      setSaveStatus((p) => ({ ...p, [group]: 'error' }));
      setTimeout(() => setSaveStatus((p) => ({ ...p, [group]: 'idle' })), 3000);
    }
  };

  const handleSaveLinks = async () => {
    setSaveStatus((p) => ({ ...p, links: 'saving' }));
    try {
      await updateMutation.mutateAsync([
        { key: 'related_websites', value: JSON.stringify(websiteLinks), group: 'links' },
      ]);
      setSaveStatus((p) => ({ ...p, links: 'saved' }));
      setTimeout(() => setSaveStatus((p) => ({ ...p, links: 'idle' })), 2500);
    } catch {
      setSaveStatus((p) => ({ ...p, links: 'error' }));
      setTimeout(() => setSaveStatus((p) => ({ ...p, links: 'idle' })), 3000);
    }
  };

  const handleLogoUpload = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error('Hanya file gambar yang diperbolehkan.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Ukuran file maksimal 5MB.');
      return;
    }
    setLogoUploadStatus('uploading');
    try {
      const result = await settingsService.uploadLogo(file);
      setValue('logo_url', result.url);
      await queryAll.refetch();
      setLogoUploadStatus('done');
      setTimeout(() => setLogoUploadStatus('idle'), 2500);
    } catch {
      setLogoUploadStatus('error');
      setTimeout(() => setLogoUploadStatus('idle'), 3000);
    }
  };

  const handleKemenagLogoUpload = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error('Hanya file gambar yang diperbolehkan.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Ukuran file maksimal 5MB.');
      return;
    }
    setKemenagLogoUploadStatus('uploading');
    try {
      const result = await settingsService.uploadLogo(file);
      setValue('kemenag_logo_url', result.url);
      // Also save immediately
      await updateMutation.mutateAsync([{ key: 'kemenag_logo_url', value: result.url, group: 'logo' }]);
      await queryAll.refetch();
      setKemenagLogoUploadStatus('done');
      setTimeout(() => setKemenagLogoUploadStatus('idle'), 2500);
    } catch {
      setKemenagLogoUploadStatus('error');
      setTimeout(() => setKemenagLogoUploadStatus('idle'), 3000);
    }
  };

  const handleFaviconUpload = async (file: File) => {
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Ukuran file maksimal 2MB.');
      return;
    }
    setFaviconUploadStatus('uploading');
    try {
      const result = await settingsService.uploadFavicon(file);
      setValue('favicon_url', result.url);
      await queryAll.refetch();
      setFaviconUploadStatus('done');
      setTimeout(() => setFaviconUploadStatus('idle'), 2500);
    } catch {
      setFaviconUploadStatus('error');
      setTimeout(() => setFaviconUploadStatus('idle'), 3000);
    }
  };

  const handleHeroUpload = async (index: number, file: File) => {
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Ukuran file maksimal 5MB.');
      return;
    }
    setHeroUploadStatus(p => ({ ...p, [index]: true }));
    try {
      const result = await settingsService.uploadHero(file);
      setValue(`hero_image_${index}`, result.url);
      setSaveStatus(p => ({ ...p, system: 'saving' }));
      await updateMutation.mutateAsync([{ key: `hero_image_${index}`, value: result.url, group: 'system' }]);
      setSaveStatus(p => ({ ...p, system: 'saved' }));
      setTimeout(() => setSaveStatus(p => ({ ...p, system: 'idle' })), 2500);
    } catch {
      toast.error('Gagal mengupload gambar.');
    } finally {
      setHeroUploadStatus(p => ({ ...p, [index]: false }));
    }
  };

  const handleRemoveHeroList = async (index: number) => {
    setSaveStatus((p) => ({ ...p, system: 'saving' }));
    try {
      await updateMutation.mutateAsync([{ key: `hero_image_${index}`, value: null, group: 'system' }]);
      setValue(`hero_image_${index}`, '');
      setSaveStatus((p) => ({ ...p, system: 'saved' }));
      setTimeout(() => setSaveStatus((p) => ({ ...p, system: 'idle' })), 2500);
    } catch {
      setSaveStatus((p) => ({ ...p, system: 'error' }));
      setTimeout(() => setSaveStatus((p) => ({ ...p, system: 'idle' })), 3000);
    }
  };

  const handleLogoDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleLogoUpload(file);
  };

  const handleFaviconDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFaviconUpload(file);
  };

  const handleRemoveFavicon = async () => {
    setSaveStatus((p) => ({ ...p, system: 'saving' }));
    try {
      await updateMutation.mutateAsync([{ key: 'favicon_url', value: null, group: 'system' }]);
      setValue('favicon_url', '');
      setSaveStatus((p) => ({ ...p, system: 'saved' }));
      setTimeout(() => setSaveStatus((p) => ({ ...p, system: 'idle' })), 2500);
    } catch {
      setSaveStatus((p) => ({ ...p, system: 'error' }));
      setTimeout(() => setSaveStatus((p) => ({ ...p, system: 'idle' })), 3000);
    }
  };

  const handleRemoveLogo = async () => {
    setSaveStatus((p) => ({ ...p, logo: 'saving' }));
    try {
      await updateMutation.mutateAsync([{ key: 'logo_url', value: null, group: 'logo' }]);
      setValue('logo_url', '');
      setSaveStatus((p) => ({ ...p, logo: 'saved' }));
      setTimeout(() => setSaveStatus((p) => ({ ...p, logo: 'idle' })), 2500);
    } catch {
      setSaveStatus((p) => ({ ...p, logo: 'error' }));
      setTimeout(() => setSaveStatus((p) => ({ ...p, logo: 'idle' })), 3000);
    }
  };

  const handleSaveGroup = (group: string) => {
    if (group === 'identity') handleSave('identity', identityFields.map((f) => f.key));
    else if (group === 'logo') handleSave('logo', ['logo_url', 'kemenag_logo_url']);
    else if (group === 'social') handleSave('social', socialFields.map((f) => f.key));
    else if (group === 'map') handleSave('map', ['map_embed_url', 'latitude', 'longitude']);
    else if (group === 'links') handleSaveLinks();
    else if (group === 'system')
      handleSave('system', [...systemFields.map((f) => f.key), ...MOBILE_UPDATE_KEYS]);
  };

  if (queryAll.isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-10 w-10 border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto">

      {/* ── Mobile Context Navigation (md:hidden) ── */}
      {/* Desktop uses sidebar from DashboardLayout; mobile needs inline sub-nav */}
      <div className="md:hidden mb-4">
        <ModuleHeaderChips
          title="Pengaturan Sistem"
          icon={<SettingsIcon size={18} />}
          tabs={tabs.map(tab => {
            const mobileIcons: Record<string, React.ReactNode> = {
              identity: <Home size={14} />,
              logo: <ImageIcon size={14} />,
              social: <Globe size={14} />,
              map: <MapPin size={14} />,
              links: <LinkIcon size={14} />,
              system: <Wrench size={14} />,
            };
            return { key: tab.id, label: tab.label, icon: mobileIcons[tab.id] };
          })}
          activeKey={activeTab}
          onSelect={(id) => navigate(id === 'identity' ? '/dashboard/settings' : `/dashboard/settings/${id}`)}
        />
      </div>

      {/* Tab Content */}
      <div className="min-w-0">
        <div className="bg-white dark:bg-[#0a0a0a] rounded-xl border border-border-light dark:border-border-dark" style={{ animation: 'fadeIn 0.2s ease-out' }}>
            {/* Tab: Identitas Madrasah */}
            {activeTab === 'identity' && (
              <div className="p-6">
                <h2 className="text-lg font-bold text-text-primary dark:text-text-darkPrimary mb-1">🏫 Identitas Madrasah</h2>
                <p className="text-sm text-text-secondary mb-6">Informasi dasar madrasah yang ditampilkan pada website publik, dokumen resmi, dan header aplikasi.</p>

                {/* Read-Only Active Academic Period Notice + Direct Link to Data Master */}
                <div className="mb-6 p-4 rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-[#EAF4EF] dark:bg-[#14231C] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                      <CalendarRange size={18} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                          Periode Akademik Aktif Sistem
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-600 text-white">
                          TA {activePeriod?.tahunAjaran || getValue('active_academic_year') || '2026/2027'} • {activePeriod?.semesterLabel || getValue('active_semester') || 'Ganjil'}
                        </span>
                        {activePeriod?.isLocked && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                            <Lock size={11} /> Dikunci
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#335144] dark:text-[#A3C0B2] mt-1">
                        Pengaturan Tahun Ajaran, Semester aktif, Kode NIS, dan Transisi Rombel kini dikelola terpusat di kelompok <strong>Data Master</strong> agar seluruh modul tetap sinkron.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/dashboard/academic-periods')}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-all shrink-0 shadow-sm"
                  >
                    Kelola Tahun Ajaran &amp; Semester <ArrowRight size={14} />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {identityFields.map((field) => (
                    <InputField
                      key={field.key}
                      label={field.label}
                      value={getValue(field.key)}
                      onChange={(val) => setValue(field.key, val)}
                      placeholder={field.placeholder}
                      type={(field as any).type || 'text'}
                      options={(field as any).options}
                    />
                  ))}
                </div>
                <div className="mt-8 flex justify-end">
                  <SaveButton status={saveStatus['identity'] || 'idle'} onClick={() => handleSaveGroup('identity')} />
                </div>
              </div>
            )}

            {/* Tab: Logo & Kop Dokumen */}
            {activeTab === 'logo' && (
              <div className="p-6">
                <h2 className="text-lg font-bold text-text-primary dark:text-text-darkPrimary mb-1">🖼️ Logo & Kop Dokumen</h2>
                <p className="text-sm text-text-secondary mb-6">Upload logo Kemenag/Yayasan (kiri) dan Logo Sekolah (kanan). Kedua logo ini digunakan pada kop surat/dokumen di seluruh sistem.</p>
                
                {/* Two-column logo grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">

                  {/* === LEFT: Logo Kemenag/Yayasan === */}
                  <div className="p-5 rounded-xl border border-border-light dark:border-border-dark bg-gray-50/50 dark:bg-white/5">
                    <div className="flex items-center gap-2 mb-3">
                      <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                      <h3 className="text-sm font-bold text-text-primary dark:text-text-darkPrimary">Logo Kemenag / Yayasan</h3>
                      <span className="text-[10px] px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full font-semibold">KIRI</span>
                    </div>
                    <p className="text-[11px] text-text-secondary mb-4">Ditampilkan di sisi kiri kop surat semua dokumen.</p>

                    {/* Preview */}
                    <div className="flex flex-col items-center gap-3 mb-4">
                      <div className="w-32 h-32 rounded-xl border-2 border-dashed border-border-light dark:border-border-dark flex items-center justify-center bg-white dark:bg-[#111] overflow-hidden shadow-sm">
                        {getValue('kemenag_logo_url') ? (
                          <img
                            src={getValue('kemenag_logo_url').startsWith('/') ? `${SERVER_BASE_URL}${getValue('kemenag_logo_url')}` : getValue('kemenag_logo_url')}
                            alt="Logo Kemenag"
                            className="w-full h-full object-contain p-2"
                            onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                          />
                        ) : (
                          <div className="text-center text-text-secondary">
                            <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="mx-auto mb-1 opacity-30"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>
                            <p className="text-[10px] opacity-50">Belum ada</p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Upload area */}
                    <input
                      ref={kemenagInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/jpg,image/svg+xml,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleKemenagLogoUpload(file);
                        e.target.value = '';
                      }}
                    />
                    <div
                      onDragOver={(e) => { e.preventDefault(); setIsDraggingKemenag(true); }}
                      onDragLeave={() => setIsDraggingKemenag(false)}
                      onDrop={(e) => { e.preventDefault(); setIsDraggingKemenag(false); const f = e.dataTransfer.files[0]; if (f) handleKemenagLogoUpload(f); }}
                      onClick={() => kemenagInputRef.current?.click()}
                      className={`w-full py-6 rounded-lg border-2 border-dashed cursor-pointer transition-colors flex flex-col items-center justify-center gap-2 ${
                        isDraggingKemenag
                          ? 'border-blue-400 bg-blue-50 dark:bg-blue-900/10'
                          : 'border-border-light dark:border-border-dark bg-white dark:bg-[#111] hover:border-blue-400/50'
                      }`}
                    >
                      {kemenagLogoUploadStatus === 'uploading' ? (
                        <><div className="w-6 h-6 border-2 border-blue-300 border-t-blue-600 rounded-full animate-spin" />
                        <p className="text-xs text-blue-600 font-medium">Mengupload...</p></>
                      ) : kemenagLogoUploadStatus === 'done' ? (
                        <><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-green-500"><polyline points="20 6 9 17 4 12"/></svg>
                        <p className="text-xs text-green-600 font-medium">Logo berhasil diupload!</p></>
                      ) : (
                        <><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-text-secondary opacity-50"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                        <p className="text-xs text-text-secondary">Klik atau seret file ke sini</p>
                        <p className="text-[10px] text-text-secondary opacity-60">PNG, JPG, SVG, WebP — Maks 5MB</p></>
                      )}
                    </div>

                    {getValue('kemenag_logo_url') && (
                      <button
                        onClick={async () => {
                          await updateMutation.mutateAsync([{ key: 'kemenag_logo_url', value: null, group: 'logo' }]);
                          setValue('kemenag_logo_url', '');
                        }}
                        className="mt-3 text-xs text-red-500 hover:text-red-600 font-medium flex items-center gap-1 mx-auto"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                        Hapus Logo
                      </button>
                    )}
                  </div>

                  {/* === RIGHT: Logo Sekolah === */}
                  <div className="p-5 rounded-xl border border-border-light dark:border-border-dark bg-gray-50/50 dark:bg-white/5">
                    <div className="flex items-center gap-2 mb-3">
                      <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                      <h3 className="text-sm font-bold text-text-primary dark:text-text-darkPrimary">Logo Sekolah / Madrasah</h3>
                      <span className="text-[10px] px-2 py-0.5 bg-emerald-100 text-emerald-700 rounded-full font-semibold">KANAN</span>
                    </div>
                    <p className="text-[11px] text-text-secondary mb-4">Ditampilkan di sisi kanan kop surat semua dokumen.</p>

                    {/* Preview */}
                    <div className="flex flex-col items-center gap-3 mb-4">
                      <div className="w-32 h-32 rounded-xl border-2 border-dashed border-border-light dark:border-border-dark flex items-center justify-center bg-white dark:bg-[#111] overflow-hidden shadow-sm">
                        {getValue('logo_url') ? (
                          <img
                            src={getValue('logo_url').startsWith('/') ? `${SERVER_BASE_URL}${getValue('logo_url')}` : getValue('logo_url')}
                            alt="Logo Sekolah"
                            className="w-full h-full object-contain p-2"
                            onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                          />
                        ) : (
                          <div className="text-center text-text-secondary">
                            <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="mx-auto mb-1 opacity-30"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>
                            <p className="text-[10px] opacity-50">Belum ada</p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Upload area */}
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/jpg,image/svg+xml,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleLogoUpload(file);
                        e.target.value = '';
                      }}
                    />
                    <div
                      onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={handleLogoDrop}
                      onClick={() => logoInputRef.current?.click()}
                      className={`w-full py-6 rounded-lg border-2 border-dashed cursor-pointer transition-colors flex flex-col items-center justify-center gap-2 ${
                        isDragging
                          ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-900/10'
                          : 'border-border-light dark:border-border-dark bg-white dark:bg-[#111] hover:border-emerald-400/50'
                      }`}
                    >
                      {logoUploadStatus === 'uploading' ? (
                        <><div className="w-6 h-6 border-2 border-emerald-300 border-t-emerald-600 rounded-full animate-spin" />
                        <p className="text-xs text-emerald-600 font-medium">Mengupload...</p></>
                      ) : logoUploadStatus === 'done' ? (
                        <><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-green-500"><polyline points="20 6 9 17 4 12"/></svg>
                        <p className="text-xs text-green-600 font-medium">Logo berhasil diupload!</p></>
                      ) : logoUploadStatus === 'error' ? (
                        <><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-red-500"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
                        <p className="text-xs text-red-500 font-medium">Gagal upload. Coba lagi.</p></>
                      ) : (
                        <><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-text-secondary opacity-50"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                        <p className="text-xs text-text-secondary">Klik atau seret file ke sini</p>
                        <p className="text-[10px] text-text-secondary opacity-60">PNG, JPG, SVG, WebP — Maks 5MB</p></>
                      )}
                    </div>

                    {getValue('logo_url') && (
                      <button
                        onClick={handleRemoveLogo}
                        className="mt-3 text-xs text-red-500 hover:text-red-600 font-medium flex items-center gap-1 mx-auto"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                        Hapus Logo
                      </button>
                    )}
                  </div>
                </div>

                {/* === Kop Dokumen Preview === */}
                <div className="p-5 rounded-xl border border-border-light dark:border-border-dark bg-white dark:bg-[#111]">
                  <div className="flex items-center gap-2 mb-4">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-gray-500"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
                    <h3 className="text-sm font-bold text-text-primary dark:text-text-darkPrimary">Preview Kop Dokumen</h3>
                  </div>
                  <div className="border border-gray-200 dark:border-gray-700 rounded-lg p-4 bg-white dark:bg-[#0a0a0a]">
                    <div className="flex items-center justify-between gap-4">
                      {/* Left Logo */}
                      <div className="w-16 h-16 shrink-0 flex items-center justify-center">
                        {getValue('kemenag_logo_url') ? (
                          <img
                            src={getValue('kemenag_logo_url').startsWith('/') ? `${SERVER_BASE_URL}${getValue('kemenag_logo_url')}` : getValue('kemenag_logo_url')}
                            alt="Logo Kemenag"
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <div className="w-full h-full rounded-lg border-2 border-dashed border-gray-200 flex items-center justify-center">
                            <span className="text-[8px] text-gray-300 font-medium">KIRI</span>
                          </div>
                        )}
                      </div>

                      {/* Center Text */}
                      <div className="flex-1 text-center">
                        <p className="text-[8px] font-bold text-gray-500 tracking-wider uppercase">KEMENTERIAN AGAMA REPUBLIK INDONESIA</p>
                        <p className="text-[10px] font-bold text-gray-800 dark:text-gray-200 tracking-wide">{getValue('school_name') || 'MAN 2 LOMBOK TIMUR'}</p>
                        <p className="text-[7px] text-gray-400 mt-0.5">{getValue('address') || 'Jln. Pendidikan No. 1, Selong'}</p>
                        <p className="text-[7px] text-gray-400">{getValue('phone') || '0376-21xxx'} | {getValue('email') || 'info@mandualotim.sch.id'}</p>
                      </div>

                      {/* Right Logo */}
                      <div className="w-16 h-16 shrink-0 flex items-center justify-center">
                        {getValue('logo_url') ? (
                          <img
                            src={getValue('logo_url').startsWith('/') ? `${SERVER_BASE_URL}${getValue('logo_url')}` : getValue('logo_url')}
                            alt="Logo Sekolah"
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <div className="w-full h-full rounded-lg border-2 border-dashed border-gray-200 flex items-center justify-center">
                            <span className="text-[8px] text-gray-300 font-medium">KANAN</span>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="mt-2 border-t-2 border-gray-800 dark:border-gray-300"></div>
                    <div className="mt-0.5 border-t border-gray-400 dark:border-gray-500"></div>
                  </div>
                  <p className="text-[10px] text-text-secondary mt-3 italic">* Preview di atas merupakan simulasi. Format aktual menyesuaikan dengan masing-masing template dokumen di seluruh sistem.</p>
                </div>
              </div>
            )}

            {/* Tab: Media Sosial */}
            {activeTab === 'social' && (
              <div className="p-6">
                <h2 className="text-lg font-bold text-text-primary dark:text-text-darkPrimary mb-1">📱 Media Sosial</h2>
                <p className="text-sm text-text-secondary mb-6">Link akun media sosial resmi sekolah.</p>
                <div className="space-y-5">
                  {socialFields.map((field) => (
                    <div key={field.key} className="flex items-start gap-3">
                      <span className="text-2xl mt-1 w-8 text-center shrink-0">{field.icon}</span>
                      <div className="flex-1">
                        <InputField
                          label={field.label}
                          value={getValue(field.key)}
                          onChange={(val) => setValue(field.key, val)}
                          placeholder={field.placeholder}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-8 flex justify-end">
                  <SaveButton status={saveStatus['social'] || 'idle'} onClick={() => handleSaveGroup('social')} />
                </div>
              </div>
            )}

            {/* Tab: Lokasi & Peta */}
            {activeTab === 'map' && (
              <div className="p-6">
                <h2 className="text-lg font-bold text-text-primary dark:text-text-darkPrimary mb-1">📍 Lokasi & Peta</h2>
                <p className="text-sm text-text-secondary mb-6">Konfigurasi peta Google Maps yang ditampilkan di halaman kontak.</p>
                <div className="space-y-5">
                  <InputField
                    label="Google Maps Embed URL"
                    value={getValue('map_embed_url')}
                    onChange={(val) => setValue('map_embed_url', val)}
                    placeholder="https://www.google.com/maps/embed?pb=..."
                  />
                  <div className="grid grid-cols-2 gap-5">
                    <InputField
                      label="Latitude"
                      value={getValue('latitude')}
                      onChange={(val) => setValue('latitude', val)}
                      placeholder="-8.620959"
                    />
                    <InputField
                      label="Longitude"
                      value={getValue('longitude')}
                      onChange={(val) => setValue('longitude', val)}
                      placeholder="116.536034"
                    />
                  </div>

                  {/* Map Preview */}
                  {getValue('map_embed_url') && (
                    <div className="mt-4">
                      <label className="text-sm font-medium text-text-primary dark:text-text-darkPrimary mb-2 block">Preview Peta</label>
                      <div className="w-full h-64 rounded-xl overflow-hidden border border-border-light dark:border-border-dark bg-gray-100 dark:bg-gray-800">
                        <iframe
                          src={getValue('map_embed_url')}
                          className="w-full h-full"
                          style={{ border: 0 }}
                          allowFullScreen={false}
                          loading="lazy"
                          referrerPolicy="no-referrer-when-downgrade"
                          title="Google Maps Preview"
                        />
                      </div>
                    </div>
                  )}
                </div>
                <div className="mt-8 flex justify-end">
                  <SaveButton status={saveStatus['map'] || 'idle'} onClick={() => handleSaveGroup('map')} />
                </div>
              </div>
            )}

            {/* Tab: Website Terkait */}
            {activeTab === 'links' && (
              <div className="p-6">
                <h2 className="text-lg font-bold text-text-primary dark:text-text-darkPrimary mb-1">🔗 Website Terkait</h2>
                <p className="text-sm text-text-secondary mb-6">Daftar link website yang terkait dengan sekolah.</p>
                <div className="space-y-3">
                  {websiteLinks.map((link, index) => (
                    <div key={index} className="flex items-center gap-3 p-3 rounded-lg border border-border-light dark:border-border-dark bg-gray-50 dark:bg-[#111]">
                      <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="text"
                          value={link.label}
                          onChange={(e) => {
                            const updated = [...websiteLinks];
                            updated[index].label = e.target.value;
                            setWebsiteLinks(updated);
                          }}
                          placeholder="Nama Website"
                          className="px-3 py-2 rounded-lg border border-border-light dark:border-border-dark bg-white dark:bg-[#0a0a0a] text-text-primary dark:text-text-darkPrimary text-sm focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none transition-shadow"
                        />
                        <input
                          type="url"
                          value={link.url}
                          onChange={(e) => {
                            const updated = [...websiteLinks];
                            updated[index].url = e.target.value;
                            setWebsiteLinks(updated);
                          }}
                          placeholder="https://..."
                          className="px-3 py-2 rounded-lg border border-border-light dark:border-border-dark bg-white dark:bg-[#0a0a0a] text-text-primary dark:text-text-darkPrimary text-sm focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none transition-shadow"
                        />
                      </div>
                      <button
                        onClick={() => {
                          setWebsiteLinks(websiteLinks.filter((_, i) => i !== index));
                        }}
                        className="p-2 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors shrink-0"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                      </button>
                    </div>
                  ))}
                  <button
                    onClick={() => setWebsiteLinks([...websiteLinks, { label: '', url: '' }])}
                    className="w-full py-3 rounded-lg border-2 border-dashed border-border-light dark:border-border-dark text-text-secondary hover:text-primary hover:border-primary dark:hover:border-primary text-sm font-medium transition-colors flex items-center justify-center gap-2"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg>
                    Tambah Website
                  </button>
                </div>
                <div className="mt-8 flex justify-end">
                  <SaveButton status={saveStatus['links'] || 'idle'} onClick={() => handleSaveGroup('links')} />
                </div>
              </div>
            )}

            {/* Tab: Pengaturan Sistem */}
            {activeTab === 'system' && (
              <div className="p-6">
                <h2 className="text-lg font-bold text-text-primary dark:text-text-darkPrimary mb-1">⚙️ Pengaturan Sistem</h2>
                <p className="text-sm text-text-secondary mb-6">Konfigurasi umum dan pengaturan teknis website.</p>
                
                {/* Favicon Upload Section */}
                <div className="mb-8 p-4 rounded-xl border border-border-light dark:border-border-dark bg-gray-50/50 dark:bg-white/5">
                  <label className="text-sm font-semibold text-text-primary dark:text-text-darkPrimary mb-3 block">Favicon Website</label>
                  <div className="flex flex-col sm:flex-row gap-6 items-start text-center sm:text-left">
                    <div 
                      onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={handleFaviconDrop}
                      onClick={() => faviconInputRef.current?.click()}
                      className={`w-16 h-16 rounded-xl border-2 border-dashed flex items-center justify-center p-2 shadow-sm shrink-0 cursor-pointer transition-colors ${
                        isDragging ? 'border-primary bg-primary/5' : 'border-border-light dark:border-border-dark bg-white dark:bg-[#111] hover:border-primary/50'
                      }`}
                    >
                      {getValue('favicon_url') ? (
                        <img 
                          src={getValue('favicon_url').startsWith('/') ? `${SERVER_BASE_URL}${getValue('favicon_url')}` : getValue('favicon_url')} 
                          alt="Favicon" 
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <div className="text-center">
                          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="mx-auto text-text-secondary opacity-40"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>
                        </div>
                      )}
                    </div>
                    <div className="flex-1 space-y-3 w-full">
                      <div className="flex flex-wrap gap-2 justify-center sm:justify-start">
                        <input
                          ref={faviconInputRef}
                          type="file"
                          accept=".ico,.png,.jpg,.jpeg,.svg,.webp"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleFaviconUpload(file);
                            e.target.value = '';
                          }}
                        />
                        <button
                          onClick={() => faviconInputRef.current?.click()}
                          disabled={faviconUploadStatus === 'uploading'}
                          className="px-4 py-1.5 rounded-lg bg-primary text-white text-xs font-medium hover:bg-primary-hover transition-colors disabled:opacity-50"
                        >
                          {faviconUploadStatus === 'uploading' ? 'Mengupload...' : 'Ganti Favicon'}
                        </button>
                        {getValue('favicon_url') && (
                          <button
                            onClick={handleRemoveFavicon}
                            className="px-4 py-1.5 rounded-lg border border-red-200 text-red-500 text-xs font-medium hover:bg-red-50 transition-colors"
                          >
                            Hapus
                          </button>
                        )}
                      </div>
                      <p className="text-[10px] text-text-secondary italic">Disarankan format .ico atau .png transparan (Maks 2MB)</p>
                    </div>
                  </div>
                </div>

                {/* Parent Portal Notification Toggle */}
                <div className="mb-8 p-5 rounded-xl border border-indigo-200 dark:border-indigo-900/30 bg-indigo-50/30 dark:bg-indigo-900/10">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-lg">👨‍👩‍👧</span>
                    <h3 className="text-sm font-bold text-text-primary dark:text-text-darkPrimary">Notifikasi Portal Orang Tua</h3>
                  </div>
                  <p className="text-[11px] text-text-secondary mb-4">Aktifkan/nonaktifkan notifikasi otomatis ke orang tua saat anak terlambat atau tidak hadir.</p>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-text-primary dark:text-text-darkPrimary">📧 Notifikasi Email</p>
                        <p className="text-[10px] text-text-secondary">Kirim email ke orang tua saat anak Terlambat / Alpa</p>
                      </div>
                      <button
                        onClick={async () => {
                          const newVal = !parentNotifEmail;
                          setParentNotifEmail(newVal);
                          setParentNotifSaving(true);
                          try {
                            await apiClient('/parent-portal/admin/notif-settings', {
                              method: 'PUT', headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ emailEnabled: newVal, waEnabled: parentNotifWa }),
                            });
                          } catch { setParentNotifEmail(!newVal); }
                          setParentNotifSaving(false);
                        }}
                        disabled={parentNotifSaving}
                        className={`relative w-12 h-6 rounded-full transition-colors duration-200 ${parentNotifEmail ? 'bg-indigo-600' : 'bg-gray-300 dark:bg-gray-600'}`}
                      >
                        <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-transform duration-200 ${parentNotifEmail ? 'translate-x-6' : 'translate-x-0.5'}`} />
                      </button>
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-text-primary dark:text-text-darkPrimary">💬 Notifikasi WhatsApp</p>
                        <p className="text-[10px] text-text-secondary">Kirim pesan WA ke orang tua (memerlukan integrasi API WA)</p>
                      </div>
                      <button
                        onClick={async () => {
                          const newVal = !parentNotifWa;
                          setParentNotifWa(newVal);
                          setParentNotifSaving(true);
                          try {
                            await apiClient('/parent-portal/admin/notif-settings', {
                              method: 'PUT', headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ emailEnabled: parentNotifEmail, waEnabled: newVal }),
                            });
                          } catch { setParentNotifWa(!newVal); }
                          setParentNotifSaving(false);
                        }}
                        disabled={parentNotifSaving}
                        className={`relative w-12 h-6 rounded-full transition-colors duration-200 ${parentNotifWa ? 'bg-emerald-600' : 'bg-gray-300 dark:bg-gray-600'}`}
                      >
                        <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-transform duration-200 ${parentNotifWa ? 'translate-x-6' : 'translate-x-0.5'}`} />
                      </button>
                    </div>
                  </div>
                  <div className="mt-4 pt-3 border-t border-indigo-200/60 dark:border-indigo-900/40 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] text-text-secondary">Kelola akun login NISN wali murid & cetak kartu akses.</p>
                    <button
                      type="button"
                      onClick={() => navigate('/dashboard/students?openParentAccounts=1')}
                      className="px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold transition-colors"
                    >
                      Kelola Akun Orang Tua →
                    </button>
                  </div>
                </div>

                <div className="space-y-5">
                  {systemFields.map((field) => (
                    <InputField
                      key={field.key}
                      label={field.label}
                      value={getValue(field.key)}
                      onChange={(val) => setValue(field.key, val)}
                      placeholder={field.placeholder}
                      type={field.type || 'text'}
                      options={(field as any).options}
                    />
                  ))}
                </div>

                {/* Kontrol Notifikasi Update Aplikasi Android Play Store (Prototype C) */}
                <div className="mt-8 mb-6 p-5 sm:p-6 rounded-xl border border-emerald-200 dark:border-emerald-900/40 bg-emerald-50/40 dark:bg-emerald-900/10 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-lg">📱</span>
                        <h3 className="text-sm font-bold text-text-primary dark:text-text-darkPrimary">
                          Notifikasi Update Aplikasi Android (Play Store)
                        </h3>
                      </div>
                      <p className="text-[11px] text-text-secondary">
                        Tampilkan overlay redup Prototype C saat user membuka MANDALOTIM App Android versi lama agar langsung diarahkan ke Google Play Store.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setValue(
                          'mobile_update_enabled',
                          getValue('mobile_update_enabled') === 'true' ? 'false' : 'true'
                        )
                      }
                      aria-label="Aktifkan notifikasi update aplikasi Android"
                      className={`relative w-12 h-6 rounded-full transition-colors duration-200 shrink-0 ${
                        getValue('mobile_update_enabled') === 'true'
                          ? 'bg-emerald-600'
                          : 'bg-gray-300 dark:bg-gray-600'
                      }`}
                    >
                      <div
                        className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-transform duration-200 ${
                          getValue('mobile_update_enabled') === 'true'
                            ? 'translate-x-6'
                            : 'translate-x-0.5'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-text-primary dark:text-text-darkPrimary">
                        Version Code Terbaru (Play Store)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={getValue('mobile_latest_version_code')}
                        onChange={(e) => setValue('mobile_latest_version_code', e.target.value)}
                        placeholder="11"
                        className="w-full px-3.5 py-2 rounded-lg border border-border-light dark:border-border-dark bg-white dark:bg-[#111] text-sm"
                      />
                      <span className="text-[10px] text-text-secondary">
                        v1.0.5=8, v1.0.6=9, v1.0.7=10, v1.0.8=11, v1.0.9=12
                      </span>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-text-primary dark:text-text-darkPrimary">
                        Nama Versi Terbaru (versionName)
                      </label>
                      <input
                        type="text"
                        value={getValue('mobile_latest_version_name')}
                        onChange={(e) => setValue('mobile_latest_version_name', e.target.value)}
                        placeholder="1.0.8"
                        className="w-full px-3.5 py-2 rounded-lg border border-border-light dark:border-border-dark bg-white dark:bg-[#111] text-sm"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-text-primary dark:text-text-darkPrimary">
                        Batas Minimum Version Code (Wajib Update)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={getValue('mobile_min_supported_version_code')}
                        onChange={(e) => setValue('mobile_min_supported_version_code', e.target.value)}
                        placeholder="1"
                        className="w-full px-3.5 py-2 rounded-lg border border-border-light dark:border-border-dark bg-white dark:bg-[#111] text-sm"
                      />
                      <span className="text-[10px] text-text-secondary">
                        APK di bawah angka ini wajib update (tanpa tombol Lewati)
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-text-primary dark:text-text-darkPrimary">
                        Judul Notifikasi
                      </label>
                      <input
                        type="text"
                        value={getValue('mobile_update_title')}
                        onChange={(e) => setValue('mobile_update_title', e.target.value)}
                        placeholder="Pembaruan Aplikasi Tersedia"
                        className="w-full px-3.5 py-2 rounded-lg border border-border-light dark:border-border-dark bg-white dark:bg-[#111] text-sm"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-text-primary dark:text-text-darkPrimary">
                        URL Google Play Store Aplikasi
                      </label>
                      <input
                        type="url"
                        value={getValue('mobile_playstore_url')}
                        onChange={(e) => setValue('mobile_playstore_url', e.target.value)}
                        placeholder="https://play.google.com/store/apps/details?id=id.sch.mandualotim.app"
                        className="w-full px-3.5 py-2 rounded-lg border border-border-light dark:border-border-dark bg-white dark:bg-[#111] text-sm"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-text-primary dark:text-text-darkPrimary">
                        Kalimat Ajakan Update
                      </label>
                      <textarea
                        rows={3}
                        value={getValue('mobile_update_message')}
                        onChange={(e) => setValue('mobile_update_message', e.target.value)}
                        placeholder="Perbarui MANDALOTIM App ke versi terbaru lewat Google Play Store."
                        className="w-full px-3.5 py-2 rounded-lg border border-border-light dark:border-border-dark bg-white dark:bg-[#111] text-sm"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-text-primary dark:text-text-darkPrimary">
                        Poin Pembaruan &quot;Apa yang Baru&quot; (1 baris per poin)
                      </label>
                      <textarea
                        rows={3}
                        value={getValue('mobile_update_changelog')}
                        onChange={(e) => setValue('mobile_update_changelog', e.target.value)}
                        placeholder="Presensi Kegiatan Eksternal GPS & Selfie Langsung"
                        className="w-full px-3.5 py-2 rounded-lg border border-border-light dark:border-border-dark bg-white dark:bg-[#111] text-sm"
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-10 mb-6 p-6 rounded-xl border border-border-light dark:border-border-dark bg-gray-50/50 dark:bg-white/5">
                  <h3 className="text-md font-bold text-text-primary dark:text-text-darkPrimary mb-2">🖼️ Foto Slider Banner Halaman Depan</h3>
                  <p className="text-sm text-text-secondary mb-6">Upload gambar foto (Landscape 16:9 disarankan) untuk Slider. Jika Animasi Kartun dinonaktifkan di Pengaturan Sistem di atas, gambar-gambar ini akan digunakan.</p>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {[1, 2, 3, 4].map(idx => (
                      <HeroImageSlot 
                        key={idx}
                        index={idx}
                        value={getValue(`hero_image_${idx}`)}
                        isUploading={!!heroUploadStatus[idx]}
                        onUpload={(f) => handleHeroUpload(idx, f)}
                        onRemove={() => handleRemoveHeroList(idx)}
                      />
                    ))}
                  </div>
                </div>

                {/* Database Backup */}
                <div className="mt-8 mb-6 p-6 rounded-xl border border-red-200 dark:border-red-900/30 bg-red-50/50 dark:bg-red-900/10">
                  <div className="flex items-center gap-3 mb-2">
                    <span className="text-xl">💾</span>
                    <h3 className="text-md font-bold text-red-700 dark:text-red-400">Backup Database Sistem</h3>
                  </div>
                  <p className="text-sm text-red-600/80 dark:text-red-300/80 mb-4">
                    Unduh seluruh data (Profil, Akademik, dll) ke dalam file JSON. Pastikan untuk menyimpan file ini di tempat yang aman.
                  </p>
                  <button
                    onClick={() => {
                      window.open(`${API_BASE_URL}/system/backup`, '_blank');
                    }}
                    className="px-6 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium transition-colors flex items-center gap-2"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                    Download Backup (.JSON)
                  </button>
                </div>

                <div className="mt-8 flex justify-end">
                  <SaveButton status={saveStatus['system'] || 'idle'} onClick={() => handleSaveGroup('system')} />
                </div>
              </div>
            )}
          </div>
        </div>

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(4px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
};
