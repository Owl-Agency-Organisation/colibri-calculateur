/**
 * Export des teintes Colibri au gabarit PAINT de Wizart (mapping par défaut
 * du PIM, méthode image) : un échantillon (par défaut) ou le catalogue complet
 * (`--complet`).
 *
 * Usage : pnpm wizart:export-peintures             (échantillon)
 *         pnpm wizart:export-peintures --complet   (catalogue complet)
 *
 * ── Échantillon (par défaut, inchangé) ──
 *
 * Source : Storefront API (variables de `.env.local`), collections
 * `title:Les *` hors laques et sélections thématiques
 * (`PAINT_EXCLUDED_COLLECTIONS`), produits paginés par curseur. Pour chaque
 * collection : teinte la plus claire, la plus foncée et la médiane (luminance
 * calculée depuis le metafield `custom.code_hexadecimal`), plafond
 * `PAINT_SAMPLE_MAX_ROWS` lignes.
 *
 * Chaque teinte est fournie comme un aplat PNG uni 1000×1000 (RGB) généré
 * depuis son hex, nommé `{handle}.png` dans le ZIP ; `product_image` = handle.
 *
 * Sorties : scripts/wizart/out/colibri-peintures-echantillon.{csv,md}
 *           scripts/wizart/out/colibri-peintures-aplats.zip
 *
 * ── Catalogue complet (`--complet`) ──
 *
 * Toutes les teintes des familles retenues par la popup couleur
 * (`selectionnerCollectionsTeintes` de lib/collectionsTeintes.ts : familles
 * « Les … » hors laques et sélections, plus Schmidt X Colibri), sans
 * échantillonnage ni plafond, dans l'ordre de la popup. Une ligne par couple
 * (teinte, collection) : une teinte présente dans plusieurs collections sort
 * une fois par collection, avec le même `unique_sku_id` (handle). Les lignes
 * sont découpées en passes aux identifiants uniques : passe 1 = première
 * collection de chaque teinte, passe 2 = deuxième collection des teintes qui
 * en ont au moins deux, etc. Même gabarit (31 colonnes), mêmes aplats, même
 * BRAND_NAME.
 *
 * Sorties : scripts/wizart/out/colibri-peintures-complet-passe-N.csv
 *           scripts/wizart/out/colibri-peintures-complet-passe-N-aplats.zip
 *           scripts/wizart/out/colibri-peintures-complet.md
 * Les fichiers de passe d'un export précédent (et les anciens
 * colibri-peintures-complet.csv / -aplats.zip, dédoublonnés) sont supprimés
 * avant l'écriture, pour ne jamais importer une passe périmée.
 *
 * scripts/wizart/out/ n'est pas versionné (.gitignore).
 */
import path from 'node:path';

import type {
  CatalogueCollection,
  CatalogueResult,
  CollectionShades,
  Connection,
  SampleResult,
  ShadeCandidate,
} from './common';

// Import dynamique avec extension : exécuté par Node (type stripping natif),
// qui ne résout pas les imports relatifs sans extension.
const common = (await import(new URL('./common.ts', import.meta.url).href)) as typeof import('./common');
const aplats = (await import(new URL('./aplats.ts', import.meta.url).href)) as typeof import('./aplats');
// Même règle de collections que la popup couleur (lecture seule)
const collectionsTeintes = (await import(
  new URL('../../lib/collectionsTeintes.ts', import.meta.url).href
)) as typeof import('../../lib/collectionsTeintes');

const CSV_FILE = 'colibri-peintures-echantillon.csv';
const REPORT_FILE = 'colibri-peintures-echantillon.md';
const ZIP_FILE = 'colibri-peintures-aplats.zip';

const COMPLETE_REPORT_FILE = 'colibri-peintures-complet.md';
// Sorties de l'ancien export dédoublonné (avant le 15/12/2026), supprimées s'il en reste
const LEGACY_COMPLETE_FILES = ['colibri-peintures-complet.csv', 'colibri-peintures-complet-aplats.zip'];

// Catalogue complet : toutes les collections, filtrées et triées comme la popup
const ALL_COLLECTIONS_QUERY = `
  query WizartPaintAllCollections($after: String) {
    collections(first: 100, after: $after) {
      pageInfo { hasNextPage endCursor }
      nodes { id title handle }
    }
  }
`;

const COLLECTIONS_QUERY = `
  query WizartPaintCollections($after: String) {
    collections(first: 50, after: $after, query: "title:Les *") {
      pageInfo { hasNextPage endCursor }
      nodes { id title handle }
    }
  }
`;

