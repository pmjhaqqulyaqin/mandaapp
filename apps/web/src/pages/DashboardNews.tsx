import React, { useState, useRef, useMemo } from 'react';
import { Button, Input, Badge, DataTable, Skeleton, Modal } from '@mandaapp/ui';
import { useAuth } from '../contexts/AuthContext';
import { type NewsItem, type AnnouncementCategory } from '../types/news';
import { useNews } from '../hooks/api/useNews';
import { API_BASE_URL } from '../lib/api';
import JoditEditor from 'jodit-react';
import { Edit2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

export const DashboardNews = () => {
  const { queryAllAdmin, createMutation, updateMutation, deleteMutation } = useNews();
  const allNews: NewsItem[] = queryAllAdmin.data || [];
  const isLoading = queryAllAdmin.isLoading;
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSmartArtModalOpen, setIsSmartArtModalOpen] = useState(false);
  const [editingNewsId, setEditingNewsId] = useState<string | null>(null);
  
  const { user } = useAuth();
  const editor = useRef(null);
  
  const STAFF_ROLES = ['admin', 'kepala_madrasah', 'wakil_kepala', 'kepala_unit', 'wali_kelas', 'pembina_ekstra', 'guru', 'operator'];
  const AUDIT_ROLES = ['admin', 'kepala_madrasah', 'wakil_kepala'];
  const canManageNews = STAFF_ROLES.includes(user?.role || '');
  const canSeeAllNews = AUDIT_ROLES.includes(user?.role || '');

  const [formData, setFormData] = useState<Partial<NewsItem>>({
    title: '',
    content: '',
    category: 'General',
    status: 'Draft'
  });

  // Filter news by ownership: audit roles see all, others see only their own
  const newsList = canSeeAllNews
    ? allNews
    : allNews.filter(news => news.authorId === user?.id);

  const filteredNews = newsList.filter(news => 
    news.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
    news.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getCategoryBadgeVariant = (category: string) => {
    switch(category) {
      case 'Academic': return 'primary';
      case 'Event': return 'success';
      case 'Alert': return 'danger';
      default: return 'default';
    }
  };

  const columns = [
    {
      header: 'Title',
      accessorKey: (row: NewsItem) => {
        // Strip HTML tags for preview and truncate
        const stripHtml = (html: string) => {
          const doc = new DOMParser().parseFromString(html, 'text/html');
          return doc.body.textContent || "";
        };
        const plainText = stripHtml(row.content);
        
        return (
          <div>
            <p className="font-medium text-text-primary dark:text-text-darkPrimary">{row.title}</p>
            <p className="text-xs text-text-secondary truncate max-w-sm mt-0.5">{plainText.substring(0, 60)}...</p>
          </div>
        )
      },
    },
    {
      header: 'Category',
      accessorKey: (row: NewsItem) => (
        <Badge variant={getCategoryBadgeVariant(row.category) as any}>{row.category}</Badge>
      ),
    },
    {
      header: 'Publish Date',
      accessorKey: 'publishDate' as keyof NewsItem,
    },
    {
      header: 'Author',
      accessorKey: 'author' as keyof NewsItem,
    },
    {
      header: 'Status',
      accessorKey: (row: NewsItem) => (
        <Badge variant={row.status === 'Published' ? 'success' : 'outline'}>{row.status}</Badge>
      ),
    },
    ...(canManageNews ? [{
      header: '',
      accessorKey: (row: NewsItem) => (
        <div className="flex justify-end gap-1.5">
          <button
            type="button"
            onClick={() => {
              setEditingNewsId(row.id);
              setFormData({
                title: row.title,
                content: row.content,
                category: row.category,
                status: row.status
              });
              setIsModalOpen(true);
            }}
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/30 text-blue-600 dark:text-blue-400"
            title="Edit Berita"
            aria-label="Edit Berita"
          >
            <Edit2 size={16} />
          </button>
          <button
            type="button"
            onClick={() => deleteMutation.mutate(row.id)}
            disabled={deleteMutation.isPending}
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600 dark:text-red-400 disabled:opacity-50"
            title="Hapus Berita"
            aria-label="Hapus Berita"
          >
            <Trash2 size={16} />
          </button>
        </div>
      ),
      className: 'text-right'
    }] : [])
  ];

  const handleSaveNews = (e?: React.FormEvent | React.MouseEvent) => {
    if (e) e.preventDefault();

    // Check if rich text is empty (ignoring empty tags/spaces like <p><br></p>)
    const cleanContent = formData.content?.replace(/<[^>]*>?/gm, '').trim();

    if (!formData.title?.trim()) {
      toast.error('Judul berita wajib diisi.');
      return;
    }

    if (!cleanContent) {
      toast.error('Konten berita wajib diisi.');
      return;
    }

    const payload = {
      title: formData.title,
      content: formData.content,
      category: formData.category as AnnouncementCategory,
      status: formData.status as 'Published' | 'Draft',
    };

    if (editingNewsId) {
      updateMutation.mutate({ id: editingNewsId, data: payload }, {
        onSuccess: () => {
          toast.success('Berita berhasil diperbarui');
          setIsModalOpen(false);
          setEditingNewsId(null);
          setFormData({ title: '', content: '', category: 'General', status: 'Draft' });
        },
        onError: (error) => {
          toast.error(`Gagal memperbarui berita: ${error.message}`);
        }
      });
    } else {
      createMutation.mutate(payload, {
        onSuccess: () => {
          toast.success('Berita berhasil ditambahkan');
          setIsModalOpen(false);
          setFormData({ title: '', content: '', category: 'General', status: 'Draft' });
        },
        onError: (error) => {
          toast.error(`Gagal membuat berita: ${error.message}`);
        }
      });
    }
  };

  const SMART_ART_TEMPLATES = [
    {
      id: 'process',
      title: 'Process Graphic',
      description: 'Diagram alur proses horizontal dengan panah.',
      icon: '→',
      html: '<div class="smart-art-process"><div class="smart-art-step"><div class="smart-art-step-box">Langkah 1</div></div><div class="smart-art-arrow">→</div><div class="smart-art-step"><div class="smart-art-step-box">Langkah 2</div></div><div class="smart-art-arrow">→</div><div class="smart-art-step"><div class="smart-art-step-box">Langkah 3</div></div></div>'
    },
    {
      id: 'cycle',
      title: 'Cycle Graphic',
      description: 'Diagram siklus berputar untuk proses berkelanjutan.',
      icon: '↻',
      html: '<div class="smart-art-cycle"><div class="smart-art-cycle-item">Fase 1</div><div class="smart-art-cycle-item">Fase 2</div><div class="smart-art-cycle-item">Fase 4</div><div class="smart-art-cycle-item">Fase 3</div></div>'
    },
    {
      id: 'hierarchy',
      title: 'Hierarchy Graphic',
      description: 'Struktur organisasi atau hirarki bertingkat.',
      icon: '⊥',
      html: '<div class="smart-art-hierarchy"><div class="smart-art-node">Pimpinan Utama</div><div class="smart-art-node">Manajer Divisi</div><div class="smart-art-node">Staff Pelaksana</div></div>'
    },
    {
      id: 'relation',
      title: 'Relationship Graphic',
      description: 'Hubungan antar konsep atau entitas.',
      icon: '○',
      html: '<div class="smart-art-relation"><div class="smart-art-circle smart-art-circle-1">Konsep A</div><div class="smart-art-circle smart-art-circle-2">Konsep B</div></div>'
    }
  ];

  const handleInsertSmartArt = (html: string) => {
    if (editor.current) {
      // @ts-ignore
      editor.current.selection.insertHTML(html);
      setIsSmartArtModalOpen(false);
    }
  };

  const joditConfig = useMemo(() => ({
    readonly: false,
    placeholder: 'Write your announcement here...',
    height: 600,
    minHeight: 400,
    style: {
      background: 'transparent',
      color: 'inherit',
      fontFamily: 'Inter, sans-serif',
      fontSize: '14px'
    },
    toolbarSticky: true,
    toolbarStickyOffset: 0,
    toolbarAdaptive: false,
    showCharsCounter: true,
    showWordsCounter: true,
    showXPathInStatusbar: false,
    askBeforePasteHTML: false,
    askBeforePasteFromWord: false,
    zIndex: 1000,
    // popupContainer: 'body' is the default, which works correctly when parent has no transform
    uploader: {
      url: `${API_BASE_URL}/system/upload/image`,
      format: 'json',
      withCredentials: true,
      insertImageAsBase64URI: false,
      process: (res: any) => {
        const fileUrl = res.url || (res.data && res.data.url) || '';
        return {
          files: [fileUrl],
          path: fileUrl,
          baseurl: '',
          error: res.error,
          msg: res.message || (res.success ? '' : 'Upload failed')
        };
      },
      defaultHandlerSuccess: function(this: any, data: any) {
        const fileUrl = data.files[0];
        const isImage = /\.(jpg|jpeg|png|gif|webp)$/i.test(fileUrl);
        const isPdf = /\.pdf$/i.test(fileUrl);
        const fileName = fileUrl.split('/').pop() || 'Dokumen_Terlampir';

        if (isImage) {
          this.selection.insertImage(fileUrl);
        } else if (isPdf) {
          const pdfViewerUrl = `https://docs.google.com/viewer?url=${encodeURIComponent(fileUrl)}&embedded=true`;
          const pdfHtml = `
            <div class="pdf-container m-pdf-v2" data-pdf-url="${fileUrl}" style="margin: 32px 0; background: #fff; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1); border: 1px solid #e2e8f0; font-family: 'Inter', sans-serif;">
              <div class="pdf-header" style="padding: 16px 24px; background: #f8fafc; border-bottom: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center;">
                <div style="display: flex; align-items: center; gap: 12px;">
                  <span style="font-size: 24px;">📄</span>
                  <div>
                    <div style="font-weight: 700; color: #1e293b; font-size: 14px; line-height: 1.2;">${fileName}</div>
                    <div style="font-size: 12px; color: #64748b; margin-top: 2px;">Dokumen Resmi MANDALOTIM App (Blob Viewer READY)</div>
                  </div>
                </div>
                <div style="display: flex; gap: 8px;">
                  <a href="${fileUrl}" target="_blank" download style="padding: 8px 16px; background: #2563eb; color: white; border-radius: 8px; text-decoration: none; font-size: 12px; font-weight: 600;">Unduh PDF</a>
                </div>
              </div>
              <div class="pdf-body-viewer" style="background: #f8fafc; min-height: 700px; display: flex; align-items: center; justify-content: center; position: relative;">
                <iframe class="jodit_iframe" src="${pdfViewerUrl}" width="100%" height="700px" style="border: none; display: block; background: #f1f5f9;"></iframe>
                <div class="pdf-loading-overlay" style="position: absolute; inset: 0; background: #f8fafc; display: flex; flex-direction: column; align-items: center; justify-content: center; z-index: 10; pointer-events: none;">
                  <div style="width: 48px; h-48px; border: 4px solid #e2e8f0; border-top-color: #2563eb; border-radius: 50%; animate: spin 1s linear infinite;"></div>
                  <style>@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }</style>
                  <p style="margin-top: 16px; font-size: 14px; color: #64748b; font-weight: 500;">Memuat Dokumen...</p>
                </div>
              </div>
            </div>
            <p><br></p>`;
          this.selection.insertHTML(pdfHtml);
        } else {
          const genericHtml = `
            <a class="manda-file-card" href="${fileUrl}" target="_blank" download="${fileName}" style="display: inline-block; padding: 12px 20px; margin: 16px 0; border: 1px solid #cbd5e1; border-radius: 8px; background-color: #f8fafc; text-decoration: none; color: #0f172a; font-family: Inter, sans-serif;">
              <strong>📁 ${fileName}</strong>
              <div style="font-size: 12px; color: #64748b; margin-top: 4px;">Klik untuk mengunduh dokumen</div>
            </a>
            <p><br></p>`;
          this.selection.insertHTML(genericHtml);
        }
      }
    },
    buttons: [
      {
        name: 'font',
        list: {
          'Inter,sans-serif': 'Inter',
          'Space Grotesk,sans-serif': 'Heading',
          'Arial,Helvetica,sans-serif': 'Arial',
          'Georgia,serif': 'Georgia',
          'Courier New,Courier,monospace': 'Monospace'
        }
      },
      'fontsize', 'brush', 'paragraph', '|',
      'bold', 'italic', 'underline', 'strikethrough', 'eraser', '|',
      'ul', 'ol', '|',
      'align', 'outdent', 'indent', '|',
      'table', 'link', 'image', 'video', 'file', '|',
      {
        name: 'smartArt',
        iconURL: 'https://cdn-icons-png.flaticon.com/512/3593/3593452.png',
        tooltip: 'Insert Smart Art Graphic',
        exec: () => setIsSmartArtModalOpen(true)
      },
      'hr', 'symbols', 'fullsize', 'source', '|',
      'undo', 'redo'
    ],
    theme: 'default'
  }), []);

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header Section */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white dark:bg-background-dark p-6 rounded-2xl border border-border-light dark:border-border-dark shadow-sm">
        <div>
          <h2 className="text-xl font-heading font-semibold text-text-primary dark:text-text-darkPrimary">News & Announcements</h2>
          <p className="text-sm text-text-secondary mt-1">Manage school-wide broadcast messages and information.</p>
        </div>
        {canManageNews && (
          <div className="hidden md:block">
            <Button onClick={() => {
              setEditingNewsId(null);
              setFormData({ title: '', content: '', category: 'General', status: 'Draft' });
              setIsModalOpen(true);
            }}>
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-2"><path d="M5 12h14"/><path d="M12 5v14"/></svg>
              Add News
            </Button>
          </div>
        )}
      </div>

      {/* Filter Section */}
      <div className="bg-white dark:bg-background-dark p-4 rounded-xl border border-border-light dark:border-border-dark shadow-sm flex items-center gap-4">
        <div className="w-full sm:w-96">
          <Input 
            placeholder="Search news by title or category..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            leftIcon={<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>}
          />
        </div>
      </div>

      {/* Desktop Data Table */}
      <div className="hidden md:block">
        {isLoading ? (
          <div className="bg-white dark:bg-[#0a0a0a] rounded-xl border border-border-light dark:border-border-dark p-4 space-y-4 flex flex-col">
             {/* Skeleton Header */}
             <div className="flex justify-between border-b border-border-light dark:border-border-dark pb-4 px-2">
               <Skeleton className="h-4 w-24" />
               <Skeleton className="h-4 w-24" />
               <Skeleton className="h-4 w-24" />
               <Skeleton className="h-4 w-24" />
               <Skeleton className="h-4 w-12" />
             </div>
             {/* Skeleton Rows */}
             {[1, 2, 3, 4, 5].map((i) => (
               <div key={i} className="flex justify-between items-center py-3 px-2">
                 <div className="flex flex-col gap-2 w-1/4">
                   <Skeleton className="h-5 w-3/4" />
                   <Skeleton className="h-3 w-1/2" />
                 </div>
                 <Skeleton className="h-6 w-16 rounded-full" />
                 <Skeleton className="h-4 w-20" />
                 <Skeleton className="h-4 w-24" />
                 <Skeleton className="h-6 w-16 rounded-full" />
                 <div className="flex gap-2">
                   <Skeleton className="h-8 w-12 rounded-md" />
                   <Skeleton className="h-8 w-16 rounded-md" />
                 </div>
               </div>
             ))}
          </div>
        ) : (
          <DataTable 
            data={filteredNews}
            columns={columns}
            keyExtractor={(item) => item.id}
          />
        )}
      </div>

      {/* Mobile News Cards */}
      <div className="md:hidden space-y-4 pb-10">
        {isLoading ? (
          [1,2,3].map(i => (
             <Skeleton key={i} className="h-36 w-full rounded-2xl" />
          ))
        ) : filteredNews.length === 0 ? (
          <div className="text-center py-10 text-gray-500 text-sm">Tidak ada berita.</div>
        ) : (
          filteredNews.map(news => (
            <div key={news.id} className="bg-white dark:bg-[#111] p-4 rounded-2xl border border-gray-100 dark:border-[#222] shadow-[0_2px_10px_rgba(0,0,0,0.02)] flex flex-col gap-3">
              <div className="flex justify-between items-start">
                <Badge variant={getCategoryBadgeVariant(news.category) as any}>{news.category}</Badge>
                {canManageNews && (
                  <div className="flex gap-2">
                    <button 
                      onClick={() => {
                        setEditingNewsId(news.id);
                        setFormData({
                          title: news.title,
                          content: news.content,
                          category: news.category,
                          status: news.status
                        });
                        setIsModalOpen(true);
                      }}
                      className="w-8 h-8 rounded-full bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 flex items-center justify-center hover:bg-blue-100 transition-colors"
                    >
                      <Edit2 size={14} />
                    </button>
                    <button 
                      onClick={() => deleteMutation.mutate(news.id)}
                      className="w-8 h-8 rounded-full bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 flex items-center justify-center hover:bg-red-100 transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                )}
              </div>
              <div className="mt-1">
                <h3 className="font-bold text-text-primary dark:text-text-darkPrimary leading-tight mb-1.5 text-base">{news.title}</h3>
                <p className="text-xs text-text-secondary line-clamp-2 leading-relaxed">
                  {(() => {
                    const doc = new DOMParser().parseFromString(news.content, 'text/html');
                    return doc.body.textContent || "";
                  })()}
                </p>
              </div>
              <div className="flex items-center justify-between mt-1 pt-3 border-t border-gray-50 dark:border-[#222]">
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 rounded-full bg-gradient-to-br from-primary to-blue-600 text-white text-[9px] flex items-center justify-center font-bold shrink-0">
                    {(news.author || 'Admin').charAt(0).toUpperCase()}
                  </div>
                  <span className="text-[10px] font-semibold text-text-secondary truncate max-w-[80px]">{news.author || 'Admin'}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] text-gray-400 font-medium">{news.publishDate}</span>
                  <Badge variant={news.status === 'Published' ? 'success' : 'outline'} className="text-[9px] px-1.5 py-0 border-0 h-4">
                    {news.status}
                  </Badge>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Mobile FAB for Add News */}
      {canManageNews && (
        <button 
          className="md:hidden fixed bottom-[86px] right-4 z-30 w-14 h-14 bg-[#059669] hover:bg-[#047857] text-white rounded-2xl shadow-lg flex items-center justify-center hover:scale-105 active:scale-95 transition-transform shadow-emerald-900/25 print:hidden"
          onClick={() => {
            setEditingNewsId(null);
            setFormData({ title: '', content: '', category: 'General', status: 'Draft' });
            setIsModalOpen(true);
          }}
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg>
        </button>
      )}

      {/* Side Drawer for Add / Edit News */}
      {/* Backdrop */}
      <div 
        className={`mp-mobile-drawer-bounded fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${isModalOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`} 
        onClick={() => setIsModalOpen(false)} 
      />
      
      {/* Drawer Panel - Using 'right' instead of 'transform' to avoid containing block issues that break Jodit positioning */}
      <div 
        className={`mp-mobile-drawer-bounded mp-mobile-drawer-panel fixed top-0 bottom-0 z-[70] w-full max-w-[800px] sm:max-w-[70%] bg-white dark:bg-[#121212] shadow-2xl transition-all duration-300 flex flex-col`}
        style={{ right: isModalOpen ? '0' : '-100%' }}
      >
        
        {/* Drawer Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-border-light dark:border-border-dark shrink-0">
          <div>
            <h2 className="text-xl font-heading font-bold text-text-primary dark:text-text-darkPrimary">
              {editingNewsId ? "Edit Announcement" : "Create Announcement"}
            </h2>
            <p className="text-sm text-text-secondary mt-1">
              {editingNewsId ? "Update the details of the selected announcement." : "Draft a new message to be broadcasted to students and teachers."}
            </p>
          </div>
          <button 
            type="button"
            onClick={() => setIsModalOpen(false)}
            className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
          </button>
        </div>

        {/* Form Content */}
        <div className="flex-1 overflow-y-auto" id="add-news-form">
          <div className="flex flex-col min-h-full px-6 py-6">
            <div className="space-y-1.5 shrink-0 mb-6">
              <label className="text-sm font-medium text-text-primary dark:text-text-darkPrimary">Title</label>
              <Input 
                value={formData.title}
                onChange={e => setFormData({...formData, title: e.target.value})}
                placeholder="E.g., Flag Ceremony Protocol" 
              />
            </div>
            
            {/* Rich Text Editor */}
            <div className="space-y-1.5 flex flex-col flex-1 mb-8">
              <label className="text-sm font-medium text-text-primary dark:text-text-darkPrimary flex justify-between">
                <span>Content</span>
                <span className="text-xs text-text-secondary font-normal">Use the toolbar to format, add images, or tables</span>
              </label>
              
              <div className="flex-1 bg-white dark:bg-[#1a1a1a] text-text-primary dark:text-text-darkPrimary rounded-lg border border-border-light dark:border-border-dark jodit-editor-container">
                <JoditEditor
                  ref={editor}
                  value={formData.content || ''}
                  config={joditConfig}
                  onBlur={newContent => setFormData({...formData, content: newContent})}
                />
              </div>
              
              <style>{`
                .jodit-editor-container .jodit-container {
                  border: none !important;
                }
                .jodit-editor-container .jodit-workplace {
                  min-height: 400px !important;
                }
                /* Professional Toolbar Styling */
                .jodit-editor-container .jodit-toolbar__box {
                  border-bottom: 1px solid var(--border-light) !important;
                  background-color: #f8fafc !important;
                  padding: 4px !important;
                }
                /* Ensure editor content is visible within the drawer */
                .jodit-editor-container .jodit-container {
                   overflow: visible !important;
                }
                /* Global popup styling */
                :global(.jodit-popup-container) {
                   z-index: 10001 !important;
                }
                /* Dark mode adjustments for Jodit */
                .dark .jodit-editor-container .jodit-toolbar__box {
                  background-color: #1a1a1a !important;
                  border-bottom: 1px solid var(--border-dark) !important;
                }
                .dark .jodit-editor-container .jodit-toolbar-button__button {
                  color: #e5e5e5 !important;
                }
                .dark .jodit-editor-container .jodit-toolbar-button__button:hover {
                  background-color: #3f3f3f !important;
                }
                .dark .jodit-editor-container .jodit-wysiwyg {
                  background-color: #121212 !important;
                  color: #e5e5e5 !important;
                }
                .dark .jodit-editor-container .jodit-status-bar {
                  background-color: #1a1a1a !important;
                  color: #a3a3a3 !important;
                  border-top: 1px solid var(--border-dark) !important;
                }
              `}</style>
            </div>
            
            <div className="grid grid-cols-2 gap-4 shrink-0 mt-auto">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-text-primary dark:text-text-darkPrimary">Category</label>
                <select 
                  className="w-full h-11 px-3 py-2 border border-border-light dark:border-border-dark rounded-lg bg-white dark:bg-[#1a1a1a] text-sm text-text-primary dark:text-text-darkPrimary focus:ring-2 focus:ring-primary focus:outline-none"
                  value={formData.category}
                  onChange={e => setFormData({...formData, category: e.target.value as AnnouncementCategory})}
                >
                  <option value="Academic">Academic</option>
                  <option value="Event">Event</option>
                  <option value="Alert">Alert</option>
                  <option value="General">General</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-text-primary dark:text-text-darkPrimary">Status</label>
                <select 
                  className="w-full h-11 px-3 py-2 border border-border-light dark:border-border-dark rounded-lg bg-white dark:bg-[#1a1a1a] text-sm text-text-primary dark:text-text-darkPrimary focus:ring-2 focus:ring-primary focus:outline-none"
                  value={formData.status}
                  onChange={e => setFormData({...formData, status: e.target.value as 'Published' | 'Draft'})}
                >
                  <option value="Published">Published</option>
                  <option value="Draft">Draft</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Drawer Footer */}
        <div className="px-6 py-5 border-t border-border-light dark:border-border-dark shrink-0 flex flex-col-reverse sm:flex-row sm:justify-end gap-3 bg-gray-50/50 dark:bg-[#121212]">
          <button 
            type="button" 
            className="px-5 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg text-sm font-medium hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            onClick={() => setIsModalOpen(false)}
          >
            Cancel
          </button>
          <button 
            type="button"
            onClick={handleSaveNews}
            disabled={createMutation.isPending || updateMutation.isPending}
            className="px-5 py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-opacity-90 transition-colors shadow-sm disabled:opacity-50"
          >
            {createMutation.isPending || updateMutation.isPending ? "Saving..." : (editingNewsId ? "Save Changes" : "Publish Announcement")}
          </button>
        </div>
      </div>
      {/* Smart Art Modal */}
      <Modal
        isOpen={isSmartArtModalOpen}
        onClose={() => setIsSmartArtModalOpen(false)}
        title="Pilih Smart Art Graphic"
        description="Pilih grafik profesional untuk memvisualisasikan data Anda."
        className="max-w-2xl"
      >
        <div className="grid grid-cols-2 gap-4">
          {SMART_ART_TEMPLATES.map((item) => (
            <div 
              key={item.id}
              onClick={() => handleInsertSmartArt(item.html)}
              className="group cursor-pointer border border-border-light dark:border-border-dark rounded-xl p-4 hover:border-primary hover:bg-primary/5 transition-all"
            >
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 flex items-center justify-center bg-gray-100 dark:bg-[#262626] rounded-lg text-xl group-hover:bg-primary group-hover:text-white transition-colors">
                  {item.icon}
                </div>
                <h4 className="font-semibold text-text-primary dark:text-text-darkPrimary">
                  {item.title}
                </h4>
              </div>
              <p className="text-xs text-text-secondary">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
};
