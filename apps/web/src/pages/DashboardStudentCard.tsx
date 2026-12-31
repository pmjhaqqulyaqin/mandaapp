import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { cardPrintService } from '../lib/services/cardPrint';
import {
  Breadcrumbs,
  Skeleton,
  PrintableStudentCard,
  CARD_TEMPLATES,
  PhotoUploader,
  StudentIdentityForm,
  CardTemplateSelector,
  Button,
  Modal,
  DataTable,
  type CardTemplateName,
  type CardOrientation,
  type StudentFormData,
} from '@mandaapp/ui';
import { toast } from 'sonner';
import { useAuth } from '../contexts/AuthContext';
import { useAcademicPeriod } from '../contexts/AcademicPeriodContext';
import { ArchiveModeBanner } from '../components/ArchiveModeBanner';
import { apiClient, API_BASE_URL } from '../lib/api';
import { defaultCardSettings } from '../data/mockStudents';
import type { StudentProfile } from '../types/studentTypes';
import { useStudents } from '../hooks/api/useStudents';
import { useCards } from '../hooks/api/useCards';
import { useSiteSettings } from '../hooks/api/useSettings';
import { CameraCapture } from '../components/CameraCapture';
import { galleryService } from '../lib/services/gallery';
import { Edit2, Image as ImageIcon, Camera, X, Loader2, Eye, History, Palette, Printer, CreditCard, Settings as SettingsIcon } from 'lucide-react';
import { ModuleHeaderChips } from '../components/mobile/ModuleHeaderChips';
import { showNavigationNotice } from '../lib/pendingRedirect';

