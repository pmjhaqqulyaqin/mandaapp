import { useState, useEffect } from 'react';
import { apiClient } from '../../../lib/api';
import { useAcademicPeriod } from '../../../contexts/AcademicPeriodContext';
import { toast } from 'sonner';
import { Save, Calendar, Users, AlertCircle, Lock } from 'lucide-react';

const STATUS_OPTIONS = ['Hadir', 'Terlambat', 'Izin', 'Sakit', 'Alpa', 'Bolos'];

export const AttendanceManualInputTab = () => {
  const { viewingPeriod } = useAcademicPeriod();
  const [classes, setClasses] = useState<any[]>([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  
  const [students, setStudents] = useState<any[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [lockedStudents, setLockedStudents] = useState<Record<string, { method: string; checkIn?: string; checkOut?: string }>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [bulkStatus, setBulkStatus] = useState('Hadir');

  // Fetch classes for selected period
  useEffect(() => {
    const sp = new URLSearchParams();
    if (viewingPeriod?.academicYearId) sp.set('academicYearId', viewingPeriod.academicYearId);
    if (viewingPeriod?.semester) sp.set('semester', viewingPeriod.semester);
    const qs = sp.toString() ? `?${sp.toString()}` : '';
    apiClient<any[]>(`/classes${qs}`).then(data => {
      const list = Array.isArray(data) ? data : [];
      setClasses(list);
      setSelectedClass(prev => (prev && list.some(c => c.id === prev) ? prev : (list[0]?.id || '')));
    });
  }, [viewingPeriod?.academicYearId, viewingPeriod?.semester]);

  const fetchData = async () => {
    if (!selectedClass || !selectedDate) return;
    setIsLoading(true);
    try {
      const sp = new URLSearchParams({ classId: selectedClass });
      if (viewingPeriod?.academicYearId) sp.set('academicYearId', viewingPeriod.academicYearId);
      if (viewingPeriod?.semester) sp.set('semester', viewingPeriod.semester);
      // Fetch students in class
      const studentsList = await apiClient<any[]>(`/students?${sp.toString()}`);
      
      // Fetch existing attendance for the date
      const recapData = await apiClient<any[]>(`/attendance/recap/daily?date=${selectedDate}&classId=${selectedClass}`);
      
      const recordsMap: Record<string, string> = {};
      const notesMap: Record<string, string> = {};
      const lockedMap: Record<string, { method: string; checkIn?: string; checkOut?: string }> = {};
      
      recapData.forEach(r => {
        recordsMap[r.studentId] = r.status;
        if (r.note) notesMap[r.studentId] = r.note;
        // Lock if recorded by scan (not manual)
        if (r.method && r.method !== 'manual') {
          lockedMap[r.studentId] = { method: r.method, checkIn: r.checkIn, checkOut: r.checkOut };
        }
      });

      setStudents(studentsList.sort((a: any, b: any) => a.fullName.localeCompare(b.fullName)));
      setAttendanceRecords(recordsMap);
      setNotes(notesMap);
      setLockedStudents(lockedMap);
    } catch (err) {
      toast.error('Gagal mengambil data siswa');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedClass, selectedDate, viewingPeriod?.academicYearId, viewingPeriod?.semester]);

  const handleStatusChange = (studentId: string, status: string) => {
    setAttendanceRecords(prev => ({ ...prev, [studentId]: status }));
  };

  const handleNoteChange = (studentId: string, note: string) => {
    setNotes(prev => ({ ...prev, [studentId]: note }));
  };

  const applyBulkStatus = () => {
    const updated = { ...attendanceRecords };
    students.forEach(stu => {
      if (!updated[stu.id]) {
        updated[stu.id] = bulkStatus;
      }
    });
    setAttendanceRecords(updated);
    toast.success(`Mengisi ${bulkStatus} untuk siswa yang belum memiliki status`);
  };

  const handleSave = async () => {
    const payload = {
      date: selectedDate,
      records: Object.keys(attendanceRecords).map(studentId => ({
        studentId,
        status: attendanceRecords[studentId],
        note: notes[studentId] || undefined
      }))
    };

    if (payload.records.length === 0) {
      toast.error('Tidak ada data yang diubah');
      return;
    }

    setIsSaving(true);
    try {
      const res = await apiClient<any>('/attendance/manual/bulk', {
        method: 'POST',
        data: payload
      });
      if (res.success) {
        toast.success(`Berhasil menyimpan ${res.count} data absensi`);
        fetchData();
      } else {
        toast.error(res.message || 'Gagal menyimpan data');
      }
    } catch (err: any) {
      toast.error('Error: ' + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4 pb-6">
      <div className="bg-white dark:bg-[#121D18] p-3.5 rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="flex-1">
            <label className="text-xs font-semibold text-[#4A6156] dark:text-[#9BB2A7] mb-1.5 flex items-center gap-1.5">
              <Users size={14} className="text-[#059669]" /> Pilih Kelas
            </label>
            <select
              value={selectedClass}
              onChange={e => setSelectedClass(e.target.value)}
              className="w-full min-h-[44px] sm:min-h-[40px] px-3 bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl text-base md:text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
            >
              {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="flex-1">
            <label className="text-xs font-semibold text-[#4A6156] dark:text-[#9BB2A7] mb-1.5 flex items-center gap-1.5">
              <Calendar size={14} className="text-[#059669]" /> Tanggal Absensi
            </label>
            <input
              type="date"
              value={selectedDate}
              max={new Date().toISOString().split('T')[0]}
              onChange={e => setSelectedDate(e.target.value)}
              className="w-full min-h-[44px] sm:min-h-[40px] px-3 bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl text-base md:text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
            />
          </div>
        </div>

        {students.length > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-3 bg-[#D1FAE5]/45 dark:bg-[#182921] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl gap-3">
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <span className="text-xs font-semibold text-[#065F46] dark:text-[#A7F3D0]">Set Siswa Kosong ke:</span>
              <select
                value={bulkStatus}
                onChange={e => setBulkStatus(e.target.value)}
                className="min-h-[40px] px-2.5 text-sm rounded-xl bg-white dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] text-[#0F1F18] dark:text-[#EDF4F0]"
              >
                {STATUS_OPTIONS.map(opt => <option key={opt} value={opt}>{opt}</option>)}
              </select>
              <button
                type="button"
                onClick={applyBulkStatus}
                className="min-h-[40px] px-3.5 bg-[#059669] text-white text-xs font-semibold rounded-xl hover:bg-[#047857] transition-colors active:scale-95"
              >
                Terapkan
              </button>
            </div>

            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-[40px] px-5 bg-[#059669] hover:bg-[#047857] text-white rounded-xl font-bold text-xs shadow-sm flex items-center justify-center gap-2 disabled:opacity-50 active:scale-95 transition-all"
            >
              {isSaving ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Save size={15} />}
              Simpan Presensi
            </button>
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-12 text-center text-[#4A6156] dark:text-[#9BB2A7]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#059669] mx-auto mb-3"></div>
          <p className="text-sm">Memuat data siswa...</p>
        </div>
      ) : students.length === 0 ? (
        <div className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-12 text-center text-[#4A6156] dark:text-[#9BB2A7]">
          <AlertCircle size={32} className="mx-auto mb-3 opacity-50" />
          <p className="text-sm">Pilih kelas terlebih dahulu atau tidak ada siswa di kelas ini.</p>
        </div>
      ) : (
        <>
          {/* Mobile Card List */}
          <div className="md:hidden space-y-2.5">
            {students.map((stu, index) => {
              const status = attendanceRecords[stu.id] || '';
              const locked = lockedStudents[stu.id];
              return (
                <div
                  key={stu.id}
                  className={`bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-3.5 shadow-sm space-y-2.5 ${
                    locked ? 'opacity-80 bg-[#F2F6F4]/60 dark:bg-[#0A110E]' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">
                        {index + 1}. {stu.fullName}
                      </p>
                      <p className="text-xs font-mono text-[#4A6156] dark:text-[#9BB2A7] tabular-nums">{stu.nis}</p>
                    </div>
                    {locked && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 shrink-0 tabular-nums">
                        <Lock size={11} />
                        {locked.checkIn?.slice(0, 5)}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    <select
                      value={status}
                      onChange={(e) => handleStatusChange(stu.id, e.target.value)}
                      disabled={!!locked}
                      className={`w-full min-h-[44px] px-3 rounded-xl text-base border font-medium outline-none focus:ring-2 focus:ring-[#059669]/30 ${
                        locked ? 'opacity-60 cursor-not-allowed ' : ''
                      }${
                        status === 'Hadir' ? 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-900/20 dark:border-emerald-800 dark:text-emerald-400' :
                        status === 'Terlambat' ? 'bg-amber-50 border-amber-200 text-amber-700 dark:bg-amber-900/20 dark:border-amber-800 dark:text-amber-400' :
                        status === 'Sakit' ? 'bg-purple-50 border-purple-200 text-purple-700 dark:bg-purple-900/20 dark:border-purple-800 dark:text-purple-400' :
                        status === 'Izin' ? 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-900/20 dark:border-blue-800 dark:text-blue-400' :
                        status === 'Alpa' || status === 'Bolos' ? 'bg-red-50 border-red-200 text-red-700 dark:bg-red-900/20 dark:border-red-800 dark:text-red-400' :
                        'bg-[#F2F6F4] border-[#DCE5E0] text-[#4A6156] dark:bg-[#0A110E] dark:border-[#273B31] dark:text-[#9BB2A7]'
                      }`}
                    >
                      <option value="" disabled>- Pilih Status -</option>
                      {STATUS_OPTIONS.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                    </select>
                    <input
                      type="text"
                      placeholder={locked ? 'Terkunci (dari scan)' : 'Tambahkan catatan (opsional)'}
                      value={notes[stu.id] || ''}
                      onChange={(e) => handleNoteChange(stu.id, e.target.value)}
                      disabled={!!locked}
                      className={`w-full min-h-[44px] px-3 text-base rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20 outline-none ${locked ? 'opacity-60 cursor-not-allowed' : ''}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Matrix Table */}
          <div className="hidden md:block bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F2F6F4] dark:bg-[#0A110E] border-b border-[#DCE5E0] dark:border-[#273B31]">
                  <tr>
                    <th className="p-3 font-semibold text-[#4A6156] dark:text-[#9BB2A7] w-12 text-center">No</th>
                    <th className="p-3 font-semibold text-[#4A6156] dark:text-[#9BB2A7]">Nama Siswa</th>
                    <th className="p-3 font-semibold text-[#4A6156] dark:text-[#9BB2A7] w-44">Status</th>
                    <th className="p-3 font-semibold text-[#4A6156] dark:text-[#9BB2A7] min-w-[180px]">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE5E0]/60 dark:divide-[#273B31]/60">
                  {students.map((stu, index) => {
                    const status = attendanceRecords[stu.id] || '';
                    const locked = lockedStudents[stu.id];
                    return (
                      <tr key={stu.id} className={`hover:bg-[#F2F6F4]/50 dark:hover:bg-[#182921]/40 ${locked ? 'bg-[#F2F6F4]/40 dark:bg-[#0A110E]/60' : ''}`}>
                        <td className="p-3 text-center text-[#4A6156] dark:text-[#9BB2A7] tabular-nums">{index + 1}</td>
                        <td className="p-3">
                          <div className="font-semibold text-[#0F1F18] dark:text-[#EDF4F0] text-sm">{stu.fullName}</div>
                          <div className="text-xs font-mono text-[#4A6156] dark:text-[#9BB2A7] tabular-nums">{stu.nis}</div>
                          {locked && (
                            <div className="flex items-center gap-1 mt-0.5">
                              <Lock size={11} className="text-amber-500" />
                              <span className="text-xs text-amber-600 dark:text-amber-400 font-medium tabular-nums">
                                Scan {locked.checkIn?.slice(0, 5)}{locked.checkOut ? ` → ${locked.checkOut.slice(0, 5)}` : ''}
                              </span>
                            </div>
                          )}
                        </td>
                        <td className="p-3">
                          <select
                            value={status}
                            onChange={(e) => handleStatusChange(stu.id, e.target.value)}
                            disabled={!!locked}
                            className={`w-full min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs border font-semibold outline-none focus:ring-2 focus:ring-[#059669]/30 ${
                              locked ? 'opacity-60 cursor-not-allowed ' : ''
                            }${
                              status === 'Hadir' ? 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-900/20 dark:border-emerald-800 dark:text-emerald-400' :
                              status === 'Terlambat' ? 'bg-amber-50 border-amber-200 text-amber-700 dark:bg-amber-900/20 dark:border-amber-800 dark:text-amber-400' :
                              status === 'Sakit' ? 'bg-purple-50 border-purple-200 text-purple-700 dark:bg-purple-900/20 dark:border-purple-800 dark:text-purple-400' :
                              status === 'Izin' ? 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-900/20 dark:border-blue-800 dark:text-blue-400' :
                              status === 'Alpa' || status === 'Bolos' ? 'bg-red-50 border-red-200 text-red-700 dark:bg-red-900/20 dark:border-red-800 dark:text-red-400' :
                              'bg-[#F2F6F4] border-[#DCE5E0] text-[#4A6156] dark:bg-[#0A110E] dark:border-[#273B31]'
                            }`}
                          >
                            <option value="" disabled>- Pilih Status -</option>
                            {STATUS_OPTIONS.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                          </select>
                        </td>
                        <td className="p-3">
                          <input
                            type="text"
                            placeholder={locked ? 'Terkunci (dari scan)' : 'Tambahkan catatan (opsional)'}
                            value={notes[stu.id] || ''}
                            onChange={(e) => handleNoteChange(stu.id, e.target.value)}
                            disabled={!!locked}
                            className={`w-full min-h-[38px] px-3 py-1.5 text-xs rounded-lg border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#0A110E] focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20 outline-none ${locked ? 'opacity-60 cursor-not-allowed' : ''}`}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
