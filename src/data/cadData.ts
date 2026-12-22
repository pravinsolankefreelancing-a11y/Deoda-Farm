import { CadPlot, FacingDirection, Point2D } from '../types';

export const SQM_TO_SQFT = 10.7639104;
export const SQM_TO_SQYD = 1.19599005;

export const PROJECT_META = {
  defaultName: 'Dewada Green',
  defaultWhatsapp: '+91 8208286141',
  defaultPhone: '+91 8208286141',
  defaultRatePerSqFt: 1850,
  surveyNumber: 'Gut No. 18 (pt)',
  mouza: 'Village Etkheda (Itkheda)',
  talukaDistrict: 'Tq. & Dist. Aurangabad (Chhatrapati Sambhajinagar)',
  state: 'Maharashtra, India',
  sanctionCode: 'AMC/TPS/Lyt-256/2012',
  sanctionRef: '176/2012',
  sanctionDate: '25/01/2012',
  sanctionAuthority: 'Asstt. Director of Town Planning, AMC, Aurangabad',
  scale: '1 : 500',
  architect: 'Sharad K. Gawali (Reg. No. CA/2011/52995)',
  architectAddress: '27, Kailash Arcade, Connaught Place, Aurangabad',
  owners: [
    'Mr. Sudhakar Bhikkan Lakhapati (For G.P.A.)',
    'Mr. B.D. Mukhate',
    'Mr. P.R. Jadav',
  ],
  cadPdfUrl: '/assets/aistudio/Gut_no._18_Layout_3cf1792c.pdf',
  cadPdfName: 'Gut_no._18_Layout_3cf1792c.pdf',
  gps: {
    lat: 19.8442,
    lng: 75.2998,
    label: '19.8442° N, 75.2998° E',
    localityNoteEn: 'Approximate locality coordinates (Village Itkheda, Paithan Road)',
    localityNoteMr: 'अंदाजे परिसर निर्देशांक (गाव इटखेडा, पैठण रोड)',
  },
  boundaries: {
    north: { en: 'Gut No. 18 (pt) & Gut No. 19 (pt)', mr: 'गट क्र. १८ (भाग) व गट क्र. १९ (भाग)' },
    south: { en: '36.00 m Wide D.P. Road', mr: '३६.०० मी. रुंद डी.पी. रस्ता' },
    east: { en: 'Gut No. 17 (pt)', mr: 'गट क्र. १७ (भाग)' },
    west: { en: 'Gut No. 18 (pt) · Paithan–Aurangabad Rd', mr: 'गट क्र. १८ (भाग) · पैठण–औरंगाबाद रोड' },
  },
};

export interface AreaStatementRow {
  id: string;
  labelEn: string;
  labelMr: string;
  sqm: number;
  noteEn?: string;
  noteMr?: string;
  highlight?: boolean;
}

export const OFFICIAL_AREA_STATEMENT: AreaStatementRow[] = [
  {
    id: 'total-land',
    labelEn: 'Total Area of Land',
    labelMr: 'जमिनीचे एकूण क्षेत्रफळ',
    sqm: 19100.0,
    highlight: true,
  },
  {
    id: 'dp-road',
    labelEn: 'Area Affected in D.P. Road (36.00 m Wide)',
    labelMr: 'डी.पी. रस्त्याने बाधित क्षेत्र (३६.०० मी. रुंद)',
    sqm: 1000.0,
  },
  {
    id: 'non-used',
    labelEn: 'Area Under Non-Used',
    labelMr: 'वापरात नसलेले क्षेत्र',
    sqm: 100.0,
  },
  {
    id: 'layout-area',
    labelEn: 'Area Under Layout',
    labelMr: 'लेआउटखालील निव्वळ क्षेत्र',
    sqm: 18000.0,
    highlight: true,
  },
  {
    id: 'plots-area',
    labelEn: 'Area Under Residential Plots (54 Plots)',
    labelMr: 'निवासी भूखंडांखालील क्षेत्र (५४ भूखंड)',
    sqm: 12859.29,
    noteEn: 'Land table prints 12,859.00 sq.m; plot schedule sums to 12,859.29 sq.m',
    noteMr: 'जमीन तक्त्यात १२,८५९.०० चौ.मी.; भूखंड बेरीज १२,८५९.२९ चौ.मी.',
  },
  {
    id: 'internal-road',
    labelEn: 'Area Under Internal Roads (9.0 m & 7.5 m)',
    labelMr: 'अंतर्गत रस्त्यांखालील क्षेत्र (९.० मी. व ७.५ मी.)',
    sqm: 3340.71,
  },
  {
    id: 'open-space',
    labelEn: 'Area Under Open Space / Park (10% of Layout)',
    labelMr: 'खुली जागा / उद्यान क्षेत्र (लेआउटच्या १०%)',
    sqm: 1800.0,
    noteEn: 'Note: Original CAD scan table prints "180.00 SQ.M." (missing zero); actual balance 18,000 − 12,859.29 − 3,340.71 = 1,800.00 sq.m',
    noteMr: 'टीप: मूळ स्कॅनमध्ये टंकलेखनातील चुकीने "१८०.००" छापले आहे; अचूक शिल्लक क्षेत्र १,८००.०० चौ.मी. आहे.',
  },
];

