export type Language = 'en' | 'mr';

export type PlotStatus = 'available' | 'booked' | 'sold';

export type FacingDirection = 'North' | 'South' | 'East' | 'West' | 'North-East' | 'North-West' | 'South-East' | 'South-West';

export type MapTheme = 'dark' | 'light';

export type InfoDrawerTab = 'gallery' | 'location' | 'schedule';

export interface Point2D {
  /** East coordinate in meters from West boundary (X = 0) */
  x: number;
  /** South coordinate in meters from North boundary (Z = 0) */
  z: number;
}

export interface CadPlot {
  id: string;
  plotNumber: string;
  /** Width (frontage or horizontal dimension) in meters */
  widthM: number;
  /** Depth in meters */
  depthM: number;
  /** Dimension readout string matching CAD sheet */
  dimensionsLabel: string;
  /** Exact net plot area in sq.m from CAD table */
  areaSqm: number;
  /** Exact net plot area in sq.ft (1 sq.m = 10.7639104 sq.ft) */
  areaSqft: number;
  /** Exact net plot area in sq.yd (1 sq.m = 1.19599005 sq.yd) */
  areaSqyd: number;
  /** Permissible Built-Up Area (sq.m) at standard 1.0 FSI indication */
  buaSqm: number;
  /** Front abutting road width in meters */
  frontRoadM: number;
  /** Facing direction */
  facing: FacingDirection;
  /** Secondary facing if corner plot */
  secondaryFacing?: FacingDirection;
  /** True if plot abuts two roads or major junction */
  isCorner: boolean;
  /** Zone / cluster classification */
  plotType: 'standard' | 'corner' | 'large';
  /** Polygon footprint in site meters (clockwise in X, Z top-down view) */
  polygon: Point2D[];
  /** Label center position in meters */
  center: Point2D;
  /** Label rotation angle in radians */
  labelRotation?: number;
  /** Default initial status before Firestore overrides */
  defaultStatus: PlotStatus;
  /** Brief CAD note */
  cadNote?: string;
}

export interface PlotLiveRecord {
  plotId: string;
  status: PlotStatus;
  ratePerSqFt: number;
  color?: string;
  notes?: string;
  updatedAt?: unknown;
}

export interface MergedPlot extends CadPlot {
  status: PlotStatus;
  ratePerSqFt: number;
  color?: string;
  notes: string;
  estimatedPriceINR: number;
}

export interface ProjectSettings {
  projectName: string;
  whatsappNumber: string;
  phoneNumber: string;
  defaultRatePerSqFt: number;
  contactEmail?: string;
  officeHours?: string;
  heroKicker?: string;
  heroHeadline?: string;
  footerTagline?: string;
  latitude: number;
  longitude: number;
  googleMapsUrl?: string;
  locationTitle?: string;
  addressText?: string;
  surveyNumber?: string;
  sanctionCode?: string;
  sanctionDate?: string;
  architect?: string;
  ownersText?: string;
  cadPdfUrl?: string;
  defaultMapTheme?: MapTheme;
  showPrices?: boolean;
  colorLegend?: Record<string, string>;
  reraNumber?: string;
  reraQrUrl?: string;
  reraWebsiteUrl?: string;
}

export type GhlSyncStatus = 'synced' | 'partial' | 'failed' | 'not_configured' | 'pending';

export interface BuyerInquiry {
  id: string;
  plotId: string;
  plotNumber: string;
  name: string;
  phone: string;
  email?: string;
  preferredDate?: string;
  message?: string;
  language: Language;
  ghlSyncStatus?: GhlSyncStatus;
  ghlContactId?: string;
  createdAt?: unknown;
  createdAtMillis?: number;
}

export type UserRole = 'owner' | 'admin';

export interface AppUserRecord {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  active: boolean;
  source: 'db' | 'env';
  createdAt: string;
  updatedAt: string;
}

export interface GalleryItem {
  id: string;
  src: string;
  category: 'masterplan' | 'infrastructure' | 'amenities';
  titleEn: string;
  titleMr: string;
  subtitleEn: string;
  subtitleMr: string;
  specsEn: string;
  specsMr: string;
}
