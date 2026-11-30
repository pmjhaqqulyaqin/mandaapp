import React, { Suspense } from 'react';
import { HeroSection } from '@mandaapp/ui/src/components/HeroSection';
import type { NewsItem as UINewsItem } from '@mandaapp/ui/src/components/NewsSection';

// Lazy loading below-the-fold components for performance
const NewsSection = React.lazy(() => import('@mandaapp/ui/src/components/NewsSection').then(m => ({ default: m.NewsSection })));
const GallerySection = React.lazy(() => import('@mandaapp/ui/src/components/GallerySection').then(m => ({ default: m.GallerySection })));
const ContactSection = React.lazy(() => import('@mandaapp/ui/src/components/ContactSection').then(m => ({ default: m.ContactSection })));
const QuickLinksSection = React.lazy(() => import('@mandaapp/ui/src/components/QuickLinksSection').then(m => ({ default: m.QuickLinksSection })));

import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { newsService } from '../lib/services/news';
import { apiClient, API_BASE_URL } from '../lib/api';
import { APP_URL } from '../lib/config';
import { useSiteSettings } from '../hooks/api/useSettings';
import { contactsService } from '../lib/services/contacts';
import { FooterWithSettings } from '../components/FooterWithSettings';
import { HeaderWithSettings } from '../components/HeaderWithSettings';
import { SEO } from '../components/SEO';
import { PPDBPopupModal } from './ppdb/components/PPDBPopupModal';
import { AnnouncementPopup } from '../components/AnnouncementPopup';

const SERVER_BASE = API_BASE_URL.replace(/\/api$/, '');

export const LandingPage = () => {
  const navigate = useNavigate();
  const { get } = useSiteSettings();

  // ━━ DATA HOOKS ━━
  const { data: newsSummary = [] } = useQuery({
    queryKey: ['news', 'summary'],
    queryFn: () => newsService.getSummary(6),
  });

  const { data: galleryData = [] } = useQuery({
    queryKey: ['gallery', 'landing'],
    queryFn: () => apiClient<any[]>('/gallery?limit=6'),
  });

  // Public stats for QuickLinksSection
  const { data: publicStats } = useQuery({
    queryKey: ['analytics', 'public-stats'],
    queryFn: () => apiClient<{ totalSiswa: number; totalGTK: number; totalBerita: number; totalRombel: number }>('/analytics/public-stats'),
  });

  const statsItems = publicStats ? [
    { id: 1, name: 'Peserta Didik Aktif', value: String(publicStats.totalSiswa) },
    { id: 2, name: 'Guru & Tenaga Kependidikan', value: String(publicStats.totalGTK) },
    { id: 3, name: 'Rombongan Belajar', value: String(publicStats.totalRombel) },
    { id: 4, name: 'Berita Terbit', value: String(publicStats.totalBerita) },
  ] : undefined;

  // News summary already comes pre-processed from the API
  const newsItems: UINewsItem[] = newsSummary.map((n: any) => ({
    id: n.id,
    title: n.title,
    excerpt: n.excerpt || '',
    imageUrl: n.imageUrl || '',
  }));

  // Gallery items
  const galleryItems = galleryData.map((g: any) => ({
    id: g.id,
    imageUrl: g.url,
    title: g.title,
    description: g.description || '',
    category: 'General',
  }));

  // Build address with district for contact section
  const fullAddress = [get('address'), get('district_city')].filter(Boolean).join(', ') || undefined;

  // Build logo URL
  const logoRaw = get('logo_url');
  const resolvedLogo = logoRaw ? (logoRaw.startsWith('/') ? `${SERVER_BASE}${logoRaw}` : logoRaw) : undefined;

  // Social links for Gallery
  const socialLinks = {
    facebook: get('facebook_url'),
    instagram: get('instagram_url'),
    twitter: get('twitter_url'),
    youtube: get('youtube_url'),
    tiktok: get('tiktok_url'),
  };

  // Hero Section Settings
  const heroMode = get('hero_animation_enabled') === 'false' ? 'slider' : 'animation';
  const heroSliderDuration = parseInt(get('hero_slider_duration') || '8', 10);
  const rawHeroImages = [
    get('hero_image_1'),
    get('hero_image_2'),
    get('hero_image_3'),
    get('hero_image_4'),
  ].filter(Boolean) as string[];
  const resolvedHeroImages = rawHeroImages.map(img => img.startsWith('/') ? `${SERVER_BASE}${img}` : img);

  return (
    <div className="flex flex-col min-h-screen">
      <SEO />
      <HeaderWithSettings />
      <main className="flex-1">
        <AnnouncementPopup />
        <PPDBPopupModal />
        <HeroSection 
          logoUrl={resolvedLogo} 
          schoolName={get('school_name') || 'MAN 2 LOMBOK TIMUR'} 
          mode={heroMode}
          sliderDuration={heroSliderDuration}
          sliderImages={resolvedHeroImages}
        />
        <Suspense fallback={<div className="h-[400px] flex items-center justify-center"><div className="w-8 h-8 rounded-full border-4 border-emerald-500 border-t-transparent animate-spin"></div></div>}>
          <NewsSection items={newsItems} onReadMore={(id) => navigate(`/news/${id}`)} />
          <QuickLinksSection
            stats={statsItems}
            onNavigate={(path) => navigate(path)}
            appUrl={APP_URL}
          />
          <GallerySection items={galleryItems} socialLinks={socialLinks} />
          <ContactSection
            onSubmit={(data) => contactsService.submit(data)}
            schoolName={get('school_name') || undefined}
            address={fullAddress}
            phone={get('phone') || undefined}
            email={get('email') || undefined}
            mapEmbedUrl={get('map_embed_url') || undefined}
            logoUrl={resolvedLogo}
          />
        </Suspense>
      </main>
      <FooterWithSettings />
    </div>
  );
};