export const DashboardStudentCard = () => {
  const { user } = useAuth();
  const { viewingPeriod, isReadOnlyArchive } = useAcademicPeriod();
  const isWaliKelasScope = user?.role === 'wali_kelas';
  const ownedClassIdSet = useMemo(() => new Set(user?.homeroomClassIds || []), [user?.homeroomClassIds]);
  const { queryAll: studentsQuery, updateMutation: updateStudent } = useStudents({
    homeroomOnly: isWaliKelasScope,
    academicYearId: viewingPeriod?.academicYearId,
    semester: viewingPeriod?.semester,
  });
  const { querySettings: cardSettingsQuery, updateSettingsMutation } = useCards();
  const { get: getSiteSetting, isLoading: isSiteSettingsLoading } = useSiteSettings();

  const globalLogoUrl = getSiteSetting('logo_url', '');
  const globalKemenagLogoUrl = getSiteSetting('kemenag_logo_url', '');
  const globalSchoolName = getSiteSetting('school_name', '');
  const globalSchoolAddress = getSiteSetting('address', '');
  const globalSchoolPhone = getSiteSetting('phone', '');
  const globalSchoolEmail = getSiteSetting('email', '');
  const globalHeadmasterName = getSiteSetting('principal_name', '');
  const globalHeadmasterNip = getSiteSetting('principal_nip', '');

  const SERVER_BASE_URL = API_BASE_URL.replace(/\/api$/, '');
  const getFullUrl = (url?: string) => url?.startsWith('/') ? `${SERVER_BASE_URL}${url}` : (url || '');

  const [classesList, setClassesList] = useState<any[]>([]);
  const [classesLoaded, setClassesLoaded] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams();
    if (isWaliKelasScope) params.set('homeroomOnly', '1');
    if (viewingPeriod?.academicYearId) params.set('academicYearId', viewingPeriod.academicYearId);
    if (viewingPeriod?.semester) params.set('semester', viewingPeriod.semester);
    const qs = params.toString();
    const endpoint = qs ? `/classes?${qs}` : '/classes';
    apiClient<any[]>(endpoint)
      .then((rows) => {
        const list = Array.isArray(rows) ? rows : [];
        const scoped = isWaliKelasScope ? list.filter((c) => ownedClassIdSet.has(c.id)) : list;
        setClassesList(scoped);
        setClassesLoaded(true);
      })
      .catch(() => {
        setClassesLoaded(true);
      });
  }, [user, isWaliKelasScope, ownedClassIdSet, viewingPeriod?.academicYearId, viewingPeriod?.semester]);

  const activePeriodClassIdSet = useMemo(
    () => new Set(classesList.map((c: any) => c.id)),
    [classesList]
  );

  const rawStudentList: StudentProfile[] = Array.isArray(studentsQuery.data) ? studentsQuery.data : [];
  const studentList: StudentProfile[] = useMemo(() => {
    let list = rawStudentList;
    if (isWaliKelasScope) {
      list = list.filter((s) => s.classId && ownedClassIdSet.has(s.classId));
    }
    if (classesLoaded) {
      list = list.filter((s) => Boolean(s.classId && activePeriodClassIdSet.has(s.classId)));
    }
    return list;
  }, [rawStudentList, isWaliKelasScope, ownedClassIdSet, classesLoaded, activePeriodClassIdSet]);
  const cardSettingsLoaded = cardSettingsQuery.data && Object.keys(cardSettingsQuery.data).length > 0;
  const cardSettings = cardSettingsLoaded ? cardSettingsQuery.data : defaultCardSettings;
  const isLoadingData = studentsQuery.isLoading || cardSettingsQuery.isLoading || isSiteSettingsLoading || !classesLoaded;

  // Derive active tab from URL path (URL-driven tabs for sidebar navigation)
  const location = useLocation();
  const navigate = useNavigate();
  const tabSegment = location.pathname.split('/').filter(Boolean).pop();
  const activeTab = (['edit', 'settings', 'batch', 'history', 'templates'].includes(tabSegment || ''))
    ? tabSegment as 'edit' | 'settings' | 'batch' | 'history' | 'templates'
    : 'preview';

  // Print History queries (must be after activeTab is defined)
  const printHistoryQuery = useQuery({ queryKey: ['card-print-history', user?.role], queryFn: () => cardPrintService.getHistory(100), enabled: activeTab === 'history' });
  const printStatsQuery = useQuery({ queryKey: ['card-print-stats', user?.role], queryFn: () => cardPrintService.getStats(), enabled: activeTab === 'history' });

  // Card settings state — don't use API data for initial values; the useEffect below syncs them once API loads
  const [selectedTemplate, setSelectedTemplate] = useState<CardTemplateName>('classic-blue');
  const [orientation, setOrientation] = useState<CardOrientation>('horizontal');
  const [settingsReady, setSettingsReady] = useState(false);
  
  // Custom text for header and terms
  const [editingSettings, setEditingSettings] = useState({
    schoolName: cardSettings.schoolName || defaultCardSettings.schoolName,
    schoolAddress: cardSettings.schoolAddress || defaultCardSettings.schoolAddress,
    schoolSubtitle: cardSettings.schoolSubtitle || defaultCardSettings.schoolSubtitle,
    academicYear: cardSettings.academicYear || '',
    useGlobalAcademicYear: cardSettings.useGlobalAcademicYear !== false,
    termsText: cardSettings.termsText || defaultCardSettings.termsText,
    headmasterSignatureUrl: cardSettings.headmasterSignatureUrl || '',
    kemenagLogoUrl: cardSettings.kemenagLogoUrl || '',
    schoolLogoUrl: cardSettings.schoolLogoUrl || '',
    schoolStampUrl: cardSettings.schoolStampUrl || '',
    customTemplateHorizontalFrontUrl: cardSettings.customTemplateHorizontalFrontUrl || '',
    customTemplateHorizontalBackUrl: cardSettings.customTemplateHorizontalBackUrl || '',
    customTemplateVerticalFrontUrl: cardSettings.customTemplateVerticalFrontUrl || '',
    customTemplateVerticalBackUrl: cardSettings.customTemplateVerticalBackUrl || '',
  });

  // Keep editing state in sync when API data loads/changes
  useEffect(() => {
    if (cardSettingsQuery.data && !cardSettingsQuery.isLoading) {
      setEditingSettings({
        schoolName: cardSettingsQuery.data.schoolName || defaultCardSettings.schoolName,
        schoolAddress: cardSettingsQuery.data.schoolAddress || defaultCardSettings.schoolAddress,
        schoolSubtitle: cardSettingsQuery.data.schoolSubtitle || defaultCardSettings.schoolSubtitle,
        academicYear: cardSettingsQuery.data.academicYear || '',
        useGlobalAcademicYear: cardSettingsQuery.data.useGlobalAcademicYear !== false,
        termsText: cardSettingsQuery.data.termsText || defaultCardSettings.termsText,
        headmasterSignatureUrl: cardSettingsQuery.data.headmasterSignatureUrl || '',
        kemenagLogoUrl: cardSettingsQuery.data.kemenagLogoUrl || '',
        schoolLogoUrl: cardSettingsQuery.data.schoolLogoUrl || '',
        schoolStampUrl: cardSettingsQuery.data.schoolStampUrl || '',
        customTemplateHorizontalFrontUrl: cardSettingsQuery.data.customTemplateHorizontalFrontUrl || '',
        customTemplateHorizontalBackUrl: cardSettingsQuery.data.customTemplateHorizontalBackUrl || '',
        customTemplateVerticalFrontUrl: cardSettingsQuery.data.customTemplateVerticalFrontUrl || '',
        customTemplateVerticalBackUrl: cardSettingsQuery.data.customTemplateVerticalBackUrl || '',
      });
      setSelectedTemplate(cardSettingsQuery.data.selectedTemplate || defaultCardSettings.selectedTemplate);
      setOrientation(cardSettingsQuery.data.orientation || defaultCardSettings.orientation);
      setSettingsReady(true);
    } else if (!cardSettingsQuery.isLoading && !cardSettingsQuery.data) {
      // No data in DB yet — use defaults
      setSettingsReady(true);
    }
  }, [cardSettingsQuery.data, cardSettingsQuery.isLoading]);

  const getStudentDisplayClass = (student: StudentProfile) => {
    if (student.classId) {
      const classObj = classesList.find(c => c.id === student.classId);
      if (classObj) return classObj.name;
    }
    return student.className || '-';
  };

  // Student data
  const [selectedStudent, setSelectedStudent] = useState<StudentProfile | null>(null);
  
  // Edit Identity Tab State
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isPhotoModalOpen, setIsPhotoModalOpen] = useState(false);
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
  const [previewScale, setPreviewScale] = useState(1);
  const previewContainerRef = useRef<HTMLDivElement>(null);
  
  const [mainPreviewScale, setMainPreviewScale] = useState(1);
  const [mainPreviewHeight, setMainPreviewHeight] = useState(600);
  const mainPreviewContainerRef = useRef<HTMLDivElement>(null);
  const mainPreviewInnerRef = useRef<HTMLDivElement>(null);

  const [showCamera, setShowCamera] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentProfile | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string>('');
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

  // Batch print state
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [unselectedIds, setUnselectedIds] = useState<Set<string>>(new Set());


  useEffect(() => {
    if (studentList.length > 0 && (!selectedStudent || !studentList.some((s) => s.id === selectedStudent.id))) {
      setSelectedStudent(studentList[0]);
    } else if (studentList.length === 0 && !isLoadingData) {
      setSelectedStudent(null);
    }
  }, [user, studentList, selectedStudent, isLoadingData]);

  useEffect(() => {
    if (isPreviewModalOpen && previewContainerRef.current) {
      const observer = new ResizeObserver((entries) => {
        const { width } = entries[0].contentRect;
        // Approximate base widths of the card
        const baseWidth = orientation === 'horizontal' ? 860 : 550;
        // Keep scale smooth, maximum 0.45 or 0.6
        const maxScale = orientation === 'horizontal' ? 0.45 : 0.6;
        const newScale = Math.min(maxScale, width / baseWidth);
        setPreviewScale(newScale);
      });
      observer.observe(previewContainerRef.current);
      return () => observer.disconnect();
    }
  }, [isPreviewModalOpen, orientation]);

  useEffect(() => {
    if (activeTab === 'preview') {
      let outerObserver: ResizeObserver | null = null;
      let innerObserver: ResizeObserver | null = null;
      
      if (mainPreviewContainerRef.current) {
        outerObserver = new ResizeObserver((entries) => {
          const { width } = entries[0].contentRect;
          const baseWidth = orientation === 'horizontal' ? 860 : 550;
          const maxScale = orientation === 'horizontal' ? 0.45 : 0.6;
          const newScale = Math.min(maxScale, (width - 32) / baseWidth);
          setMainPreviewScale(newScale > 0 ? newScale : maxScale);
        });
        outerObserver.observe(mainPreviewContainerRef.current);
      }
      
      if (mainPreviewInnerRef.current) {
        innerObserver = new ResizeObserver((entries) => {
          setMainPreviewHeight(entries[0].contentRect.height);
        });
        innerObserver.observe(mainPreviewInnerRef.current);
      }
      
      return () => {
        outerObserver?.disconnect();
        innerObserver?.disconnect();
      };
    }
  }, [activeTab, orientation, selectedStudent, editingSettings, cardSettings]);

  const isLoading = isLoadingData || !settingsReady;
  const effectiveAcademicYear =
    cardSettings.useGlobalAcademicYear !== false
      ? (viewingPeriod?.tahunAjaran || cardSettings.academicYear)
      : cardSettings.academicYear;

  const template = CARD_TEMPLATES[selectedTemplate];
  const isAdmin = ['admin', 'kepala_madrasah', 'wakil_kepala'].includes(user?.role || '');
  const isStaff = Boolean(user?.role && user.role !== 'orang_tua');
  const isTeacher = isStaff && !isAdmin;

  useEffect(() => {
    if (!user?.role) return;
    if ((activeTab === 'settings' || activeTab === 'templates') && !isAdmin) {
      showNavigationNotice(
        'error',
        'Anda tidak memiliki hak akses untuk membuka pengaturan atau template kartu pelajar.',
        'student-card-admin-denied'
      );
      navigate('/dashboard/student-card', { replace: true });
    }
  }, [user?.role, activeTab, isAdmin, navigate]);

  const uniqueClasses = useMemo(
    () =>
      Array.from(new Set(classesList.map((c: any) => String(c.name || '').trim()).filter(Boolean))).sort(
        (a, b) => a.localeCompare(b)
      ),
    [classesList]
  );
  useEffect(() => {
    if (isWaliKelasScope && uniqueClasses.length === 1 && selectedClass !== uniqueClasses[0]) {
      setSelectedClass(uniqueClasses[0]);
    } else if (selectedClass !== 'all' && !uniqueClasses.includes(selectedClass)) {
      setSelectedClass('all');
    }
  }, [isWaliKelasScope, uniqueClasses, selectedClass]);
  useEffect(() => {
    setUnselectedIds(new Set());
  }, [viewingPeriod?.academicYearId, viewingPeriod?.semester]);
  const filteredStudents = selectedClass === 'all' ? studentList : studentList.filter((s: StudentProfile) => getStudentDisplayClass(s) === selectedClass);
  const studentsToPrint = filteredStudents.filter(s => !unselectedIds.has(s.id));

  const formatTableDate = (dateStr?: string) => {
    if (!dateStr) return '-';
    try {
      return new Date(dateStr).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
    } catch { return dateStr; }
  };

  const editTabColumns = [
    {
      header: 'No',
      accessorKey: (row: StudentProfile) => <span className="text-text-secondary">{filteredStudents.indexOf(row) + 1}</span>,
      className: 'w-16 text-center',
    },
    {
      header: 'Nama Lengkap',
      accessorKey: (row: StudentProfile) => <span className="font-medium text-text-primary dark:text-text-darkPrimary">{row.fullName || row.name}</span>,
    },
    {
      header: 'NISN',
      accessorKey: (row: StudentProfile) => <span className="text-text-secondary font-mono text-sm">{row.nisn}</span>,
    },
    {
      header: 'Kelas',
      accessorKey: (row: StudentProfile) => (
        <span className="px-2 py-1 bg-primary/10 text-primary text-xs font-medium rounded-md">
          {getStudentDisplayClass(row)}
        </span>
      ),
    },
    {
      header: 'Tempat Lahir',
      accessorKey: (row: StudentProfile) => <span className="text-sm text-text-secondary">{row.birthPlace || '-'}</span>,
    },
    {
      header: 'Tanggal Lahir',
      accessorKey: (row: StudentProfile) => <span className="text-sm text-text-secondary">{formatTableDate(row.birthDate)}</span>,
    },
    {
      header: 'Alamat',
      accessorKey: (row: StudentProfile) => <span className="text-sm text-text-secondary block truncate max-w-[150px]">{row.address || '-'}</span>,
    },
    {
      header: 'Aksi',
      accessorKey: (row: StudentProfile) => (
        <div className="flex items-center justify-center gap-3">
          {!isReadOnlyArchive && (
            <>
              <button 
                onClick={() => { setEditingStudent(row); setIsEditModalOpen(true); }}
                className="text-blue-500 hover:text-blue-700 transition-colors p-1"
                title="Edit Identitas"
              >
                <Edit2 className="w-4 h-4" />
              </button>
              <button 
                onClick={() => { 
                  setEditingStudent(row); 
                  setPhotoUrl(''); 
                  setIsPhotoModalOpen(true); 
                }}
                className={`transition-colors p-1 ${
                  row.photoUrl 
                    ? 'text-emerald-500 hover:text-emerald-700' 
                    : 'text-gray-400 hover:text-emerald-500 dark:text-gray-500 dark:hover:text-emerald-400'
                }`}
                title={row.photoUrl ? "Ubah Foto Profil (Sudah Ada)" : "Upload Foto Profil (Belum Ada)"}
              >
                <div className="relative">
                  <ImageIcon className="w-4 h-4" />
                  {row.photoUrl && (
                    <div className="absolute -top-1 -right-1 w-2 h-2 bg-emerald-500 rounded-full border border-white dark:border-[#0a0a0a]"></div>
                  )}
                </div>
              </button>
            </>
          )}
          <button 
            onClick={() => { 
              setSelectedStudent(row); 
              setIsPreviewModalOpen(true);
            }}
            className={`transition-colors p-1 ${
              row.photoUrl 
                ? 'text-blue-500 hover:text-blue-700' 
                : 'text-amber-500 hover:text-amber-700'
            }`}
            title="Preview Kartu Pelajar (Cepat)"
          >
            <Eye className="w-4 h-4" />
          </button>
        </div>
      ),
      className: 'text-center',
    },
  ];

  const handlePrint = (singleStudentToPrint?: StudentProfile) => {
    // Determine which array of students to print
    const activeStudentsToPrint = singleStudentToPrint ? [singleStudentToPrint] : studentsToPrint;

    if (activeStudentsToPrint.length === 0) {
      toast.error('Tidak ada siswa yang dipilih untuk dicetak.');
      return;
    }

    const printData = {
      students: activeStudentsToPrint.map(s => ({
        id: s.id,
        name: s.fullName || s.name,
        nis: (s as any).nis,
        nisn: s.nisn,
        className: getStudentDisplayClass(s),
        birthPlace: s.birthPlace,
        birthDate: s.birthDate,
        gender: s.gender,
        address: s.address,
        photoUrl: s.photoUrl,
      })),
      settings: {
        schoolName: globalSchoolName || cardSettings.schoolName,
        schoolSubtitle: cardSettings.schoolSubtitle,
        schoolAddress: globalSchoolAddress || cardSettings.schoolAddress,
        schoolPhone: globalSchoolPhone,
        schoolEmail: globalSchoolEmail,
        headmasterName: globalHeadmasterName,
        headmasterNip: globalHeadmasterNip,
        termsText: cardSettings.termsText,
        schoolLogoUrl: getFullUrl(globalLogoUrl || cardSettings.schoolLogoUrl),
        headmasterSignatureUrl: getFullUrl(editingSettings.headmasterSignatureUrl),
        kemenagLogoUrl: getFullUrl(globalKemenagLogoUrl || editingSettings.kemenagLogoUrl),
        schoolStampUrl: getFullUrl(editingSettings.schoolStampUrl),
        academicYear: effectiveAcademicYear,
        showQrCode: cardSettings.showQrCode,
                customTemplateFrontUrl: getFullUrl(orientation === 'horizontal' ? editingSettings.customTemplateHorizontalFrontUrl : editingSettings.customTemplateVerticalFrontUrl) || undefined,
                customTemplateBackUrl: getFullUrl(orientation === 'horizontal' ? editingSettings.customTemplateHorizontalBackUrl : editingSettings.customTemplateVerticalBackUrl) || undefined,
      },
      templateId: template.id,
      orientation
    };

    try {
      localStorage.setItem('batch-print-data', JSON.stringify(printData));
      // Both single and batch prints use the same print page
      window.open('/dashboard/print-batch', '_blank');
      // Log print to history
      cardPrintService.logPrint({
        printType: singleStudentToPrint ? 'single' : 'batch',
        studentCount: activeStudentsToPrint.length,
        classFilter: selectedClass !== 'all' ? selectedClass : undefined,
        orientation,
        templateUsed: template.id,
        studentNames: activeStudentsToPrint.map(s => s.fullName || s.name).slice(0, 20).join(', '),
      }).then(() => printHistoryQuery.refetch()).catch(() => {});
    } catch (e) {
      console.error('Failed to save print data:', e);
      toast.error('Gagal menyiapkan data cetak. Data mungkin terlalu besar.');
    }
  };

  const handleFormSubmit = (data: StudentFormData) => {
    if (!editingStudent) return;
    const toastId = toast.loading('Menyimpan perubahan identitas...');
    // Map 'name' → 'fullName' because the DB column is fullName, but the form uses 'name'
    const { name, ...rest } = data;
    const apiData = { ...rest, fullName: name };
    updateStudent.mutate({ id: editingStudent.id, data: apiData }, {
      onSuccess: () => {
        toast.success('Identitas berhasil disimpan!', { id: toastId });
        setIsEditModalOpen(false);
        studentsQuery.refetch();
        if (selectedStudent && selectedStudent.id === editingStudent.id) {
          setSelectedStudent(prev => prev ? { ...prev, ...apiData } : null);
        }
      },
      onError: () => toast.error('Gagal menyimpan perubahan identitas', { id: toastId })
    });
  };

  const handleSavePhoto = async () => {
    if (!editingStudent || !photoUrl) {
       toast.error('Belum ada foto baru yang dipilih.');
       return;
    }
    const toastId = toast.loading('Mengunggah dan menyimpan foto...');
    setIsUploadingPhoto(true);
    try {
      let finalUrl = photoUrl;
      // If it's a base64 string, upload it to the server
      if (photoUrl.startsWith('data:image')) {
        const res = await fetch(photoUrl);
        const blob = await res.blob();
        const uploaded = await galleryService.upload(blob);
        finalUrl = uploaded.url;
      }
      
      updateStudent.mutate({ id: editingStudent.id, data: { photoUrl: finalUrl } }, {
        onSuccess: () => {
          toast.success('Foto profil berhasil diperbarui!', { id: toastId });
          setIsPhotoModalOpen(false);
          setPhotoUrl('');
          studentsQuery.refetch();
          if (selectedStudent && selectedStudent.id === editingStudent.id) {
            setSelectedStudent(prev => prev ? { ...prev, photoUrl: finalUrl } : null);
          }
        },
        onError: () => toast.error('Gagal menyimpan foto profil', { id: toastId })
      });
    } catch (err: any) {
      toast.error(`Gagal mengunggah foto: ${err.message}`, { id: toastId });
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleSaveSettings = async () => {
    const toastId = toast.loading('Menyimpan pengaturan kartu...');
    
    try {
      const finalSettings = { ...editingSettings };
      const keysToUpload = ['headmasterSignatureUrl', 'kemenagLogoUrl', 'schoolLogoUrl', 'schoolStampUrl', 'customTemplateHorizontalFrontUrl', 'customTemplateHorizontalBackUrl', 'customTemplateVerticalFrontUrl', 'customTemplateVerticalBackUrl'] as const;
      
      for (const key of keysToUpload) {
        if (finalSettings[key] && finalSettings[key].startsWith('data:image')) {
          const res = await fetch(finalSettings[key]);
          const blob = await res.blob();
          const uploaded = await galleryService.upload(blob);
          if (uploaded?.url) {
            finalSettings[key] = uploaded.url;
          }
        }
      }

      // Only send fields that exist as columns in the card_settings table
      const payload: Record<string, any> = {
        schoolName: finalSettings.schoolName || cardSettings.schoolName,
        schoolSubtitle: finalSettings.schoolSubtitle || cardSettings.schoolSubtitle,
        schoolLogoUrl: finalSettings.schoolLogoUrl || '',
        useGlobalAcademicYear: finalSettings.useGlobalAcademicYear !== false,
        academicYear: finalSettings.useGlobalAcademicYear !== false
          ? (cardSettings.globalAcademicYear || cardSettings.academicYear || '')
          : (finalSettings.academicYear || cardSettings.academicYear || ''),
        selectedTemplate,
        orientation,
        showQrCode: cardSettings.showQrCode ?? true,
        qrCodeContent: cardSettings.qrCodeContent || 'nisn',
        termsText: finalSettings.termsText || '',
        headmasterSignatureUrl: finalSettings.headmasterSignatureUrl || '',
        kemenagLogoUrl: finalSettings.kemenagLogoUrl || '',
        schoolStampUrl: finalSettings.schoolStampUrl || '',
        customTemplateHorizontalFrontUrl: finalSettings.customTemplateHorizontalFrontUrl || '',
        customTemplateHorizontalBackUrl: finalSettings.customTemplateHorizontalBackUrl || '',
        customTemplateVerticalFrontUrl: finalSettings.customTemplateVerticalFrontUrl || '',
        customTemplateVerticalBackUrl: finalSettings.customTemplateVerticalBackUrl || '',
      };

      await updateSettingsMutation.mutateAsync(payload);
      toast.success('Pengaturan kartu berhasil disimpan!', { id: toastId });
    } catch (err: any) {
      console.error("Save settings error:", err);
      toast.error(`Gagal menyimpan pengaturan: ${err.message || 'Unknown error'}`, { id: toastId });
    }
  };

  // ── Print History Tab Component ──
  const PrintHistoryTab = () => {
    const history = printHistoryQuery.data || [];
    const stats = printStatsQuery.data || { totalPrints: 0, totalCards: 0, todayPrints: 0, todayCards: 0 };
    const isLoadingHistory = printHistoryQuery.isLoading;

    return (
      <div className="space-y-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Total Cetak', value: stats.totalPrints, icon: <Printer size={18} />, color: 'text-primary bg-primary/10' },
            { label: 'Total Kartu', value: stats.totalCards, icon: <Eye size={18} />, color: 'text-emerald-600 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-900/20' },
            { label: 'Cetak Hari Ini', value: stats.todayPrints, icon: <History size={18} />, color: 'text-amber-600 bg-amber-50 dark:text-amber-400 dark:bg-amber-900/20' },
            { label: 'Kartu Hari Ini', value: stats.todayCards, icon: <Loader2 size={18} />, color: 'text-blue-600 bg-blue-50 dark:text-blue-400 dark:bg-blue-900/20' },
          ].map((stat, i) => (
            <div key={i} className="bg-white dark:bg-background-dark p-4 rounded-2xl border border-border-light dark:border-border-dark shadow-sm">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-2 ${stat.color}`}>{stat.icon}</div>
              <p className="text-2xl font-heading font-bold text-text-primary dark:text-text-darkPrimary">{stat.value}</p>
              <p className="text-xs text-text-secondary">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* History Table */}
        <div className="bg-white dark:bg-background-dark p-6 rounded-2xl border border-border-light dark:border-border-dark shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-text-primary dark:text-text-darkPrimary flex items-center gap-2">
              <History size={16} className="text-primary" />
              Log Riwayat Cetak
            </h3>
            <button onClick={() => { printHistoryQuery.refetch(); printStatsQuery.refetch(); }} className="text-xs text-primary hover:text-primary/80 font-medium">
              ↻ Refresh
            </button>
          </div>

          {isLoadingHistory ? (
            <div className="space-y-3">
              {[1,2,3].map(i => <Skeleton key={i} className="h-12 w-full rounded-lg" />)}
            </div>
          ) : history.length === 0 ? (
            <div className="text-center py-12">
              <div className="w-14 h-14 rounded-2xl bg-gray-100 dark:bg-white/5 flex items-center justify-center mx-auto mb-3">
                <History size={24} className="text-text-secondary" />
              </div>
              <p className="text-sm text-text-secondary">Belum ada riwayat cetak kartu pelajar.</p>
              <p className="text-xs text-text-secondary mt-1">Riwayat akan muncul setelah Anda mencetak kartu.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border-light dark:border-border-dark">
                    <th className="text-left py-2.5 px-3 text-xs font-semibold text-text-secondary uppercase tracking-wider">Tanggal</th>
                    <th className="text-left py-2.5 px-3 text-xs font-semibold text-text-secondary uppercase tracking-wider">Tipe</th>
                    <th className="text-center py-2.5 px-3 text-xs font-semibold text-text-secondary uppercase tracking-wider">Jumlah</th>
                    <th className="text-left py-2.5 px-3 text-xs font-semibold text-text-secondary uppercase tracking-wider">Template</th>
                    <th className="text-left py-2.5 px-3 text-xs font-semibold text-text-secondary uppercase tracking-wider hidden md:table-cell">Siswa</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((item: any) => (
                    <tr key={item.id} className="border-b border-border-light/50 dark:border-border-dark/50 hover:bg-gray-50 dark:hover:bg-white/[0.02] transition-colors">
                      <td className="py-2.5 px-3 text-text-primary dark:text-text-darkPrimary whitespace-nowrap">
                        {new Date(item.printedAt).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}
                        <span className="text-text-secondary ml-1 text-xs">
                          {new Date(item.printedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          item.printType === 'batch'
                            ? 'bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400'
                            : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400'
                        }`}>
                          {item.printType === 'batch' ? 'Batch' : 'Single'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center font-semibold text-text-primary dark:text-text-darkPrimary">{item.studentCount}</td>
                      <td className="py-2.5 px-3 text-text-secondary text-xs">
                        <span className="capitalize">{item.templateUsed?.replace(/-/g, ' ') || '-'}</span>
                        <span className="text-text-secondary/60 ml-1">({item.orientation || 'vertical'})</span>
                      </td>
                      <td className="py-2.5 px-3 text-text-secondary text-xs max-w-[200px] truncate hidden md:table-cell" title={item.studentNames || ''}>
                        {item.studentNames || '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  };

  const tabs: { key: typeof activeTab; label: string; roles: ('staff' | 'admin')[] }[] = [
    { key: 'preview', label: 'Preview Kartu', roles: ['staff', 'admin'] },
    { key: 'edit', label: 'Edit Identitas', roles: ['staff', 'admin'] },
    { key: 'settings', label: 'Pengaturan Layout', roles: ['admin'] },
    { key: 'batch', label: 'Cetak Batch', roles: ['admin', 'staff'] },
    { key: 'history', label: 'Riwayat Cetak', roles: ['admin', 'staff'] },
    { key: 'templates', label: 'Template Kartu', roles: ['admin'] },
  ];

  const visibleTabs = tabs.filter((t) =>
    (isAdmin && t.roles.includes('admin')) || (isStaff && t.roles.includes('staff'))
  );

  return (
    <>
      <style dangerouslySetInnerHTML={{__html: `
        @media print {
          /* Printing is handled via popup window - hide dashboard UI if print is triggered */
          body { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          @page { size: A4 portrait; margin: 0 !important; }
        }
      `}} />

      <div className="max-w-5xl mx-auto flex flex-col gap-3 md:gap-6 print:hidden">
        <ArchiveModeBanner />

        {/* ── Mobile Context Navigation (md:hidden) ── */}
        {/* Desktop uses sidebar from DashboardLayout; mobile needs inline sub-nav */}
        <div className="md:hidden">
          {(() => {
            const tabIcons: Record<string, React.ReactNode> = {
              preview: <Eye size={13} />,
              edit: <Edit2 size={13} />,
              settings: <SettingsIcon size={13} />,
              batch: <Printer size={13} />,
              history: <History size={13} />,
              templates: <Palette size={13} />,
            };
            return (
              <ModuleHeaderChips
                title="Kartu Pelajar"
                icon={<CreditCard size={16} />}
                tabs={visibleTabs.map((tab) => ({
                  key: tab.key,
                  label: tab.label,
                  icon: tabIcons[tab.key],
                }))}
                activeKey={activeTab}
                onSelect={(k) => navigate(k === 'preview' ? '/dashboard/student-card' : `/dashboard/student-card/${k}`)}
              />
            );
          })()}
        </div>

        {/* Tab Content */}
        {isLoading ? (
          <Skeleton className="h-96 w-full rounded-2xl" />
        ) : (
          <>
            {/* ===== PREVIEW TAB ===== */}
            {activeTab === 'preview' && (
              <div className="bg-white dark:bg-background-dark p-6 rounded-2xl border border-border-light dark:border-border-dark shadow-sm space-y-6">
                {/* Student Selector for teacher/admin */}
                {(isTeacher || isAdmin) && (
                  <div className="flex flex-wrap items-end gap-4 pb-4 border-b border-border-light dark:border-border-dark">
                    <div>
                      <label className="block text-xs font-semibold text-text-secondary mb-1">Filter Kelas</label>
                      <select
                        value={selectedClass}
                        onChange={(e) => setSelectedClass(e.target.value)}
                        className="px-3 py-2 text-sm rounded-lg border border-border-light dark:border-border-dark bg-white dark:bg-[#111] text-text-primary dark:text-text-darkPrimary"
                      >
                        {!(isWaliKelasScope && uniqueClasses.length <= 1) && (
                          <option value="all">{isWaliKelasScope ? 'Semua Kelas Binaan' : 'Semua Kelas'}</option>
                        )}
                        {uniqueClasses.map((c) => (
                          <option key={c as string} value={c as string}>{c as string}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-text-secondary mb-1">Pilih Siswa</label>
                      <select
                        value={selectedStudent?.id || ''}
                        onChange={(e) => {
                          const s = studentList.find((st: StudentProfile) => st.id === e.target.value);
                          if (s) setSelectedStudent(s);
                        }}
                        className="px-3 py-2 text-sm rounded-lg border border-border-light dark:border-border-dark bg-white dark:bg-[#111] text-text-primary dark:text-text-darkPrimary min-w-[200px]"
                      >
                        {filteredStudents.map((s: StudentProfile) => (
                          <option key={s.id} value={s.id}>
                            {s.fullName || s.name} — {getStudentDisplayClass(s)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {/* Card Preview */}
                <div className="flex flex-col items-center gap-6 w-full">
                  <div 
                    ref={mainPreviewContainerRef}
                    className="bg-gray-50 dark:bg-[#0a0a0a] p-4 sm:p-8 rounded-xl border border-border-light dark:border-border-dark w-full overflow-hidden flex justify-center custom-scrollbar"
                  >
                    {/* Bounding Box wrapper to eliminate flex-centering clipping */}
                    <div 
                      style={{ 
                        width: `${(orientation === 'horizontal' ? 860 : 550) * mainPreviewScale}px`,
                        height: `${mainPreviewHeight * mainPreviewScale}px`,
                        overflow: 'hidden',
                        transition: 'height 0.2s ease-out'
                      }}
                    >
                      <div 
                        ref={mainPreviewInnerRef}
                        style={{ 
                          transform: `scale(${mainPreviewScale})`, 
                          transformOrigin: 'top left',
                          width: `${orientation === 'horizontal' ? 860 : 550}px`
                        }} 
                      >
                        <div 
                          className="card-wrapper flex flex-col items-center gap-6"
                        >
                            {selectedStudent ? (
                              <PrintableStudentCard
                                student={{
                                  name: selectedStudent.fullName || selectedStudent.name,
                                  nis: (selectedStudent as any).nis,
                                  nisn: selectedStudent.nisn,
                                  className: getStudentDisplayClass(selectedStudent),
                                  birthPlace: selectedStudent.birthPlace,
                                  birthDate: selectedStudent.birthDate,
                                  gender: selectedStudent.gender,
                                  address: selectedStudent.address,
                                  photoUrl: photoUrl || selectedStudent.photoUrl,
                                }}
                                template={template}
                                settings={{
                                  schoolName: globalSchoolName || cardSettings.schoolName,
                                  schoolSubtitle: editingSettings.schoolSubtitle,
                                  schoolAddress: globalSchoolAddress || cardSettings.schoolAddress,
                                  schoolPhone: globalSchoolPhone,
                                  schoolEmail: globalSchoolEmail,
                                  headmasterName: globalHeadmasterName,
                                  headmasterNip: globalHeadmasterNip,
                                  termsText: editingSettings.termsText,
                                  schoolLogoUrl: getFullUrl(globalLogoUrl || cardSettings.schoolLogoUrl),
                                  headmasterSignatureUrl: getFullUrl(editingSettings.headmasterSignatureUrl),
                                  kemenagLogoUrl: getFullUrl(globalKemenagLogoUrl || editingSettings.kemenagLogoUrl),
                                  schoolStampUrl: getFullUrl(editingSettings.schoolStampUrl),
                                  academicYear: effectiveAcademicYear,
                                  showQrCode: cardSettings.showQrCode,
                customTemplateFrontUrl: getFullUrl(orientation === 'horizontal' ? editingSettings.customTemplateHorizontalFrontUrl : editingSettings.customTemplateVerticalFrontUrl) || undefined,
                customTemplateBackUrl: getFullUrl(orientation === 'horizontal' ? editingSettings.customTemplateHorizontalBackUrl : editingSettings.customTemplateVerticalBackUrl) || undefined,
                                }}
                                orientation={orientation}
                                scale={1}
                              />
                            ) : (
                              <div className="py-16 px-6 text-center text-sm text-text-secondary">
                                Tidak ada data siswa aktif pada periode akademik yang dipilih.
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                  {/* Orientation Quick Switch + Print */}
                  <div className="flex items-center gap-3 flex-wrap justify-center">
                    <div className="flex gap-1 bg-gray-100 dark:bg-[#111] p-1 rounded-lg">
                      <button
                        onClick={() => setOrientation('horizontal')}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors duration-150 ${
                          orientation === 'horizontal'
                            ? 'bg-white dark:bg-background-dark text-primary shadow-sm'
                            : 'text-text-secondary'
                        }`}
                      >
                        Horizontal
                      </button>
                      <button
                        onClick={() => setOrientation('vertical')}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors duration-150 ${
                          orientation === 'vertical'
                            ? 'bg-white dark:bg-background-dark text-primary shadow-sm'
                            : 'text-text-secondary'
                        }`}
                      >
                        Vertikal
                      </button>
                    </div>
                    <button
                      onClick={() => selectedStudent && handlePrint(selectedStudent)}
                      disabled={!selectedStudent}
                      className="px-5 py-2.5 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary/90 transition-colors flex items-center gap-2 shadow-sm disabled:opacity-50"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/>
                      </svg>
                      Cetak Kartu
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ===== EDIT IDENTITAS TAB ===== */}
            {activeTab === 'edit' && (
              <div className="bg-white dark:bg-background-dark p-6 rounded-2xl border border-border-light dark:border-border-dark shadow-sm space-y-6">
                 <div className="flex items-center justify-between flex-wrap gap-4 border-b border-border-light dark:border-border-dark pb-4">
                   <h3 className="text-sm font-semibold text-text-primary dark:text-text-darkPrimary flex items-center gap-2">
                     <Edit2 className="w-4 h-4 text-primary" />
                     Manajemen Identitas Siswa
                   </h3>
                   {(isTeacher || isAdmin) && (
                     <div className="flex items-center gap-3">
                       <select
                         value={selectedClass}
                         onChange={(e) => setSelectedClass(e.target.value)}
                         className="px-3 py-2 text-sm rounded-lg border border-border-light dark:border-border-dark bg-white dark:bg-[#111] text-text-primary dark:text-text-darkPrimary"
                       >
                         {!(isWaliKelasScope && uniqueClasses.length <= 1) && (
                           <option value="all">{isWaliKelasScope ? 'Semua Kelas Binaan' : 'Semua Kelas'}</option>
                         )}
                         {uniqueClasses.map((c) => (
                           <option key={c as string} value={c as string}>{c as string}</option>
                         ))}
                       </select>
                     </div>
                   )}
                 </div>

                 <DataTable 
                   data={filteredStudents} 
                   columns={editTabColumns} 
                   keyExtractor={(s) => s.id} 
                   compact
                   className="max-h-[calc(100vh-280px)]"
                 />
              </div>
            )}

            {/* ===== SETTINGS TAB (Admin only) ===== */}
            {activeTab === 'settings' && isAdmin && (
              <div className="bg-white dark:bg-background-dark p-6 rounded-2xl border border-border-light dark:border-border-dark shadow-sm space-y-8">
                <div>
                  <h3 className="text-sm font-semibold text-text-primary dark:text-text-darkPrimary mb-4 flex items-center gap-2">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-primary">
                      <path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>
                    </svg>
                    Teks Kop Sekolah & Ketentuan
                  </h3>
                  <div className="bg-primary/5 border border-primary/20 rounded-lg p-4 mb-4 text-sm text-primary flex items-start gap-3">
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>
                    <div>Data Nama Sekolah, Alamat, Logo, Kontak dan Nama Kepala Sekolah terhubung otomatis dari <strong>Pengaturan Sistem</strong>. Anda dapat mengedit sisanya di bawah ini.</div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-text-secondary mb-1">Website / Kontak Alternatif (Subtitle)</label>
                      <input 
                        type="text" 
                        value={editingSettings.schoolSubtitle || ''}
                        onChange={e => setEditingSettings({...editingSettings, schoolSubtitle: e.target.value})}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-border-light dark:border-border-dark bg-white dark:bg-[#111] focus:border-primary outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-text-secondary mb-1">Tahun Ajaran Kartu</label>
                      <div className="space-y-2">
                        <label className="flex items-center gap-2 text-xs font-medium text-text-primary dark:text-text-darkPrimary cursor-pointer min-h-[36px]">
                          <input
                            type="checkbox"
                            className="accent-primary w-4 h-4 rounded"
                            checked={editingSettings.useGlobalAcademicYear !== false}
                            onChange={(e) => setEditingSettings({ ...editingSettings, useGlobalAcademicYear: e.target.checked })}
                          />
                          <span>
                            Ikuti Tahun Ajaran Aktif Sekolah ({cardSettings.globalAcademicYear || cardSettings.academicYear || '-'})
                          </span>
                        </label>
                        {editingSettings.useGlobalAcademicYear === false && (
                          <input
                            type="text"
                            placeholder="Contoh: 2026/2027"
                            value={editingSettings.academicYear || ''}
                            onChange={e => setEditingSettings({ ...editingSettings, academicYear: e.target.value })}
                            className="w-full px-3 py-2 text-sm rounded-lg border border-border-light dark:border-border-dark bg-white dark:bg-[#111] focus:border-primary outline-none"
                          />
                        )}
                      </div>
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-semibold text-text-secondary mb-1">Teks Bagian Belakang (Ketentuan Penggunaan)</label>
                      <textarea 
                        rows={5}
                        value={editingSettings.termsText || ''}
                        onChange={e => setEditingSettings({...editingSettings, termsText: e.target.value})}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-border-light dark:border-border-dark bg-white dark:bg-[#111] focus:border-primary outline-none leading-relaxed"
                        placeholder="1. Kartu ini adalah identitas resmi..."
                      />
                    </div>
                    <div className="md:col-span-2 mt-4 pt-4 border-t border-border-light dark:border-border-dark">
                      <div className="bg-blue-50 dark:bg-blue-900/10 border border-blue-200 dark:border-blue-800/30 rounded-lg p-3 mb-4">
                        <p className="text-xs text-blue-700 dark:text-blue-300 leading-relaxed">
                          <strong>ℹ️ Logo Kop</strong> — Logo Kemenag (kiri) dan Logo Sekolah (kanan) dikelola secara terpusat di menu <strong>Pengaturan Sistem → Logo & Kop Dokumen</strong>.
                        </p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                        <div>
                          <label className="block text-xs font-semibold text-text-secondary mb-3">Tanda Tangan Kepsek (PNG Transparan)</label>
                          <div className="w-full max-w-[200px]">
                            <PhotoUploader
                              currentPhotoUrl={getFullUrl(editingSettings.headmasterSignatureUrl) || ''}
                              onPhotoChange={(url) => setEditingSettings({...editingSettings, headmasterSignatureUrl: url})}
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-text-secondary mb-3">Stempel Sekolah (PNG Transparan)</label>
                          <div className="w-full max-w-[200px]">
                            <PhotoUploader
                              currentPhotoUrl={getFullUrl(editingSettings.schoolStampUrl) || ''}
                              onPhotoChange={(url) => setEditingSettings({...editingSettings, schoolStampUrl: url})}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-border-light dark:border-border-dark">
                  <h3 className="text-sm font-semibold text-text-primary dark:text-text-darkPrimary mb-6 flex items-center gap-2">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-primary">
                      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>
                    </svg>
                    Pengaturan Layout Kartu
                  </h3>
                  <CardTemplateSelector
                    selectedTemplate={selectedTemplate}
                    orientation={orientation}
                    schoolLogoUrl={getFullUrl(globalLogoUrl || cardSettings.schoolLogoUrl)}
                    onTemplateChange={setSelectedTemplate}
                    onOrientationChange={setOrientation}
                  />
                </div>

                <div className="flex justify-end mt-6">
                  <Button 
                     onClick={handleSaveSettings}
                     disabled={updateSettingsMutation.isPending}
                  >
                    {updateSettingsMutation.isPending ? 'Menyimpan...' : 'Simpan Pengaturan'}
                  </Button>
                </div>
              </div>
            )}

            {/* ===== BATCH PRINT TAB (Admin/Teacher) ===== */}
            {activeTab === 'batch' && (isAdmin || isTeacher) && (
              <div className="bg-white dark:bg-background-dark p-6 rounded-2xl border border-border-light dark:border-border-dark shadow-sm space-y-6">
                <div className="flex items-center justify-between flex-wrap gap-4">
                  <h3 className="text-sm font-semibold text-text-primary dark:text-text-darkPrimary flex items-center gap-2">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-primary">
                      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>
                      <rect width="8" height="4" x="8" y="2" rx="1" ry="1"/>
                    </svg>
                    Cetak Batch Kartu Pelajar
                  </h3>
                  <div className="flex items-center gap-3">
                    <select
                      value={selectedClass}
                      onChange={(e) => setSelectedClass(e.target.value)}
                      className="px-3 py-2 text-sm rounded-lg border border-border-light dark:border-border-dark bg-white dark:bg-[#111] text-text-primary dark:text-text-darkPrimary"
                    >
                      {!(isWaliKelasScope && uniqueClasses.length <= 1) && (
                        <option value="all">{isWaliKelasScope ? 'Semua Kelas Binaan' : 'Semua Kelas'}</option>
                      )}
                      {uniqueClasses.map((c) => (
                        <option key={c as string} value={c as string}>{c as string}</option>
                      ))}
                    </select>
                    <button
                      onClick={() => handlePrint()}
                      disabled={studentsToPrint.length === 0}
                      className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary/90 transition-colors flex items-center gap-2 disabled:opacity-50"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/>
                      </svg>
                      Cetak {studentsToPrint.length} Kartu
                    </button>
                  </div>
                </div>

                {/* Student Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border-light dark:border-border-dark">
                        <th className="text-left py-3 px-4 font-semibold text-text-secondary text-xs">No</th>
                        <th className="text-left py-3 px-4 font-semibold text-text-secondary text-xs">Nama</th>
                        <th className="text-left py-3 px-4 font-semibold text-text-secondary text-xs">NISN</th>
                        <th className="text-left py-3 px-4 font-semibold text-text-secondary text-xs">Kelas</th>
                        <th className="text-left py-3 px-4 font-semibold text-text-secondary text-xs">Status</th>
                        <th className="text-center py-3 px-4 font-semibold text-text-secondary text-xs">
                          <label className="flex items-center justify-center gap-2 cursor-pointer">
                            <input 
                              type="checkbox" 
                              className="rounded border-gray-300 text-primary focus:ring-primary w-4 h-4 cursor-pointer"
                              checked={filteredStudents.length > 0 && unselectedIds.size === 0}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setUnselectedIds(new Set());
                                } else {
                                  setUnselectedIds(new Set(filteredStudents.map(s => s.id)));
                                }
                              }}
                            />
                          </label>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredStudents.map((s, i) => (
                        <tr key={s.id} className={`border-b border-border-light/50 dark:border-border-dark/50 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors ${unselectedIds.has(s.id) ? 'opacity-60 bg-gray-50/50' : ''}`}>
                          <td className="py-3 px-4 text-text-secondary">{i + 1}</td>
                          <td className="py-3 px-4 text-text-primary dark:text-text-darkPrimary font-medium">{s.fullName || s.name}</td>
                          <td className="py-3 px-4 text-text-secondary font-mono text-xs">{s.nisn}</td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-1 bg-primary/10 text-primary text-xs font-medium rounded-md">{getStudentDisplayClass(s)}</span>
                          </td>
                          <td className="py-3 px-4">
                            {(() => {
                              const isAct = ['active', 'aktif'].includes(String(s.status || 'active').toLowerCase());
                              return (
                                <span className={`px-2 py-1 text-xs font-medium rounded-md ${
                                  isAct ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-red-100 text-red-700'
                                }`}>
                                  {isAct ? 'Aktif' : (s.status || 'Nonaktif')}
                                </span>
                              );
                            })()}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <input 
                              type="checkbox" 
                              className="rounded border-gray-300 text-primary focus:ring-primary w-4 h-4 cursor-pointer m-auto"
                              checked={!unselectedIds.has(s.id)}
                              onChange={(e) => {
                                const newUnselected = new Set(unselectedIds);
                                if (e.target.checked) {
                                  newUnselected.delete(s.id);
                                } else {
                                  newUnselected.add(s.id);
                                }
                                setUnselectedIds(newUnselected);
                              }}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* --- PRINT CONTENT (hidden, used by handlePrint to grab HTML) --- */}
      <div id="print-content-area" style={{ display: 'none' }}>
        {activeTab === 'preview' && selectedStudent && (
          <div className="print-preview-single">
            <PrintableStudentCard
              student={{
                name: selectedStudent.fullName || selectedStudent.name,
                nis: (selectedStudent as any).nis,
                nisn: selectedStudent.nisn,
                className: getStudentDisplayClass(selectedStudent),
                birthPlace: selectedStudent.birthPlace,
                birthDate: selectedStudent.birthDate,
                gender: selectedStudent.gender,
                address: selectedStudent.address,
                photoUrl: selectedStudent.photoUrl,
              }}
              template={template}
              settings={{
                schoolName: globalSchoolName || cardSettings.schoolName,
                schoolSubtitle: cardSettings.schoolSubtitle,
                schoolAddress: globalSchoolAddress || cardSettings.schoolAddress,
                schoolPhone: globalSchoolPhone,
                schoolEmail: globalSchoolEmail,
                headmasterName: globalHeadmasterName,
                headmasterNip: globalHeadmasterNip,
                termsText: cardSettings.termsText,
                schoolLogoUrl: getFullUrl(globalLogoUrl || cardSettings.schoolLogoUrl),
                headmasterSignatureUrl: getFullUrl(editingSettings.headmasterSignatureUrl),
                kemenagLogoUrl: getFullUrl(globalKemenagLogoUrl || editingSettings.kemenagLogoUrl),
                schoolStampUrl: getFullUrl(editingSettings.schoolStampUrl),
                academicYear: effectiveAcademicYear,
                showQrCode: cardSettings.showQrCode,
                customTemplateFrontUrl: getFullUrl(orientation === 'horizontal' ? editingSettings.customTemplateHorizontalFrontUrl : editingSettings.customTemplateVerticalFrontUrl) || undefined,
                customTemplateBackUrl: getFullUrl(orientation === 'horizontal' ? editingSettings.customTemplateHorizontalBackUrl : editingSettings.customTemplateVerticalBackUrl) || undefined,
              }}
              orientation={orientation}
              scale={1}
              side="front"
            />
            <PrintableStudentCard
              student={{
                name: selectedStudent.fullName || selectedStudent.name,
                nis: (selectedStudent as any).nis,
                nisn: selectedStudent.nisn,
                className: getStudentDisplayClass(selectedStudent),
                birthPlace: selectedStudent.birthPlace,
                birthDate: selectedStudent.birthDate,
                gender: selectedStudent.gender,
                address: selectedStudent.address,
                photoUrl: selectedStudent.photoUrl,
              }}
              template={template}
              settings={{
                schoolName: globalSchoolName || cardSettings.schoolName,
                schoolSubtitle: cardSettings.schoolSubtitle,
                schoolAddress: globalSchoolAddress || cardSettings.schoolAddress,
                schoolPhone: globalSchoolPhone,
                schoolEmail: globalSchoolEmail,
                headmasterName: globalHeadmasterName,
                headmasterNip: globalHeadmasterNip,
                termsText: cardSettings.termsText,
                schoolLogoUrl: getFullUrl(globalLogoUrl || cardSettings.schoolLogoUrl),
                headmasterSignatureUrl: getFullUrl(editingSettings.headmasterSignatureUrl),
                kemenagLogoUrl: getFullUrl(globalKemenagLogoUrl || editingSettings.kemenagLogoUrl),
                schoolStampUrl: getFullUrl(editingSettings.schoolStampUrl),
                academicYear: effectiveAcademicYear,
                showQrCode: cardSettings.showQrCode,
                customTemplateFrontUrl: getFullUrl(orientation === 'horizontal' ? editingSettings.customTemplateHorizontalFrontUrl : editingSettings.customTemplateVerticalFrontUrl) || undefined,
                customTemplateBackUrl: getFullUrl(orientation === 'horizontal' ? editingSettings.customTemplateHorizontalBackUrl : editingSettings.customTemplateVerticalBackUrl) || undefined,
              }}
              orientation={orientation}
              scale={1}
              side="back"
            />
          </div>
        )}

        {activeTab === 'batch' && studentsToPrint.length > 0 && (
          <div className="flex flex-col w-full items-center print:block">
            {/* Front Sides Grid */}
            {Array.from({ length: Math.ceil(studentsToPrint.length / (orientation === 'horizontal' ? 8 : 9)) }).map((_, pageIndex) => {
              const itemsPerPage = orientation === 'horizontal' ? 8 : 9;
              const chunk = studentsToPrint.slice(pageIndex * itemsPerPage, (pageIndex + 1) * itemsPerPage);
              return (
                <div key={`front-page-${pageIndex}`} className={`a4-print-page ${orientation === 'horizontal' ? 'horizontal-grid' : 'vertical-grid'}`}>
                  {chunk.map((s) => (
                        <PrintableStudentCard
                          key={`front-${s.id}`}
                          student={{
                            name: s.fullName || s.name,
                            nis: (s as any).nis,
                            nisn: s.nisn,
                            className: getStudentDisplayClass(s),
                            birthPlace: s.birthPlace,
                            birthDate: s.birthDate,
                            gender: s.gender,
                            address: s.address,
                            photoUrl: s.photoUrl,
                          }}
                          template={template}
                          settings={{
                            schoolName: globalSchoolName || cardSettings.schoolName,
                            schoolSubtitle: cardSettings.schoolSubtitle,
                            schoolAddress: globalSchoolAddress || cardSettings.schoolAddress,
                            schoolPhone: globalSchoolPhone,
                            schoolEmail: globalSchoolEmail,
                            headmasterName: globalHeadmasterName,
                            headmasterNip: globalHeadmasterNip,
                            termsText: cardSettings.termsText,
                            schoolLogoUrl: getFullUrl(globalLogoUrl || cardSettings.schoolLogoUrl),
                            headmasterSignatureUrl: getFullUrl(editingSettings.headmasterSignatureUrl),
                            kemenagLogoUrl: getFullUrl(globalKemenagLogoUrl || editingSettings.kemenagLogoUrl),
                            schoolStampUrl: getFullUrl(editingSettings.schoolStampUrl),
                            academicYear: effectiveAcademicYear,
                            showQrCode: cardSettings.showQrCode,
                customTemplateFrontUrl: getFullUrl(orientation === 'horizontal' ? editingSettings.customTemplateHorizontalFrontUrl : editingSettings.customTemplateVerticalFrontUrl) || undefined,
                customTemplateBackUrl: getFullUrl(orientation === 'horizontal' ? editingSettings.customTemplateHorizontalBackUrl : editingSettings.customTemplateVerticalBackUrl) || undefined,
                          }}
                          orientation={orientation}
                          scale={orientation === 'horizontal' ? 0.37795 : 0.5002}
                          side="front"
                        />
                      ))}
                    </div>
                  );
                })}

                {/* Back Sides Grid */}
                {Array.from({ length: Math.ceil(studentsToPrint.length / (orientation === 'horizontal' ? 8 : 9)) }).map((_, pageIndex) => {
                  const itemsPerPage = orientation === 'horizontal' ? 8 : 9;
                  const chunk = studentsToPrint.slice(pageIndex * itemsPerPage, (pageIndex + 1) * itemsPerPage);
                  return (
                    <div key={`back-page-${pageIndex}`} className={`a4-print-page ${orientation === 'horizontal' ? 'horizontal-grid' : 'vertical-grid'}`}>
                      {chunk.map((s) => (
                        <PrintableStudentCard
                          key={`back-${s.id}`}
                          student={{
                            name: s.fullName || s.name,
                            nis: (s as any).nis,
                            nisn: s.nisn,
                            className: getStudentDisplayClass(s),
                            birthPlace: s.birthPlace,
                            birthDate: s.birthDate,
                            gender: s.gender,
                            address: s.address,
                            photoUrl: s.photoUrl,
                          }}
                          template={template}
                          settings={{
                            schoolName: globalSchoolName || cardSettings.schoolName,
                            schoolSubtitle: cardSettings.schoolSubtitle,
                            schoolAddress: globalSchoolAddress || cardSettings.schoolAddress,
                            schoolPhone: globalSchoolPhone,
                            schoolEmail: globalSchoolEmail,
                            headmasterName: globalHeadmasterName,
                            headmasterNip: globalHeadmasterNip,
                            termsText: cardSettings.termsText,
                            schoolLogoUrl: getFullUrl(globalLogoUrl || cardSettings.schoolLogoUrl),
                            headmasterSignatureUrl: getFullUrl(editingSettings.headmasterSignatureUrl),
                            kemenagLogoUrl: getFullUrl(globalKemenagLogoUrl || editingSettings.kemenagLogoUrl),
                            schoolStampUrl: getFullUrl(editingSettings.schoolStampUrl),
                            academicYear: effectiveAcademicYear,
                            showQrCode: cardSettings.showQrCode,
                customTemplateFrontUrl: getFullUrl(orientation === 'horizontal' ? editingSettings.customTemplateHorizontalFrontUrl : editingSettings.customTemplateVerticalFrontUrl) || undefined,
                customTemplateBackUrl: getFullUrl(orientation === 'horizontal' ? editingSettings.customTemplateHorizontalBackUrl : editingSettings.customTemplateVerticalBackUrl) || undefined,
                          }}
                          orientation={orientation}
                          scale={orientation === 'horizontal' ? 0.37795 : 0.5002}
                          side="back"
                        />
                      ))}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

            {/* ===== HISTORY TAB ===== */}
            {activeTab === 'history' && (isAdmin || isTeacher) && (
              <PrintHistoryTab />
            )}

            {/* ===== TEMPLATES TAB ===== */}
            {activeTab === 'templates' && isAdmin && (
              <div className="space-y-6">
                {/* Header Card + Visual Guide */}
                <div className="bg-white dark:bg-background-dark p-6 rounded-2xl border border-border-light dark:border-border-dark shadow-sm space-y-5">
                  <div>
                    <h3 className="text-lg font-heading font-semibold text-text-primary dark:text-text-darkPrimary flex items-center gap-2">
                      <Palette size={20} className="text-primary" />
                      Upload Template Custom
                    </h3>
                    <p className="text-sm text-text-secondary mt-1">
                      Upload gambar desain kartu pelajar custom (dari Canva, Photoshop, dll) sebagai background. Data siswa (foto, nama, NISN) akan di-overlay otomatis di atas template.
                      Jika tidak diupload, kartu menggunakan desain bawaan dari Pengaturan Layout.
                    </p>
                  </div>

                  {/* Visual Overlay Guide */}
                  <div className="bg-gradient-to-br from-slate-50 to-blue-50/50 dark:from-[#111] dark:to-blue-950/10 border border-border-light dark:border-border-dark rounded-xl p-5">
                    <h4 className="text-sm font-semibold text-text-primary dark:text-text-darkPrimary mb-3 flex items-center gap-2">
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-blue-500"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/></svg>
                      Panduan Area Overlay
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      {/* Horizontal Guide */}
                      <div>
                        <p className="text-xs font-bold text-text-secondary uppercase tracking-wider mb-2">Horizontal (856 × 540 px)</p>
                        <div className="relative w-full max-w-[320px] aspect-[856/540] bg-white dark:bg-[#1a1a1a] border-2 border-dashed border-blue-300 dark:border-blue-700 rounded-lg overflow-hidden">
                          <div className="absolute left-[5%] top-[27%] w-[25%] h-[55%] border-2 border-dashed border-emerald-400 rounded-lg flex items-center justify-center">
                            <span className="text-[9px] font-bold text-emerald-500 text-center leading-tight">FOTO<br/>SISWA</span>
                          </div>
                          <div className="absolute right-[5%] top-[20%] w-[55%] h-[60%] border-2 border-dashed border-amber-400 rounded-lg flex flex-col items-center justify-center gap-1 px-2">
                            <span className="text-[9px] font-bold text-amber-500">NAMA, NISN, KELAS</span>
                            <span className="text-[8px] text-amber-400">TTL, JK, Alamat</span>
                          </div>
                          <div className="absolute top-[4%] left-1/2 -translate-x-1/2">
                            <span className="text-[8px] font-bold text-blue-400">KOP HEADER</span>
                          </div>
                        </div>
                      </div>
                      {/* Vertical Guide */}
                      <div>
                        <p className="text-xs font-bold text-text-secondary uppercase tracking-wider mb-2">Vertikal (408 × 646 px)</p>
                        <div className="relative w-full max-w-[180px] aspect-[408/646] bg-white dark:bg-[#1a1a1a] border-2 border-dashed border-blue-300 dark:border-blue-700 rounded-lg overflow-hidden">
                          <div className="absolute left-1/2 -translate-x-1/2 top-[28%] w-[35%] h-[25%] border-2 border-dashed border-emerald-400 rounded-lg flex items-center justify-center">
                            <span className="text-[8px] font-bold text-emerald-500 text-center">FOTO</span>
                          </div>
                          <div className="absolute left-[10%] right-[10%] top-[58%] h-[30%] border-2 border-dashed border-amber-400 rounded-lg flex flex-col items-center justify-center gap-0.5">
                            <span className="text-[8px] font-bold text-amber-500">DATA SISWA</span>
                            <span className="text-[7px] text-amber-400">Nama, NISN, dll</span>
                          </div>
                          <div className="absolute top-[5%] left-1/2 -translate-x-1/2">
                            <span className="text-[7px] font-bold text-blue-400">KOP</span>
                          </div>
                        </div>
                      </div>
                    </div>
                    <p className="text-[11px] text-text-secondary mt-3 leading-relaxed">
                      <strong>💡 Tips:</strong> Buat desain dengan area kosong di bagian <span className="text-emerald-600 dark:text-emerald-400 font-semibold">hijau (foto)</span> dan <span className="text-amber-600 dark:text-amber-400 font-semibold">kuning (data)</span>. Data siswa akan di-overlay otomatis di posisi tersebut.
                    </p>
                  </div>
                </div>

                {/* Horizontal Templates Upload */}
                <div className="bg-white dark:bg-background-dark p-6 rounded-2xl border border-border-light dark:border-border-dark shadow-sm space-y-4">
                  <h4 className="text-sm font-semibold text-text-primary dark:text-text-darkPrimary flex items-center gap-2">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-primary"><rect width="20" height="14" x="2" y="5" rx="2"/></svg>
                    Template Horizontal (Landscape) — 856 × 540 px
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="text-xs font-semibold text-text-secondary">Sisi Depan (Front)</label>
                        {editingSettings.customTemplateHorizontalFrontUrl && (
                          <button onClick={() => setEditingSettings({...editingSettings, customTemplateHorizontalFrontUrl: ''})} className="text-[11px] text-red-500 hover:text-red-700 font-medium flex items-center gap-1 transition-colors"><X size={12} /> Hapus</button>
                        )}
                      </div>
                      <div className="w-full aspect-[856/540] max-w-[320px]">
                        <PhotoUploader currentPhotoUrl={getFullUrl(editingSettings.customTemplateHorizontalFrontUrl) || ''} onPhotoChange={(url) => setEditingSettings({...editingSettings, customTemplateHorizontalFrontUrl: url})} />
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="text-xs font-semibold text-text-secondary">Sisi Belakang (Back)</label>
                        {editingSettings.customTemplateHorizontalBackUrl && (
                          <button onClick={() => setEditingSettings({...editingSettings, customTemplateHorizontalBackUrl: ''})} className="text-[11px] text-red-500 hover:text-red-700 font-medium flex items-center gap-1 transition-colors"><X size={12} /> Hapus</button>
                        )}
                      </div>
                      <div className="w-full aspect-[856/540] max-w-[320px]">
                        <PhotoUploader currentPhotoUrl={getFullUrl(editingSettings.customTemplateHorizontalBackUrl) || ''} onPhotoChange={(url) => setEditingSettings({...editingSettings, customTemplateHorizontalBackUrl: url})} />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Vertical Templates Upload */}
                <div className="bg-white dark:bg-background-dark p-6 rounded-2xl border border-border-light dark:border-border-dark shadow-sm space-y-4">
                  <h4 className="text-sm font-semibold text-text-primary dark:text-text-darkPrimary flex items-center gap-2">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-primary"><rect width="14" height="20" x="5" y="2" rx="2"/></svg>
                    Template Vertikal (Portrait) — 408 × 646 px
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="text-xs font-semibold text-text-secondary">Sisi Depan (Front)</label>
                        {editingSettings.customTemplateVerticalFrontUrl && (
                          <button onClick={() => setEditingSettings({...editingSettings, customTemplateVerticalFrontUrl: ''})} className="text-[11px] text-red-500 hover:text-red-700 font-medium flex items-center gap-1 transition-colors"><X size={12} /> Hapus</button>
                        )}
                      </div>
                      <div className="w-full aspect-[408/646] max-w-[220px]">
                        <PhotoUploader currentPhotoUrl={getFullUrl(editingSettings.customTemplateVerticalFrontUrl) || ''} onPhotoChange={(url) => setEditingSettings({...editingSettings, customTemplateVerticalFrontUrl: url})} />
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="text-xs font-semibold text-text-secondary">Sisi Belakang (Back)</label>
                        {editingSettings.customTemplateVerticalBackUrl && (
                          <button onClick={() => setEditingSettings({...editingSettings, customTemplateVerticalBackUrl: ''})} className="text-[11px] text-red-500 hover:text-red-700 font-medium flex items-center gap-1 transition-colors"><X size={12} /> Hapus</button>
                        )}
                      </div>
                      <div className="w-full aspect-[408/646] max-w-[220px]">
                        <PhotoUploader currentPhotoUrl={getFullUrl(editingSettings.customTemplateVerticalBackUrl) || ''} onPhotoChange={(url) => setEditingSettings({...editingSettings, customTemplateVerticalBackUrl: url})} />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Live Preview */}
                {(editingSettings.customTemplateHorizontalFrontUrl || editingSettings.customTemplateVerticalFrontUrl) && selectedStudent && (
                  <div className="bg-white dark:bg-background-dark p-6 rounded-2xl border border-border-light dark:border-border-dark shadow-sm space-y-4">
                    <h4 className="text-sm font-semibold text-text-primary dark:text-text-darkPrimary flex items-center gap-2">
                      <Eye size={16} className="text-primary" />
                      Live Preview — {selectedStudent.fullName || selectedStudent.name}
                    </h4>
                    <p className="text-xs text-text-secondary">Preview otomatis data siswa di-overlay di atas template custom. Pilih siswa di tab Preview untuk mengganti.</p>
                    <div className="flex flex-col sm:flex-row gap-6 items-start">
                      <div>
                        <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider mb-2">Sisi Depan</p>
                        <div className="bg-gray-50 dark:bg-[#0a0a0a] rounded-xl border border-border-light dark:border-border-dark p-3 inline-block">
                          <div style={{ width: `${(orientation === 'horizontal' ? 856 : 408) * 0.4}px`, height: `${(orientation === 'horizontal' ? 540 : 646) * 0.4}px`, overflow: 'hidden' }}>
                            <div style={{ transform: 'scale(0.4)', transformOrigin: 'top left', width: `${orientation === 'horizontal' ? 856 : 408}px`, height: `${orientation === 'horizontal' ? 540 : 646}px` }}>
                              <PrintableStudentCard
                                student={{ name: selectedStudent.fullName || selectedStudent.name, nis: (selectedStudent as any).nis, nisn: selectedStudent.nisn, className: getStudentDisplayClass(selectedStudent), birthPlace: selectedStudent.birthPlace, birthDate: selectedStudent.birthDate, gender: selectedStudent.gender, address: selectedStudent.address, photoUrl: selectedStudent.photoUrl }}
                                template={template}
                                settings={{ schoolName: globalSchoolName || cardSettings.schoolName, schoolSubtitle: cardSettings.schoolSubtitle, schoolAddress: globalSchoolAddress || cardSettings.schoolAddress, schoolPhone: globalSchoolPhone, schoolEmail: globalSchoolEmail, headmasterName: globalHeadmasterName, headmasterNip: globalHeadmasterNip, termsText: cardSettings.termsText, schoolLogoUrl: getFullUrl(globalLogoUrl || cardSettings.schoolLogoUrl), headmasterSignatureUrl: getFullUrl(editingSettings.headmasterSignatureUrl || cardSettings.headmasterSignatureUrl), kemenagLogoUrl: getFullUrl(globalKemenagLogoUrl || editingSettings.kemenagLogoUrl || cardSettings.kemenagLogoUrl), schoolStampUrl: getFullUrl(editingSettings.schoolStampUrl || cardSettings.schoolStampUrl), academicYear: effectiveAcademicYear, showQrCode: cardSettings.showQrCode, customTemplateFrontUrl: getFullUrl(orientation === 'horizontal' ? editingSettings.customTemplateHorizontalFrontUrl : editingSettings.customTemplateVerticalFrontUrl) || undefined, customTemplateBackUrl: getFullUrl(orientation === 'horizontal' ? editingSettings.customTemplateHorizontalBackUrl : editingSettings.customTemplateVerticalBackUrl) || undefined }}
                                orientation={orientation}
                                scale={1}
                                side="front"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider mb-2">Sisi Belakang</p>
                        <div className="bg-gray-50 dark:bg-[#0a0a0a] rounded-xl border border-border-light dark:border-border-dark p-3 inline-block">
                          <div style={{ width: `${(orientation === 'horizontal' ? 856 : 408) * 0.4}px`, height: `${(orientation === 'horizontal' ? 540 : 646) * 0.4}px`, overflow: 'hidden' }}>
                            <div style={{ transform: 'scale(0.4)', transformOrigin: 'top left', width: `${orientation === 'horizontal' ? 856 : 408}px`, height: `${orientation === 'horizontal' ? 540 : 646}px` }}>
                              <PrintableStudentCard
                                student={{ name: selectedStudent.fullName || selectedStudent.name, nis: (selectedStudent as any).nis, nisn: selectedStudent.nisn, className: getStudentDisplayClass(selectedStudent), birthPlace: selectedStudent.birthPlace, birthDate: selectedStudent.birthDate, gender: selectedStudent.gender, address: selectedStudent.address, photoUrl: selectedStudent.photoUrl }}
                                template={template}
                                settings={{ schoolName: globalSchoolName || cardSettings.schoolName, schoolSubtitle: cardSettings.schoolSubtitle, schoolAddress: globalSchoolAddress || cardSettings.schoolAddress, schoolPhone: globalSchoolPhone, schoolEmail: globalSchoolEmail, headmasterName: globalHeadmasterName, headmasterNip: globalHeadmasterNip, termsText: cardSettings.termsText, schoolLogoUrl: getFullUrl(globalLogoUrl || cardSettings.schoolLogoUrl), headmasterSignatureUrl: getFullUrl(editingSettings.headmasterSignatureUrl || cardSettings.headmasterSignatureUrl), kemenagLogoUrl: getFullUrl(globalKemenagLogoUrl || editingSettings.kemenagLogoUrl || cardSettings.kemenagLogoUrl), schoolStampUrl: getFullUrl(editingSettings.schoolStampUrl || cardSettings.schoolStampUrl), academicYear: effectiveAcademicYear, showQrCode: cardSettings.showQrCode, customTemplateFrontUrl: getFullUrl(orientation === 'horizontal' ? editingSettings.customTemplateHorizontalFrontUrl : editingSettings.customTemplateVerticalFrontUrl) || undefined, customTemplateBackUrl: getFullUrl(orientation === 'horizontal' ? editingSettings.customTemplateHorizontalBackUrl : editingSettings.customTemplateVerticalBackUrl) || undefined }}
                                orientation={orientation}
                                scale={1}
                                side="back"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Save Button */}
                <div className="bg-white dark:bg-background-dark p-4 rounded-2xl border border-border-light dark:border-border-dark shadow-sm flex justify-end">
                  <Button onClick={handleSaveSettings} disabled={updateSettingsMutation.isPending}>
                    {updateSettingsMutation.isPending ? 'Menyimpan...' : 'Simpan Template'}
                  </Button>
                </div>
              </div>
            )}

      {/* --- QUICK PREVIEW MODAL --- */}
      <Modal
        isOpen={isPreviewModalOpen}
        onClose={() => setIsPreviewModalOpen(false)}
        title="Preview Kartu Pelajar"
        description={`Melihat tampilan kartu depan untuk ${selectedStudent?.fullName || selectedStudent?.name}`}
        className="w-full max-w-[95vw] sm:max-w-2xl md:max-w-4xl lg:max-w-5xl"
      >
        <div 
          ref={previewContainerRef}
          className="p-4 sm:p-6 flex justify-center bg-gray-50 dark:bg-[#0a0a0a] rounded-xl border border-border-light dark:border-border-dark overflow-hidden mt-2"
        >
           {/* Wrap scaling layer to kill margin clipping out of flex center */}
           <div 
             style={{ 
               width: `${(orientation === 'horizontal' ? 860 : 550) * previewScale}px`,
               height: `${(orientation === 'horizontal' ? 550 : 860) * previewScale}px`,
               overflow: 'hidden'
             }}
           >
             <div 
               style={{ 
                 transform: `scale(${previewScale})`, 
                 transformOrigin: 'top left',
                 width: `${orientation === 'horizontal' ? 860 : 550}px`,
                 height: `${orientation === 'horizontal' ? 550 : 860}px`
               }} 
             >
                {selectedStudent && (
                  <PrintableStudentCard
                    student={{
                      name: selectedStudent.fullName || selectedStudent.name,
                      nis: (selectedStudent as any).nis,
                      nisn: selectedStudent.nisn,
                      className: getStudentDisplayClass(selectedStudent),
                      birthPlace: selectedStudent.birthPlace,
                      birthDate: selectedStudent.birthDate,
                      gender: selectedStudent.gender,
                      address: selectedStudent.address,
                      photoUrl: selectedStudent.photoUrl,
                    }}
                    template={template}
                    settings={{
                      schoolName: globalSchoolName || cardSettings.schoolName,
                      schoolSubtitle: cardSettings.schoolSubtitle,
                      schoolAddress: globalSchoolAddress || cardSettings.schoolAddress,
                      schoolPhone: globalSchoolPhone,
                      schoolEmail: globalSchoolEmail,
                      headmasterName: globalHeadmasterName,
                      headmasterNip: globalHeadmasterNip,
                      termsText: cardSettings.termsText,
                      schoolLogoUrl: getFullUrl(globalLogoUrl || cardSettings.schoolLogoUrl),
                      headmasterSignatureUrl: getFullUrl(editingSettings.headmasterSignatureUrl || cardSettings.headmasterSignatureUrl),
                      kemenagLogoUrl: getFullUrl(globalKemenagLogoUrl || editingSettings.kemenagLogoUrl || cardSettings.kemenagLogoUrl),
                      schoolStampUrl: getFullUrl(editingSettings.schoolStampUrl || cardSettings.schoolStampUrl),
                      academicYear: effectiveAcademicYear,
                      showQrCode: cardSettings.showQrCode,
                customTemplateFrontUrl: getFullUrl(orientation === 'horizontal' ? editingSettings.customTemplateHorizontalFrontUrl : editingSettings.customTemplateVerticalFrontUrl) || undefined,
                customTemplateBackUrl: getFullUrl(orientation === 'horizontal' ? editingSettings.customTemplateHorizontalBackUrl : editingSettings.customTemplateVerticalBackUrl) || undefined,
                    }}
                    orientation={orientation}
                    scale={1}
                    side="front"
                  />
                )}
             </div>
           </div>
        </div>
        <div className="mt-6 flex justify-end">
           <Button type="button" onClick={() => setIsPreviewModalOpen(false)}>
             Tutup
           </Button>
        </div>
      </Modal>

      {/* --- EDIT IDENTITY MODAL --- */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title="Edit Identitas Siswa"
        description={`Mengubah data profil untuk ${editingStudent?.fullName || editingStudent?.name}`}
      >
        <div className="py-2">
          {editingStudent && (
            <StudentIdentityForm
              initialData={{
                name: editingStudent.name,
                nisn: editingStudent.nisn,
                className: editingStudent.className,
                birthPlace: editingStudent.birthPlace,
                birthDate: editingStudent.birthDate,
                gender: editingStudent.gender,
                address: editingStudent.address || '',
              }}
              mode="edit"
              onSubmit={handleFormSubmit}
              disabled={updateStudent.isPending}
            />
          )}
        </div>
      </Modal>

      {/* --- PHOTO MODAL --- */}
      <Modal
        isOpen={isPhotoModalOpen}
        onClose={() => setIsPhotoModalOpen(false)}
        title="Ubah Foto Profil Siswa"
        description={`Mengatur foto kartu pelajar untuk ${editingStudent?.fullName || editingStudent?.name}`}
      >
        <div className="py-4 space-y-6">
          <div className="flex justify-center">
             <PhotoUploader
               currentPhotoUrl={photoUrl || (editingStudent?.photoUrl ? getFullUrl(editingStudent.photoUrl) : '')}
               onPhotoChange={setPhotoUrl}
               disabled={isUploadingPhoto}
             />
          </div>
          <div className="flex justify-center -mt-2">
             <Button type="button" variant="outline" size="sm" onClick={() => setShowCamera(true)} disabled={isUploadingPhoto}>
               <Camera className="w-4 h-4 mr-2" /> Gunakan Kamera
             </Button>
          </div>
          <div className="mt-6 pt-4 flex justify-end gap-3 border-t border-border-light dark:border-border-dark">
             <button type="button" className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors" onClick={() => setIsPhotoModalOpen(false)} disabled={isUploadingPhoto}>
               Batal
             </button>
             <button
               type="button"
               onClick={handleSavePhoto}
               disabled={!photoUrl || isUploadingPhoto}
               className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-opacity-90 transition-colors disabled:opacity-50 flex items-center gap-2"
             >
               {isUploadingPhoto ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Simpan Foto'}
             </button>
          </div>
        </div>
      </Modal>

      {/* --- CAMERA FULLSCREEN OVERLAY --- */}
      {showCamera && (
        <div className="fixed inset-0 z-[2100] flex items-center justify-center sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-black w-full h-full sm:max-w-4xl sm:h-[80vh] sm:rounded-2xl sm:border sm:border-gray-800 sm:shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col">
            <div className="hidden sm:flex items-center justify-between p-4 bg-[#111] border-b border-gray-800">
              <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                <Camera className="w-5 h-5 text-primary" />
                Ambil Foto
              </h3>
              <button onClick={() => setShowCamera(false)} className="text-gray-400 hover:text-white transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 flex flex-col bg-black min-h-0 relative">
              <CameraCapture 
                onCapture={(base64) => {
                  setPhotoUrl(base64);
                  setShowCamera(false);
                }}
                onClose={() => setShowCamera(false)}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};
