import { GallerySection } from '@mandaapp/ui';
import { useGallery } from '../hooks/api/useGallery';
import { useSiteSettings } from '../hooks/api/useSettings';
import { FooterWithSettings } from '../components/FooterWithSettings';
import { HeaderWithSettings } from '../components/HeaderWithSettings';
import { SEO } from '../components/SEO';

export const GalleryPage = () => {
  const { queryAll: galleryQuery } = useGallery();
  const { get } = useSiteSettings();
  const apiGallery = galleryQuery.data || [];

  const galleryItems = apiGallery.map((g: any) => ({
    id: g.id,
    imageUrl: g.url,
    title: g.title,
    description: g.description || '',
    category: 'General',
  }));

  const socialLinks = {
    facebook: get('facebook_url'),
    instagram: get('instagram_url'),
    twitter: get('twitter_url'),
    youtube: get('youtube_url'),
    tiktok: get('tiktok_url'),
  };

  return (
    <div className="flex flex-col min-h-screen bg-gray-50 dark:bg-[#050505] transition-colors duration-300">
      <SEO title="Galeri Kegiatan" description="Dokumentasi visual prestasi dan kegiatan siswa MAN 2 Lombok Timur." />
      <HeaderWithSettings />

      <main className="flex-1">
        <div className="bg-white dark:bg-[#0a0a0a] border-b border-border-light dark:border-border-dark py-16 transition-colors duration-300">
          <div className="max-w-5xl mx-auto px-6 text-center">
            <h1 className="text-4xl font-heading font-bold text-text-primary dark:text-text-darkPrimary mb-4">
              Galeri MAN 2 Lombok Timur
            </h1>
            <p className="text-lg text-text-secondary max-w-2xl mx-auto">
              Rekam jejak visual prestasi akademik, kegiatan keagamaan, olahraga, seni, dan kehidupan madrasah.
            </p>
          </div>
        </div>

        <div className="pb-12">
          {galleryQuery.isLoading ? (
            <div className="flex items-center justify-center py-20">
              <div className="animate-spin rounded-full h-10 w-10 border-4 border-primary border-t-transparent" />
            </div>
          ) : (
            <GallerySection items={galleryItems} socialLinks={socialLinks} />
          )}
        </div>
      </main>

      <FooterWithSettings />
    </div>
  );
};
