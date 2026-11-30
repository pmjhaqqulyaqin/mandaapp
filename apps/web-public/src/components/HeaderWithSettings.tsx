import { Header } from '@mandaapp/ui/src/components/Header';
import { useSiteSettings } from '../hooks/api/useSettings';
import { useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../lib/api';
import { APP_URL, resolveWebsiteOrAppUrl } from '../lib/config';
import { useMenus } from '../hooks/api/useMenus';

const SERVER_BASE = API_BASE_URL.replace(/\/api$/, '');

/** Header pre-wired with public settings and MANDAAP app URL links */
export const HeaderWithSettings = () => {
  const { get, isLoading: settingsLoading } = useSiteSettings();
  const { queryAll: queryAllMenus } = useMenus();
  const navigate = useNavigate();
  const logoUrl = get('logo_url');
  const resolvedLogo = logoUrl ? (logoUrl.startsWith('/') ? `${SERVER_BASE}${logoUrl}` : logoUrl) : undefined;
  const fullAddress = [get('address'), get('district_city')].filter(Boolean).join(', ') || undefined;
  const menus = queryAllMenus.data || [];

  const handleSearch = (query: string) => {
    if (query.trim()) {
      navigate(`/news?q=${encodeURIComponent(query)}`);
    }
  };

  const buildMenuTree = (menuList: any[]) => {
    const map = new Map();
    const roots: any[] = [];
    menuList.forEach(m => map.set(m.id, { ...m, children: [] }));
    menuList.forEach(m => {
      if (!m.isActive) return;
      if (m.parentId) {
        const parent = map.get(m.parentId);
        if (parent) parent.children.push(map.get(m.id));
      } else {
        roots.push(map.get(m.id));
      }
    });
    roots.sort((a, b) => a.order - b.order);
    roots.forEach(r => r.children.sort((a: any, b: any) => a.order - b.order));
    return roots;
  };

  const dynamicMenuTree = buildMenuTree(menus);
  const lat = get('latitude');
  const lng = get('longitude');
  const schoolName = get('school_name') || 'MAN 2 Lombok Timur';

  let mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(schoolName + (fullAddress ? ' ' + fullAddress : ''))}`;
  if (lat && lng) {
    mapUrl = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  }

  return (
    <Header
      schoolName={schoolName}
      logoUrl={resolvedLogo}
      address={fullAddress}
      phone={get('phone')}
      email={get('email')}
      onSearch={handleSearch}
      dynamicMenus={dynamicMenuTree}
      mapUrl={mapUrl}
      isLoading={settingsLoading || queryAllMenus.isLoading}
      loginUrl={`${APP_URL}/login`}
      loginLabel="MANDAAP"
      resolveMenuUrl={resolveWebsiteOrAppUrl}
    />
  );
};
