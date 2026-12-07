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
 * échantillonnage ni plafond, dans l'ordre de la popup. Une teinte présente
 * dans plusieurs collections ne sort qu'une fois (`unique_sku_id` = handle) :
 * la première dans l'ordre de la popup la garde, les doublons sont listés dans
 * le rapport. Même gabarit (31 colonnes), mêmes aplats, même BRAND_NAME.
 *
 * Sorties : scripts/wizart/out/colibri-peintures-complet.{csv,md}
 *           scripts/wizart/out/colibri-peintures-complet-aplats.zip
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

const COMPLETE_CSV_FILE = 'colibri-peintures-complet.csv';
const COMPLETE_REPORT_FILE = 'colibri-peintures-complet.md';
const COMPLETE_ZIP_FILE = 'colibri-peintures-complet-aplats.zip';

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
  const csv = common.toCsv(common.PAINT_COLUMNS, catalogue.rows.map(common.toPaintRow));
  const csvPath = common.writeOutput(COMPLETE_CSV_FILE, csv);

  const zip = aplats.zipStore(
    catalogue.rows.map((row) => ({ name: common.aplatFileName(row.handle), data: aplats.solidPng(row.hex) })),
  );
  const zipPath = common.writeOutput(COMPLETE_ZIP_FILE, zip);

  const reportPath = common.writeOutput(
    COMPLETE_REPORT_FILE,
    buildCatalogueReport({ catalogue, excludedCollections }),
  );

  console.log(`✔ ${catalogue.rows.length} teinte(s) exportée(s) depuis ${collections.length} collection(s)`);
  console.log(`✔ ${catalogue.exclusions.length} produit(s) exclu(s) (hex absent ou invalide)`);
  console.log(`✔ ${catalogue.duplicates.length} doublon(s) écarté(s) (teinte déjà retenue dans une autre collection)`);
  console.log(`→ ${path.relative(process.cwd(), csvPath)}`);
  console.log(`→ ${path.relative(process.cwd(), zipPath)} (${catalogue.rows.length} aplat(s) PNG)`);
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
    'Une teinte présente dans plusieurs collections n\'est exportée qu\'une fois (`unique_sku_id` = handle), dans la première collection selon l\'ordre de la popup.',
  );
  lines.push('');
  lines.push(`**${catalogue.rows.length} teinte(s)** exportée(s) dans \`${COMPLETE_CSV_FILE}\`.`);
  lines.push('');
  lines.push(
    `Aplats : \`${COMPLETE_ZIP_FILE}\` contient ${catalogue.rows.length} image(s) PNG unie(s) ${aplats.APLAT_SIZE}×${aplats.APLAT_SIZE} (RGB), une par teinte, nommée \`{handle}.png\` à la racine de l'archive. La colonne \`product_image\` reprend le handle sans extension. À importer dans le PIM avec le CSV (mapping par défaut).`,
  );
  lines.push('');

  lines.push('## Teintes par famille');
  lines.push('');
  lines.push('Ordre de la popup couleur.');
  lines.push('');
  lines.push('| Famille | Produits | Exportées | Doublons | Hex absent ou invalide |');
  lines.push('| --- | ---: | ---: | ---: | ---: |');
  for (const count of catalogue.collections) {
    lines.push(
      `| ${mdCell(count.title)} | ${count.products} | ${count.exported} | ${count.duplicates} | ${count.excluded} |`,
    );
  }
  const total = (key: 'products' | 'exported' | 'duplicates' | 'excluded') =>
    catalogue.collections.reduce((sum, count) => sum + count[key], 0);
  lines.push(`| **Total** | ${total('products')} | ${total('exported')} | ${total('duplicates')} | ${total('excluded')} |`);
  lines.push('');

  lines.push('## Exclusions');
  lines.push('');
  if (catalogue.exclusions.length === 0) {
    lines.push('Aucun produit exclu : tous les produits ont un hex valide.');
  } else {
    lines.push('Produits sans `custom.code_hexadecimal` exploitable (aucun aplat possible) :');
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

  lines.push('## Doublons');
  lines.push('');
  if (catalogue.duplicates.length === 0) {
    lines.push('Aucune teinte présente dans plusieurs collections.');
  } else {
    lines.push('Teintes présentes dans plusieurs collections, exportées une seule fois (première collection dans l\'ordre de la popup) :');
    lines.push('');
    lines.push('| Teinte | Handle | Écartée de | Retenue dans |');
    lines.push('| --- | --- | --- | --- |');
    for (const duplicate of catalogue.duplicates) {
      lines.push(
        `| ${mdCell(duplicate.title)} | \`${duplicate.handle}\` | ${mdCell(duplicate.collectionTitle)} | ${mdCell(duplicate.keptIn)} |`,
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
