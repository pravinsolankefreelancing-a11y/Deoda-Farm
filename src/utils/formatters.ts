import { Language, MergedPlot, ProjectSettings } from '../types';
import { getT } from '../data/translations';
import { PROJECT_META } from '../data/cadData';

export function formatINR(amount: number, lang: Language = 'en'): string {
  if (!Number.isFinite(amount) || amount <= 0) return '—';
  if (amount >= 10000000) {
    const cr = amount / 10000000;
    return lang === 'mr' ? `₹${cr.toFixed(2)} कोटी` : `₹${cr.toFixed(2)} Cr`;
  }
  const lakhs = amount / 100000;
  return lang === 'mr' ? `₹${lakhs.toFixed(2)} लाख` : `₹${lakhs.toFixed(2)} L`;
}

export function formatNumber(n: number, decimals = 2): string {
  return n.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function cleanPhoneDigits(phone: string): string {
  return phone.replace(/[^\d]/g, '');
}

export function buildTelUrl(phone: string): string {
  const digits = cleanPhoneDigits(phone);
  return `tel:+${digits}`;
}

export function isSafeHttpUrl(url?: string): boolean {
  if (!url || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSafeAssetOrHttpUrl(url?: string): boolean {
  if (!url || !url.trim()) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  return isSafeHttpUrl(trimmed);
}

export function formatCoordinatesLabel(lat?: number, lng?: number): string {
  const safeLat = typeof lat === 'number' && Number.isFinite(lat) ? lat : PROJECT_META.gps.lat;
  const safeLng = typeof lng === 'number' && Number.isFinite(lng) ? lng : PROJECT_META.gps.lng;
  const latDir = safeLat >= 0 ? 'N' : 'S';
  const lngDir = safeLng >= 0 ? 'E' : 'W';
  return `${Math.abs(safeLat).toFixed(4)}° ${latDir}, ${Math.abs(safeLng).toFixed(4)}° ${lngDir}`;
}

export function buildGoogleMapsUrl(settings?: Pick<ProjectSettings, 'latitude' | 'longitude' | 'googleMapsUrl'>): string {
  if (settings?.googleMapsUrl && isSafeHttpUrl(settings.googleMapsUrl)) {
    return settings.googleMapsUrl.trim();
  }
  const lat = typeof settings?.latitude === 'number' && Number.isFinite(settings.latitude) ? settings.latitude : PROJECT_META.gps.lat;
  const lng = typeof settings?.longitude === 'number' && Number.isFinite(settings.longitude) ? settings.longitude : PROJECT_META.gps.lng;
  return `https://www.google.com/maps?q=${lat},${lng}`;
}

export function buildGoogleMapsEmbedUrl(settings?: Pick<ProjectSettings, 'latitude' | 'longitude'>): string {
  const lat = typeof settings?.latitude === 'number' && Number.isFinite(settings.latitude) ? settings.latitude : PROJECT_META.gps.lat;
  const lng = typeof settings?.longitude === 'number' && Number.isFinite(settings.longitude) ? settings.longitude : PROJECT_META.gps.lng;
  return `https://maps.google.com/maps?q=${lat},${lng}&z=15&output=embed`;
}

export function buildWhatsappPlotUrl(
  phone: string,
  projectName: string,
  plot: MergedPlot,
  lang: Language,
  surveyNumber?: string
): string {
  const t = getT(lang);
  const digits = cleanPhoneDigits(phone);
  const survey = surveyNumber?.trim() || PROJECT_META.surveyNumber;
  const msg =
    lang === 'mr'
      ? `नमस्कार, मला ${projectName} (${survey}) येथील भूखंड क्र. ${plot.plotNumber} बद्दल माहिती हवी आहे.\nक्षेत्रफळ: ${plot.areaSqm.toFixed(2)} चौ.मी. (${plot.areaSqft.toFixed(0)} चौ.फूट)\nमोजमाप: ${plot.dimensionsLabel}\nदिशा: ${t.facing[plot.facing]}\nस्थिती: ${t.status[plot.status]}`
      : `Hello, I am interested in Plot ${plot.plotNumber} at ${projectName} (${survey}).\nArea: ${plot.areaSqm.toFixed(2)} sq.m (${plot.areaSqft.toFixed(0)} sq.ft)\nDimensions: ${plot.dimensionsLabel}\nFacing: ${plot.facing}\nStatus: ${plot.status}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
}

export function buildWhatsappVisitUrl(
  phone: string,
  projectName: string,
  lang: Language,
  surveyNumber?: string
): string {
  const digits = cleanPhoneDigits(phone);
  const survey = surveyNumber?.trim() || PROJECT_META.surveyNumber;
  const msg =
    lang === 'mr'
      ? `नमस्कार, मला ${projectName} (${survey}) येथे साइट व्हिजिट बुक करायची आहे.`
      : `Hello, I would like to book a site visit for ${projectName} (${survey}).`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
}

export function buildWhatsappPinUrl(
  phone: string,
  projectName: string,
  lang: Language,
  settings?: Pick<ProjectSettings, 'latitude' | 'longitude' | 'googleMapsUrl' | 'addressText'>
): string {
  const digits = cleanPhoneDigits(phone);
  const mapsLink = buildGoogleMapsUrl(settings);
  const loc = settings?.addressText?.trim() || PROJECT_META.mouza;
  const msg =
    lang === 'mr'
      ? `नमस्कार, कृपया ${projectName} (${loc}) चा अचूक लोकेशन पिन पाठवा. संदर्भ नकाशा: ${mapsLink}`
      : `Hello, please share the exact site location pin for ${projectName} (${loc}). Reference map: ${mapsLink}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
}
