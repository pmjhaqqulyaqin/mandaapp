import React, { useCallback, useEffect, useState } from 'react';
import {
  Calendar,
  Copy,
  Edit2,
  MapPin,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmSheet } from '@/components/mobile/ConfirmSheet';
import { extAttendanceApi, fetchEmployeesForSelector } from './api';
import { LocationMapPicker } from './LocationMapPicker';
import type { ExtAttendanceEventItem, ExtLocationMaster } from './types';

interface Props {
  isAdmin: boolean;
  onSelectEventForMonitor?: (eventId: string) => void;
}

const DEFAULT_LAT = -8.56782;
const DEFAULT_LNG = 116.53184;

export const AdminEventsAndLocationsTab: React.FC<Props> = ({
  isAdmin,
  onSelectEventForMonitor,
}) => {
  const [section, setSection] = useState<'events' | 'locations'>('events');
  const [loading, setLoading] = useState(true);
  const [events, setEvents] = useState<ExtAttendanceEventItem[]>([]);
  const [locations, setLocations] = useState<ExtLocationMaster[]>([]);
  const [employees, setEmployees] = useState<
    Array<{ id: string; name: string; nip?: string | null; position?: string | null; type?: string }>
  >([]);

  // Event Form Sheet
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [eventForm, setEventForm] = useState({
    title: '',
    description: '',
    eventType: 'Rapat Dinas / Apel',
    organizer: 'MAN 2 Lombok Timur',
    eventDate: new Date().toISOString().slice(0, 10),
    startTime: '07:00',
    endTime: '12:00',
    checkinOpenTime: '06:30',
    checkinCloseTime: '09:00',
    locationId: '',
    locationName: '',
    locationAddress: '',
    snapshotLat: DEFAULT_LAT,
    snapshotLng: DEFAULT_LNG,
    snapshotRadiusMeters: 100,
    maxAccuracyOverride: 50,
    targetMode: 'all_active_staff',
    status: 'published',
    participantEmployeeIds: [] as string[],
  });
  const [empSearch, setEmpSearch] = useState('');
  const [savingEvent, setSavingEvent] = useState(false);

  // Location Form Sheet
  const [locModalOpen, setLocModalOpen] = useState(false);
  const [editingLocId, setEditingLocId] = useState<string | null>(null);
  const [locForm, setLocForm] = useState({
    name: '',
    address: '',
    latitude: DEFAULT_LAT,
    longitude: DEFAULT_LNG,
    radiusMeters: 100,
    maxAccuracyMeters: 50,
    notes: '',
    isActive: true,
  });
  const [savingLoc, setSavingLoc] = useState(false);

  // Delete confirmations
  const [deleteTarget, setDeleteTarget] = useState<{
    kind: 'event' | 'location';
    id: string;
    name: string;
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [evRes, locRes, empRes] = await Promise.all([
        extAttendanceApi.listAdminEvents(),
        extAttendanceApi.listLocations(false),
        isAdmin ? fetchEmployeesForSelector() : Promise.resolve([]),
      ]);
      setEvents(evRes.events);
      setLocations(locRes);
      setEmployees(empRes);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal memuat data kegiatan dan lokasi.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toWitaHm = (iso: string, fallback: string) => {
    try {
      const d = new Date(iso);
      const s = d.toLocaleTimeString('en-GB', {
        timeZone: 'Asia/Makassar',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
      return s.length === 5 ? s : fallback;
    } catch {
      return fallback;
    }
  };

  const openCreateEvent = () => {
    const firstLoc = locations.find((l) => l.isActive);
    setEditingEventId(null);
    setEventForm({
      title: '',
      description: '',
      eventType: 'Apel / Upacara Resmi',
      organizer: 'MAN 2 Lombok Timur',
      eventDate: new Date().toISOString().slice(0, 10),
      startTime: '07:30',
      endTime: '11:30',
      checkinOpenTime: '06:30',
      checkinCloseTime: '09:00',
      locationId: firstLoc?.id || '',
      locationName: firstLoc?.name || '',
      locationAddress: firstLoc?.address || '',
      snapshotLat: firstLoc?.latitude ?? DEFAULT_LAT,
      snapshotLng: firstLoc?.longitude ?? DEFAULT_LNG,
      snapshotRadiusMeters: firstLoc?.radiusMeters ?? 100,
      maxAccuracyOverride: firstLoc?.maxAccuracyMeters ?? 50,
      targetMode: 'all_active_staff',
      status: 'published',
      participantEmployeeIds: [],
    });
    setEventModalOpen(true);
  };

  const openEditEvent = (ev: ExtAttendanceEventItem) => {
    setEditingEventId(ev.id);
    setEventForm({
      title: ev.title,
      description: ev.description || '',
      eventType: ev.eventType || 'Kegiatan Eksternal',
      organizer: ev.organizer || 'MAN 2 Lombok Timur',
      eventDate: ev.eventDate,
      startTime: ev.startTime,
      endTime: ev.endTime,
      checkinOpenTime: toWitaHm(ev.checkinOpenAt, ev.startTime),
      checkinCloseTime: toWitaHm(ev.checkinCloseAt, ev.endTime),
      locationId: ev.locationId || '',
      locationName: ev.locationNameSnapshot,
      locationAddress: ev.locationAddressSnapshot || '',
      snapshotLat: ev.snapshotLat,
      snapshotLng: ev.snapshotLng,
      snapshotRadiusMeters: ev.snapshotRadiusMeters,
      maxAccuracyOverride: ev.maxAccuracyOverride ?? 50,
      targetMode: ev.targetMode,
      status: ev.status,
      participantEmployeeIds: ev.participantEmployeeIds || [],
    });
    setEventModalOpen(true);
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingEvent(true);
    try {
      const payload = {
        ...eventForm,
        locationId: eventForm.locationId || null,
        snapshotLat: Number(eventForm.snapshotLat),
        snapshotLng: Number(eventForm.snapshotLng),
        snapshotRadiusMeters: Number(eventForm.snapshotRadiusMeters),
        maxAccuracyOverride: Number(eventForm.maxAccuracyOverride),
      };
      if (editingEventId) {
        await extAttendanceApi.updateEvent(editingEventId, payload);
        toast.success('Kegiatan berhasil diperbarui.');
      } else {
        await extAttendanceApi.createEvent(payload);
        toast.success('Kegiatan baru berhasil dibuat.');
      }
      setEventModalOpen(false);
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menyimpan kegiatan.');
    } finally {
      setSavingEvent(false);
    }
  };

  const handleDuplicate = async (ev: ExtAttendanceEventItem) => {
    try {
      await extAttendanceApi.duplicateEvent(ev.id);
      toast.success(`"${ev.title}" berhasil diduplikasi sebagai Draft.`);
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menduplikasi kegiatan.');
    }
  };

  const openCreateLocation = () => {
    setEditingLocId(null);
    setLocForm({
      name: '',
      address: '',
      latitude: DEFAULT_LAT,
      longitude: DEFAULT_LNG,
      radiusMeters: 100,
      maxAccuracyMeters: 50,
      notes: '',
      isActive: true,
    });
    setLocModalOpen(true);
  };

  const openEditLocation = (loc: ExtLocationMaster) => {
    setEditingLocId(loc.id);
    setLocForm({
      name: loc.name,
      address: loc.address || '',
      latitude: loc.latitude,
      longitude: loc.longitude,
      radiusMeters: loc.radiusMeters,
      maxAccuracyMeters: loc.maxAccuracyMeters,
      notes: loc.notes || '',
      isActive: loc.isActive,
    });
    setLocModalOpen(true);
  };

  const handleSaveLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingLoc(true);
    try {
      const payload = {
        ...locForm,
        latitude: Number(locForm.latitude),
        longitude: Number(locForm.longitude),
        radiusMeters: Number(locForm.radiusMeters),
        maxAccuracyMeters: Number(locForm.maxAccuracyMeters),
      };
      if (editingLocId) {
        await extAttendanceApi.updateLocation(editingLocId, payload);
        toast.success('Master lokasi berhasil diperbarui.');
      } else {
        await extAttendanceApi.createLocation(payload);
        toast.success('Master lokasi berhasil ditambahkan.');
      }
      setLocModalOpen(false);
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menyimpan lokasi.');
    } finally {
      setSavingLoc(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      if (deleteTarget.kind === 'event') {
        const res = await extAttendanceApi.deleteEvent(deleteTarget.id);
        toast.success(
          res.archived
            ? 'Kegiatan memiliki riwayat presensi sehingga diarsipkan aman.'
            : 'Kegiatan dihapus.'
        );
      } else {
        const res = await extAttendanceApi.deleteLocation(deleteTarget.id);
        toast.success(res.archived ? 'Lokasi dinonaktifkan karena sudah dipakai kegiatan.' : 'Lokasi dihapus.');
      }
      setDeleteTarget(null);
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menghapus data.');
    }
  };

  const filteredEmployees = employees.filter(
    (emp) =>
      !empSearch.trim() ||
      emp.name.toLowerCase().includes(empSearch.toLowerCase()) ||
      (emp.nip || '').includes(empSearch)
  );

  return (
    <div className="space-y-4">
      {/* Header Switch */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="inline-flex p-1 rounded-xl bg-[#EEF3F0] dark:bg-[#182921] border border-[#DCE5E0] dark:border-[#273B31]">
          <button
            type="button"
            onClick={() => setSection('events')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
              section === 'events'
                ? 'bg-white dark:bg-[#121D18] text-primary shadow-sm'
                : 'text-text-secondary dark:text-text-darkSecondary'
            }`}
          >
            <Calendar size={14} />
            <span>Kegiatan ({events.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('locations')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
              section === 'locations'
                ? 'bg-white dark:bg-[#121D18] text-primary shadow-sm'
                : 'text-text-secondary dark:text-text-darkSecondary'
            }`}
          >
            <MapPin size={14} />
            <span>Master Lokasi ({locations.length})</span>
          </button>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={section === 'events' ? openCreateEvent : openCreateLocation}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
          >
            <Plus size={15} />
            <span>{section === 'events' ? 'Tambah Kegiatan' : 'Tambah Lokasi'}</span>
          </button>
        )}
      </div>

      {loading ? (
        <div className="h-40 rounded-2xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] animate-pulse" />
      ) : section === 'events' ? (
        <div className="space-y-3">
          {events.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] p-8 text-center text-xs text-text-secondary">
              Belum ada kegiatan eksternal yang dibuat.
            </div>
          ) : (
            events.map((ev) => (
              <div
                key={ev.id}
                className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                        ev.status === 'published'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : ev.status === 'draft'
                          ? 'bg-slate-100 text-slate-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {ev.status}
                    </span>
                    <span className="text-[11px] font-semibold text-primary">
                      {ev.eventDate} • {ev.startTime}-{ev.endTime} WITA
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-text-primary dark:text-text-darkPrimary">
                    {ev.title}
                  </h4>
                  <p className="text-xs text-text-secondary dark:text-text-darkSecondary">
                    <MapPin size={12} className="inline mr-1 text-primary" />
                    {ev.locationNameSnapshot} (Radius {ev.snapshotRadiusMeters} m) • Peserta:{' '}
                    <b>{ev.stats?.presentCount || 0}</b> / {ev.stats?.totalParticipants || 0} Hadir
                  </p>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                  {onSelectEventForMonitor && (
                    <button
                      type="button"
                      onClick={() => onSelectEventForMonitor(ev.id)}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#ECFDF5] text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 text-xs font-bold flex items-center gap-1"
                    >
                      <Users size={13} />
                      <span>Monitor</span>
                    </button>
                  )}
                  {isAdmin && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditEvent(ev)}
                        aria-label="Edit kegiatan"
                        className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] text-xs font-semibold hover:bg-[#F2F6F4] flex items-center gap-1"
                      >
                        <Edit2 size={13} />
                        <span className="hidden sm:inline">Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicate(ev)}
                        aria-label="Duplikasi kegiatan"
                        className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] text-xs font-semibold hover:bg-[#F2F6F4] flex items-center gap-1"
                      >
                        <Copy size={13} />
                        <span className="hidden sm:inline">Salin</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteTarget({ kind: 'event', id: ev.id, name: ev.title })
                        }
                        aria-label="Hapus kegiatan"
                        className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-red-200 text-red-600 text-xs font-semibold hover:bg-red-50 flex items-center"
                      >
                        <Trash2 size={13} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {locations.map((loc) => (
            <div
              key={loc.id}
              className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] p-4 space-y-2 shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-text-primary dark:text-text-darkPrimary">
                    {loc.name}
                  </h4>
                  <p className="text-xs text-text-secondary mt-0.5">{loc.address || '-'}</p>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    loc.isActive
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {loc.isActive ? 'Aktif' : 'Nonaktif'}
                </span>
              </div>
              <div className="text-[11px] font-mono text-text-secondary">
                {loc.latitude.toFixed(6)}, {loc.longitude.toFixed(6)} • Radius {loc.radiusMeters} m •
                Maks Akurasi {loc.maxAccuracyMeters} m
              </div>
              {isAdmin && (
                <div className="flex items-center justify-end gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => openEditLocation(loc)}
                    className="min-h-[36px] px-3 py-1 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] text-xs font-bold flex items-center gap-1"
                  >
                    <Edit2 size={13} />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDeleteTarget({ kind: 'location', id: loc.id, name: loc.name })
                    }
                    className="min-h-[36px] px-2.5 py-1 rounded-xl border border-red-200 text-red-600 text-xs font-bold"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* EVENT FORM MODAL */}
      {eventModalOpen && (
        <div
          className="mp-mobile-overlay-sheet fixed inset-0 z-[2100] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => !savingEvent && setEventModalOpen(false)}
        >
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" aria-hidden="true" />
          <form
            onSubmit={handleSaveEvent}
            data-mp-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-2xl max-h-[88dvh] flex flex-col bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[#DCE5E0] dark:border-[#273B31] flex items-center justify-between shrink-0">
              <h3 className="text-base font-bold text-text-primary dark:text-text-darkPrimary">
                {editingEventId ? 'Edit Kegiatan Eksternal' : 'Buat Kegiatan Eksternal Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setEventModalOpen(false)}
                className="p-2 rounded-lg text-gray-400"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto flex-1 min-h-0 custom-scrollbar text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <label className="font-bold">Nama Kegiatan *</label>
                  <input
                    required
                    value={eventForm.title}
                    onChange={(e) => setEventForm((f) => ({ ...f, title: e.target.value }))}
                    placeholder="Misal: Apel Hari Amal Bakti Kemenag"
                    className="w-full min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#182921] px-3"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold">Jenis Kegiatan</label>
                  <input
                    value={eventForm.eventType}
                    onChange={(e) => setEventForm((f) => ({ ...f, eventType: e.target.value }))}
                    className="w-full min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#182921] px-3"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold">Penyelenggara</label>
                  <input
                    value={eventForm.organizer}
                    onChange={(e) => setEventForm((f) => ({ ...f, organizer: e.target.value }))}
                    className="w-full min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#182921] px-3"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold">Tanggal Kegiatan *</label>
                  <input
                    type="date"
                    required
                    value={eventForm.eventDate}
                    onChange={(e) => setEventForm((f) => ({ ...f, eventDate: e.target.value }))}
                    className="w-full min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#182921] px-3"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold">Status Publikasi</label>
                  <select
                    value={eventForm.status}
                    onChange={(e) => setEventForm((f) => ({ ...f, status: e.target.value }))}
                    className="w-full min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#182921] px-3"
                  >
                    <option value="published">Published (Tampil ke Peserta)</option>
                    <option value="draft">Draft (Disembunyikan)</option>
                    <option value="closed">Closed (Ditutup Manual)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="font-bold">Jam Acara Mulai - Selesai (WITA)</label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="time"
                      value={eventForm.startTime}
                      onChange={(e) => setEventForm((f) => ({ ...f, startTime: e.target.value }))}
                      className="min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#182921] px-2.5"
                    />
                    <input
                      type="time"
                      value={eventForm.endTime}
                      onChange={(e) => setEventForm((f) => ({ ...f, endTime: e.target.value }))}
                      className="min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#182921] px-2.5"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-emerald-700 dark:text-emerald-400">
                    Jendela Buka - Tutup Presensi (WITA)
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="time"
                      value={eventForm.checkinOpenTime}
                      onChange={(e) =>
                        setEventForm((f) => ({ ...f, checkinOpenTime: e.target.value }))
                      }
                      className="min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#182921] px-2.5"
                    />
                    <input
                      type="time"
                      value={eventForm.checkinCloseTime}
                      onChange={(e) =>
                        setEventForm((f) => ({ ...f, checkinCloseTime: e.target.value }))
                      }
                      className="min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#182921] px-2.5"
                    />
                  </div>
                </div>
              </div>

              {/* Lokasi & Geofence */}
              <div className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-3.5 space-y-3 bg-[#F8FAF9] dark:bg-[#16231D]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="font-bold">Pilih dari Master Lokasi (Opsional)</label>
                    <select
                      value={eventForm.locationId}
                      onChange={(e) => {
                        const loc = locations.find((l) => l.id === e.target.value);
                        setEventForm((f) => ({
                          ...f,
                          locationId: e.target.value,
                          locationName: loc ? loc.name : f.locationName,
                          locationAddress: loc ? loc.address || '' : f.locationAddress,
                          snapshotLat: loc ? loc.latitude : f.snapshotLat,
                          snapshotLng: loc ? loc.longitude : f.snapshotLng,
                          snapshotRadiusMeters: loc ? loc.radiusMeters : f.snapshotRadiusMeters,
                          maxAccuracyOverride: loc ? loc.maxAccuracyMeters : f.maxAccuracyOverride,
                        }));
                      }}
                      className="w-full min-h-[38px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] px-2.5"
                    >
                      <option value="">-- Titik Lokasi Kustom / Manual --</option>
                      {locations
                        .filter((l) => l.isActive)
                        .map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.name} ({l.radiusMeters} m)
                          </option>
                        ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold">Nama Lokasi Kegiatan *</label>
                    <input
                      required
                      value={eventForm.locationName}
                      onChange={(e) => setEventForm((f) => ({ ...f, locationName: e.target.value }))}
                      placeholder="Misal: Halaman Kantor Kemenag Lotim"
                      className="w-full min-h-[38px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] px-2.5"
                    />
                  </div>
                </div>

                <LocationMapPicker
                  latitude={eventForm.snapshotLat}
                  longitude={eventForm.snapshotLng}
                  radiusMeters={eventForm.snapshotRadiusMeters}
                  onChange={(lat, lng) =>
                    setEventForm((f) => ({ ...f, snapshotLat: lat, snapshotLng: lng }))
                  }
                />

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="space-y-1">
                    <label className="font-bold">Latitude</label>
                    <input
                      type="number"
                      step="0.000001"
                      value={eventForm.snapshotLat}
                      onChange={(e) =>
                        setEventForm((f) => ({ ...f, snapshotLat: Number(e.target.value) }))
                      }
                      className="w-full min-h-[36px] rounded-lg border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] px-2 font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold">Longitude</label>
                    <input
                      type="number"
                      step="0.000001"
                      value={eventForm.snapshotLng}
                      onChange={(e) =>
                        setEventForm((f) => ({ ...f, snapshotLng: Number(e.target.value) }))
                      }
                      className="w-full min-h-[36px] rounded-lg border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] px-2 font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold">Radius (m)</label>
                    <input
                      type="number"
                      min={25}
                      max={2000}
                      value={eventForm.snapshotRadiusMeters}
                      onChange={(e) =>
                        setEventForm((f) => ({
                          ...f,
                          snapshotRadiusMeters: Number(e.target.value),
                        }))
                      }
                      className="w-full min-h-[36px] rounded-lg border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] px-2"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold">Maks Akurasi (m)</label>
                    <input
                      type="number"
                      min={5}
                      max={300}
                      value={eventForm.maxAccuracyOverride}
                      onChange={(e) =>
                        setEventForm((f) => ({
                          ...f,
                          maxAccuracyOverride: Number(e.target.value),
                        }))
                      }
                      className="w-full min-h-[36px] rounded-lg border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] px-2"
                    />
                  </div>
                </div>
              </div>

              {/* Peserta Kegiatan */}
              <div className="space-y-2">
                <label className="font-bold block">Peserta Wajib Hadir</label>
                <div className="flex items-center gap-3 flex-wrap">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="targetMode"
                      checked={eventForm.targetMode === 'all_active_staff'}
                      onChange={() =>
                        setEventForm((f) => ({ ...f, targetMode: 'all_active_staff' }))
                      }
                    />
                    <span className="font-semibold">Semua Guru &amp; Pegawai Aktif</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="targetMode"
                      checked={eventForm.targetMode === 'selected'}
                      onChange={() => setEventForm((f) => ({ ...f, targetMode: 'selected' }))}
                    />
                    <span className="font-semibold">
                      Pilih Pegawai Tertentu ({eventForm.participantEmployeeIds.length})
                    </span>
                  </label>
                </div>

                {eventForm.targetMode === 'selected' && (
                  <div className="rounded-xl border border-[#DCE5E0] dark:border-[#273B31] p-3 space-y-2">
                    <div className="relative">
                      <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        value={empSearch}
                        onChange={(e) => setEmpSearch(e.target.value)}
                        placeholder="Cari nama pegawai atau NIP..."
                        className="w-full min-h-[36px] rounded-lg border border-[#DCE5E0] dark:border-[#273B31] pl-8 pr-3 bg-white dark:bg-[#182921]"
                      />
                    </div>
                    <div className="max-h-40 overflow-y-auto space-y-1">
                      {filteredEmployees.map((emp) => {
                        const checked = eventForm.participantEmployeeIds.includes(emp.id);
                        return (
                          <label
                            key={emp.id}
                            className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-[#F2F6F4] dark:hover:bg-[#182921] cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                setEventForm((f) => ({
                                  ...f,
                                  participantEmployeeIds: e.target.checked
                                    ? [...f.participantEmployeeIds, emp.id]
                                    : f.participantEmployeeIds.filter((id) => id !== emp.id),
                                }));
                              }}
                            />
                            <span className="font-semibold truncate">{emp.name}</span>
                            {emp.position && (
                              <span className="text-[10px] text-text-secondary ml-auto">
                                {emp.position}
                              </span>
                            )}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="px-5 py-3 border-t border-[#DCE5E0] dark:border-[#273B31] flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setEventModalOpen(false)}
                className="min-h-[40px] px-4 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] text-xs font-bold"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingEvent}
                className="min-h-[40px] px-5 rounded-xl bg-primary text-white text-xs font-bold disabled:opacity-60"
              >
                {savingEvent ? 'Menyimpan...' : 'Simpan Kegiatan'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* LOCATION MODAL */}
      {locModalOpen && (
        <div
          className="mp-mobile-overlay-sheet fixed inset-0 z-[2100] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => !savingLoc && setLocModalOpen(false)}
        >
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" aria-hidden="true" />
          <form
            onSubmit={handleSaveLocation}
            data-mp-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-lg max-h-[88dvh] flex flex-col bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[#DCE5E0] dark:border-[#273B31] flex items-center justify-between shrink-0">
              <h3 className="text-base font-bold">
                {editingLocId ? 'Edit Master Lokasi' : 'Tambah Master Lokasi'}
              </h3>
              <button
                type="button"
                onClick={() => setLocModalOpen(false)}
                className="p-2 rounded-lg text-gray-400"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-3.5 overflow-y-auto flex-1 min-h-0 text-xs">
              <div className="space-y-1">
                <label className="font-bold">Nama Lokasi *</label>
                <input
                  required
                  value={locForm.name}
                  onChange={(e) => setLocForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Misal: Kantor Kemenag Kab. Lombok Timur"
                  className="w-full min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#182921] px-3"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold">Alamat Lengkap</label>
                <input
                  value={locForm.address}
                  onChange={(e) => setLocForm((f) => ({ ...f, address: e.target.value }))}
                  placeholder="Jl. ... Kec. ... Lombok Timur"
                  className="w-full min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#182921] px-3"
                />
              </div>

              <LocationMapPicker
                latitude={locForm.latitude}
                longitude={locForm.longitude}
                radiusMeters={locForm.radiusMeters}
                onChange={(lat, lng) => setLocForm((f) => ({ ...f, latitude: lat, longitude: lng }))}
              />

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="font-bold">Latitude</label>
                  <input
                    type="number"
                    step="0.000001"
                    value={locForm.latitude}
                    onChange={(e) => setLocForm((f) => ({ ...f, latitude: Number(e.target.value) }))}
                    className="w-full min-h-[38px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#182921] px-3 font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold">Longitude</label>
                  <input
                    type="number"
                    step="0.000001"
                    value={locForm.longitude}
                    onChange={(e) => setLocForm((f) => ({ ...f, longitude: Number(e.target.value) }))}
                    className="w-full min-h-[38px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#182921] px-3 font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold">Radius Geofence (m)</label>
                  <input
                    type="number"
                    min={25}
                    max={2000}
                    value={locForm.radiusMeters}
                    onChange={(e) =>
                      setLocForm((f) => ({ ...f, radiusMeters: Number(e.target.value) }))
                    }
                    className="w-full min-h-[38px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#182921] px-3"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold">Maks Akurasi GPS (m)</label>
                  <input
                    type="number"
                    min={5}
                    max={300}
                    value={locForm.maxAccuracyMeters}
                    onChange={(e) =>
                      setLocForm((f) => ({ ...f, maxAccuracyMeters: Number(e.target.value) }))
                    }
                    className="w-full min-h-[38px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#182921] px-3"
                  />
                </div>
              </div>
            </div>

            <div className="px-5 py-3 border-t border-[#DCE5E0] dark:border-[#273B31] flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setLocModalOpen(false)}
                className="min-h-[40px] px-4 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] text-xs font-bold"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingLoc}
                className="min-h-[40px] px-5 rounded-xl bg-primary text-white text-xs font-bold disabled:opacity-60"
              >
                {savingLoc ? 'Menyimpan...' : 'Simpan Lokasi'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmSheet
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title={deleteTarget?.kind === 'event' ? 'Hapus / Arsipkan Kegiatan?' : 'Hapus Master Lokasi?'}
        description={`Yakin ingin menghapus "${deleteTarget?.name || ''}"? Data yang sudah memiliki riwayat presensi akan diarsipkan secara aman.`}
        confirmLabel="Ya, Lanjutkan"
        variant="danger"
      />
    </div>
  );
};
