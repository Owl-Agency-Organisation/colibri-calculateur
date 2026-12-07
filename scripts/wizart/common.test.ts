import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { selectionnerCollectionsTeintes } from '@/lib/collectionsTeintes';

import {
  BRAND_NAME,
  PAINT_COLUMNS,
  PAINT_EXCLUDED_COLLECTIONS,
  aplatFileName,
  buildPaintCatalogue,
  buildPaintSample,
  csvCell,
  normalizeHex,
  pickExtremesAndMedian,
  relativeLuminance,
  toCsv,
  parsePaintExportArgs,
  toPaintRow,
  type CatalogueCollection,
  type CatalogueProduct,
  type CollectionShades,
  type ShadeCandidate,
} from './common';

function shade(handle: string, hex: string): ShadeCandidate {
  return { handle, title: handle, hex, imageUrl: null };
}

describe('normalizeHex', () => {
  it('normalise en #RRGGBB majuscule', () => {
    expect(normalizeHex('#a1b2c3')).toBe('#A1B2C3');
    expect(normalizeHex(' a1b2c3 ')).toBe('#A1B2C3');
    expect(normalizeHex('#fff')).toBe('#FFFFFF');
  });

  it('rejette les valeurs invalides ou absentes', () => {
    expect(normalizeHex('#12345')).toBeNull();
    expect(normalizeHex('rouge')).toBeNull();
    expect(normalizeHex('')).toBeNull();
    expect(normalizeHex(null)).toBeNull();
    expect(normalizeHex(undefined)).toBeNull();
  });
});

describe('relativeLuminance', () => {
  it('vaut 1 pour le blanc et 0 pour le noir', () => {
    expect(relativeLuminance('#FFFFFF')).toBeCloseTo(1);
    expect(relativeLuminance('#000000')).toBeCloseTo(0);
  });

  it('pondère le vert plus que le bleu', () => {
    expect(relativeLuminance('#00FF00')).toBeGreaterThan(relativeLuminance('#0000FF'));
  });
});

describe('pickExtremesAndMedian', () => {
  it('retient la plus claire, la médiane et la plus foncée', () => {
    const picks = pickExtremesAndMedian([
      shade('gris', '#808080'),
      shade('noir', '#000000'),
      shade('blanc', '#FFFFFF'),
      shade('gris-clair', '#C0C0C0'),
      shade('gris-fonce', '#404040'),
    ]);
    expect(picks.map((p) => [p.shade.handle, p.role])).toEqual([
      ['blanc', 'plus claire'],
      ['gris', 'médiane'],
      ['noir', 'plus foncée'],
    ]);
  });

  it('ne duplique pas une teinte quand la collection en compte moins de 3', () => {
    expect(pickExtremesAndMedian([shade('seule', '#123456')])).toHaveLength(1);
    expect(pickExtremesAndMedian([shade('a', '#FFFFFF'), shade('b', '#000000')]).map((p) => p.role)).toEqual([
      'plus claire',
      'plus foncée',
    ]);
    expect(pickExtremesAndMedian([])).toEqual([]);
  });
});

describe('buildPaintSample', () => {
  const collection = (title: string, count: number): CollectionShades => ({
    title,
    handle: title.toLowerCase().replace(/\s+/g, '-'),
    shades: Array.from({ length: count }, (_, i) => {
      const level = Math.round((255 * i) / Math.max(1, count - 1))
        .toString(16)
        .padStart(2, '0');
      return shade(`${title}-${i}`.toLowerCase().replace(/\s+/g, '-'), `#${level}${level}${level}`);
    }),
  });

  it('prend 3 teintes par collection, regroupées par collection', () => {
    const { rows, droppedByCap } = buildPaintSample([collection('Les Verts', 6), collection('Les Bleus', 4)]);
    expect(rows).toHaveLength(6);
    expect(rows.map((r) => r.collectionTitle)).toEqual([
      'Les Bleus',
      'Les Bleus',
      'Les Bleus',
      'Les Verts',
      'Les Verts',
      'Les Verts',
    ]);
    expect(droppedByCap).toEqual([]);
  });

  it('plafonne en tourniquet pour représenter chaque collection', () => {
    const collections = Array.from({ length: 12 }, (_, i) => collection(`Les C${String(i).padStart(2, '0')}`, 5));
    const { rows, droppedByCap, picksBeforeCap } = buildPaintSample(collections, 3, 30);
    expect(picksBeforeCap).toBe(36);
    expect(rows).toHaveLength(30);
    expect(droppedByCap).toHaveLength(6);
    // Toutes les collections gardent au moins leurs 2 premières teintes
    expect(new Set(rows.map((r) => r.collectionTitle)).size).toBe(12);
    expect(droppedByCap.every((s) => s.role === 'plus foncée')).toBe(true);
  });

  it("n'exporte un handle qu'une fois s'il appartient à plusieurs collections", () => {
    const partage = shade('partage', '#FFFFFF');
    const { rows, duplicates } = buildPaintSample([
      { title: 'Les Blancs', handle: 'les-blancs', shades: [partage, shade('b2', '#EEEEEE')] },
      { title: 'Les Neutres', handle: 'les-neutres', shades: [partage, shade('n2', '#888888')] },
    ]);
    expect(rows.filter((r) => r.handle === 'partage')).toHaveLength(1);
    expect(duplicates).toEqual([{ handle: 'partage', collectionTitle: 'Les Neutres', keptIn: 'Les Blancs' }]);
  });
});

