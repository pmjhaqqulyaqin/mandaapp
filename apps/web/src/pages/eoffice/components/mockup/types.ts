export type MockDraftType = 'SD' | 'ND' | 'ST' | 'SKet' | 'BA' | 'SE' | 'SPTJM';

export type MandatJenis = 'langsung' | 'an' | 'ub' | 'plt' | 'plh';

export type DerajatCode = 'B' | 'T' | 'R' | 'SR';

export type ParafStatus = 'disetujui' | 'menunggu' | 'revisi';

export interface ParafLogItem {
  id: string;
  jabatan: string;
  nama: string;
  status: ParafStatus;
  timestamp?: string;
  catatan?: string;
}

export interface KodeJabatanOption {
  id?: string;
  kode: string;
  namaJabatan: string;
  jabatanTampil: string;
  isDefault?: boolean;
  isMandatDefault?: boolean;
  aktif?: boolean;
}

export interface MockupDraftState {
  draftType: MockDraftType;
  nomorSurat: string;
  derajatKode: DerajatCode;
  nomorSalinan: string;
  sifat: string;
  tanggalNaskah: string;
  tempatTerbit: string;
  lampiranCount: number;
  satuanLampiran: string;
  perihal: string;
  tujuan: string;
  dariNota: string;
  dasarNaskah: string;
  petugasList: string;
  isiDraft: string;
  tembusanList: string;
  mandatJenis: MandatJenis;
  pemberiMandatJabatan: string;
  pelaksanaJabatan: string;
  penandatanganNama: string;
  penandatanganNip: string;
  useQrTte: boolean;
  showParafOnPaper: boolean;
  showPageNumberPreview: boolean;
}

export interface QrSimulationPayload {
  mode: 'MOCKUP_TTE_PMA_12_2026';
  bsreLiveConnected: false;
  nomor: string;
  jenisNaskah: string;
  derajat: DerajatCode;
  perihal: string;
  penandatanganTanpaGelar: string;
  nip: string;
  jabatanPenandatangan: string;
  mandat: MandatJenis;
  parafSummary: string;
  instansi: string;
  documentSha256Sim: string;
  signedAtIso: string;
}