// ---- Exact Mathematical Site Coordinate System (Meters: +X = East, +Z = South) ----

/** East Gut No. 17(pt) boundary X coordinate as a function of Z (south from top) */
const eastX = (z: number): number => 86.85 + (z - 2.87) * (10.55 / 188.6);

/** Northern edge of the hatched D.P. Road affected zone (separating plots 35, 36, 37 from DP road strip) */
const dpHatchTopZ = (x: number): number => 209.5 - x * (48.0 / 97.4);

/** Southern diagonal property boundary (along 36.00m wide D.P. Road) */
const siteSouthZ = (x: number): number => 229.5 - x * (54.0 / 97.4);

/** Northern edge of Plot 36 (slanted along bottom of 51 and Open Space) */
const southSlantZ = (x: number): number => 182.92 - (x - 27.5) * (18.2 / 46.5);

function centroid(poly: Point2D[]): Point2D {
  let sx = 0;
  let sz = 0;
  for (const p of poly) {
    sx += p.x;
    sz += p.z;
  }
  return { x: sx / poly.length, z: sz / poly.length };
}

function rectPoly(x1: number, z1: number, x2: number, z2: number): Point2D[] {
  return [
    { x: x1, z: z1 },
    { x: x2, z: z1 },
    { x: x2, z: z2 },
    { x: x1, z: z2 },
  ];
}

function makePlot(params: {
  plotNumber: string;
  widthM: number;
  depthM: number;
  dimensionsLabel: string;
  areaSqm: number;
  frontRoadM: number;
  facing: FacingDirection;
  secondaryFacing?: FacingDirection;
  isCorner?: boolean;
  plotType?: 'standard' | 'corner' | 'large';
  polygon: Point2D[];
  center?: Point2D;
  labelRotation?: number;
  defaultStatus?: 'available' | 'booked' | 'sold';
  cadNote?: string;
}): CadPlot {
  const isCorner = Boolean(params.isCorner);
  const plotType = params.plotType ?? (params.areaSqm >= 350 ? 'large' : isCorner ? 'corner' : 'standard');
  return {
    id: params.plotNumber.toUpperCase(),
    plotNumber: params.plotNumber,
    widthM: params.widthM,
    depthM: params.depthM,
    dimensionsLabel: params.dimensionsLabel,
    areaSqm: params.areaSqm,
    areaSqft: Number((params.areaSqm * SQM_TO_SQFT).toFixed(2)),
    areaSqyd: Number((params.areaSqm * SQM_TO_SQYD).toFixed(2)),
    buaSqm: Number((params.areaSqm * 1.0).toFixed(2)),
    frontRoadM: params.frontRoadM,
    facing: params.facing,
    secondaryFacing: params.secondaryFacing,
    isCorner,
    plotType,
    polygon: params.polygon,
    center: params.center ?? centroid(params.polygon),
    labelRotation: params.labelRotation ?? 0,
    defaultStatus: params.defaultStatus ?? 'available',
    cadNote: params.cadNote,
  };
}

