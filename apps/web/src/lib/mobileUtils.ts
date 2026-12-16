import { Capacitor } from '@capacitor/core';
import { toast } from 'sonner';

/**
 * Mendownload atau membagikan blob file.
 * Di native android/iOS, fitur Download standard HTML5 diblokir oleh WebView.
 * Jadi kita menggunakan Web Share API untuk memunculkan dialog "Simpan ke / Bagikan"
 */
export const downloadOrShareBlob = async (blob: Blob, filename: string) => {
  if (Capacitor.isNativePlatform() && navigator.share) {
    try {
      // Konversi Blob menjadi File object yang didukung Web Share API
      const file = new File([blob], filename, { type: blob.type || 'application/octet-stream' });
      
      // Mengecek apakah browser mensupport sharing file ini
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `Simpan/Bagikan ${filename}`,
        });
        return;
      }
    } catch (error: any) {
      // User membatalkan dialog share (AbortError) bukanlah error yang harus dilaporkan
      if (error.name !== 'AbortError' && error.name !== 'NotAllowedError') {
        console.error('Share error:', error);
        toast.error('Gagal membagikan atau menyimpan file.');
      }
      return; 
    }
  }

  // Fallback ke perilaku browser standar (PC / Chrome Mobile)
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => window.URL.revokeObjectURL(url), 1000);
};

/**
 * Fetch file dari URL, lalu trigger download/share.
 * Ini untuk mengatasi window.open() yang memblokir proses download di Webview APK.
 */
export const downloadFileFromUrl = async (url: string, filename: string) => {
  // Jika desktop, cukup pakai window.open untuk simple trigger download (jika URL tsb diset attachment oleh server)
  if (!Capacitor.isNativePlatform()) {
    window.open(url, '_blank');
    return;
  }

  try {
    toast.loading('Menyiapkan file...', { id: 'download-file' });
    const response = await fetch(url);
    if (!response.ok) throw new Error('Gagal mengambil file dari server');
    
    const blob = await response.blob();
    toast.dismiss('download-file');
    await downloadOrShareBlob(blob, filename);
  } catch (error) {
    console.error('Download fetch error:', error);
    toast.error('Gagal menyiapkan file dari server.', { id: 'download-file' });
    // Fallback buka url biasa jika gagal
    window.open(url, '_blank');
  }
};

/**
 * Deteksi apakah perangkat saat ini berada di aplikasi native Capacitor atau browser mobile/HP
 * yang mendukung unduhan langsung via HTTPS DownloadManager (muncul di panel notifikasi HP).
 */
export const isMobileDownloadPreferred = (): boolean => {
  if (Capacitor.isNativePlatform()) return true;
  if (typeof navigator === 'undefined') return false;
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent
  );
};

/**
 * Fetch file biner terautentikasi dari API backend (dengan credentials/cookie).
 * - Di HP/APK: validasi ringan (?dryRun=1) lalu memicu URL HTTPS langsung agar masuk
 *   DownloadManager sistem Android (muncul di panel notifikasi & bisa diklik buka).
 * - Di Desktop: unduh Blob lalu simpan standar browser.
 */
export const downloadBinaryFromApi = async (fullUrl: string, fallbackFilename: string): Promise<string> => {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Ekspor laporan membutuhkan koneksi internet.');
  }

  if (isMobileDownloadPreferred()) {
    const separator = fullUrl.includes('?') ? '&' : '?';
    const dryUrl = `${fullUrl}${separator}dryRun=1`;
    const checkRes = await fetch(dryUrl, { credentials: 'include' });
    if (!checkRes.ok) {
      let message = 'Gagal menyiapkan laporan';
      try {
        const errJson = await checkRes.json();
        if (errJson?.error || errJson?.message) {
          message = errJson.error || errJson.message;
        }
      } catch {
        // ignore non-json body
      }
      throw new Error(message);
    }

    let verifiedName = fallbackFilename;
    try {
      const checkJson = await checkRes.json();
      if (checkJson?.filename) {
        verifiedName = String(checkJson.filename);
      }
    } catch {
      // fallback to caller filename
    }

    // 1) Inside Capacitor APK WebView: window.open routes to BridgeWebViewClient
    //    and triggers MainActivity.downloadHttpFile (Android DownloadManager + System Notification).
    // 2) On Chrome Android mobile browser: hidden iframe triggers native Chrome DownloadManager
    //    with Content-Disposition: attachment (immune to async popup blockers, no page reload).
    if (Capacitor.isNativePlatform()) {
      window.open(fullUrl, '_blank');
    } else if (typeof navigator !== 'undefined' && /iPhone|iPad|iPod/i.test(navigator.userAgent)) {
      const a = document.createElement('a');
      a.href = fullUrl;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } else {
      const iframe = document.createElement('iframe');
      iframe.style.display = 'none';
      iframe.setAttribute('aria-hidden', 'true');
      iframe.src = fullUrl;
      document.body.appendChild(iframe);
      setTimeout(() => {
        if (iframe.parentNode) {
          iframe.parentNode.removeChild(iframe);
        }
      }, 60000);
    }
    return verifiedName;
  }

  const response = await fetch(fullUrl, { credentials: 'include' });
  if (!response.ok) {
    let message = 'Gagal mengunduh laporan';
    try {
      const errJson = await response.json();
      if (errJson?.error || errJson?.message) {
        message = errJson.error || errJson.message;
      }
    } catch {
      // ignore non-json body
    }
    throw new Error(message);
  }
  const blob = await response.blob();
  const disposition = response.headers.get('Content-Disposition');
  const fileName = disposition?.match(/filename="?([^"]+)"?/)?.[1] || fallbackFilename;
  await downloadOrShareBlob(blob, fileName);
  return fileName;
};
