import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Calendar,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  ListFilter,
  Lock,
  MapPin,
  Plus,
  Sparkles,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { apiClient } from '../../lib/api';
import { isHolidayMatch, useLkh } from '../../hooks/api/useLkh';
import type { LkhAgendaRecord } from './types';

const BULAN_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];
const HARI_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

const CATEGORY_OPTIONS = [
  { value: 'kegiatan', label: 'Kegiatan Madrasah / Unit' },
  { value: 'rapat', label: 'Rapat / Koordinasi' },
  { value: 'dinas', label: 'Tugas Luar / Dinas' },
  { value: 'ujian', label: 'Ujian / Evaluasi' },
  { value: 'holiday', label: 'Hari Libur / Cuti Bersama' },
  { value: 'lainnya', label: 'Lainnya' },
];

export const AgendaLkhPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    agendas,
    bootstrap,
    activeMonth,
    activeYear,
    setActiveMonthYear,
    saveAgenda,
    deleteAgenda,
    refreshAll,
  } = useLkh();

  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [selectedDayFilter, setSelectedDayFilter] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');

  // Form Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAgenda, setEditingAgenda] = useState<LkhAgendaRecord | null>(null);
  const [title, setTitle] = useState('');
  const [eventDate, setEventDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState('kegiatan');
  const [status, setStatus] = useState('Terjadwal');
  const [isHoliday, setIsHoliday] = useState(false);
  const [description, setDescription] = useState('');
  const [reminderMinutes, setReminderMinutes] = useState<number>(30);
  const [saving, setSaving] = useState(false);

  // Status Manager Modal State
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [newStatusLabel, setNewStatusLabel] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);

  // Delete Confirm State
  const [deleteTarget, setDeleteTarget] = useState<LkhAgendaRecord | null>(null);

  const statusOptions = useMemo(
    () =>
      bootstrap?.preferences?.agendaStatuses?.length
        ? bootstrap.preferences.agendaStatuses
        : bootstrap?.globalLkhConfig?.agendaStatuses?.length
        ? bootstrap.globalLkhConfig.agendaStatuses
        : ['Terjadwal', 'Berjalan', 'Selesai', 'Dibatalkan', 'Libur'],
    [bootstrap]
  );

  const mStr = String(activeMonth + 1).padStart(2, '0');
  const monthPrefix = `${activeYear}-${mStr}`;

  const mergedMonthItems = useMemo(() => {
    const items: Array<{
      id: string;
      origin: 'madrasah' | 'personal';
      title: string;
      eventDate: string;
      endDate?: string | null;
      startTime?: string | null;
      endTime?: string | null;
      location?: string | null;
      category: string;
      status: string;
      description?: string | null;
      isHoliday: boolean;
      rawPersonal?: LkhAgendaRecord;
    }> = [];

    const inActiveMonth = (start: string, end?: string | null) => {
      const sYM = start.slice(0, 7);
      const eYM = (end || start).slice(0, 7);
      return sYM <= monthPrefix && eYM >= monthPrefix;
    };

    for (const ev of bootstrap?.references?.schoolEvents || []) {
      if (!inActiveMonth(ev.eventDate, ev.endDate)) continue;
      items.push({
        id: `school_${ev.id}`,
        origin: 'madrasah',
        title: ev.title,
        eventDate: ev.eventDate,
        endDate: ev.endDate,
        category: ev.category || 'kegiatan',
        status: ev.category === 'holiday' ? 'Libur Resmi' : 'Kalender Madrasah',
        description: ev.description,
        isHoliday: isHolidayMatch(ev.category, null, ev.category === 'holiday'),
      });
    }

    for (const ag of agendas) {
      if (!inActiveMonth(ag.eventDate, ag.endDate)) continue;
      items.push({
        id: ag.clientUid,
        origin: 'personal',
        title: ag.title,
        eventDate: ag.eventDate,
        endDate: ag.endDate,
        startTime: ag.startTime,
        endTime: ag.endTime,
        location: ag.location,
        category: ag.category,
        status: ag.status,
        description: ag.description,
        isHoliday: isHolidayMatch(ag.category, ag.status, ag.isHoliday),
        rawPersonal: ag,
      });
    }

    return items
      .filter((it) => {
        if (selectedDayFilter) {
          const end = it.endDate || it.eventDate;
          if (!(it.eventDate <= selectedDayFilter && end >= selectedDayFilter)) return false;
        }
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return (
            it.title.toLowerCase().includes(q) ||
            (it.description || '').toLowerCase().includes(q) ||
            (it.location || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => a.eventDate.localeCompare(b.eventDate));
  }, [bootstrap, agendas, monthPrefix, selectedDayFilter, searchQuery]);

  // Calendar grid build
  const calendarDays = useMemo(() => {
    const firstDow = new Date(activeYear, activeMonth, 1).getDay();
    const totalDays = new Date(activeYear, activeMonth + 1, 0).getDate();
    const cells: Array<{ day: number | null; dateStr?: string }> = [];
    for (let i = 0; i < firstDow; i++) cells.push({ day: null });
    for (let d = 1; d <= totalDays; d++) {
      cells.push({
        day: d,
        dateStr: `${activeYear}-${mStr}-${String(d).padStart(2, '0')}`,
      });
    }
    return cells;
  }, [activeMonth, activeYear, mStr]);

  const openAddModal = (prefillDate?: string) => {
    setEditingAgenda(null);
    setTitle('');
    setEventDate(prefillDate || `${activeYear}-${mStr}-${String(Math.min(new Date().getDate(), 28)).padStart(2, '0')}`);
    setEndDate('');
    setStartTime('');
    setEndTime('');
    setLocation('');
    setCategory('kegiatan');
    setStatus(statusOptions[0] || 'Terjadwal');
    setIsHoliday(false);
    setDescription('');
    setReminderMinutes(30);
    setModalOpen(true);
  };

  const openEditModal = (ag: LkhAgendaRecord) => {
    setEditingAgenda(ag);
    setTitle(ag.title);
    setEventDate(ag.eventDate);
    setEndDate(ag.endDate || '');
    setStartTime(ag.startTime || '');
    setEndTime(ag.endTime || '');
    setLocation(ag.location || '');
    setCategory(ag.category || 'kegiatan');
    setStatus(ag.status || 'Terjadwal');
    setIsHoliday(Boolean(ag.isHoliday));
    setDescription(ag.description || '');
    setReminderMinutes(ag.reminderMinutes ?? 30);
    setModalOpen(true);
  };

  const handleSaveAgenda = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !eventDate) {
      toast.error('Nama kegiatan dan tanggal mulai wajib diisi');
      return;
    }
    setSaving(true);
    try {
      await saveAgenda({
        ...(editingAgenda || {}),
        clientUid: editingAgenda?.clientUid,
        title: title.trim(),
        eventDate,
        endDate: endDate.trim() || null,
        startTime: startTime.trim() || null,
        endTime: endTime.trim() || null,
        location: location.trim() || null,
        category,
        status,
        isHoliday: isHoliday || isHolidayMatch(category, status, false),
        description: description.trim() || null,
        reminderMinutes,
      });
      toast.success(editingAgenda ? 'Agenda berhasil diperbarui' : 'Agenda baru ditambahkan');
      setModalOpen(false);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menyimpan agenda');
    } finally {
      setSaving(false);
    }
  };

  const handleAddStatusOption = async () => {
    const val = newStatusLabel.trim();
    if (!val) return;
    if (statusOptions.some((s) => s.toLowerCase() === val.toLowerCase())) {
      toast.info('Opsi status sudah ada');
      return;
    }
    if (!navigator.onLine) {
      toast.error('Pengaturan opsi status global memerlukan koneksi internet.');
      return;
    }
    setSavingStatus(true);
    try {
      const updated = [...statusOptions, val];
      await apiClient('/lkh/preferences', {
        method: 'PUT',
        data: { agendaStatuses: updated },
      });
      setNewStatusLabel('');
      await refreshAll();
      toast.success(`Status "${val}" ditambahkan`);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal memperbarui opsi status');
    } finally {
      setSavingStatus(false);
    }
  };

  const handleRemoveStatusOption = async (label: string) => {
    if (statusOptions.length <= 1) {
      toast.error('Minimal harus menyisakan 1 opsi status');
      return;
    }
    if (!navigator.onLine) {
      toast.error('Perubahan status memerlukan koneksi internet.');
      return;
    }
    setSavingStatus(true);
    try {
      const updated = statusOptions.filter((s) => s !== label);
      await apiClient('/lkh/preferences', {
        method: 'PUT',
        data: { agendaStatuses: updated },
      });
      await refreshAll();
      toast.success(`Status "${label}" dihapus`);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menghapus opsi status');
    } finally {
      setSavingStatus(false);
    }
  };

  const shiftMonth = (delta: number) => {
    const d = new Date(activeYear, activeMonth + delta, 1);
    setSelectedDayFilter('');
    setActiveMonthYear(d.getMonth(), d.getFullYear());
  };

  return (
    <div className="space-y-4">
      {/* Header & Controls */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111916] p-4 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <CalendarDays size={19} className="text-blue-600" />
              Agenda & Kalender Akademik
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Gabungan agenda madrasah MandaApp dan agenda kerja pribadi yang otomatis tersedia di Generator LKH.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setStatusModalOpen(true)}
              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 flex items-center gap-1.5"
            >
              <Tag size={14} />
              Kelola Status
            </button>
            <button
              type="button"
              onClick={() => openAddModal()}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-extrabold shadow-sm hover:opacity-95 active:scale-[0.98] flex items-center gap-1.5"
            >
              <Plus size={15} />
              Tambah Agenda
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              aria-label="Bulan sebelumnya"
            >
              <ChevronLeft size={16} />
            </button>
            <select
              value={activeMonth}
              onChange={(e) => {
                setSelectedDayFilter('');
                setActiveMonthYear(Number(e.target.value), activeYear);
              }}
              className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-slate-100"
            >
              {BULAN_NAMES.map((b, idx) => (
                <option key={b} value={idx}>
                  {b}
                </option>
              ))}
            </select>
            <select
              value={activeYear}
              onChange={(e) => {
                setSelectedDayFilter('');
                setActiveMonthYear(activeMonth, Number(e.target.value));
              }}
              className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-slate-100"
            >
              {[activeYear - 1, activeYear, activeYear + 1].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              aria-label="Bulan berikutnya"
            >
              <ChevronRight size={16} />
            </button>

            {selectedDayFilter && (
              <button
                type="button"
                onClick={() => setSelectedDayFilter('')}
                className="px-2.5 py-1.5 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-bold flex items-center gap-1"
              >
                Tgl: {selectedDayFilter}
                <X size={12} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-52">
              <ListFilter size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari agenda..."
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100"
              />
            </div>
            <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
                  viewMode === 'list'
                    ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                Daftar
              </button>
              <button
                type="button"
                onClick={() => setViewMode('calendar')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
                  viewMode === 'calendar'
                    ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                Kalender
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Calendar View */}
      {viewMode === 'calendar' && (
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111916] p-3 sm:p-4 shadow-sm">
          <div className="grid grid-cols-7 gap-1 mb-1">
            {HARI_SHORT.map((h, i) => (
              <div
                key={h}
                className={`text-center text-[11px] font-extrabold py-1 ${
                  i === 0 ? 'text-rose-500' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {h}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {calendarDays.map((cell, idx) => {
              if (!cell.day || !cell.dateStr) {
                return <div key={`empty-${idx}`} className="min-h-[58px] sm:min-h-[76px] rounded-xl bg-slate-50/40 dark:bg-slate-900/20" />;
              }
              const dayItems = mergedMonthItems.filter((it) => {
                const end = it.endDate || it.eventDate;
                return it.eventDate <= cell.dateStr! && end >= cell.dateStr!;
              });
              const hasHoliday = dayItems.some((d) => d.isHoliday);
              const isSelected = selectedDayFilter === cell.dateStr;
              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  onClick={() => setSelectedDayFilter(isSelected ? '' : cell.dateStr!)}
                  className={`min-h-[58px] sm:min-h-[76px] p-1.5 rounded-xl border text-left transition flex flex-col justify-between ${
                    isSelected
                      ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 ring-1 ring-emerald-500'
                      : hasHoliday
                      ? 'border-rose-200 bg-rose-50/50 dark:border-rose-900/50 dark:bg-rose-950/20'
                      : 'border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <span
                    className={`text-[11px] font-extrabold ${
                      hasHoliday
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {cell.day}
                  </span>
                  <div className="space-y-0.5 w-full overflow-hidden">
                    {dayItems.slice(0, 2).map((d) => (
                      <div
                        key={d.id}
                        className={`text-[9px] font-bold px-1 py-0.5 rounded truncate ${
                          d.isHoliday
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                            : d.origin === 'madrasah'
                            ? 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                            : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                        }`}
                      >
                        {d.title}
                      </div>
                    ))}
                    {dayItems.length > 2 && (
                      <div className="text-[9px] font-bold text-slate-400">+{dayItems.length - 2}</div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
          <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500 flex-wrap gap-2">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-blue-500 inline-block" /> Kalender Madrasah</span>
              <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-emerald-500 inline-block" /> Agenda Saya</span>
              <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-rose-500 inline-block" /> Hari Libur</span>
            </div>
            {selectedDayFilter && (
              <button
                type="button"
                onClick={() => openAddModal(selectedDayFilter)}
                className="text-emerald-700 dark:text-emerald-300 font-bold hover:underline"
              >
                + Tambah Agenda di {selectedDayFilter}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Agenda List */}
      <div className="space-y-2.5">
        {mergedMonthItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111916] p-8 text-center">
            <Calendar className="mx-auto text-slate-300 dark:text-slate-600 mb-2" size={32} />
            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
              Belum ada agenda di {BULAN_NAMES[activeMonth]} {activeYear}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Tambahkan agenda pribadi/unit agar otomatis muncul sebagai sumber aktivitas di Generator LKH.
            </p>
            <button
              type="button"
              onClick={() => openAddModal()}
              className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
            >
              <Plus size={14} /> Tambah Agenda Pertama
            </button>
          </div>
        ) : (
          mergedMonthItems.map((item) => (
            <div
              key={item.id}
              className={`rounded-2xl border p-3.5 sm:p-4 bg-white dark:bg-[#111916] shadow-xs transition ${
                item.isHoliday
                  ? 'border-rose-200/80 dark:border-rose-900/50 bg-rose-50/20 dark:bg-rose-950/10'
                  : 'border-slate-200/80 dark:border-slate-800'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                        item.origin === 'madrasah'
                          ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300'
                          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                      }`}
                    >
                      {item.origin === 'madrasah' && <Lock size={10} />}
                      {item.origin === 'madrasah' ? 'Kalender Madrasah (MandaApp)' : 'Agenda Pribadi'}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        item.isHoliday
                          ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                          : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {item.status}
                    </span>
                    {item.rawPersonal && item.rawPersonal.syncStatus !== 'synced' && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                        Lokal ({item.rawPersonal.syncStatus})
                      </span>
                    )}
                  </div>

                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white leading-snug">
                    {item.title}
                  </h3>

                  <div className="flex items-center gap-3 flex-wrap text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                      <CalendarDays size={13} className="text-emerald-600" />
                      {item.eventDate}
                      {item.endDate && item.endDate !== item.eventDate ? ` s.d. ${item.endDate}` : ''}
                    </span>
                    {(item.startTime || item.endTime) && (
                      <span className="inline-flex items-center gap-1">
                        <Clock size={13} />
                        {item.startTime || '--:--'} - {item.endTime || '--:--'}
                      </span>
                    )}
                    {item.location && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin size={13} />
                        {item.location}
                      </span>
                    )}
                  </div>

                  {item.description && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line">
                      {item.description}
                    </p>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                  {!item.isHoliday && (
                    <button
                      type="button"
                      onClick={() =>
                        navigate(`/dashboard/lkh-generator/buat?date=${item.eventDate}`, {
                          state: {
                            prefillItem: {
                              sourceType: 'agenda',
                              sourceRefKey: `agenda:${item.origin === 'madrasah' ? 'school' : 'personal'}:${item.id}`,
                              groupLabel: 'Agenda & Kegiatan',
                              kegiatan: item.title,
                              uraian: item.description?.trim()
                                ? `${item.title} — ${item.description}`
                                : `Melaksanakan kegiatan ${item.title}${item.location ? ` di ${item.location}` : ''}.`,
                              outputText: 'Dokumentasi / Daftar Hadir / Berita Acara',
                            },
                          },
                        })
                      }
                      className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/50 text-xs font-bold hover:bg-blue-100 flex items-center gap-1"
                    >
                      <Sparkles size={13} />
                      Pakai di LKH
                    </button>
                  )}
                  {item.rawPersonal && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditModal(item.rawPersonal!)}
                        className="min-h-[38px] p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                        title="Edit Agenda"
                      >
                        <Edit3 size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item.rawPersonal!)}
                        className="min-h-[38px] p-2 rounded-xl border border-rose-200 dark:border-rose-800/50 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        title="Hapus Agenda"
                      >
                        <Trash2 size={14} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add/Edit Agenda Modal */}
      {modalOpen && (
        <div className="mp-mobile-overlay-center fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#111916] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {editingAgenda ? 'Edit Agenda Kerja' : 'Tambah Agenda Baru'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600">
                <X size={17} />
              </button>
            </div>
            <form onSubmit={handleSaveAgenda} className="p-4 space-y-3 overflow-y-auto">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Nama Kegiatan *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Rapat Koordinasi Evaluasi Semester"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Tanggal Mulai *
                  </label>
                  <input
                    type="date"
                    required
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Tanggal Selesai (Opsional)
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    min={eventDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Jam Mulai</label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Jam Selesai</label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Pengingat</label>
                  <select
                    value={reminderMinutes}
                    onChange={(e) => setReminderMinutes(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                  >
                    <option value={0}>Nonaktif</option>
                    <option value={15}>15 menit sblm</option>
                    <option value={30}>30 menit sblm</option>
                    <option value={60}>1 jam sblm</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Kategori</label>
                  <select
                    value={category}
                    onChange={(e) => {
                      const c = e.target.value;
                      setCategory(c);
                      if (c === 'holiday') setIsHoliday(true);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                  >
                    {CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                  >
                    {statusOptions.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Lokasi (Opsional)</label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Contoh: Aula MAN 2 Lombok Timur"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Deskripsi / Uraian Agenda</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Keterangan singkat agenda untuk referensi penyusunan uraian LKH..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isHoliday}
                  onChange={(e) => setIsHoliday(e.target.checked)}
                  className="rounded border-slate-300 text-rose-600"
                />
                Tandai sebagai hari libur (tidak dihitung target hari aktif LKH)
              </label>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-extrabold disabled:opacity-60"
                >
                  {saving ? 'Menyimpan...' : editingAgenda ? 'Simpan Perubahan' : 'Simpan Agenda'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Status Options Manager Modal */}
      {statusModalOpen && (
        <div className="mp-mobile-overlay-center fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#111916] border border-slate-200 dark:border-slate-800 shadow-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Kelola Opsi Status Agenda</h3>
              <button type="button" onClick={() => setStatusModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X size={17} />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Status mengandung kata "Libur" atau "Cuti" otomatis menandai tanggal tersebut sebagai hari non-aktif LKH.
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={newStatusLabel}
                onChange={(e) => setNewStatusLabel(e.target.value)}
                placeholder="Status baru (mis. Ditunda)"
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />
              <button
                type="button"
                disabled={savingStatus}
                onClick={handleAddStatusOption}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold disabled:opacity-60"
              >
                Tambah
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {statusOptions.map((st) => (
                <span
                  key={st}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  {st}
                  <button
                    type="button"
                    disabled={savingStatus}
                    onClick={() => handleRemoveStatusOption(st)}
                    className="text-slate-400 hover:text-rose-500"
                    title="Hapus status"
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {deleteTarget && (
        <div className="mp-mobile-overlay-confirm fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#111916] border border-slate-200 dark:border-slate-800 shadow-2xl p-4 space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Hapus Agenda?</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Agenda <strong>"{deleteTarget.title}"</strong> ({deleteTarget.eventDate}) akan dihapus. LKH yang sudah dibuat sebelumnya tidak ikut terhapus.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteAgenda(deleteTarget.clientUid);
                  toast.success('Agenda dihapus');
                  setDeleteTarget(null);
                }}
                className="px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-extrabold"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