const COLLECTION_PRODUCTS_QUERY = `
  query WizartPaintProducts($handle: String!, $after: String) {
    collection(handle: $handle) {
      products(first: 100, after: $after) {
        pageInfo { hasNextPage endCursor }
        nodes {
          handle
          title
          featuredImage { url }
          metafield(namespace: "custom", key: "code_hexadecimal") { value }
        }
      }
    }
  }
`;

interface CollectionNode {
  id: string;
  title: string;
  handle: string;
}

interface ProductNode {
  handle: string;
  title: string;
  featuredImage: { url: string } | null;
  metafield: { value: string } | null;
}

interface CollectionsData {
  collections: Connection<CollectionNode>;
}

interface CollectionProductsData {
  collection: { products: Connection<ProductNode> } | null;
}

interface Exclusion {
  collectionTitle: string;
  handle: string;
  title: string;
  reason: string;
}

async function main(): Promise<void> {
  const { complet } = common.parsePaintExportArgs(process.argv.slice(2));
  if (complet) await exportCatalogue();
  else await exportSample();
}

async function exportSample(): Promise<void> {
  const shopifyFetch = await common.loadShopifyClient();

  const allCollections = await common.fetchAllPages<CollectionsData, CollectionNode>(
    shopifyFetch,
    COLLECTIONS_QUERY,
    {},
    (data) => data.collections,
  );
  // La recherche Storefront est permissive : on ne garde que les titres « Les … »
  const lesCollections = allCollections.filter((c) => /^Les\s/i.test(c.title));
  const ignoredCollections = allCollections.filter((c) => !/^Les\s/i.test(c.title));
  // Laques (bois et métal) et sélections thématiques transverses : hors échantillon
  const excludedCollections = lesCollections.filter((c) => common.PAINT_EXCLUDED_COLLECTIONS.test(c.title));
  const collections = lesCollections.filter((c) => !common.PAINT_EXCLUDED_COLLECTIONS.test(c.title));

  const shadesByCollection: CollectionShades[] = [];
  const exclusions: Exclusion[] = [];
  const productCounts = new Map<string, number>();

  for (const collection of collections) {
    const products = await common.fetchAllPages<CollectionProductsData, ProductNode>(
      shopifyFetch,
      COLLECTION_PRODUCTS_QUERY,
      { handle: collection.handle },
      (data) => data.collection?.products,
    );
    productCounts.set(collection.title, products.length);

    const shades: ShadeCandidate[] = [];
    for (const product of products) {
      const raw = product.metafield?.value;
      const hex = common.normalizeHex(raw);
      if (!hex) {
        exclusions.push({
          collectionTitle: collection.title,
          handle: product.handle,
          title: product.title,
          reason: raw ? `hex invalide « ${raw} »` : 'metafield custom.code_hexadecimal absent',
        });
        continue;
      }
      shades.push({
        handle: product.handle,
        title: product.title,
        hex,
        imageUrl: product.featuredImage?.url ?? null,
      });
    }
    shadesByCollection.push({ title: collection.title, handle: collection.handle, shades });
  }

  const sample = common.buildPaintSample(shadesByCollection);
  const csv = common.toCsv(common.PAINT_COLUMNS, sample.rows.map(common.toPaintRow));
  const csvPath = common.writeOutput(CSV_FILE, csv);

  const zip = aplats.zipStore(
    sample.rows.map((row) => ({ name: common.aplatFileName(row.handle), data: aplats.solidPng(row.hex) })),
  );
  const zipPath = common.writeOutput(ZIP_FILE, zip);

  const report = buildReport({
    collections: shadesByCollection,
    productCounts,
    ignoredCollections,
    excludedCollections,
    exclusions,
    sample,
  });
  const reportPath = common.writeOutput(REPORT_FILE, report);

  console.log(`✔ ${sample.rows.length} teinte(s) exportée(s) depuis ${collections.length} collection(s)`);
  console.log(`✔ ${exclusions.length} produit(s) exclu(s) (hex absent ou invalide)`);
  console.log(`→ ${path.relative(process.cwd(), csvPath)}`);
  console.log(`→ ${path.relative(process.cwd(), zipPath)} (${sample.rows.length} aplat(s) PNG)`);
  console.log(`→ ${path.relative(process.cwd(), reportPath)}`);
}