describe('PAINT_EXCLUDED_COLLECTIONS', () => {
  it('écarte les laques et les sélections thématiques, garde les familles de couleurs', () => {
    expect(PAINT_EXCLUDED_COLLECTIONS.test('Les laques bleues')).toBe(true);
    expect(PAINT_EXCLUDED_COLLECTIONS.test('Les Pastels')).toBe(true);
    expect(PAINT_EXCLUDED_COLLECTIONS.test('Les Peps')).toBe(true);
    expect(PAINT_EXCLUDED_COLLECTIONS.test('Les Tendances')).toBe(true);
    expect(PAINT_EXCLUDED_COLLECTIONS.test('Les Bleus')).toBe(false);
    expect(PAINT_EXCLUDED_COLLECTIONS.test('Les Blancs teintés')).toBe(false);
  });
});

describe('CSV', () => {
  it('échappe séparateur, guillemets et sauts de ligne', () => {
    expect(csvCell('simple')).toBe('simple');
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('dit "bleu"')).toBe('"dit ""bleu"""');
    expect(csvCell('a;b', ';')).toBe('"a;b"');
  });

  it('respecte exactement le mapping par défaut PAINT (31 colonnes, ordre Wizart)', () => {
    expect(PAINT_COLUMNS).toEqual([
      'brand_name',
      'collection_name',
      'product_name',
      'unique_sku_id',
      'product_image',
      'pattern_width',
      'product_link',
      'usage',
      'sheen',
      'application_surface',
      'color',
      'product_coverage',
      'coating_type',
      'opacity',
      'interior_type',
      'product_description',
      'country_of_origin',
      'product_availability',
      'price_per_container',
      'promotional_price_per_container',
      'product_context',
      'context_currency',
      'cleanup',
      'features',
      'container_size',
      'drying_time',
      'recommended_coats',
      'warranty',
      'resistance',
      'lifestyle',
      'additional_data',
    ]);
    expect(PAINT_COLUMNS).not.toContain('render_color');
  });

  it('produit une ligne PAINT méthode image : product_image = handle, color = hex, le reste vide', () => {
    const [selected] = buildPaintSample([
      { title: 'Les Bleus', handle: 'les-bleus', shades: [shade('bleu-nuit', '#1A2B3C')] },
    ]).rows;
    const row = toPaintRow(selected);
    const filled = {
      brand_name: 'Colibri Peinture',
      collection_name: 'Les Bleus',
      product_name: 'bleu-nuit',
      unique_sku_id: 'bleu-nuit',
      product_image: 'bleu-nuit',
      pattern_width: '1',
      product_link: 'https://www.colibripeinture.com/products/bleu-nuit',
      application_surface: 'wall',
      color: '#1A2B3C',
      product_availability: 'in_stock',
    };
    expect(row).toMatchObject(filled);
    // Toutes les autres colonnes (prix compris) restent vides
    for (const column of PAINT_COLUMNS) {
      if (!(column in filled)) expect(row[column], column).toBe('');
    }
    expect(Object.keys(row)).toHaveLength(PAINT_COLUMNS.length);
    expect(aplatFileName(row.product_image)).toBe('bleu-nuit.png');

    const csv = toCsv(PAINT_COLUMNS, [row]);
    const [header, line] = csv.split('\r\n');
    expect(header).toBe(PAINT_COLUMNS.join(','));
    expect(line.split(',')).toHaveLength(31);
    expect(csv.endsWith('\r\n')).toBe(true);
  });
});