// ---- Exact Site Boundary & Functional Zones ----

export const SITE_BOUNDARY: Point2D[] = [
  { x: 0, z: 0 },
  { x: 27.5, z: 0 },
  { x: 27.5, z: 2.87 },
  { x: 86.85, z: 2.87 },
  { x: eastX(175.5), z: 175.5 },
  { x: 0, z: siteSouthZ(0) },
];

export const OPEN_SPACE_POLYGON: Point2D[] = [
  { x: 42.5, z: 109.49 },
  { x: 70.13, z: 109.49 },
  { x: 72.85, z: 164.8 },
  { x: 71.15, z: 165.4 },
  { x: 42.5, z: 177.27 },
];

export const DP_ROAD_AFFECTED_POLYGON: Point2D[] = [
  { x: 0, z: dpHatchTopZ(0) },
  { x: eastX(dpHatchTopZ(94)), z: dpHatchTopZ(eastX(161)) },
  { x: eastX(175.5), z: 175.5 },
  { x: 0, z: siteSouthZ(0) },
];

export const DP_ROAD_CORRIDOR_POLYGON: Point2D[] = [
  { x: -32, z: siteSouthZ(-32) },
  { x: 132, z: siteSouthZ(132) },
  { x: 132, z: siteSouthZ(132) + 34 },
  { x: -32, z: siteSouthZ(-32) + 34 },
];

export const PAITHAN_ROAD_LABEL_POS: Point2D = { x: -32, z: 112 };

export const INTERNAL_ROAD_POLYGONS: { id: string; widthLabel: string; polygon: Point2D[]; center: Point2D; rotation: number }[] = [
  {
    id: 'road-9m-main',
    widthLabel: '9.00 m WIDE ROAD',
    polygon: [
      { x: 18.5, z: 0 },
      { x: 27.5, z: 0 },
      { x: 27.5, z: dpHatchTopZ(27.5) },
      { x: 18.5, z: dpHatchTopZ(18.5) },
    ],
    center: { x: 23.0, z: 110.0 },
    rotation: -Math.PI / 2,
  },
  {
    id: 'road-7.5m-cross',
    widthLabel: '7.50 m WIDE ROAD',
    polygon: rectPoly(27.5, 74.72, 72.8, 82.22),
    center: { x: 46.5, z: 78.47 },
    rotation: 0,
  },
  {
    id: 'road-7.5m-east',
    widthLabel: '7.50 m WIDE ROAD',
    polygon: [
      { x: 64.0, z: 2.87 },
      { x: 71.5, z: 2.87 },
      { x: 71.5, z: 58.7 },
      { x: 74.2, z: 68.56 },
      { x: 75.8, z: 81.32 },
      { x: 78.1, z: 135.41 },
      { x: 79.4, z: 148.23 },
      { x: 72.5, z: 148.23 },
      { x: 70.13, z: 109.49 },
      { x: 68.9, z: 82.22 },
      { x: 64.0, z: 74.72 },
    ],
    center: { x: 72.8, z: 45.0 },
    rotation: -Math.PI / 2,
  },
];

// ---- Build All 54 Exact Residential Plots ----

