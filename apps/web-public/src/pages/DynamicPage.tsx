import { useParams as useRouterParams, Navigate as RouterNavigate } from 'react-router-dom';
import { usePages } from '../hooks/api/usePages';
import { 
  HeroSection, 
  FeaturesSection, 
  GallerySection, 
  NewsSection, 
  StatsSection, 
  QuickLinksSection,
  ContactSection,
} from '@mandaapp/ui';
import { HeaderWithSettings } from '../components/HeaderWithSettings';
import { FooterWithSettings } from '../components/FooterWithSettings';
import { useNews } from '../hooks/api/useNews';
import { useGallery } from '../hooks/api/useGallery';
import { useSiteSettings } from '../hooks/api/useSettings';
import { contactsService } from '../lib/services/contacts';
import { PublicDownloadsPage } from './PublicDownloadsPage';
import { LayananPage } from './layanan/LayananPage';
import SafeHtml from '../components/SafeHtml';
import { APP_URL } from '../lib/config';
import { useEffect } from 'react';

interface LayoutSection {
  type: 'Hero' | 'Features' | 'Gallery' | 'News' | 'Stats' | 'QuickLinks' | 'Contact' | 'HTML';
  props?: any;
}

export const DynamicPage = () => {
  const { slug } = useRouterParams<{ slug: string }>();
  const { queryBySlug } = usePages();
  const { queryAll: newsQuery } = useNews();
  const { queryAll: galleryQuery } = useGallery();
  const { get } = useSiteSettings();

  if (!slug) return <RouterNavigate to="/" replace />;

  // ── Special slugs ──

  // cetak-kartu-pelajar → redirect to APP (Decision A.4 Option A)
  if (slug === 'cetak-kartu-pelajar') {
    return <ExternalRedirect to={`${APP_URL}/page/cetak-kartu-pelajar`} />;
  }

  // unduhan → PublicDownloadsPage (Decision A.3 Option A — stays on website)
  if (slug === 'unduhan') {
    return (
      <div className="min-h-screen bg-white flex flex-col">
        <HeaderWithSettings />
        <PublicDownloadsPage />
        <FooterWithSettings />
      </div>
    );
  }

  // layanan → LayananPage (overview stays on website, forms redirect to APP)
  if (slug === 'layanan') {
    return (
      <div className="min-h-screen bg-white flex flex-col">
        <HeaderWithSettings />
        <LayananPage />
        <FooterWithSettings />
      </div>
    );
  }

  // ── Normal dynamic pages from the database ──
  const { data: page, isLoading, error } = queryBySlug(slug);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-white flex flex-col">
        <HeaderWithSettings />
        <div className="flex-1 flex items-center justify-center">
          <p className="text-gray-500 animate-pulse">Memuat halaman...</p>
        </div>
      </div>
    );
  }

  if (error || !page || page.status !== 'Published') {
    return (
      <div className="min-h-screen bg-white flex flex-col">
        <HeaderWithSettings />
        <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
          <h1 className="text-6xl font-black text-gray-200 mb-4">404</h1>
          <p className="text-xl text-gray-600 mb-8 max-w-md">
            Halaman yang Anda cari tidak tersedia atau belum dipublikasikan oleh admin.
          </p>
          <a href="/" className="px-8 py-3 bg-emerald-600 text-white font-semibold rounded-full hover:bg-emerald-700 transition-all shadow-lg hover:shadow-emerald-500/20 active:scale-95">
            Kembali ke Beranda
          </a>
        </div>
      </div>
    );
  }

  // Parse layout
  let layout: LayoutSection[] = [];
  try {
    if (page.layout) {
      layout = JSON.parse(page.layout);
    }
  } catch (e) {
    console.error('Failed to parse page layout JSON:', e);
  }

  // Default rendering if no layout is defined
  const renderDefaultContent = () => (
    <main className="flex-1 w-full bg-white">
      {/* HERO BANNER */}
      {page.coverImage ? (
        <div className="relative w-full h-[200px] md:h-[300px] overflow-hidden flex items-center justify-center">
          <div 
            className="absolute inset-0 bg-cover bg-center z-0 transition-transform duration-700 hover:scale-105"
            style={{ backgroundImage: `url(${page.coverImage})` }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent z-10" />
          <div className="relative z-20 text-center px-4 max-w-4xl mx-auto mt-8">
            <h1 className="text-2xl md:text-4xl font-bold text-white mb-3 drop-shadow-2xl tracking-tight">
              {page.title}
            </h1>
            {page.metaDescription && (
              <p className="text-gray-200 text-sm md:text-lg max-w-2xl mx-auto drop-shadow-lg font-medium opacity-90">
                {page.metaDescription}
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-4">
           <h1 className="text-2xl md:text-4xl font-black text-gray-900 mb-3 tracking-tight">
              {page.title}
            </h1>
            {page.metaDescription && (
              <p className="text-gray-500 text-base font-medium">
                {page.metaDescription}
              </p>
            )}
           <div className="h-1 w-20 bg-emerald-500 rounded-full mt-5" />
        </div>
      )}

      {/* HTML CONTENT */}
      <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 pt-5">
        <SafeHtml 
          content={page.content}
          as="article"
          className="prose prose-emerald prose-sm md:prose-base max-w-none 
            prose-img:rounded-2xl prose-img:shadow-xl prose-img:mx-auto
            prose-headings:font-bold prose-headings:tracking-tight
            prose-a:text-emerald-600 prose-a:no-underline hover:prose-a:underline
            prose-blockquote:border-emerald-500 prose-blockquote:bg-emerald-50/50 prose-blockquote:py-1 prose-blockquote:px-4 prose-blockquote:rounded-r-xl"
        />
      </div>
    </main>
  );

  // Dynamic Layout Renderer
  const renderLayout = () => (
    <main className="flex-1 w-full bg-white">
      {layout.map((section, idx) => {
        const { type, props } = section;
        
        switch (type) {
          case 'Hero':
            return <HeroSection key={idx} {...props} />;
          case 'Features':
            return <FeaturesSection key={idx} {...props} />;
          case 'Gallery':
            return <GallerySection key={idx} items={galleryQuery.data || []} {...props} />;
          case 'News':
            return <NewsSection key={idx} items={newsQuery.data || []} {...props} />;
          case 'Stats':
            return <StatsSection key={idx} {...props} />;
          case 'QuickLinks':
            return <QuickLinksSection key={idx} {...props} />;
          case 'Contact':
            return (
              <ContactSection 
                key={idx} 
                onSubmit={(data) => contactsService.submit(data)}
                schoolName={get('school_name') || undefined}
                phone={get('phone') || undefined}
                email={get('email') || undefined}
                {...props} 
              />
            );
          case 'HTML':
            return (
              <div key={idx} className="w-full max-w-4xl mx-auto px-4 py-16">
                <SafeHtml 
                  content={props?.content || ''}
                  className="prose prose-emerald prose-lg max-w-none"
                />
              </div>
            );
          default:
            return null;
        }
      })}
    </main>
  );

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <HeaderWithSettings />
      {layout.length > 0 ? renderLayout() : renderDefaultContent()}
      <FooterWithSettings />
    </div>
  );
};

// ============================================================
// ExternalRedirect — navigates to an external URL via effect
// ============================================================
function ExternalRedirect({ to }: { to: string }) {
  useEffect(() => {
    window.location.href = to;
  }, [to]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="text-center">
        <div className="w-8 h-8 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-gray-500 text-sm">Mengalihkan ke aplikasi MANDAAP...</p>
      </div>
    </div>
  );
}