describe('export peintures — catalogue complet (--complet)', () => {
  function produit(handle: string, rawHex: string | null = '#ABCDEF'): CatalogueProduct {
    return { handle, title: `Teinte ${handle}`, rawHex, imageUrl: null };
  }
  function collection(title: string, products: CatalogueProduct[]): CatalogueCollection {
    return { title, handle: title.toLowerCase().replace(/\s+/g, '-'), products };
  }

  it('option --complet lue, mode échantillon par défaut, option inconnue refusée', () => {
    expect(parsePaintExportArgs([])).toEqual({ complet: false });
    expect(parsePaintExportArgs(['--complet'])).toEqual({ complet: true });
    expect(() => parsePaintExportArgs(['--complete'])).toThrow(/Option inconnue : --complete/);
    expect(() => parsePaintExportArgs(['--complet', 'x'])).toThrow(/Option inconnue : x/);
  });

  it('toutes les teintes, sans échantillonnage ni plafond (bien au-delà de 3 par famille et de 45 au total)', () => {
    const blancs = Array.from({ length: 40 }, (_, i) => produit(`blanc-${i}`, '#F0F0F0'));
    const bleus = Array.from({ length: 30 }, (_, i) => produit(`bleu-${i}`, '#1A2B3C'));
    const resultat = buildPaintCatalogue([collection('Les Blancs', blancs), collection('Les Bleus', bleus)]);
    expect(resultat.rows).toHaveLength(70);
    expect(resultat.rows.map((r) => r.handle)).toEqual([...blancs, ...bleus].map((p) => p.handle));
    expect(resultat.collections.map((c) => [c.title, c.products, c.exported])).toEqual([
      ['Les Blancs', 40, 40],
      ['Les Bleus', 30, 30],
    ]);
  });

  it('une teinte de plusieurs collections ne sort qu’une fois, dans la première selon l’ordre reçu ; doublons listés', () => {
    const resultat = buildPaintCatalogue([
      collection('Les Beiges', [produit('lin'), produit('sable')]),
      collection('Les Blancs', [produit('lin'), produit('craie')]),
      collection('Schmidt X Colibri', [produit('sable'), produit('schmidt-1')]),
    ]);
    expect(resultat.rows.map((r) => [r.handle, r.collectionTitle])).toEqual([
      ['lin', 'Les Beiges'],
      ['sable', 'Les Beiges'],
      ['craie', 'Les Blancs'],
      ['schmidt-1', 'Schmidt X Colibri'],
    ]);
    expect(resultat.duplicates).toEqual([
      { handle: 'lin', title: 'Teinte lin', collectionTitle: 'Les Blancs', keptIn: 'Les Beiges' },
      { handle: 'sable', title: 'Teinte sable', collectionTitle: 'Schmidt X Colibri', keptIn: 'Les Beiges' },
    ]);
    expect(resultat.collections.map((c) => c.duplicates)).toEqual([0, 1, 1]);
    expect(new Set(resultat.rows.map((r) => r.handle)).size).toBe(resultat.rows.length);
  });

  it('ordre de la popup couleur : familles A→Z puis Schmidt X Colibri décident de la collection gardée', () => {
    const boutique = [
      collection('Schmidt X Colibri', [produit('commune')]),
      collection('Les Verts', [produit('commune')]),
      collection('Les Laques vertes', [produit('laque')]),
      collection('Les Bleus', [produit('commune')]),
      collection('Les Tendances', [produit('tendance')]),
    ];
    const resultat = buildPaintCatalogue(selectionnerCollectionsTeintes(boutique));
    expect(resultat.collections.map((c) => c.title)).toEqual(['Les Bleus', 'Les Verts', 'Schmidt X Colibri']);
    expect(resultat.rows.map((r) => [r.handle, r.collectionTitle])).toEqual([['commune', 'Les Bleus']]);
    expect(resultat.duplicates.map((d) => d.collectionTitle)).toEqual(['Les Verts', 'Schmidt X Colibri']);
  });

  it('hex absent ou invalide : produit exclu avec sa raison, hex normalisé sinon', () => {
    const resultat = buildPaintCatalogue([
      collection('Les Gris', [produit('gris', 'a1b2c3'), produit('sans', null), produit('faux', 'gris')]),
    ]);
    expect(resultat.rows.map((r) => [r.handle, r.hex])).toEqual([['gris', '#A1B2C3']]);
    expect(resultat.exclusions).toEqual([
      { collectionTitle: 'Les Gris', handle: 'sans', title: 'Teinte sans', reason: 'metafield custom.code_hexadecimal absent' },
      { collectionTitle: 'Les Gris', handle: 'faux', title: 'Teinte faux', reason: 'hex invalide « gris »' },
    ]);
    expect(resultat.collections[0]).toMatchObject({ products: 3, exported: 1, excluded: 2, duplicates: 0 });
  });

  it('même mapping par défaut à 31 colonnes et même BRAND_NAME que l’échantillon', () => {
    const [ligne] = buildPaintCatalogue([collection('Les Bleus', [produit('bleu-nuit', '#1a2b3c')])]).rows;
    const row = toPaintRow(ligne);
    expect(BRAND_NAME).toBe('Colibri Peinture');
    expect(row).toMatchObject({
      brand_name: 'Colibri Peinture',
      collection_name: 'Les Bleus',
      unique_sku_id: 'bleu-nuit',
      product_image: 'bleu-nuit',
      color: '#1A2B3C',
    });
    expect(Object.keys(row)).toEqual([...PAINT_COLUMNS]);
    expect(toCsv(PAINT_COLUMNS, [row]).split('\r\n')[1].split(',')).toHaveLength(31);
  });

  it('sorties distinctes de l’échantillon, non versionnées (scripts/wizart/out/ ignoré)', () => {
    const script = readFileSync(new URL('./export-peintures.ts', import.meta.url), 'utf8');
    expect(script).toContain("'colibri-peintures-complet.csv'");
    expect(script).toContain("'colibri-peintures-complet.md'");
    expect(script).toContain("'colibri-peintures-complet-aplats.zip'");
    // Mode échantillon inchangé
    expect(script).toContain("'colibri-peintures-echantillon.csv'");
    expect(script).toContain("'colibri-peintures-aplats.zip'");
    const gitignore = readFileSync(new URL('../../.gitignore', import.meta.url), 'utf8');
    expect(gitignore.split(/\r?\n/)).toContain('/scripts/wizart/out/');
  });
});