async function exportCatalogue(): Promise<void> {
  const shopifyFetch = await common.loadShopifyClient();

  const allCollections = await common.fetchAllPages<CollectionsData, CollectionNode>(
    shopifyFetch,
    ALL_COLLECTIONS_QUERY,
    {},
    (data) => data.collections,
  );
  // Familles de la popup couleur, dans son ordre (A→Z, Schmidt X Colibri en dernier)
  const collections = collectionsTeintes.selectionnerCollectionsTeintes(allCollections);
  // « Les … » écartées par la règle de la popup (laques, sélections thématiques)
  const excludedCollections = allCollections.filter(
    (c) => /^Les\s/i.test(c.title.trim()) && !collectionsTeintes.estCollectionTeintes(c.title),
  );

  const withProducts: CatalogueCollection[] = [];
  for (const collection of collections) {
    const products = await common.fetchAllPages<CollectionProductsData, ProductNode>(
      shopifyFetch,
      COLLECTION_PRODUCTS_QUERY,
      { handle: collection.handle },
      (data) => data.collection?.products,
    );
    withProducts.push({
      title: collection.title,
      handle: collection.handle,
      products: products.map((product) => ({
        handle: product.handle,
        title: product.title,
        rawHex: product.metafield?.value ?? null,
        imageUrl: product.featuredImage?.url ?? null,
      })),
    });
  }

  const catalogue = common.buildPaintCatalogue(withProducts);

  const removed = common.removeOutputs(
    (fileName) => common.PAINT_COMPLETE_PASS_FILE.test(fileName) || LEGACY_COMPLETE_FILES.includes(fileName),
  );

  const passOutputs: { csvPath: string; zipPath: string; rows: number }[] = [];
  catalogue.passes.forEach((rows, index) => {
    const files = common.paintCompletePassFiles(index + 1);
    const csv = common.toCsv(common.PAINT_COLUMNS, rows.map(common.toPaintRow));
    const zip = aplats.zipStore(
      common.paintAplatEntries(rows).map((entry) => ({ name: entry.name, data: aplats.solidPng(entry.hex) })),
    );
    passOutputs.push({
      csvPath: common.writeOutput(files.csv, csv),
      zipPath: common.writeOutput(files.zip, zip),
      rows: rows.length,
    });
  });

  const reportPath = common.writeOutput(
    COMPLETE_REPORT_FILE,
    buildCatalogueReport({ catalogue, excludedCollections }),
  );

  console.log(
    `✔ ${catalogue.rows.length} ligne(s) exportée(s), ${catalogue.distinctShades} teinte(s) distincte(s), depuis ${collections.length} collection(s)`,
  );
  console.log(`✔ ${catalogue.multiCollections.length} teinte(s) présente(s) dans plusieurs collections`);
  console.log(`✔ ${catalogue.exclusions.length} ligne(s) exclue(s) (hex absent ou invalide)`);
  if (removed.length > 0) console.log(`✔ Sorties d'un export précédent supprimées : ${removed.join(', ')}`);
  passOutputs.forEach((output, index) => {
    console.log(`→ Passe ${index + 1} : ${output.rows} ligne(s)`);
    console.log(`  ${path.relative(process.cwd(), output.csvPath)}`);
    console.log(`  ${path.relative(process.cwd(), output.zipPath)} (${output.rows} aplat(s) PNG)`);
  });
  console.log(`→ ${path.relative(process.cwd(), reportPath)}`);
}

