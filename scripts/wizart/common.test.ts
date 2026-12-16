import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { COLLECTION_SCHMIDT, selectionnerCollectionsTeintes } from '@/lib/collectionsTeintes';

import { solidPng, zipStore } from './aplats';

import {
  BRAND_NAME,
  PAINT_COLUMNS,
  PAINT_COMPLETE_PASS_FILE,
  PAINT_EXCLUDED_COLLECTIONS,
  aplatFileName,
  buildPaintCatalogue,
  buildPaintSample,
  csvCell,
  normalizeHex,
  paintAplatEntries,
  paintCompletePassFiles,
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

  it('une teinte dans deux collections sort sur deux lignes, même unique_sku_id, dans deux passes différentes', () => {
    const resultat = buildPaintCatalogue([
      collection('Les Roses', [produit('tolosa'), produit('rose-1')]),
      collection('Les Terracottas', [produit('tolosa'), produit('terra-1')]),
    ]);
    const lignesTolosa = resultat.rows.filter((r) => r.handle === 'tolosa');
    expect(lignesTolosa.map((r) => r.collectionTitle)).toEqual(['Les Roses', 'Les Terracottas']);
    const csvTolosa = lignesTolosa.map(toPaintRow);
    expect(csvTolosa.map((r) => [r.unique_sku_id, r.product_image, r.collection_name])).toEqual([
      ['tolosa', 'tolosa', 'Les Roses'],
      ['tolosa', 'tolosa', 'Les Terracottas'],
    ]);
    // Passe 1 = première collection de chaque teinte, passe 2 = deuxième collection
    expect(resultat.passes.map((passe) => passe.map((r) => [r.handle, r.collectionTitle]))).toEqual([
      [
        ['tolosa', 'Les Roses'],
        ['rose-1', 'Les Roses'],
        ['terra-1', 'Les Terracottas'],
      ],
      [['tolosa', 'Les Terracottas']],
    ]);
    expect(resultat.rows).toHaveLength(4);
    expect(resultat.distinctShades).toBe(3);
    expect(resultat.multiCollections).toEqual([
      { handle: 'tolosa', title: 'Teinte tolosa', collections: ['Les Roses', 'Les Terracottas'] },
    ]);
    expect(resultat.collections.map((c) => [c.title, c.products, c.exported])).toEqual([
      ['Les Roses', 2, 2],
      ['Les Terracottas', 2, 2],
    ]);
  });

  it('chaque passe a des identifiants uniques et les passes couvrent toutes les lignes', () => {
    const resultat = buildPaintCatalogue([
      collection('Les Blancs teintés', [produit('gloine'), produit('celest'), produit('lin')]),
      collection('Les Bruns', [produit('fauve'), produit('lin')]),
      collection('Les Gris', [produit('celest'), produit('lin')]),
      collection('Les Oranges', [produit('fauve'), produit('gloine'), produit('lin')]),
    ]);
    expect(resultat.passes.map((passe) => passe.length)).toEqual([4, 4, 1, 1]);
    for (const passe of resultat.passes) {
      expect(new Set(passe.map((r) => r.handle)).size).toBe(passe.length);
    }
    expect(resultat.passes.flat()).toHaveLength(resultat.rows.length);
    expect(new Set(resultat.passes.flat())).toEqual(new Set(resultat.rows));
    // `lin` est dans 4 collections : une ligne par passe, dans l'ordre reçu
    expect(resultat.passes.map((passe) => passe.find((r) => r.handle === 'lin')?.collectionTitle)).toEqual([
      'Les Blancs teintés',
      'Les Bruns',
      'Les Gris',
      'Les Oranges',
    ]);
    expect(resultat.distinctShades).toBe(4);
    expect(resultat.multiCollections.map((m) => [m.handle, m.collections.length])).toEqual([
      ['gloine', 2],
      ['celest', 2],
      ['lin', 4],
      ['fauve', 2],
    ]);
  });

  it('chaque ZIP de passe contient exactement les aplats de sa passe', () => {
    const resultat = buildPaintCatalogue([
      collection('Les Roses', [produit('tolosa', '#C47A6A'), produit('rose-1', '#F2C4C4')]),
      collection('Les Terracottas', [produit('tolosa', '#C47A6A'), produit('terra-1', '#B5562F')]),
    ]);
    resultat.passes.forEach((passe, index) => {
      // Même chaîne que le script : aplats de la passe → ZIP plat
      const zip = zipStore(
        paintAplatEntries(passe).map((entry) => ({ name: entry.name, data: solidPng(entry.hex, 4) })),
      );
      const entrees = readZipEntries(zip);
      expect(entrees.map((e) => e.name), `passe ${index + 1}`).toEqual(passe.map((r) => aplatFileName(r.handle)));
      for (const ligne of passe) {
        const entree = entrees.find((e) => e.name === `${ligne.handle}.png`);
        expect(entree?.data.equals(solidPng(ligne.hex, 4))).toBe(true);
      }
    });
    expect(resultat.passes.map((passe) => passe.map((r) => aplatFileName(r.handle)))).toEqual([
      ['tolosa.png', 'rose-1.png', 'terra-1.png'],
      ['tolosa.png'],
    ]);
  });

  it('Schmidt X Colibri a ses lignes, même si toutes ses teintes sont aussi dans des familles', () => {
    const boutique = [
      collection(COLLECTION_SCHMIDT, [produit('schmidt-celest'), produit('schmidt-lin')]),
      collection('Les Gris', [produit('schmidt-celest'), produit('gris-1')]),
      collection('Les Blancs teintés', [produit('schmidt-celest'), produit('schmidt-lin')]),
    ];
    const resultat = buildPaintCatalogue(selectionnerCollectionsTeintes(boutique));
    const lignesSchmidt = resultat.rows.filter((r) => r.collectionTitle === COLLECTION_SCHMIDT);
    expect(lignesSchmidt.map((r) => r.handle)).toEqual(['schmidt-celest', 'schmidt-lin']);
    expect(lignesSchmidt.map(toPaintRow).map((r) => r.collection_name)).toEqual([COLLECTION_SCHMIDT, COLLECTION_SCHMIDT]);
    expect(resultat.collections.find((c) => c.title === COLLECTION_SCHMIDT)?.exported).toBe(2);
    // Schmidt X Colibri est en dernier : ses lignes sortent après les familles
    expect(resultat.passes[1].map((r) => [r.handle, r.collectionTitle])).toEqual([
      ['schmidt-celest', 'Les Gris'],
      ['schmidt-lin', COLLECTION_SCHMIDT],
    ]);
    expect(resultat.passes[2].map((r) => [r.handle, r.collectionTitle])).toEqual([['schmidt-celest', COLLECTION_SCHMIDT]]);
  });

  it('ordre de la popup couleur : familles A→Z puis Schmidt X Colibri, laques et sélections écartées', () => {
    const boutique = [
      collection('Schmidt X Colibri', [produit('commune')]),
      collection('Les Verts', [produit('commune')]),
      collection('Les Laques vertes', [produit('laque')]),
      collection('Les Bleus', [produit('commune')]),
      collection('Les Tendances', [produit('tendance')]),
    ];
    const resultat = buildPaintCatalogue(selectionnerCollectionsTeintes(boutique));
    expect(resultat.collections.map((c) => c.title)).toEqual(['Les Bleus', 'Les Verts', 'Schmidt X Colibri']);
    expect(resultat.rows.map((r) => [r.handle, r.collectionTitle])).toEqual([
      ['commune', 'Les Bleus'],
      ['commune', 'Les Verts'],
      ['commune', 'Schmidt X Colibri'],
    ]);
    expect(resultat.passes.map((passe) => passe.map((r) => r.collectionTitle))).toEqual([
      ['Les Bleus'],
      ['Les Verts'],
      ['Schmidt X Colibri'],
    ]);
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
    expect(resultat.collections[0]).toMatchObject({ products: 3, exported: 1, excluded: 2 });
  });

  it('hex absent : exclu une fois par collection, jamais dans une passe', () => {
    const resultat = buildPaintCatalogue([
      collection('Les Roses', [produit('sans', null), produit('rose', '#F2C4C4')]),
      collection('Les Terracottas', [produit('sans', null)]),
    ]);
    expect(resultat.exclusions.map((e) => [e.handle, e.collectionTitle])).toEqual([
      ['sans', 'Les Roses'],
      ['sans', 'Les Terracottas'],
    ]);
    expect(resultat.passes.flat().map((r) => r.handle)).toEqual(['rose']);
    expect(resultat.multiCollections).toEqual([]);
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

  it('fichiers de passe numérotés à partir de 1, distincts de l’échantillon', () => {
    expect(paintCompletePassFiles(1)).toEqual({
      csv: 'colibri-peintures-complet-passe-1.csv',
      zip: 'colibri-peintures-complet-passe-1-aplats.zip',
    });
    expect(paintCompletePassFiles(12).zip).toBe('colibri-peintures-complet-passe-12-aplats.zip');
    expect(() => paintCompletePassFiles(0)).toThrow(/Numéro de passe invalide/);
    // Nettoyage des passes d'un export précédent : uniquement ces fichiers
    expect(PAINT_COMPLETE_PASS_FILE.test('colibri-peintures-complet-passe-4.csv')).toBe(true);
    expect(PAINT_COMPLETE_PASS_FILE.test('colibri-peintures-complet-passe-4-aplats.zip')).toBe(true);
    expect(PAINT_COMPLETE_PASS_FILE.test('colibri-peintures-complet.md')).toBe(false);
    expect(PAINT_COMPLETE_PASS_FILE.test('colibri-peintures-echantillon.csv')).toBe(false);
    expect(PAINT_COMPLETE_PASS_FILE.test('colibri-peintures-aplats.zip')).toBe(false);
  });

  it('sorties distinctes de l’échantillon, non versionnées (scripts/wizart/out/ ignoré)', () => {
    const script = readFileSync(new URL('./export-peintures.ts', import.meta.url), 'utf8');
    expect(script).toContain('common.paintCompletePassFiles(index + 1)');
    expect(script).toContain("'colibri-peintures-complet.md'");
    // Mode échantillon inchangé
    expect(script).toContain("'colibri-peintures-echantillon.csv'");
    expect(script).toContain("'colibri-peintures-aplats.zip'");
    const gitignore = readFileSync(new URL('../../.gitignore', import.meta.url), 'utf8');
    expect(gitignore.split(/\r?\n/)).toContain('/scripts/wizart/out/');
  });
});

/** Noms et contenus des entrées d'un ZIP plat (répertoire central). */
function readZipEntries(archive: Buffer): { name: string; data: Buffer }[] {
  const endOffset = archive.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const count = archive.readUInt16LE(endOffset + 10);
  let cursor = archive.readUInt32LE(endOffset + 16);
  const entries: { name: string; data: Buffer }[] = [];
  for (let i = 0; i < count; i++) {
    const size = archive.readUInt32LE(cursor + 20);
    const nameLength = archive.readUInt16LE(cursor + 28);
    const extraLength = archive.readUInt16LE(cursor + 30);
    const commentLength = archive.readUInt16LE(cursor + 32);
    const localOffset = archive.readUInt32LE(cursor + 42);
    const name = archive.toString('utf8', cursor + 46, cursor + 46 + nameLength);
    const dataStart = localOffset + 30 + archive.readUInt16LE(localOffset + 26) + archive.readUInt16LE(localOffset + 28);
    entries.push({ name, data: archive.subarray(dataStart, dataStart + size) });
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}