function buildCadPlots(): CadPlot[] {
  const list: CadPlot[] = [];

  // 1. West Row: Plots 21 to 28 (8 plots, 18.50 x 11.00 = 203.50 sq.m each)
  for (let i = 0; i < 8; i++) {
    const num = String(21 + i);
    const z1 = i * 11.0;
    const z2 = z1 + 11.0;
    list.push(
      makePlot({
        plotNumber: num,
        widthM: 11.0,
        depthM: 18.5,
        dimensionsLabel: '11.00 × 18.50 m',
        areaSqm: 203.5,
        frontRoadM: 9.0,
        facing: 'East',
        isCorner: num === '21',
        secondaryFacing: num === '21' ? 'North' : undefined,
        polygon: rectPoly(0, z1, 18.5, z2),
        defaultStatus: i === 2 || i === 5 ? 'booked' : i === 0 ? 'sold' : 'available',
      })
    );
  }

  // Plot 29 (18.50 x 11.75 = 217.37 sq.m)
  list.push(
    makePlot({
      plotNumber: '29',
      widthM: 11.75,
      depthM: 18.5,
      dimensionsLabel: '11.75 × 18.50 m',
      areaSqm: 217.37,
      frontRoadM: 9.0,
      facing: 'East',
      polygon: rectPoly(0, 88.0, 18.5, 99.75),
      defaultStatus: 'available',
    })
  );

  // Plot 29A (18.50 x 10.25 = 189.62 sq.m)
  list.push(
    makePlot({
      plotNumber: '29A',
      widthM: 10.25,
      depthM: 18.5,
      dimensionsLabel: '10.25 × 18.50 m',
      areaSqm: 189.62,
      frontRoadM: 9.0,
      facing: 'East',
      polygon: rectPoly(0, 99.75, 18.5, 110.0),
      defaultStatus: 'booked',
    })
  );

  // Plots 30, 31, 32 (18.50 x 12.75 = 235.87 sq.m each)
  for (let i = 0; i < 3; i++) {
    const num = String(30 + i);
    const z1 = 110.0 + i * 12.75;
    const z2 = z1 + 12.75;
    list.push(
      makePlot({
        plotNumber: num,
        widthM: 12.75,
        depthM: 18.5,
        dimensionsLabel: '12.75 × 18.50 m',
        areaSqm: 235.87,
        frontRoadM: 9.0,
        facing: 'East',
        polygon: rectPoly(0, z1, 18.5, z2),
        defaultStatus: i === 1 ? 'sold' : 'available',
      })
    );
  }

  // Plots 33, 34 (18.50 x 12.25 = 226.62 sq.m each)
  for (let i = 0; i < 2; i++) {
    const num = String(33 + i);
    const z1 = 148.25 + i * 12.25;
    const z2 = z1 + 12.25;
    list.push(
      makePlot({
        plotNumber: num,
        widthM: 12.25,
        depthM: 18.5,
        dimensionsLabel: '12.25 × 18.50 m',
        areaSqm: 226.62,
        frontRoadM: 9.0,
        facing: 'East',
        polygon: rectPoly(0, z1, 18.5, z2),
        defaultStatus: i === 0 ? 'available' : 'booked',
      })
    );
  }

  // Plot 35 (Large SW plot abutting 9.0m road and DP road strip)
  list.push(
    makePlot({
      plotNumber: '35',
      widthM: 18.5,
      depthM: 40.0,
      dimensionsLabel: '18.50 × (27.75 / 40.00 m)',
      areaSqm: 758.69,
      frontRoadM: 9.0,
      facing: 'East',
      secondaryFacing: 'South',
      isCorner: true,
      plotType: 'large',
      polygon: [
        { x: 0, z: 172.75 },
        { x: 18.5, z: 172.75 },
        { x: 18.5, z: dpHatchTopZ(18.5) },
        { x: 0, z: dpHatchTopZ(0) },
      ],
      defaultStatus: 'available',
      cadNote: 'Large south-west residential plot abutting 9.00 m road and 36.00 m D.P. Road frontage.',
    })
  );

  // 2. Upper Central-West Column: Plots 17, 18A, 18B, 19A, 19B, 20
  list.push(
    makePlot({
      plotNumber: '17',
      widthM: 11.84,
      depthM: 15.0,
      dimensionsLabel: '11.84 × 15.00 m',
      areaSqm: 177.75,
      frontRoadM: 9.0,
      facing: 'West',
      polygon: rectPoly(27.5, 2.87, 42.5, 14.71),
      defaultStatus: 'available',
    })
  );

  const midWestPlots = ['18A', '18B', '19A', '19B', '20'];
  midWestPlots.forEach((num, idx) => {
    const z1 = 14.71 + idx * 12.0;
    const z2 = z1 + 12.0;
    const isCorner = num === '20';
    list.push(
      makePlot({
        plotNumber: num,
        widthM: isCorner ? 15.0 : 12.0,
        depthM: isCorner ? 12.0 : 15.0,
        dimensionsLabel: '12.00 × 15.00 m',
        areaSqm: 180.0,
        frontRoadM: 9.0,
        facing: 'West',
        secondaryFacing: isCorner ? 'South' : undefined,
        isCorner,
        polygon: isCorner
          ? [
              { x: 27.5, z: z1 },
              { x: 42.5, z: z1 },
              { x: 42.5, z: z2 },
              { x: 29.0, z: z2 },
              { x: 27.5, z: z2 - 1.5 },
            ]
          : rectPoly(27.5, z1, 42.5, z2),
        defaultStatus: num === '18A' ? 'sold' : num === '19B' ? 'booked' : 'available',
      })
    );
  });

  // 3. Upper Central-East Column: Plots 09 to 16
  list.push(
    makePlot({
      plotNumber: '09',
      widthM: 9.47,
      depthM: 21.5,
      dimensionsLabel: '9.47 × 21.50 m',
      areaSqm: 194.8,
      frontRoadM: 7.5,
      facing: 'East',
      polygon: [
        { x: 42.5, z: 2.87 },
        { x: 62.5, z: 2.87 },
        { x: 64.0, z: 4.37 },
        { x: 64.0, z: 12.34 },
        { x: 42.5, z: 12.34 },
      ],
      defaultStatus: 'available',
      cadNote: 'North-east corner chamfer 1.50 × 1.50 m.',
    })
  );

  for (let i = 0; i < 4; i++) {
    const num = String(10 + i);
    const z1 = 12.34 + i * 8.8;
    const z2 = z1 + 8.8;
    list.push(
      makePlot({
        plotNumber: num,
        widthM: 8.8,
        depthM: 21.5,
        dimensionsLabel: '8.80 × 21.50 m',
        areaSqm: 189.2,
        frontRoadM: 7.5,
        facing: 'East',
        polygon: rectPoly(42.5, z1, 64.0, z2),
        defaultStatus: i === 2 ? 'sold' : 'available',
      })
    );
  }

  list.push(
    makePlot({
      plotNumber: '14',
      widthM: 9.48,
      depthM: 21.5,
      dimensionsLabel: '9.48 × 21.50 m',
      areaSqm: 204.0,
      frontRoadM: 7.5,
      facing: 'East',
      polygon: rectPoly(42.5, 47.54, 64.0, 57.02),
      defaultStatus: 'available',
    })
  );

  list.push(
    makePlot({
      plotNumber: '15',
      widthM: 8.8,
      depthM: 21.5,
      dimensionsLabel: '8.80 × 21.50 m',
      areaSqm: 189.2,
      frontRoadM: 7.5,
      facing: 'East',
      polygon: rectPoly(42.5, 57.02, 64.0, 65.82),
      defaultStatus: 'booked',
    })
  );

  list.push(
    makePlot({
      plotNumber: '16',
      widthM: 21.5,
      depthM: 8.9,
      dimensionsLabel: '21.50 × 8.90 m',
      areaSqm: 191.35,
      frontRoadM: 7.5,
      facing: 'East',
      secondaryFacing: 'South',
      isCorner: true,
      polygon: [
        { x: 42.5, z: 65.82 },
        { x: 64.0, z: 65.82 },
        { x: 64.0, z: 73.22 },
        { x: 62.5, z: 74.72 },
        { x: 42.5, z: 74.72 },
      ],
      defaultStatus: 'available',
      cadNote: 'Corner plot on 7.50 m cross-road junction.',
    })
  );

  // 4. Lower Central-West Column: Plots 44 to 51
  list.push(
    makePlot({
      plotNumber: '44',
      widthM: 15.0,
      depthM: 11.25,
      dimensionsLabel: '15.00 × 11.25 m',
      areaSqm: 168.75,
      frontRoadM: 9.0,
      facing: 'West',
      secondaryFacing: 'North',
      isCorner: true,
      polygon: [
        { x: 29.0, z: 82.22 },
        { x: 42.5, z: 82.22 },
        { x: 42.5, z: 93.47 },
        { x: 27.5, z: 93.47 },
        { x: 27.5, z: 83.72 },
      ],
      defaultStatus: 'available',
      cadNote: 'Corner plot facing 9.00 m & 7.50 m roads.',
    })
  );

  for (let i = 0; i < 3; i++) {
    const num = String(45 + i);
    const z1 = 93.47 + i * 11.1;
    const z2 = z1 + 11.1;
    list.push(
      makePlot({
        plotNumber: num,
        widthM: 11.1,
        depthM: 15.0,
        dimensionsLabel: '11.10 × 15.00 m',
        areaSqm: 166.5,
        frontRoadM: 9.0,
        facing: 'West',
        polygon: rectPoly(27.5, z1, 42.5, z2),
        defaultStatus: i === 0 ? 'available' : i === 1 ? 'booked' : 'available',
      })
    );
  }

  for (let i = 0; i < 3; i++) {
    const num = String(48 + i);
    const z1 = 126.77 + i * 12.5;
    const z2 = z1 + 12.5;
    list.push(
      makePlot({
        plotNumber: num,
        widthM: 12.5,
        depthM: 15.0,
        dimensionsLabel: '12.50 × 15.00 m',
        areaSqm: 187.5,
        frontRoadM: 9.0,
        facing: 'West',
        polygon: rectPoly(27.5, z1, 42.5, z2),
        defaultStatus: i === 2 ? 'sold' : 'available',
        cadNote: 'Abuts central Open Space park on the East.',
      })
    );
  }

  list.push(
    makePlot({
      plotNumber: '51',
      widthM: 15.0,
      depthM: 18.65,
      dimensionsLabel: '15.00 × (13.00 / 18.65 m)',
      areaSqm: 237.37,
      frontRoadM: 9.0,
      facing: 'West',
      isCorner: false,
      polygon: [
        { x: 27.5, z: 164.27 },
        { x: 42.5, z: 164.27 },
        { x: 42.5, z: 177.27 },
        { x: 27.5, z: 182.92 },
      ],
      defaultStatus: 'available',
      cadNote: 'Abuts Open Space park on the East side.',
    })
  );

  // 5. Central-East Above Open Space: Plots 43 & 42
  list.push(
    makePlot({
      plotNumber: '43',
      widthM: 13.2,
      depthM: 27.27,
      dimensionsLabel: '13.20 × 27.27 m',
      areaSqm: 359.96,
      frontRoadM: 7.5,
      facing: 'North',
      plotType: 'large',
      polygon: rectPoly(42.5, 82.22, 55.7, 109.49),
      defaultStatus: 'available',
      cadNote: 'North-facing large plot backing onto Open Space park.',
    })
  );

  list.push(
    makePlot({
      plotNumber: '42',
      widthM: 13.2,
      depthM: 27.27,
      dimensionsLabel: '13.20 / 14.43 × 27.27 m',
      areaSqm: 376.73,
      frontRoadM: 7.5,
      facing: 'North',
      secondaryFacing: 'East',
      isCorner: true,
      plotType: 'large',
      polygon: [
        { x: 55.7, z: 82.22 },
        { x: 67.4, z: 82.22 },
        { x: 68.9, z: 83.72 },
        { x: 70.13, z: 109.49 },
        { x: 55.7, z: 109.49 },
      ],
      defaultStatus: 'booked',
      cadNote: 'Corner plot overlooking 7.50 m roads and Open Space park.',
    })
  );

  // 6. East Strip (North to South): Plots 08, 07, 06, 05, 04, 03, 02, 01, 41, 40, 39, 38, 37
  list.push(
    makePlot({
      plotNumber: '08',
      widthM: 12.15,
      depthM: 15.9,
      dimensionsLabel: '12.15 × 15.90 m',
      areaSqm: 180.0,
      frontRoadM: 7.5,
      facing: 'West',
      polygon: [
        { x: 73.0, z: 2.87 },
        { x: eastX(2.87), z: 2.87 },
        { x: eastX(15.02), z: 15.02 },
        { x: 71.5, z: 15.02 },
        { x: 71.5, z: 4.37 },
      ],
      defaultStatus: 'available',
      cadNote: 'North-west corner chamfer 1.50 × 1.50 m.',
    })
  );

  const eastRowsTop: { num: string; h: number; wLabel: string; area: number; status: 'available' | 'booked' | 'sold' }[] = [
    { num: '07', h: 10.42, wLabel: '16.37', area: 168.12, status: 'available' },
    { num: '06', h: 11.9, wLabel: '16.90', area: 197.95, status: 'sold' },
    { num: '05', h: 11.05, wLabel: '17.40', area: 189.5, status: 'available' },
    { num: '04', h: 10.31, wLabel: '17.82', area: 181.55, status: 'available' },
  ];

  let ez = 15.02;
  for (const row of eastRowsTop) {
    const z1 = ez;
    const z2 = ez + row.h;
    list.push(
      makePlot({
        plotNumber: row.num,
        widthM: row.h,
        depthM: Number(row.wLabel),
        dimensionsLabel: `${row.h.toFixed(2)} × ${row.wLabel} m`,
        areaSqm: row.area,
        frontRoadM: 7.5,
        facing: 'West',
        polygon: [
          { x: 71.5, z: z1 },
          { x: eastX(z1), z: z1 },
          { x: eastX(z2), z: z2 },
          { x: 71.5, z: z2 },
        ],
        defaultStatus: row.status,
      })
    );
    ez = z2;
  }

  // Plot 03 (curved chamfer edge on West)
  list.push(
    makePlot({
      plotNumber: '03',
      widthM: 9.86,
      depthM: 16.53,
      dimensionsLabel: '9.86 / 11.02 × 16.53 m',
      areaSqm: 182.0,
      frontRoadM: 7.5,
      facing: 'West',
      polygon: [
        { x: 71.5, z: ez },
        { x: eastX(ez), z: ez },
        { x: eastX(ez + 9.86), z: ez + 9.86 },
        { x: 74.2, z: ez + 9.86 },
        { x: 72.0, z: ez + 7.1 },
      ],
      defaultStatus: 'available',
    })
  );
  ez += 9.86;

  // Plot 02 (continues inward curve)
  list.push(
    makePlot({
      plotNumber: '02',
      widthM: 12.76,
      depthM: 14.0,
      dimensionsLabel: '12.76 × 14.00 m',
      areaSqm: 185.73,
      frontRoadM: 7.5,
      facing: 'West',
      polygon: [
        { x: 74.2, z: ez },
        { x: eastX(ez), z: ez },
        { x: eastX(ez + 12.76), z: ez + 12.76 },
        { x: 76.2, z: ez + 12.76 },
        { x: 75.6, z: ez + 5.8 },
      ],
      defaultStatus: 'booked',
    })
  );
  ez += 12.76;

  // Plot 01 (14.00 x 14.85 = 207.90 sq.m)
  list.push(
    makePlot({
      plotNumber: '01',
      widthM: 14.85,
      depthM: 14.0,
      dimensionsLabel: '14.85 × 14.00 m',
      areaSqm: 207.9,
      frontRoadM: 7.5,
      facing: 'West',
      polygon: [
        { x: 76.2, z: ez },
        { x: eastX(ez), z: ez },
        { x: eastX(ez + 14.85), z: ez + 14.85 },
        { x: 77.0, z: ez + 14.85 },
      ],
      defaultStatus: 'available',
    })
  );
  ez += 14.85;

  // Plot 41 (14.00 x 10.42 = 145.388 sq.m)
  list.push(
    makePlot({
      plotNumber: '41',
      widthM: 10.42,
      depthM: 14.0,
      dimensionsLabel: '10.42 × 14.00 m',
      areaSqm: 145.388,
      frontRoadM: 7.5,
      facing: 'West',
      polygon: [
        { x: 77.0, z: ez },
        { x: eastX(ez), z: ez },
        { x: eastX(ez + 10.42), z: ez + 10.42 },
        { x: 77.5, z: ez + 10.42 },
      ],
      defaultStatus: 'available',
    })
  );
  ez += 10.42;

  // Plot 40 (14.00 x 16.00 = 224.00 sq.m)
  list.push(
    makePlot({
      plotNumber: '40',
      widthM: 16.0,
      depthM: 14.0,
      dimensionsLabel: '16.00 × 14.00 m',
      areaSqm: 224.0,
      frontRoadM: 7.5,
      facing: 'West',
      polygon: [
        { x: 77.5, z: ez },
        { x: eastX(ez), z: ez },
        { x: eastX(ez + 16.0), z: ez + 16.0 },
        { x: 78.2, z: ez + 16.0 },
      ],
      defaultStatus: 'available',
    })
  );
  ez += 16.0;

  // Plot 39 (14.00 x 12.82 = 179.48 sq.m)
  list.push(
    makePlot({
      plotNumber: '39',
      widthM: 12.82,
      depthM: 14.0,
      dimensionsLabel: '12.82 × 14.00 m',
      areaSqm: 179.48,
      frontRoadM: 7.5,
      facing: 'West',
      polygon: [
        { x: 78.2, z: ez },
        { x: eastX(ez), z: ez },
        { x: eastX(ez + 12.82), z: ez + 12.82 },
        { x: 78.8, z: ez + 12.82 },
      ],
      defaultStatus: 'sold',
    })
  );
  ez += 12.82;

  // Plot 38 (14.00 N, 12.82 E, chamfer 3.0x6.0 SW)
  list.push(
    makePlot({
      plotNumber: '38',
      widthM: 12.82,
      depthM: 14.0,
      dimensionsLabel: '12.82 × 14.00 m',
      areaSqm: 161.48,
      frontRoadM: 7.5,
      facing: 'West',
      polygon: [
        { x: 78.8, z: ez },
        { x: eastX(ez), z: ez },
        { x: eastX(ez + 12.82), z: ez + 12.82 },
        { x: 81.8, z: ez + 12.82 },
        { x: 78.8, z: ez + 6.82 },
      ],
      defaultStatus: 'available',
      cadNote: 'SW corner notched 3.0 × 6.0 m for turning clearance.',
    })
  );
  ez += 12.82;

  // Plot 37 (Large SE plot)
  const p37BottomEastZ = dpHatchTopZ(eastX(161));
  const p37BottomWestX = 78.5;
  list.push(
    makePlot({
      plotNumber: '37',
      widthM: 21.5,
      depthM: 33.16,
      dimensionsLabel: '21.50 / 17.10 × 33.16 m',
      areaSqm: 746.85,
      frontRoadM: 7.5,
      facing: 'West',
      secondaryFacing: 'South',
      isCorner: true,
      plotType: 'large',
      polygon: [
        { x: 72.5, z: ez },
        { x: eastX(ez), z: ez },
        { x: eastX(p37BottomEastZ), z: p37BottomEastZ },
        { x: p37BottomWestX, z: dpHatchTopZ(p37BottomWestX) },
      ],
      defaultStatus: 'available',
      cadNote: 'Large south-east residential plot fronting 36.00 m D.P. Road.',
    })
  );

  // 7. Plot 36 (Largest southern plot below Open Space & Plot 51)
  list.push(
    makePlot({
      plotNumber: '36',
      widthM: 54.98,
      depthM: 22.36,
      dimensionsLabel: '54.98 m Frontage · 46.49 m North',
      areaSqm: 1136.11,
      frontRoadM: 36.0,
      facing: 'South',
      secondaryFacing: 'West',
      isCorner: true,
      plotType: 'large',
      polygon: [
        { x: 27.5, z: southSlantZ(27.5) },
        { x: 72.5, z: 164.8 },
        { x: p37BottomWestX, z: dpHatchTopZ(p37BottomWestX) },
        { x: 27.5, z: dpHatchTopZ(27.5) },
      ],
      defaultStatus: 'available',
      cadNote: 'Largest flagship plot (1,136.11 sq.m) with direct 36.00 m D.P. Road & 9.00 m internal road access.',
    })
  );

  return list;
}

export const CAD_PLOTS: CadPlot[] = buildCadPlots();

export const SITE_BOUNDS = {
  minX: -12,
  maxX: 112,
  minZ: -12,
  maxZ: 245,
  centerX: 48.5,
  centerZ: 108,
  width: 124,
  depth: 257,
};
