import { Request, Response } from 'express';
import { EOfficeService, type EOfficeRequester } from './service';

function getRequester(req: Request): EOfficeRequester {
  return {
    id: req.authUser!.id,
    role: req.authUser!.role,
    name: req.authUser!.name,
  };
}

function getHttpStatus(error: any, fallback = 400): number {
  const msg = String(error?.message || '');
  if (msg.toLowerCase().includes('akses ditolak')) return 403;
  if (msg.toLowerCase().includes('tidak ditemukan')) return 404;
  return fallback;
}

export class EOfficeController {
  // --- Settings & Kode Jabatan ---
  static async getSettings(_req: Request, res: Response) {
    try {
      const result = await EOfficeService.getSettings();
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async updateSettings(req: Request, res: Response) {
    try {
      const result = await EOfficeService.updateSettings(req.authUser!.id, req.body);
      res.json(result);
    } catch (error: any) {
      res.status(getHttpStatus(error, 400)).json({ error: error.message });
    }
  }

  static async listKodeJabatans(_req: Request, res: Response) {
    try {
      const result = await EOfficeService.listKodeJabatans();
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async createKodeJabatan(req: Request, res: Response) {
    try {
      const result = await EOfficeService.createKodeJabatan(req.body);
      res.status(201).json(result);
    } catch (error: any) {
      res.status(getHttpStatus(error, 400)).json({ error: error.message });
    }
  }

  static async updateKodeJabatan(req: Request, res: Response) {
    try {
      const result = await EOfficeService.updateKodeJabatan(req.params.id, req.body);
      res.json(result);
    } catch (error: any) {
      res.status(getHttpStatus(error, 400)).json({ error: error.message });
    }
  }

  static async deleteKodeJabatan(req: Request, res: Response) {
    try {
      const result = await EOfficeService.deleteKodeJabatan(req.params.id);
      res.json(result);
    } catch (error: any) {
      res.status(getHttpStatus(error, 400)).json({ error: error.message });
    }
  }

  // --- Jenis Surat ---
  static async getJenisSurat(_req: Request, res: Response) {
    try {
      const result = await EOfficeService.getAllJenisSurat();
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async createJenisSurat(req: Request, res: Response) {
    try {
      const result = await EOfficeService.createJenisSurat(req.body);
      res.status(201).json(result);
    } catch (error: any) {
      res.status(getHttpStatus(error, 400)).json({ error: error.message });
    }
  }

  static async updateJenisSurat(req: Request, res: Response) {
    try {
      const result = await EOfficeService.updateJenisSurat(req.params.id, req.body);
      res.json(result);
    } catch (error: any) {
      res.status(getHttpStatus(error, 400)).json({ error: error.message });
    }
  }

  static async deleteJenisSurat(req: Request, res: Response) {
    try {
      await EOfficeService.deleteJenisSurat(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(getHttpStatus(error, 400)).json({ error: error.message });
    }
  }

  static async seedTemplates(_req: Request, res: Response) {
    try {
      const result = await EOfficeService.seedTemplates();
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  // --- Summary ---
  static async getSummary(req: Request, res: Response) {
    try {
      const result = await EOfficeService.getAgendaSummary(getRequester(req));
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  // --- Surat Keluar ---
  static async getSuratKeluar(req: Request, res: Response) {
    try {
      const result = await EOfficeService.geSuratKeluarList(getRequester(req));
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async previewNomorKeluar(req: Request, res: Response) {
    try {
      const result = await EOfficeService.previewNextNomor(req.body);
      res.json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  static async generateNomorKeluar(req: Request, res: Response) {
    try {
      const data = {
        ...req.body,
        userId: req.authUser!.id,
      };
      const result = await EOfficeService.generateNomor(data);
      res.status(201).json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  static async exportSuratKeluar(req: Request, res: Response) {
    try {
      const buffer = await EOfficeService.exportRekapSuratKeluar(getRequester(req));
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', 'attachment; filename="Rekap_Surat_Keluar.xlsx"');
      res.send(buffer);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async deleteSuratKeluar(req: Request, res: Response) {
    try {
      await EOfficeService.deleteSuratKeluar(req.params.id, getRequester(req));
      res.json({ success: true });
    } catch (error: any) {
      res.status(getHttpStatus(error, 500)).json({ error: error.message });
    }
  }

  static async uploadSuratKeluar(req: Request, res: Response) {
    try {
      const result = await EOfficeService.uploadSuratKeluar(req.params.id, req.file, getRequester(req));
      res.json({ success: true, ...result });
    } catch (error: any) {
      res.status(getHttpStatus(error, 400)).json({ error: error.message });
    }
  }

  static async updateSuratKeluar(req: Request, res: Response) {
    try {
      const result = await EOfficeService.updateSuratKeluar(req.params.id, req.body, getRequester(req));
      res.json({ success: true, data: result });
    } catch (error: any) {
      res.status(getHttpStatus(error, 400)).json({ error: error.message });
    }
  }

  // --- Surat Masuk & Disposisi ---
  static async getSuratMasuk(req: Request, res: Response) {
    try {
      const result = await EOfficeService.getSuratMasukList(getRequester(req));
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async createSuratMasuk(req: Request, res: Response) {
    try {
      const data = {
        ...req.body,
        userIdPenerima: req.authUser!.id,
      };
      const result = await EOfficeService.registerSuratMasuk(data);
      res.status(201).json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  static async exportSuratMasuk(req: Request, res: Response) {
    try {
      const buffer = await EOfficeService.exportRekapSuratMasuk(getRequester(req));
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', 'attachment; filename="Rekap_Surat_Masuk.xlsx"');
      res.send(buffer);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async deleteSuratMasuk(req: Request, res: Response) {
    try {
      await EOfficeService.deleteSuratMasuk(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(getHttpStatus(error, 500)).json({ error: error.message });
    }
  }

  static async uploadSuratMasuk(req: Request, res: Response) {
    try {
      const result = await EOfficeService.uploadSuratMasuk(req.params.id, req.file);
      res.json({ success: true, ...result });
    } catch (error: any) {
      res.status(getHttpStatus(error, 400)).json({ error: error.message });
    }
  }

  static async updateSuratMasuk(req: Request, res: Response) {
    try {
      const result = await EOfficeService.updateSuratMasuk(req.params.id, req.body);
      res.json({ success: true, data: result });
    } catch (error: any) {
      res.status(getHttpStatus(error, 400)).json({ error: error.message });
    }
  }

  static async createDisposisi(req: Request, res: Response) {
    try {
      const result = await EOfficeService.createDisposisi(req.params.id, getRequester(req), req.body);
      res.status(201).json(result);
    } catch (error: any) {
      res.status(getHttpStatus(error, 400)).json({ error: error.message });
    }
  }

  static async updateDisposisiStatus(req: Request, res: Response) {
    try {
      const result = await EOfficeService.updateDisposisiStatus(req.params.logId, getRequester(req), req.body);
      res.json(result);
    } catch (error: any) {
      res.status(getHttpStatus(error, 400)).json({ error: error.message });
    }
  }

  static async listDisposisiRecipients(_req: Request, res: Response) {
    try {
      const result = await EOfficeService.listDisposisiRecipients();
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  // --- KKA ---
  static async getKka(_req: Request, res: Response) {
    try {
      const result = await EOfficeService.getAllKka();
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async createKka(req: Request, res: Response) {
    try {
      const result = await EOfficeService.createKka(req.body);
      res.status(201).json(result);
    } catch (error: any) {
      res.status(getHttpStatus(error, 400)).json({ error: error.message });
    }
  }

  static async updateKka(req: Request, res: Response) {
    try {
      const result = await EOfficeService.updateKka(req.params.id, req.body);
      res.json(result);
    } catch (error: any) {
      res.status(getHttpStatus(error, 400)).json({ error: error.message });
    }
  }

  static async deleteKka(req: Request, res: Response) {
    try {
      await EOfficeService.deleteKka(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(getHttpStatus(error, 500)).json({ error: error.message });
    }
  }
}
