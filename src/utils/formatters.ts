import { Language, MergedPlot } from '../types';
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

export function buildWhatsappPlotUrl(
  phone: string,
  projectName: string,
  plot: MergedPlot,
  lang: Language
): string {
  const t = getT(lang);
  const digits = cleanPhoneDigits(phone);
  const msg =
    lang === 'mr'
      ? `नमस्कार, मला ${projectName} (गट क्र. १८ भाग, इटखेडा, पैठण रोड) येथील भूखंड क्र. ${plot.plotNumber} बद्दल माहिती हवी आहे.\nक्षेत्रफळ: ${plot.areaSqm.toFixed(2)} चौ.मी. (${plot.areaSqft.toFixed(0)} चौ.फूट)\nमोजमाप: ${plot.dimensionsLabel}\nदिशा: ${t.facing[plot.facing]}\nस्थिती: ${t.status[plot.status]}`
      : `Hello, I am interested in Plot ${plot.plotNumber} at ${projectName} (Gut No. 18 (pt), Etkheda, Paithan Road).\nArea: ${plot.areaSqm.toFixed(2)} sq.m (${plot.areaSqft.toFixed(0)} sq.ft)\nDimensions: ${plot.dimensionsLabel}\nFacing: ${plot.facing}\nStatus: ${plot.status}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
}

export function buildWhatsappVisitUrl(phone: string, projectName: string, lang: Language): string {
  const digits = cleanPhoneDigits(phone);
  const msg =
    lang === 'mr'
      ? `नमस्कार, मला ${projectName} (गट क्र. १८ भाग, इटखेडा, औरंगाबाद) येथे साइट व्हिजिट बुक करायची आहे.`
      : `Hello, I would like to book a site visit for ${projectName} (Gut No. 18 (pt), Etkheda, Aurangabad).`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
}

export function buildWhatsappPinUrl(phone: string, projectName: string, lang: Language): string {
  const digits = cleanPhoneDigits(phone);
  const mapsLink = `https://www.google.com/maps?q=${PROJECT_META.gps.lat},${PROJECT_META.gps.lng}`;
  const msg =
    lang === 'mr'
      ? `नमस्कार, कृपया ${projectName} (${PROJECT_META.mouza}) चा अचूक लोकेशन पिन पाठवा. संदर्भ नकाशा: ${mapsLink}`
      : `Hello, please share the exact site location pin for ${projectName} (${PROJECT_META.mouza}). Reference map: ${mapsLink}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
}

export function buildGoogleMapsUrl(): string {
  return `https://www.google.com/maps?q=${PROJECT_META.gps.lat},${PROJECT_META.gps.lng}`;
}

export function buildGoogleMapsEmbedUrl(): string {
  return `https://maps.google.com/maps?q=${PROJECT_META.gps.lat},${PROJECT_META.gps.lng}&z=15&output=embed`;
}
