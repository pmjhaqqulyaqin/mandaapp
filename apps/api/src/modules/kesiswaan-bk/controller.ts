import { Request, Response } from "express";
import { resolveKbkAccess, type KbkAccessProfile } from "./permissions";
import { KesiswaanBkService } from "./service";

function getAccess(req: Request): Promise<KbkAccessProfile> {
  if ((req as any).kbkAccess) return Promise.resolve((req as any).kbkAccess);
  return resolveKbkAccess(req.authUser!.id, req.authUser!.role);
}

export class KesiswaanBkController {
  static async getMyAccess(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      res.json(access);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  }

  static async getDashboard(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      res.json(await KesiswaanBkService.getDashboardSummary(access));
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  }

  static async getSettings(_req: Request, res: Response) {
    try {
      res.json(await KesiswaanBkService.getSettings());
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  }

  static async updateSettings(req: Request, res: Response) {
    try {
      res.json(await KesiswaanBkService.updateSettings(req.authUser!.id, req.body));
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  }

  static async listOfficers(_req: Request, res: Response) {
    try {
      res.json(await KesiswaanBkService.listOfficers());
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  }

  static async upsertOfficer(req: Request, res: Response) {
    try {
      res.status(201).json(await KesiswaanBkService.upsertOfficer(req.body));
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  }

  static async deleteOfficer(req: Request, res: Response) {
    try {
      res.json(await KesiswaanBkService.deleteOfficer(req.params.id));
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  }

  static async listKelasBinaan(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      res.json(await KesiswaanBkService.listKelasBinaan(access));
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  }

  static async listRiwayatAbsensi(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      res.json(await KesiswaanBkService.listRiwayatAbsensi(access, req.query.tanggal as string, req.query.classId as string));
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  }

  static async submitKoreksiAbsensi(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      res.status(201).json(await KesiswaanBkService.submitKoreksiAbsensi(access, req.body));
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  }

  static async listPiketJadwal(_req: Request, res: Response) {
    try {
      res.json(await KesiswaanBkService.listPiketJadwal());
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  }

  static async createPiketJadwal(req: Request, res: Response) {
    try {
      res.status(201).json(await KesiswaanBkService.createPiketJadwal(req.body));
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  }

  static async deletePiketJadwal(req: Request, res: Response) {
    try {
      res.json(await KesiswaanBkService.deletePiketJadwal(req.params.id));
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  }

  static async listPerizinan(req: Request, res: Response) {
    try {
      res.json(await KesiswaanBkService.listPerizinan(req.query.jenis as string));
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  }

  static async createPerizinan(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      res.status(201).json(await KesiswaanBkService.createPerizinan(access, req.body));
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  }

  static async markPermissionReturned(req: Request, res: Response) {
    try {
      res.json(await KesiswaanBkService.markPermissionReturned(req.params.id));
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  }

  static async listKamusPelanggaran(_req: Request, res: Response) {
    try {
      res.json(await KesiswaanBkService.listKamusPelanggaran());
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  }

  static async createKamusPelanggaran(req: Request, res: Response) {
    try {
      res.status(201).json(await KesiswaanBkService.createKamusPelanggaran(req.body));
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  }

  static async listPelanggaran(_req: Request, res: Response) {
    try {
      res.json(await KesiswaanBkService.listPelanggaran());
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  }

  static async createPelanggaran(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      res.status(201).json(await KesiswaanBkService.createPelanggaran(access, req.body));
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  }

  static async listSp(_req: Request, res: Response) {
    try {
      res.json(await KesiswaanBkService.listSp());
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  }

  static async createSp(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      res.status(201).json(await KesiswaanBkService.createSp(access, req.body));
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  }

  static async approveSp(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      res.json(await KesiswaanBkService.approveSp(access, req.params.id));
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  }

  static async listBkCases(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      res.json(await KesiswaanBkService.listBkCases(access));
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  }

  static async getBkCaseDetail(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const detail = await KesiswaanBkService.getBkCaseDetail(access, req.params.id);
      if (!detail) return res.status(404).json({ error: "Kasus BK tidak ditemukan." });
      res.json(detail);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  }

  static async addBkSession(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      res.status(201).json(await KesiswaanBkService.addBkSession(access, req.body));
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  }

  static async listHomeVisits(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      res.json(await KesiswaanBkService.listHomeVisits(access));
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  }

  static async createHomeVisit(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      res.status(201).json(await KesiswaanBkService.createHomeVisit(access, req.body));
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  }

  static async listPsikotes(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      res.json(await KesiswaanBkService.listPsikotes(access));
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  }

  static async previewImport(req: Request, res: Response) {
    try {
      if (!req.file?.buffer) return res.status(400).json({ error: "File Excel wajib diunggah." });
      const kind = (req.body.kind || "psikotes") as "psikotes" | "penerimaan_pt";
      res.json(await KesiswaanBkService.previewImportExcel(kind, req.file.buffer));
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  }

  static async commitImport(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      res.status(201).json(await KesiswaanBkService.commitImportExcel(access, req.body.kind, req.body.fileName, req.body.rows));
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  }

  static async listPenerimaanPt(_req: Request, res: Response) {
    try {
      res.json(await KesiswaanBkService.listPenerimaanPt());
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  }

  static async createPenerimaanPt(req: Request, res: Response) {
    try {
      res.status(201).json(await KesiswaanBkService.createPenerimaanPt(req.body));
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  }

  static async setPtFinalChoice(req: Request, res: Response) {
    try {
      res.json(await KesiswaanBkService.setPtFinalChoice(req.params.id));
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  }
}