function buildCatalogueReport(input: {
  catalogue: CatalogueResult;
  excludedCollections: CollectionNode[];
}): string {
  const { mdCell } = common;
  const { catalogue, excludedCollections } = input;
  const lines: string[] = [];

  lines.push('# Catalogue complet des teintes Colibri — export Wizart (gabarit PAINT)');
  lines.push('');
  lines.push(`Généré le ${new Date().toISOString()} depuis la Storefront API.`);
  lines.push(
    'Règle : toutes les teintes des familles affichées dans la popup couleur du calculateur (`selectionnerCollectionsTeintes`, lib/collectionsTeintes.ts : collections « Les … » hors laques et sélections thématiques, plus « Schmidt X Colibri »), sans échantillonnage ni plafond, dans l\'ordre de la popup.',
  );
  lines.push(
    'Une ligne par couple (teinte, collection) : une teinte présente dans plusieurs collections sort une fois par collection, avec le même `unique_sku_id` (handle) et `collection_name` = titre de la collection de la ligne.',
  );
  lines.push('');

  lines.push('## Totaux');
  lines.push('');
  lines.push(`- **${catalogue.rows.length} ligne(s)** exportée(s)`);
  lines.push(`- **${catalogue.distinctShades} teinte(s) distincte(s)** (handles uniques)`);
  lines.push(`- ${catalogue.multiCollections.length} teinte(s) présente(s) dans plusieurs collections`);
  lines.push(`- ${catalogue.passes.length} passe(s) d'import`);
  lines.push('');

  lines.push('## Passes d\'import');
  lines.push('');
  lines.push(
    'Chaque passe a des `unique_sku_id` uniques. Passe 1 = première collection de chaque teinte (ordre de la popup), passe 2 = deuxième collection des teintes qui en ont au moins deux, et ainsi de suite.',
  );
  lines.push('');
  lines.push('| Passe | Lignes | CSV | ZIP des aplats |');
  lines.push('| ---: | ---: | --- | --- |');
  catalogue.passes.forEach((rows, index) => {
    const files = common.paintCompletePassFiles(index + 1);
    lines.push(`| ${index + 1} | ${rows.length} | \`${files.csv}\` | \`${files.zip}\` |`);
  });
  lines.push(`| **Total** | ${catalogue.rows.length} | | |`);
  lines.push('');
  lines.push(
    'Procédure : importer les passes **dans l\'ordre** (1, 2, …), chacune avec son ZIP, dans le PIM Wizart (mapping par défaut). Le PIM saute une ligne déjà présente dans la même collection : les teintes déjà importées (import n° 81043) ne sont pas dupliquées.',
  );
  lines.push('');
  lines.push(
    `Aplats : chaque ZIP contient exactement les aplats des handles de sa passe, PNG unis ${aplats.APLAT_SIZE}×${aplats.APLAT_SIZE} (RGB) nommés \`{handle}.png\` à la racine de l'archive. La colonne \`product_image\` reprend le handle sans extension.`,
  );
  lines.push('');

  lines.push('## Lignes par famille');
  lines.push('');
  lines.push('Ordre de la popup couleur.');
  lines.push('');
  lines.push('| Famille | Produits | Lignes exportées | Hex absent ou invalide |');
  lines.push('| --- | ---: | ---: | ---: |');
  for (const count of catalogue.collections) {
    lines.push(`| ${mdCell(count.title)} | ${count.products} | ${count.exported} | ${count.excluded} |`);
  }
  const total = (key: 'products' | 'exported' | 'excluded') =>
    catalogue.collections.reduce((sum, count) => sum + count[key], 0);
  lines.push(`| **Total** | ${total('products')} | ${total('exported')} | ${total('excluded')} |`);
  lines.push('');

  lines.push('## Teintes présentes dans plusieurs collections');
  lines.push('');
  if (catalogue.multiCollections.length === 0) {
    lines.push('Aucune teinte présente dans plusieurs collections.');
  } else {
    lines.push(
      'Une ligne par collection, même `unique_sku_id`. Les collections sont dans l\'ordre de la popup : la n-ième sort dans la passe n.',
    );
    lines.push('');
    lines.push('| Teinte | Handle | Collections |');
    lines.push('| --- | --- | --- |');
    for (const shade of catalogue.multiCollections) {
      lines.push(
        `| ${mdCell(shade.title)} | \`${shade.handle}\` | ${shade.collections.map(mdCell).join(', ')} |`,
      );
    }
  }
  lines.push('');

  lines.push('## Exclusions');
  lines.push('');
  if (catalogue.exclusions.length === 0) {
    lines.push('Aucun produit exclu : tous les produits ont un hex valide.');
  } else {
    lines.push('Produits sans `custom.code_hexadecimal` exploitable (aucun aplat possible), une ligne par collection :');
    lines.push('');
    lines.push('| Famille | Produit | Handle | Raison |');
    lines.push('| --- | --- | --- | --- |');
    for (const exclusion of catalogue.exclusions) {
      lines.push(
        `| ${mdCell(exclusion.collectionTitle)} | ${mdCell(exclusion.title)} | \`${exclusion.handle}\` | ${mdCell(exclusion.reason)} |`,
      );
    }
  }
  lines.push('');

  if (excludedCollections.length > 0) {
    lines.push('## Collections « Les … » hors catalogue');
    lines.push('');
    lines.push('Écartées par la règle de la popup couleur : laques bois et métal (hors murs) et sélections thématiques transverses (Pastels, Peps, Tendances), dont les teintes appartiennent déjà aux familles :');
    lines.push('');
    for (const collection of excludedCollections) {
      lines.push(`- ${mdCell(collection.title)} (\`${collection.handle}\`)`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

function buildReport(input: {
  collections: CollectionShades[];
  productCounts: Map<string, number>;
  ignoredCollections: CollectionNode[];
  excludedCollections: CollectionNode[];
  exclusions: Exclusion[];
  sample: SampleResult;
}): string {
  const { mdCell } = common;
  const { collections, productCounts, ignoredCollections, excludedCollections, exclusions, sample } = input;
  const lines: string[] = [];

  lines.push('# Échantillon teintes Colibri — export Wizart (gabarit PAINT)');
  lines.push('');
  lines.push(`Généré le ${new Date().toISOString()} depuis la Storefront API.`);
  lines.push(
    `Règle : par collection « Les … », teinte la plus claire, médiane et la plus foncée (luminance relative WCAG calculée depuis le hex), plafond ${common.PAINT_SAMPLE_MAX_ROWS} lignes.`,
  );
  lines.push('');
  lines.push(`**${sample.rows.length} teinte(s)** exportée(s) dans \`${CSV_FILE}\`.`);
  lines.push('');
  lines.push(
    `Aplats : \`${ZIP_FILE}\` contient ${sample.rows.length} image(s) PNG unie(s) ${aplats.APLAT_SIZE}×${aplats.APLAT_SIZE} (RGB), une par teinte, nommée \`{handle}.png\` à la racine de l'archive. La colonne \`product_image\` reprend le handle sans extension. À importer dans le PIM avec le CSV (mapping par défaut).`,
  );
  lines.push('');

  lines.push('## Teintes par collection');
  lines.push('');
  lines.push('| Collection | Produits | Hex valides | Exportées |');
  lines.push('| --- | ---: | ---: | ---: |');
  for (const collection of [...collections].sort((a, b) => a.title.localeCompare(b.title, 'fr'))) {
    const exported = sample.rows.filter((row) => row.collectionTitle === collection.title).length;
    lines.push(
      `| ${mdCell(collection.title)} | ${productCounts.get(collection.title) ?? 0} | ${collection.shades.length} | ${exported} |`,
    );
  }
  lines.push('');

  lines.push('## Échantillon exporté');
  lines.push('');
  lines.push('| Collection | Teinte | Rôle | Hex | Luminance | Handle |');
  lines.push('| --- | --- | --- | --- | ---: | --- |');
  for (const row of sample.rows) {
    lines.push(
      `| ${mdCell(row.collectionTitle)} | ${mdCell(row.title)} | ${row.role} | \`${row.hex}\` | ${row.luminance.toFixed(3)} | \`${row.handle}\` |`,
    );
  }
  lines.push('');

  lines.push('## Exclusions');
  lines.push('');
  if (exclusions.length === 0) {
    lines.push('Aucun produit exclu : tous les produits ont un hex valide.');
  } else {
    lines.push('Produits sans `custom.code_hexadecimal` exploitable (aucun aplat possible) :');
    lines.push('');
    lines.push('| Collection | Produit | Handle | Raison |');
    lines.push('| --- | --- | --- | --- |');
    for (const exclusion of exclusions) {
      lines.push(
        `| ${mdCell(exclusion.collectionTitle)} | ${mdCell(exclusion.title)} | \`${exclusion.handle}\` | ${mdCell(exclusion.reason)} |`,
      );
    }
  }
  lines.push('');

  if (sample.duplicates.length > 0) {
    lines.push('## Produits présents dans plusieurs collections');
    lines.push('');
    lines.push("Un handle n'est exporté qu'une fois (identifiant unique Wizart) :");
    lines.push('');
    for (const duplicate of sample.duplicates) {
      lines.push(
        `- \`${duplicate.handle}\` écarté de « ${mdCell(duplicate.collectionTitle)} », déjà retenu dans « ${mdCell(duplicate.keptIn)} »`,
      );
    }
    lines.push('');
  }

  if (sample.droppedByCap.length > 0) {
    lines.push('## Écartées par le plafond');
    lines.push('');
    for (const shade of sample.droppedByCap) {
      lines.push(`- ${mdCell(shade.collectionTitle)} — ${mdCell(shade.title)} (${shade.role}, \`${shade.handle}\`)`);
    }
    lines.push('');
  }

  if (excludedCollections.length > 0) {
    lines.push('## Collections « Les … » hors échantillon');
    lines.push('');
    lines.push('Laques bois et métal (hors murs) et sélections thématiques transverses (Pastels, Peps, Tendances), dont les teintes appartiennent déjà aux familles de couleurs :');
    lines.push('');
    for (const collection of excludedCollections) {
      lines.push(`- ${mdCell(collection.title)} (\`${collection.handle}\`)`);
    }
    lines.push('');
  }

  if (ignoredCollections.length > 0) {
    lines.push('## Collections renvoyées par la recherche mais ignorées');
    lines.push('');
    lines.push('Titre ne commençant pas par « Les » :');
    lines.push('');
    for (const collection of ignoredCollections) {
      lines.push(`- ${mdCell(collection.title)} (\`${collection.handle}\`)`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

try {
  await main();
} catch (error) {
  console.error(`✖ Export peintures interrompu : ${common.formatError(error)}`);
  process.exitCode = 1;
}
