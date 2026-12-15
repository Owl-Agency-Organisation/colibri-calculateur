# Changelog

Toutes les modifications notables de ce projet seront documentées dans ce fichier.

Le format est basé sur [Keep a Changelog](https://keepachangelog.com/fr/1.0.0/),
et ce projet adhère au [Semantic Versioning](https://semver.org/lang/fr/).

## [Non publié]

### Simulateur : teintes présentes dans plusieurs collections (retour du 15/12)

#### Corrigé
- **Export Wizart du catalogue complet sans dédoublonnage**
  (`pnpm wizart:export-peintures --complet`) : une ligne par couple (teinte,
  collection) pour toutes les collections de la popup couleur, Schmidt X
  Colibri comprise. `unique_sku_id` = handle sur chaque ligne,
  `collection_name` = titre de la collection de la ligne, reste du mapping à
  31 colonnes inchangé. Avant, une teinte de plusieurs collections ne sortait
  qu'une fois (première collection dans l'ordre de la popup) : Tolosa
  manquait dans Les Terracottas (4 teintes sur 12 dans le simulateur) et
  Schmidt X Colibri n'existait pas dans le simulateur.
- Constat du 15/12 sur le catalogue en ligne du simulateur : le PIM accepte
  le même `unique_sku_id` dans plusieurs collections (Fauve, Gloine, Schmidt
  Celest) et saute une ligne déjà présente dans la même collection (import
  n° 79320). Pas de suffixe d'identifiant, aucun changement côté app.

#### Modifié
- **Sorties découpées en passes** aux identifiants uniques : passe 1 =
  première collection de chaque teinte, passe 2 = deuxième collection des
  teintes qui en ont au moins deux, etc. Fichiers
  `colibri-peintures-complet-passe-N.csv` et
  `colibri-peintures-complet-passe-N-aplats.zip` (uniquement les aplats de la
  passe), plus `colibri-peintures-complet.md`. Les passes d'un export
  précédent et les anciens `colibri-peintures-complet.csv` /
  `-aplats.zip` sont supprimés de `out/` avant l'écriture.
- **Rapport** : la section « Doublons » est remplacée par la liste des
  teintes présentes dans plusieurs collections (teinte, collections) ; totaux
  des lignes, des teintes distinctes, des lignes par famille et par passe ;
  procédure d'import des passes. Exclusions (hex absent) inchangées, listées
  une fois par collection.

#### Inchangé
- Mode échantillon, application (`app/`, `components/`, `lib/`, `embed/`) :
  le simulateur renvoie toujours le handle.

#### Tests
- `scripts/wizart/common.test.ts` : une teinte dans deux collections sort sur
  deux lignes avec le même `unique_sku_id`, dans deux passes différentes ;
  identifiants uniques dans chaque passe ; chaque ZIP de passe contient
  exactement les aplats de sa passe ; Schmidt X Colibri a ses lignes ;
  exclusions par collection ; noms des fichiers de passe.

#### Documentation
- `scripts/wizart/README.md` (section « Catalogue complet ») : nouvelle règle,
  constat du 15/12 sur le PIM, procédure de réimport (passes dans l'ordre,
  chacune avec son ZIP).

### Simulateur : retours de Colibri du 23/11 (décision du 07/12)

#### Modifié
- **Barre Colibri en haut** de la surimpression, au-dessus de la zone Wizart,
  sur ordinateur et sur mobile : séparation en bas de la barre, marge de
  sécurité de l'encoche (`env(safe-area-inset-top)`) en haut. Wizart garde
  `FILL_PARENT` dans la zone restante ; écran d'attente inchangé.
- **Plus de « Vos essais » à l'écran** : libellé, pastilles et message de
  barre vide retirés. La barre ne contient plus que le logo (640 px et plus),
  le bouton de retour et « Utiliser… ». Libellé accessible de la barre :
  « Barre Colibri : retour et choix ».
- **Boutons sur une ligne sous 640 px** : toujours côte à côte, largeur
  partagée selon les libellés, marge intérieure horizontale de 4 px (16 et
  20 px au-dessus de 640 px), marge de la barre 12 px, hauteur minimale de
  44 px gardée ; texte à 13 px sous 400 px. Une ligne par bouton de 360 à
  412 px (Inter, vérifié dans Chromium), deux lignes tolérées à 320 px.
- `/api/embed/teintes` n'est plus lu que pour le `type_produit` des
  événements GA4 (couleur, image et nom ne servaient qu'aux pastilles).

#### Inchangé
- Liste des essais (ordre d'application, réapplication en dernier, 50 au
  plus), libellés « Utiliser mon choix → » / « Utiliser mes choix (n) → »,
  bouton désactivé tant que rien n'est appliqué, annonce aux lecteurs d'écran,
  sélection envoyée au calculateur, événements GA4 et leur ordre. Réglages du
  DepKit et version v1.1.3 non touchés.

#### Ajouté
- **Export Wizart du catalogue complet des teintes** :
  `pnpm wizart:export-peintures --complet`. Toutes les teintes des familles de
  la popup couleur (`selectionnerCollectionsTeintes`), sans échantillonnage
  ni plafond, même mapping à 31 colonnes, mêmes aplats, `BRAND_NAME`
  inchangé. Une teinte de plusieurs collections ne sort qu'une fois (première
  dans l'ordre de la popup), doublons et exclusions listés dans le rapport.
  Sorties `colibri-peintures-complet.{csv,md}` et
  `colibri-peintures-complet-aplats.zip` (non versionnées). Mode échantillon
  inchangé ; option inconnue refusée.
  Premier export complet le 07/12 : 242 teintes, 0 exclusion, 0 doublon ;
  importé le même jour dans le PIM Wizart (import n° 81043, aucune erreur).

#### Tests
- `embed/colibri.test.ts` : barre avant la zone Wizart, plus de pastilles ni
  de « Vos essais », styles ordinateur et mobile, liste, sélection et
  événements GA4 inchangés (page Simulateur et popup couleur, faux navigateur).
- `scripts/wizart/common.test.ts` : catalogue complet (sans plafond, doublons
  dans l'ordre de la popup, exclusions, 31 colonnes, option `--complet`).

### Popup couleur : recherche de teintes par nom

#### Ajouté
- **Champ « Rechercher une teinte par son nom »** en tête de la popup couleur
  (murs et plafond), avec suggestions dès 2 caractères, toutes familles
  confondues : vignette, nom court et famille. Clic ou Entrée pose la teinte
  sur la surface, comme un choix dans une famille. Flèches haut/bas pour
  parcourir, Échap pour effacer la saisie (la popup reste ouverte).
- Recherche sans accents ni majuscules, mots dans le désordre ; le début du
  nom passe en premier, puis un mot du nom, une partie de mot, et enfin le nom
  de la famille (« beige » propose les teintes de « Les Beiges »). 8
  suggestions au plus.
- Même filtre de finition que la liste des familles : dans une famille, seules
  les teintes proposées dans la finition recommandée ; toute la famille si
  aucune ne l'est.
- Route `/api/shopify/teintes` : index des teintes des familles affichées
  (même règle `selectionnerCollectionsTeintes`, sans doublon). Chargé une fois
  par visite à la première mise au point du champ, puis filtré localement :
  aucune requête par caractère saisi.
- Suggestions affichées dans le flux de la popup (pas de liste superposée,
  rognée dans l'iframe de la boutique). Combobox accessible (ARIA).

#### Modifié
- Lecture du catalogue Storefront regroupée dans `lib/shopify-catalogue.ts`,
  partagée par les routes collections, produits d'une collection et teintes.
  Réponses JSON inchangées.

#### Tests
- `lib/rechercheTeintes.test.ts` : index sans doublon, normalisation, longueur
  minimale, classement, plusieurs mots, recherche par famille, « Les » ignoré,
  filtre de finition, limite, vignettes.

### Popup couleur : toutes les familles de teintes, sans les laques

#### Corrigé
- **Familles manquantes** (dont « Les Beiges ») : `/api/shopify/collections`
  ne lisait que les 30 premières collections de la boutique (qui en compte
  57), dans l'ordre de création. Toute famille créée après les laques était
  coupée. La route parcourt désormais toutes les pages (`first: 100` + curseur).
- **Teintes manquantes dans une famille** : `/api/shopify/collections/[handle]`
  s'arrêtait à 50 produits (« Les Blancs teintés » en compte 53). Même
  pagination complète.
- **Laques affichées** : le filtre « titre commençant par Les » laissait
  passer les « Les laques … ». Filtre unique `lib/collectionsTeintes.ts`
  (popup couleur et labo du pont), aligné sur l'export Wizart : familles
  « Les … » hors laques et sélections thématiques (Pastels, Peps, Tendances),
  plus « Schmidt X Colibri ».

#### Modifié
- Familles triées par ordre alphabétique (« Les Beiges » en tête),
  « Schmidt X Colibri » en dernier, au lieu de l'ordre de création Shopify.
- Routes catalogue typées (plus de `any`), forme de réponse inchangée.

#### Tests
- `lib/collectionsTeintes.test.ts` : titres réels de la boutique → les
  14 familles A→Z puis Schmidt X Colibri ; laques et sélections écartées.
- `lib/shopify-pagination.test.ts` : plusieurs pages, page unique, curseur
  bloqué, connexion absente.

### Statistiques GA4 du simulateur et du calculateur

#### Ajouté
- **Événements GA4 du parcours**, du choix de la pièce à la sortie du
  calculateur, tous envoyés depuis la page Shopify par le script hébergé avec
  le `gtag` de la boutique (`send_to` = `NEXT_PUBLIC_GA4_ID`) : rien n'est
  chargé, le consentement reste géré par le Consent Mode de la boutique.
  Sans `gtag` ou sans ID : aucun envoi. Aucune donnée personnelle.
- Simulateur : `simulateur_piece_choisie`, `simulateur_ouvert`,
  `simulateur_photo_importee`, `simulateur_piece_exemple`,
  `simulateur_produit_applique` (type, référence, rang dans « Vos essais »),
  `simulateur_choix_utilise`, `simulateur_ferme` (barre, Wizart ou
  chargement), avec `origine` (page Simulateur, calculateur, fiche produit).
- Calculateur : nouveau message `colibri:mesure` (app → page), envoyé aux
  mêmes endroits que les événements Vercel Analytics (inchangés) :
  `configurateur_demarre`, `configurateur_selection_simulateur`,
  `configurateur_piece_validee`, `configurateur_surfaces_saisies`,
  `configurateur_options_validees`, `configurateur_panier_atteint`,
  `configurateur_sortie`. Le script n'accepte que l'origine de l'iframe et une
  liste blanche de noms, de clés et de types.
- Paramètres communs : `parcours_simulateur`, `traffic_type: internal` sur
  les pages `/pages/test-…`, `debug_mode` avec `?colibri_debug=1` (mémorisé
  pour la session, événements écrits en console).
- Variable `NEXT_PUBLIC_GA4_ID` (`.env.local.example`, `docs/EMBED_SHOPIFY.md`).
- Labo `/labo/pont` : faux `gtag` et journal des événements GA4 ; boutons du
  faux simulateur pour la photo importée et la pièce d'exemple.

#### Tests
- Script exécuté de bout en bout dans un faux navigateur (sans dépendance) :
  correspondance DepKit → GA4 et paramètres, ordre des événements, paramètres
  communs, aucun envoi sans `gtag` ou sans ID, `colibri:mesure` (origine, nom,
  clé, type), liste blanche identique côté app et côté script.
- App : message envoyé au parent avec l'origine parente, appels `track()`
  inchangés.

### Simulateur : retours de Colibri du 23/10 (lot v1)

#### Modifié
- **Barre du simulateur aux couleurs du site** : fond `#F5F5F5`, texte
  `#13302a`, séparation `#e3e2dc`, logo du site sans fond (plus de cartouche
  blanche), pastilles blanches cerclées, « Utiliser… » sur fond `#13302a`,
  contour de focus foncé (contrastes AA). Logo toujours masqué sous 640 px.
- **Retour à la boutique** : « Fermer » devient « ← Retour à la boutique » sur
  la page Simulateur et « ← Retour au calculateur » depuis la popup couleur
  (barre et écran de chargement), même comportement. Le bouton retour de
  Wizart est affiché (`showBackToWebsiteButton: true`) à toutes les étapes ;
  il ferme la surimpression comme avant. La surimpression s'annonce
  « Simulateur Colibri ».
- Barre sur mobile (< 640 px) : « ← Retour… » et « Utiliser… » se partagent
  la largeur et passent sur deux lignes si besoin ; « Utiliser… » ne sort plus
  de l'écran (test mobile du 26/10).
- **Page Simulateur : accès direct au téléversement de photo** : le clic sur
  une pièce ouvre Wizart sur sa galerie (« Télécharger votre photo » en
  premier, pièces d'exemple à côté), sans `openInRoom`, pour toutes les
  pièces. La pièce reste transmise au calculateur, `?teinte=` inchangé ; au
  retour, le focus revient sur la pièce cliquée. La popup couleur du
  calculateur ouvre toujours la pièce d'exemple du type de pièce.
- Page Simulateur : surtitre « Simulateur Colibri », titre « Essayez nos
  teintes et nos papiers peints chez vous, avant d'acheter », intro et étape 2
  sans le réglage de la lumière ; étape 1 « Votre photo, ou l'une de nos
  pièces d'exemple. »

#### Ajouté
- Labo `/labo/pont` : réglages reçus par le faux DepKit
  (`showBackToWebsiteButton`, intérieur ou galerie, `uploadPhoto` absent) et
  bouton retour Wizart simulé.

#### Tests
- `reglagesVisualiseur` : bouton retour de Wizart, jamais d'`openInRoom`
  depuis la page Simulateur (toutes les pièces), toujours depuis la popup
  couleur (pièces qui ont un intérieur), `uploadPhoto` absent ; libellés de
  retour selon le mode ; couleurs de la barre, règle mobile et textes de la
  page Simulateur.

### Simulateur : export WALLPAPER complet, libellés de la barre

#### Modifié
- **Export WALLPAPER aux 35 colonnes** du mapping « default » du PIM (type
  Wallpaper) : l'import refuse un CSV auquel il manque une colonne, même vide.
  `wallpaper_roll_length` lue dans l'option « Taille » (2.8), `reverse` et
  `mural` à `no`, `product_layout` `vertical`, `application_surface` `wall`,
  les autres vides. Importé avec succès le 22/10 (12 lignes sur 12).
- Largeur des lés confirmée par Colibri le 22/10 : 53 cm pour les trois
  papiers peints (option « Taille » corrigée en boutique).
- Barre du simulateur : « Vos essais » au lieu de « Teintes essayées »,
  « Utiliser mon choix → » / « Utiliser mes choix (n) → », barre vide
  « Appliquez une teinte ou un papier peint sur un mur pour le retenir »,
  annonces « Aucun essai retenu », « 1 essai retenu », « n essais retenus ».

#### Supprimé
- `toWallpaperRow`, `parseLengthToMeters` et leurs tests (plus utilisés).

#### Tests
- En-tête exact des 35 colonnes, valeurs par défaut, largeur et longueur lues
  dans l'option « Taille », nouveaux libellés de la barre.

### Simulateur : papiers peints

#### Ajouté
- **Papiers peints dans le simulateur** (décision du 21/10) : référence Wizart
  = SKU de la variante « Lé » (`pp-montg-terracotta-le`). L'app distingue
  teinte et papier peint côté serveur, dans le catalogue des papiers peints
  lu en une requête Admin et gardé 10 minutes en mémoire (aucune requête par
  référence reçue) ; contrat de messages inchangé.
- Route `/api/shopify/papier-peint/{sku}` et module `lib/papierPeint.ts` :
  motif, coloris, image et fiche de la variante (aucun prix).
- `/api/embed/teintes` renvoie `{ handle, nom, hex, type, image, lien }` ; la
  barre du simulateur affiche une vignette ronde de l'image d'un papier peint,
  cadrée sur le mur.
- Papiers peints essayés (`colibri-projet-papiers-peints-essayes`, 12 au plus,
  purgés avec le projet) : bloc « Papier peint essayé » sur l'écran d'arrivée,
  ligne dans la popup couleur, bloc « Papiers peints essayés dans le
  simulateur » au récapitulatif, avec « Voir la fiche » (nouvel onglet : la
  saisie en cours est conservée). Un papier peint ne se calcule pas.
- Bouton « Voir dans ma pièce » des fiches papier peint : attribut
  `data-variantes` (SKU de la variante choisie dans `?variant=`).
- Export WALLPAPER : une ligne par coloris (12), largeur du lé lue dans
  l'option « Taille », raccord depuis `scripts/wizart/papiers-peints.json`
  (renseigné le 22/10 : motif utile 53 × 64 cm, raccord droit), option
  `--textures` (fichiers manquants et en trop).
- Labo `/labo/pont` : deux papiers peints réels, scénarios d'arrivée avec
  papier peint.

#### Modifié
- Arrivée depuis le simulateur : le mur reçoit la **dernière peinture**
  appliquée ; avec des papiers peints seuls, un mur sans couleur et un bandeau
  sur la page Surfaces. L'écran d'arrivée s'affiche dès qu'une référence est
  connue (teinte ou papier peint).

#### Tests
- Cache du catalogue (deux résolutions = un appel Admin, référence inconnue
  sans appel, rechargement après expiration, échec non mis en cache).
- API (teinte, papier peint, inconnue, mélange, Admin indisponible), tri des
  références, arrivée (2 teintes + 1 papier peint, papier peint seul, 13
  papiers peints), stockage, export (12 lignes, largeurs, liens, JSON manquant,
  textures), script (`data-variantes` absent, valide, invalide, `variant=`
  inconnu ; `lireApplication` inchangé).

### Simulateur : arrivée sur un mur, sortie paramétrable des pages de test

#### Modifié
- **Arrivée depuis le simulateur** : un seul mur est créé, avec la dernière
  teinte appliquée (au lieu d'un mur par teinte essayée, jusqu'à 4). Toutes
  les teintes rejoignent « Vos teintes essayées », la plus récente en tête
  (12 au plus). Wizart n'expose pas l'état de la scène : seul l'ordre
  d'application est connu (décision du 21/10).
- Écran « Votre sélection du simulateur » : avec plusieurs teintes, la
  dernière est mise en avant (« Posée sur le mur 1 »), les autres listées sous
  « Vos teintes essayées ». Avec une seule teinte : inchangé.
- Bandeau de la page Surfaces avec plusieurs teintes : « {Nom}, la dernière
  teinte appliquée dans le simulateur, est posée sur le Mur 1. Retrouvez vos
  autres teintes essayées dans le choix des couleurs. »
- Labo `/labo/pont` : scénarios d'arrivée avec le résultat attendu.

#### Ajouté
- Script hébergé : attribut `data-configurateur` (mode `simulateur`, pages de
  test) pour choisir le chemin de sortie vers le configurateur ; valeur
  invalide ignorée avec un avertissement.

#### Supprimé
- `MAX_TEINTES_ARRIVEE` et les libellés « Mur 2 », « Mur 3 »… de l'écran
  d'arrivée.

#### Tests
- Arrivée avec 1, 4 et 13 teintes ; relais vers la page Surfaces ;
  `data-configurateur` absent, valide et invalide.

### Simulateur : intérieur du type de pièce

#### Ajouté
- Wizart s'ouvre directement dans un intérieur d'exemple du type de pièce
  choisi (`sceneData.openInRoom`), combiné avec la teinte demandée
  (`openWithProduct`). Pièce de vie, chambre, cuisine, salle de bain et
  toilettes ont un intérieur ; entrée et couloir gardent la galerie complète.
  « Changer l'intérieur » reste disponible dans Wizart.
- Table `INTERIEURS_WIZART` (`embed/colibri.js`) et tests : chaque type de
  pièce a une entrée, intérieur et teinte combinés, types sans intérieur ou
  inconnus.
- Labo `/labo/pont` : intérieur demandé affiché dans le faux simulateur,
  boutons pour ouvrir le simulateur comme la popup couleur, pièce par pièce.
- `docs/EMBED_SHOPIFY.md` : correspondance, méthode pour retrouver les UUID,
  comportement en cas d'UUID inconnu.

### Simulateur : barre Colibri, sans panier Wizart

#### Ajouté
- **Barre Colibri** en bas du simulateur (surimpression et page Simulateur),
  toujours visible : logo, « Teintes essayées » (pastilles avec la couleur de
  la teinte), « Fermer » et « Utiliser cette teinte → » / « Utiliser ces
  teintes (n) → » (« Utiliser mes teintes → », désactivé, sans teinte).
  Un échec de chargement des couleurs n'est pas mémorisé (redemandé au
  rendu suivant). Deux lignes sous 640 px, vrais boutons, région nommée,
  nombre de teintes annoncé.
- **Teintes retenues automatiquement** à chaque application sur un mur
  (`PRODUCT_APPLY`) : ordre d'application, une teinte réappliquée passe en
  dernier, liste vide à chaque ouverture.
- **Endpoint `GET /api/embed/teintes?handles=…`** : `[{ handle, nom, hex }]`
  depuis le catalogue Shopify (aucun prix), CORS limité à la boutique et à
  l'app, cache 5 min.
- **Page Simulateur fidèle à la maquette** : en-tête (visuel via `data-visuel`),
  7 cartes pièces avec images, 3 étapes, conseil photo.
- **Popup couleur** : la dernière teinte appliquée est posée sur le mur ;
  bandeau « {Nom}, la dernière teinte appliquée dans le simulateur, est posée
  sur le Mur {n}. Vos mesures n'ont pas bougé. »

#### Modifié
- Wizart ne sert plus qu'à visualiser : DepKit en `FILL_PARENT` au-dessus de
  la barre, bouton « Retour au site » masqué (`showBackToWebsiteButton:
  false`). La sortie ne passe plus que par la barre.
- Rendu du script hébergé isolé dans un Shadow DOM (le thème n'écrase plus le
  titre de la page Simulateur) ; police héritée du site.
- `colibri:simulateur:selection` : teintes dans l'ordre d'application, la
  dernière est la plus récente (`normaliserSelection` côté app).
- Images des pièces partagées entre l'étape « Pièce » et le script
  (`lib/pieces.ts`, vérifié par test).
- Labo `/labo/pont` : faux simulateur sans panier, émet `PRODUCT_APPLY`,
  affiché dans la vraie surimpression avec la vraie barre.

#### Supprimé
- Sortie par le panier Wizart (`OPEN_IN_STORE`, `extraireHandles`, fixture
  `wizart-open-in-store.json`) et bouton « Fermer » de l'en-tête de la
  surimpression.

### Simulateur : sortie du panier Wizart (teintes perdues)

#### Corrigé
- **Sortie du simulateur** (`embed/colibri.js`) : au clic sur « Calculer mes
  quantités », les teintes du panier Wizart sont lues directement dans
  l'événement `OPEN_IN_STORE` (tableaux parallèles `article_sku`, à défaut
  `article_custom_sku`) et transmises au configurateur sans attente. Avant,
  `getShoppingCartState()` ne répondait jamais (DepKit v1.1.3) : le
  simulateur se fermait après 5 s sans aucune teinte.
- La sortie n'écoute plus que `OPEN_IN_STORE` (émis en premier) ;
  `CHECKOUT_OPTIONS_OPEN` n'est plus traité. Le simulateur se ferme avant que
  le menu de choix Wizart s'affiche.

#### Supprimé
- Appel à `getShoppingCartState()`, délai `DELAI_PANIER_MS` et utilitaire
  `avecDelai`.

#### Tests
- Charge réelle d'`OPEN_IN_STORE` en fixture
  (`embed/fixtures/wizart-open-in-store.json`) et cas de repli sur
  `article_custom_sku`.

### Simulateur : pont avec le configurateur

#### Ajouté
- **Contrat de messages** `lib/embed-messages.ts` (typé, documenté, validé) :
  `colibri:simulateur:ouvrir` (app → page), `colibri:simulateur:selection`,
  `colibri:simulateur:ferme` et `colibri:parent:pret` (page → app). Le contrat
  historique (`resize`, `scrollTop`, `redirect`) ne change pas. L'app n'accepte
  que les messages de l'origine parente, la page que ceux de l'iframe.
- **Script hébergé `/embed/colibri.js`** (source `embed/colibri.js`, sans
  dépendance, cache 5 min) : modes `configurateur` (comportement actuel repris
  à l'identique + entrée depuis le simulateur, annonce des capacités,
  simulateur Wizart en surimpression), `simulateur` (page Simulateur du site)
  et `bouton` (fiche teinte). Blocs Shopify, bascule et retour arrière :
  `docs/EMBED_SHOPIFY.md`.
- **Écran d'arrivée** `/calculateur/simulateur?piece=…&teintes=…` : « Votre
  sélection du simulateur », ajout au projet en cours ou nouveau projet, puis
  page Surfaces pré-remplie (un mur par teinte, 4 au maximum, bandeau
  « Teintes reprises du simulateur »).
- **Teintes essayées** (`lib/store/teintesEssayees.ts`) : bloc « Vos teintes
  essayées » en tête de la popup couleur (murs et plafond).
- **Popup couleur des murs** (si la page annonce le simulateur) : bandeau
  « Vous hésitez ? », lien « Voir dans ma pièce » sur chaque teinte ; une
  teinte rapportée est posée sur le mur, plusieurs restent au choix ; aucune
  navigation, la saisie de la page Surfaces est conservée.
- **Récapitulatif** : bouton « Visualiser une autre pièce dans le
  simulateur » (si la page annonce le simulateur).
- **Page de test `/labo/pont`** (previews uniquement, 404 en production,
  `noindex`) : vrai script, faux simulateur, liens d'entrée, journal des
  messages.
- Tests unitaires : messages, paramètres d'entrée, teintes essayées,
  construction d'une `Couleur`, logique pure du script hébergé.

#### Modifié
- Construction d'une `Couleur` à partir d'un handle extraite de la popup
  couleur vers `lib/couleur.ts`, sans changement de comportement.
- `lib/navigation.ts` : `postToParent()` / `getParentOrigin()` ; hors
  production uniquement, l'origine du preview est acceptée quand l'app est
  embarquée par une page de sa propre origine (labo).

### Écran d'entrée — titre et réassurance (contexte embed)

#### Modifié
- **`app/page.tsx`** (texte uniquement) : le cadrage hérité du portail
  (« Bienvenue dans votre espace dédié », « continuer votre projet de
  rénovation ») laisse place à un bloc titre à trois niveaux — surtitre
  « CONFIGURATEUR DE PEINTURE » (style de l'ancienne baseline du header
  supprimé en mode embed), h1 « La juste quantité de peinture pour votre
  projet », sous-titre décrivant ce que fait l'outil (quantités exactes,
  combinaison de pots la moins chère, −15 % sur la commande). Ajout d'une
  ligne de réassurance discrète entre le sous-titre et les cartes
  (« ✓ Gratuit et sans engagement · ✓ Zéro gaspillage · ✓ −15 % appliqués
  automatiquement », séparée par l'espacement, colonne sur mobile). Cartes,
  tracking `calcul_demarre`, `clearAllData` et ligne d'assistance inchangés.

### Mode embed — intégration iframe dans la boutique Shopify

#### Corrigé
- **Hotfix `PARENT_ORIGIN`** (constaté en recette production) : l'origine
  cible des postMessage était `https://colibripeinture.com` alors que la
  boutique vit sur `https://www.colibripeinture.com` — le navigateur rejetait
  silencieusement tous les messages (resize, scrollTop) et l'iframe restait
  sur son min-height de secours. `PARENT_ORIGIN`, la destination du script de
  redirection et `SITE_URL` passent en `www` (les mentions ci-dessous sont
  alignées).

#### Modifié
- **URL canonique** : le calculateur est désormais intégré en iframe
  cross-origin dans la page Shopify
  `https://www.colibripeinture.com/pages/configurateur`, cible de tous les CTA
  (landing, e-mails Klaviyo). `calculateur.colibripeinture.com` devient un
  simple hôte technique : un accès direct hors iframe est redirigé vers la page
  canonique par un script inline bloquant dans le `<head>` (garde sur
  `hostname` : les previews Vercel restent testables). `metadataBase`/OpenGraph
  pointent sur la page canonique et l'app passe en `noindex, follow`.
- **Chrome de l'app supprimé** (`app/layout.tsx`) : plus de header (logo,
  baseline, bloc téléphone) ni de footer (crédit) — le chrome est celui du site
  Shopify qui embarque l'app. Corrige au passage le header `sticky top-0` qui
  recouvrait le contenu au scroll dans l'iframe. `min-h-screen` du wrapper
  supprimé et paddings du `<main>` réduits : la hauteur du document reflète le
  contenu réel (pré-requis de l'auto-resize). La ligne d'assistance
  (05 62 14 16 46) présente dans le contenu de l'app est inchangée.
- **Sorties du tunnel en navigation top-level** (`lib/navigation.ts`,
  `redirectTop`) : « 🛒 Régler ma commande » (checkout) et « 🛍️ Continuer mes
  achats » (cart permalink) naviguent la page parente —
  `window.top.location.href` sous user activation, secours postMessage
  `colibri:redirect` vers `https://www.colibripeinture.com` puis repli local
  différé. Le checkout Shopify refuse l'affichage en iframe
  (`frame-ancestors`) et le permalink chargeait le site entier imbriqué dans
  lui-même : les deux boutons étaient cassés en production.

#### Ajouté
- **`components/EmbedBridge.tsx`** (monté dans le layout racine : resize et
  scrollTop couvrent toutes les routes, écran d'entrée compris — un retour
  navigateur du tunnel vers `/` ne fige plus l'iframe à la dernière hauteur du
  tunnel) — contrat postMessage avec la page parente, dont le listener est
  déjà déployé côté Shopify : `{ type: 'colibri:resize', height }` sur
  ResizeObserver du document (`height` numérique, throttle
  `requestAnimationFrame`, émission seulement si variation > 2 px —
  anti-boucle —, plancher 300 px, première émission au montage) et
  `{ type: 'colibri:scrollTop' }` à chaque changement de route — le tout
  premier après montage est sauté, quel que soit le point d'entrée, pour ne
  pas faire sauter la page Shopify sur l'iframe au chargement initial.
  Origine cible `https://www.colibripeinture.com`, jamais `'*'` ; aucune émission
  hors iframe (previews silencieuses).

### Évolution — Optimisation des contenants par le prix

#### Modifié
- **`optimiserContenantsParPrix`** (`lib/calcul`) : la composition de contenants
  retenue est désormais la **moins chère** parmi celles qui couvrent le litrage
  nécessaire (énumération exhaustive exacte, coûts en centimes entiers), au lieu
  du glouton par contenance décroissante qui ignorait les prix — entre 8 et 11 L
  de besoin, un 12L avantageux n'était jamais envisagé (`restant >= 12` jamais
  vrai). Départage à prix égal : moindre excès de litres, puis moins de
  contenants. Garde-fou pots : **plafond dur de 3 pots du plus petit format
  disponible** — les compositions au-delà (ex. 11×1L en cas de promo) sont
  écartées et la moins chère des compositions valides est retenue ; le prix
  garde la main dans tous les cas normaux, la règle ne peut jamais préférer un
  panier plus cher qu'un panier valide moins cher.
- **Voie de sélection de variante unifiée** : nouvelle fonction
  `selectionnerVariantContenance` (contenance + finition + verrou gamme
  Biosourcée, insensible à la casse, repli contenance seule) — consommée par la
  **table de prix de l'optimiseur**, par `calculerPrixTotal` (prix affiché) et
  par `cart-mapper.findVariant` (ligne panier). Le prix qui guide le choix, le
  prix montré et le produit commandé proviennent du même variant par
  construction. Corrige au passage un défaut latent : le repli contenance seule
  de `findVariant` ne verrouillait pas la gamme.
- **Justification à l'écran** : quand la composition retenue dépasse le besoin
  ET est réellement moins chère que l'ancienne (ex. 12 L pour 9 L nécessaires),
  le panier affiche « 💡 Le format 12 L revient moins cher que 3×3 L. » —
  transportée par l'attribut de ligne `_justification`. Jamais de mention sur
  un choix dicté par le plafond ni quand la composition est celle du glouton.

#### Garde-fous
- Couvre toujours au moins le litrage nécessaire (structurel : le balayage
  démarre au besoin).
- **Repli glouton** : sans prix exploitables (variants absents, API en échec),
  la composition est strictement celle de l'algorithme historique — jamais de
  panier vide ni de prix inventé.
- Contenances manquantes (ex. couleur sans 12L) : l'optimisation ne travaille
  que sur les formats réellement disponibles — à 11 L sans 12L, la composition
  reste 3×3L + 2×1L (2×1L sous le plafond), comportement inchangé.
- Cas limite : produit mono-format 1L sur un besoin dépassant le plafond →
  le plafond est levé plutôt que d'échouer.

#### Tests
- 25 nouveaux tests (`lib/calcul/optimiser-prix.test.ts`) : cas 45/48/50/52 m²
  avec et sans 12L, départages (prix → excès → pots), plafond (11×1L écarté ;
  choix dicté par le plafond sans mention 💡 ; levée du plafond en mono-format),
  replis, propriétés invariantes (couverture ≥ besoin, coût = meilleure
  composition sous plafond via un énumérateur de référence indépendant),
  anti-divergence prix affiché / table de prix / ligne panier (gamme Dépolluante
  en tête d'ordre API). Les 37 tests existants passent sans modification.

### Phase 5 — Qualité & mise en production

#### Ajouté
- **Tests unitaires Vitest** (`pnpm test`, 37 tests) sur le cœur métier :
  `calculerLitresNecessaires` (2 couches, rendement 10 m²/L, marge 5 %, arrondis),
  `optimiserContenants` (combinaisons 1L/3L/12L, contenances manquantes,
  couverture toujours ≥ litrage), `determinerTypeSousCouche`,
  `agregerSurfacesParCouleur` (mutualisation multi-murs/multi-pièces, séparation
  stricte couleur+finition — exportée pour test), `calculerPrixTotal` (cas
  critique finitions différentes → prix différents ; verrou de gamme Biosourcée
  vs Dépolluante, indépendant de l'ordre API), et le mapping panier
  (`mapCalculToCartLines` : kit une seule ligne, verrou de gamme côté panier).
- **Verrou `selectionnerVariantKit`** (`lib/calcul`) : les kits sont des bundles
  à variant unique ; la sélection est centralisée entre le calcul du prix et le
  mapping panier, et un kit qui gagnerait une variante supplémentaire est signalé
  par un log d'erreur (testé) au lieu d'être choisi en silence.
- **`pnpm test` ajouté au CI** (`.github/workflows/ci.yml`), entre type-check et build.
- **Événements analytics de parcours** (Vercel Analytics, anonymes, aucune donnée
  personnelle) : `calcul_demarre`, `piece_validee` (type de pièce),
  `surfaces_saisies` (nombre de murs), `options_validees` (booléens kit/rénovation),
  `panier_atteint`, `sortie_choisie` (`checkout` / `permalink` / `estimation`).
- Dépendance ajoutée : `vitest` (devDependency — seule dépendance autorisée de la
  Phase 5 par PLAN.md).

#### Modifié
- **Métadonnées production** (`app/layout.tsx`) : `metadataBase` sur
  `https://calculateur.colibripeinture.com`, title/description grand public,
  Open Graph et Twitter card. Aucune URL de preview Vercel en dur (vérifié).
- **`README.md` réécrit** : description du calculateur public, stack, parcours,
  algorithme, structure des dossiers, variables d'environnement (dont
  `DISCOUNT_CODE`, `KLAVIYO_PRIVATE_API_KEY`, credentials Admin API), commandes,
  déploiement. Plus aucune mention assurance.
- `.env.local.example` : ajout de `SHOPIFY_ADMIN_CLIENT_ID` /
  `SHOPIFY_ADMIN_CLIENT_SECRET` (requis par l'estimation, absents du modèle) ;
  retrait de `NEXT_PUBLIC_APP_URL` (inutilisée dans le code).

### Évolution — Kit en cartes composants + tooltips finition contextualisés

#### Modifié
- **Contenu du kit affiché en cartes composants** (page Options) : les kits
  étant des bundles Shopify natifs ("Produits en lot"), leurs composants sont
  chargés via la Storefront API (`ProductVariant.components`, disponible depuis
  la version 2024-07 — notre version 2025-01 le supporte, vérifié contre le
  schéma officiel) et affichés en cartes vignette + libellé, même style que les
  produits de préparation des surfaces, sans croix de suppression (tout-ou-rien
  conservé). Quantité affichée quand elle dépasse 1 (`×N`). Aucun prix par
  composant : seul le prix bundle existe. **Fallback** : si les composants ne
  remontent pas (API, bundle vide), la description produit s'affiche comme
  avant — l'affichage n'est jamais cassé. Mention conservée : « Contenu inclus
  dans le kit — non modifiable ».
- **`app/api/shopify/products/variants`** : paramètre optionnel `bundle=1`
  déclenchant une requête séparée des composants du bundle (les produits
  peinture, jusqu'à 50 variants, ne sont pas alourdis).
- **Tooltips finition contextualisés** : le texte générique unique est remplacé
  par quatre messages courts propres au contexte (murs velours pièces sèches,
  murs satin pièces humides, plafond mat, plafond satin salle de bains),
  centralisés dans `FINITION_TOOLTIPS` + `getFinitionTooltip()`
  (`components/ui/InfoTooltip.tsx`), dérivés de `REGLES_FINITION` (source de
  vérité unique). Numéro de téléphone retiré (déjà dans le header).
- **Positionnement du tooltip corrigé sur mobile** : position `fixed` calculée
  et bornée au viewport (plus de débordement masquant le champ de saisie) ;
  au-dessus de l'icône par défaut, bascule en dessous si la place manque,
  fermeture au scroll.

### Évolution — Événement Klaviyo sur estimation

#### Ajouté
- **`lib/klaviyo.ts`** (serveur uniquement) : envoi d'événements à l'API Klaviyo
  Events (`POST https://a.klaviyo.com/api/events`, révision `2026-07-15` vérifiée
  contre le spec OpenAPI officiel, corps JSON:API, succès 202). Timeout 5 s.
- **Événement `Estimation calculateur demandée`** émis par
  `POST /api/calculateur/estimation` après création du draft order et envoi de
  l'invoice : les relances Klaviyo se déclenchent sur cet événement (et non sur
  l'appartenance à une liste). Profil identifié par e-mail (+ prénom/nom si
  fournis). Propriétés : `invoice_url` (lien de finalisation du devis),
  `total_ttc`, `total_avant_remise`, `remise`, `surface_totale`,
  `nombre_pieces`, `line_items` (libellé/quantité/prix unitaire, ancrés sur le
  draft order Shopify), `draft_order_id`, `consentement_marketing`. `value` =
  total TTC (convention revenu Klaviyo), `unique_id` = ID du draft order
  (déduplication des retries).
- **Variable d'environnement `KLAVIYO_PRIVATE_API_KEY`** (serveur uniquement,
  jamais `NEXT_PUBLIC_`), ajoutée à `.env.local.example`. Absente : l'envoi est
  ignoré avec un warning — les previews sans clé fonctionnent normalement.

#### Notes
- **Fail-soft absolu** : clé invalide, API indisponible ou timeout → log
  d'erreur serveur uniquement ; le draft order, l'e-mail Shopify et la réponse
  de succès à l'utilisateur ne sont jamais affectés.
- La modale d'estimation transmet désormais le contexte projet
  (`surface_totale`, `nombre_pieces`) à titre informatif pour les templates.

### Phase 4 — Tunnel réordonné + triple sortie

#### Ajouté
- **Route serveur `POST /api/calculateur/permalink`** ("Continuer mes achats") :
  construit le cart permalink boutique
  `https://www.colibripeinture.com/cart/{id}:{qté},...?discount={CODE}&storefront=true`
  à partir des lignes du panier. Extraction stricte de l'identifiant numérique de
  variante depuis le GID Storefront (suffixe de contexte `@inContext` toléré),
  fail-closed : une ligne invalide refuse tout le permalink (jamais de panier
  partiel silencieux). Le code promo est lu côté serveur, jamais dans le bundle
  client. ⚠️ Le permalink remplace le panier boutique existant et la remise
  s'applique à tout le panier boutique (comportement Shopify, accepté).
- **Route serveur `POST /api/calculateur/estimation`** ("Recevoir mon estimation") :
  enchaîne recherche/création du client Shopify (tag `calculateur`) → draft order
  remisé 15% (`appliedDiscount` PERCENTAGE, mécanisme Phase 2) → e-mail invoice.
  Revalidation serveur des entrées (e-mail, téléphone, lignes) et **rate limiting
  par IP** (5 requêtes / 10 min, fenêtre glissante en mémoire, best-effort par
  instance serverless) : la route crée de vraies ressources Shopify sur une app
  publique.
- **`components/modals/EstimationModal.tsx`** : modale légère (e-mail requis ;
  prénom, nom, téléphone optionnels ; case de consentement marketing décochée par
  défaut avec lien vers la politique de confidentialité). Validation
  e-mail/téléphone réutilisée de `lib/utils`. L'estimation part même sans
  consentement ; si la case est cochée, le consentement single opt-in est posé
  (`emailMarketingConsent` à la création, mutation
  `customerEmailMarketingConsentUpdate` pour un client existant).
- **`components/ui/InfoTooltip.tsx`** : infobulle informative (survol, focus,
  clic mobile) posée sur les badges de finition (Surfaces, Récapitulatif) :
  règle factuelle des finitions automatiques + renvoi au 05 62 14 16 46, sans
  promesse de personnalisation.

#### Modifié
- **Le tunnel démarre au choix des pièces** : étape Identification supprimée,
  stepper renuméroté (6 étapes), garde-fous sans condition d'identification,
  boutons de l'accueil → `/calculateur/piece`.
- **"🛒 Régler ma commande"** : plus aucune dépendance à `CUSTOMER_ID` ;
  redirection directe vers `cart.checkoutUrl`. `buyerIdentity` optionnel : posé à
  la création du panier uniquement si des coordonnées (estimation précédente)
  existent, sinon le checkout Shopify collecte les coordonnées.
- **Type `Client` allégé** (e-mail + prénom/nom/téléphone optionnels) : ne sert
  plus qu'à pré-remplir la modale d'estimation et le checkout.
- **Page Confirmation réécrite** : confirme l'envoi de l'estimation par e-mail
  (l'ancien contenu "PDF téléchargé" correspondait à un flux mort).
- `clearProjetData()` purge aussi les clés techniques du panier
  (`SHOPIFY_CART_ID`, `SHOPIFY_CART_DATA_HASH`, `KIT_TYPE`) et les clés héritées
  (`CUSTOMER_ID`, `USER_DATA`).

#### Supprimé
- `app/calculateur/identification/` (étape et formulaire), clés localStorage
  `CUSTOMER_ID` / `USER_DATA` (plus écrites, purgées au reset, pas de migration).
- `app/api/calculateur/checkout/route.ts` : le mode `direct` ne faisait que
  renvoyer l'URL reçue ; le mode `save` est remplacé par la route estimation.
- `app/api/shopify/customer/route.ts` (seul appelant : l'identification).
- `app/api/generate-pdf/route.ts` : flux PDF sans aucun appelant (mort depuis la
  refonte), supprimé plutôt que maintenu.
- `updateCartBuyerIdentity` / `UserData` dans `lib/shopify-cart.ts` (sans appelant).

### Phase 3 — Kits tout-ou-rien dynamiques

#### Modifié
- **Kit matériel traité comme un produit Shopify unique** : `lib/cart-mapper.ts`
  (`mapKitToCartLines`) ajoute désormais **une seule ligne de panier** au prix bundle
  du produit Shopify (`kit-peinture-petite-surface` ou
  `kit-materiel-de-peinture-moyenne-et-grande-surface-1`), au lieu d'ajouter chaque
  composant individuellement. Le prix bundle étant inférieur à la somme des
  composants, sommer les composants aurait affiché un total supérieur au prix
  réellement facturé au checkout.
- **`lib/kits-config.ts`** : suppression de tous les prix et contenus (composants)
  codés en dur. Ne reste que la référence locale handle/titre/seuil ; le prix vient
  de la Storefront API (déjà le cas via `lib/calcul/index.ts`), le contenu affiché
  vient de la description du produit Shopify.
- **`app/api/shopify/products/variants/route.ts`** : expose désormais le champ
  `description` du produit (déjà récupéré par `lib/shopify.ts`) pour permettre
  l'affichage du contenu du kit à titre informatif.
- **UI tout-ou-rien (`app/calculateur/options/page.tsx`)** : une seule case à cocher
  pour inclure le kit. Le contenu (issu de la description Shopify) est affiché à
  titre informatif, non modifiable. Suppression de la personnalisation par élément
  (croix par ligne) et du bouton « Réinitialiser le kit ».
- **`app/calculateur/panier/page.tsx`** : le titre et le sous-total du kit
  proviennent directement de `resultat.kit` (calcul métier) plutôt que d'une
  reconstruction à partir des composants présents dans le panier.

#### Supprimé
- Code mort lié à la personnalisation du kit par composant : état `composantsKit`,
  handlers `supprimerComposantKit` / `reinitialiserKit`, type `ComposantKit`,
  fonction `findVariantByFilter` (`lib/cart-mapper.ts`), `calculerPrixKit`
  (`lib/kits-config.ts`).

#### Notes
- Seuils de recommandation inchangés : kit petite surface ≤ 30 m², kit moyenne et
  grande surface > 30 m² (`determinerKit`).
- La remise -15% s'applique au kit comme au reste du panier (ligne Shopify standard,
  soumise au même code promo que les autres lignes).

### Phase 2 — Remise réelle 15% + prix boutique

#### Ajouté
- **Route serveur `POST /api/calculateur/cart`** : crée le panier Shopify côté serveur
  afin d'injecter le code promo -15% (`process.env.DISCOUNT_CODE`) dans `cartCreate`
  sans jamais l'exposer au client (le code n'est ni saisi, ni affiché, ni envoyé au
  navigateur). La remise est ainsi réellement appliquée par Shopify et se répercute
  automatiquement sur le checkout du panier.
- **Mention panier** : badge « -15% appliqués automatiquement · vous économisez X € »
  (montant économisé affiché, jamais le code).

#### Modifié
- **`lib/shopify-cart.ts`** : `discountCodes: [DISCOUNT_CODE]` ajouté à l'input de
  `cartCreate` ; le fragment GraphQL récupère désormais `cost.subtotalAmount`
  (catalogue) et `cost.totalAmount` (après remise) par ligne.
- **`app/api/calculateur/checkout/route.ts`** (mode `save`) : le draft order de
  l'estimation par e-mail applique `appliedDiscount` PERCENTAGE 15 (« Remise
  calculateur ») — même remise réelle que le flux direct.
- **`app/calculateur/panier/page.tsx`** : suppression totale de `DISCOUNT_FACTOR`
  (ancienne remise fictive). Le prix barré = prix catalogue réel Shopify, le prix
  affiché = montant remisé calculé par Shopify (`cost.totalAmount`). Total, coût/m²,
  lignes produit et sous-total kit alignés sur ces montants réels ; la création du
  panier passe par la route serveur.
- **`lib/shopify.ts`** : cache Storefront `revalidate` abaissé de 3600 s à 900 s
  (15 min) pour refléter plus vite les changements de prix boutique.

#### Corrigé
- **Affichage de la remise au panier** : le prix barré, le badge « −15 % » et le
  montant économisé ne s'affichaient pas. Cause : un code promo « montant sur la
  commande » n'inscrit pas la remise dans `cost.totalAmount` des lignes (elle vit
  dans `discountAllocations`), donc `totalAmount == subtotalAmount` et l'app se
  croyait sans remise. Le fragment lit désormais `discountAllocations`
  (niveau ligne **et** panier) et `discountCodes { applicable }` ; l'économie est la
  somme exacte des allocations Shopify. Nouveau bloc de synthèse en miroir du
  checkout : **Sous-total → Remise −15 % → Total**, les trois montants venant de
  Shopify (le total n'est jamais une somme d'arrondis locaux). Garde-fou serveur :
  log d'erreur explicite si un code soumis revient `applicable: false` (le code
  n'est jamais loggé ni exposé).
- **Verrou de gamme (fidélité des prix)** : un coloris Colibri expose deux gammes
  partageant contenance ET finition (« Biosourcée » standard et « Biosourcée
  dépolluante »). La sélection de variant reposait sur `.find(contenance + finition)`
  qui retenait la **première** correspondance selon l'ordre de l'API — non
  déterministe (ex. Schmidt Blanc 3L Mate : 92,68 € Biosourcée vs 107,65 €
  Dépolluante). `lib/calcul/index.ts` et `lib/cart-mapper.ts` verrouillent désormais
  explicitement la **gamme standard (Biosourcée)** via `selectionnerVariantGammeStandard`
  (exclusion de la Dépolluante, quel que soit le libellé) ; les produits mono-gamme
  restent intacts. Prix affiché et prix envoyé à Shopify utilisent le **même** verrou,
  donc ne divergent jamais.

#### Notes
- **Aucun prix codé en dur** : le fallback `PRIX_PAR_CONTENANT` (jadis dans
  `ANALYSE_PRIX.md`, supprimé en Phase 1) n'existe plus ; le PDF ne source que des
  prix Shopify.
- **Égalité au centime près** garantie par construction : panier de l'app et checkout
  consomment le même panier Shopify, et le montant remisé affiché EST le montant
  calculé par Shopify (pas de recalcul `× 0,85` en JS susceptible de dériver à
  l'arrondi).

### Phase 1 — Rebranding (Colibri Assurances → Colibri Calculateur)

#### Modifié
- **Routes** : `/sinistre/*` → `/calculateur/*` ; `/api/sinistre/checkout` →
  `/api/calculateur/checkout` ; `/calculateur` redirige vers `/`.
- **Page d'accueil** : la page "Bienvenue" (Démarrer / Reprendre mon projet) devient
  `app/page.tsx` ; header (baseline "Votre calculateur de peinture" + téléphone) et
  footer mutualisés dans le layout racine ; metadata sans mention assurance.
- **Store** : `lib/store/sinistreStore.ts` → `projetStore.ts` ; type `Assure` →
  `Client` (champ `assureur` supprimé) ; clés localStorage `colibri-sinistre-*` →
  `colibri-projet-*` (les brouillons en cours sont perdus, assumé).
- `SINISTRE_STEPS` → `CALCULATEUR_STEPS`.
- **Identification** : champ/validation "Assureur" et message de remise assureur
  supprimés ; titre "Vos coordonnées".
- **Tags Shopify** : clients créés avec le tag `calculateur` (au lieu de `covea`) ;
  draft orders tagués `projet-sauvegarde, calculateur`.
- **Textes du tunnel** : toutes les formulations sinistre/assureur reformulées grand
  public (pièce, panier, confirmation, PDF).
- **Docs** : README purgé des mentions assurance ; `ARCHITECTURE.md`,
  `DOCS_FINITIONS.md`, `docs/MULTI_MURS_FEATURE.md` reformulés ;
  `package.json` renommé `colibri-calculateur`.

#### Supprimé
- Ancienne landing marketing assurance (`app/page.tsx` + `landing.css` +
  `public/images-reassurance/`) — la landing publique est gérée hors app.
- Bannière "Votre assureur X vous a fait économiser…" du panier (la mention de la
  remise réelle revient en Phase 2).
- Docs obsolètes du contexte assurance : `ANALYSE_PRIX.md`, `BACKLOG.md`,
  `ROLLBACK.md`, `docs/TODO_CLIENT_FEEDBACK.md`, ADR 003 (produits offerts Covea)
  — conservées dans la branche `archive/assurances`.

#### Connu / à suivre
- 7 images CDN Shopify du choix de pièce gardent leur nom historique
  `ColibriAssurances_P0x_*.png` (renommage côté boutique à planifier).

### Ajouté
- **Phase 0 — Préparation du chantier "Colibri Calculateur"** (voir `PLAN.md`) :
  - Branche d'archive `archive/assurances` créée depuis `main` (état final du tunnel
    assurances, tag `v1.7.5-assurances` associé).
  - Configuration ESLint minimale (`.eslintrc.json`, `next/core-web-vitals`) pour
    rendre `pnpm lint` opérationnel.

### Corrigé
- **CI GitHub Actions** : le workflow utilisait `npm ci` avec un `package-lock.json`
  obsolète (échec systématique depuis l'ajout de `@vercel/analytics` et
  `react-hot-toast`). Passage à pnpm (standard du projet), suppression du
  `package-lock.json` périmé, build CI alimenté par les placeholders de
  `.env.local.example`.

### Modifié
- **`.env.local.example`** : `COVEA_DISCOUNT_CODE` remplacé par `DISCOUNT_CODE`
  (code promo -15% du calculateur, lu côté serveur uniquement).
- Échappement des apostrophes JSX (`&apos;`) dans 5 pages pour satisfaire
  `react/no-unescaped-entities` (aucun changement de texte visible).

## [1.7.5] - 2026-02-01

### Modifié
- **Affichage mobile du panier (étape 6)** : Optimisation du layout pour les petits écrans en empilant verticalement la quantité et le bouton de suppression.
  - **Mobile (<640px)** : Quantité et bouton corbeille affichés verticalement sous le prix pour éviter le débordement horizontal.
  - **Desktop (≥640px)** : Layout horizontal conservé (image | info | prix | quantité | corbeille).
  - Aucune troncature de texte : noms de produits complets et lisibles.
  - Aucune réduction d'image : images conservent leur taille (16×16 pixels).
  - Meilleure utilisation de l'espace vertical sur mobile.

### Interface (UI)
**Avant (mobile)** :
```
[Img] Titre du produit              Prix  ×1  🗑️
      Sous-titre                     (déborde →)
```
❌ Débordement horizontal sur petits écrans, éléments coupés

**Après (mobile)** :
```
[Img] Titre du produit              Prix
      Sous-titre                     ×1
                                     🗑️
```
✅ Tout rentre dans l'écran, lisibilité parfaite

**Desktop (inchangé)** :
```
[Img] Titre du produit              ×1    Prix    🗑️
      Sous-titre
```
✅ Layout horizontal conservé

### Technique
- Modification de `/app/sinistre/panier/page.tsx` :
  - Container principal (ligne 479) : Ajout de `flex-wrap` et `items-start` pour permettre le retour à la ligne sur mobile.
  - Bloc Prix + Quantité + Corbeille (lignes 520-549) : Restructuration responsive avec `flex-col sm:flex-row`.
- Classes Tailwind responsive :
  - `flex-wrap` : Permet le retour à la ligne sur mobile.
  - `flex-col sm:flex-row` : Empilage vertical sur mobile, horizontal sur desktop.
  - `items-start` : Alignement en haut pour meilleur rendu visuel.
  - `self-center` : Centrage du bouton de suppression.
- Aucun impact sur la logique métier.
- Modification isolée et à faible risque.

## [1.7.4] - 2026-02-01

### Modifié
- **Affichage du panier (étape 6)** : Masquage du sous-titre "Default Title" pour les produits sans variant nommé.
  - "Default Title" apparaît dans Shopify pour les produits ayant un seul variant sans options (Taille, Couleur, etc.).
  - Ce sous-titre est maintenant masqué pour améliorer la lisibilité du panier.
  - Les variants avec des titres significatifs (ex: "Taille 0", "12L Brillant") continuent d'être affichés normalement.

### Interface (UI)
- **Avant** : Tous les produits affichaient leur titre de variant, même "Default Title" (inutile et confusant).
- **Après** : Seuls les variants avec des titres significatifs sont affichés.

### Exemple
**Produit sans variant** :
- Avant : "Ouvre pot" + "Default Title" ❌
- Après : "Ouvre pot" (pas de sous-titre) ✅

**Produit avec variant** :
- Avant : "Pinceau à réchampir - taille 0" + "Taille 0" ✅
- Après : "Pinceau à réchampir - taille 0" + "Taille 0" ✅ (inchangé)

### Technique
- Modification de `/app/sinistre/panier/page.tsx` (lignes 506-510).
- Ajout d'une condition d'affichage : `{node.merchandise.title !== 'Default Title' && (...)}`
- Aucun impact sur la logique métier ou les attributes du panier.
- Modification isolée et à faible risque.

## [1.7.3] - 2026-02-01

### Supprimé
- **Toast de notification de changement de kit** : Suppression du toast vert "Votre surface a changé. Le kit X a été remplacé par Y".
  - Le toast était confusant et sans valeur pour l'utilisateur.
  - Le kit change toujours automatiquement selon la surface, mais sans notification.
  - Le panier est toujours recréé automatiquement si nécessaire.

### Ajouté
- **Guided Tour dans le BACKLOG** : Ajout de l'implémentation d'un guided tour (onboarding) pour les nouveaux utilisateurs dans le backlog pour une version future.
  - Tour guidé étape par étape avec `react-joyride`.
  - 7 steps expliquant le workflow complet.
  - Affichage uniquement à la première visite (localStorage).
  - Estimation : 4-6 heures (Sprint 3).

### Technique
- Suppression du bloc `toast.success()` dans `/app/sinistre/options/page.tsx` (lignes 117-131).
- Ajout de l'entrée #11 dans `/BACKLOG.md` (section UX et Interface).
- Conservation de la logique de détection de changement de kit et de recréation du panier.
- BACKLOG mis à jour en version 1.2 (17 améliorations, 54-71 heures).

## [1.7.2] - 2026-01-31

### Modifié
- **Kit matériel coché par défaut à l'étape 5 (Options)** : Le kit matériel est maintenant coché et visible par défaut dès le premier chargement.
  - Checkbox "Souhaitez-vous inclure le kit matériel ?" cochée automatiquement.
  - Liste complète des 6 composants affichée immédiatement (images, noms, boutons de suppression).
  - Cohérence parfaite avec l'étape 6 (Panier) où le kit est ajouté automatiquement.
  - Initialisation automatique des composants du kit dans `composantsKit` state.
  - Sauvegarde immédiate des options par défaut dans localStorage.

### Corrigé
- **Incohérence étape 5 ↔ étape 6** : Avant, le kit était décoché à l'étape 5 mais ajouté au panier à l'étape 6, ce qui surprenait l'utilisateur.

### Technique
- Modification de `/app/sinistre/options/page.tsx` :
  - `useState(true)` pour `optionKit` (ligne 39).
  - Default `true` si options sauvegardées non définies (ligne 143).
  - Initialisation automatique avec tous les composants du kit au premier chargement (lignes 159-165).
  - Fonction `saveOptions()` appelée immédiatement pour persister l'état par défaut.

## [1.7.1] - 2026-01-31

### Supprimé
- **Tuile "Boiseries" dans le récapitulatif** : Suppression de la section "Boiseries" de la page récapitulatif (étape 4).
  - Les boiseries continuent d'être gérées techniquement et apparaissent dans le panier.
  - Simplification de l'interface utilisateur pour éviter la surcharge visuelle.
  - Cohérence avec la suppression de la tuile "Sous-couche" (déjà effectuée en v1.6.0).

### Technique
- Suppression du bloc conditionnel `{totalBoiseries > 0 && ...}` dans `/app/sinistre/recapitulatif/page.tsx`.
- Conservation de la logique de calcul des boiseries dans `lib/calcul/index.ts`.
- Les boiseries restent affichées dans le panier et le PDF final.

## [1.7.0] - 2026-01-31

### Ajouté
- **Checkout direct Shopify** : Possibilité de commander immédiatement via le checkout Shopify avec pré-remplissage automatique des coordonnées client.
  - Bouton "Valider le panier" avec expédition sous 1 jour ouvré.
  - Pré-remplissage du checkout avec email, téléphone, nom, prénom et adresse complète.
  - Utilisation de `cartBuyerIdentityUpdate` avec `deliveryAddressPreferences` selon les best practices Shopify.
- **Draft Orders** : Possibilité de recevoir une estimation par e-mail pour commander plus tard.
  - Bouton "Recevoir mon estimation par e-mail" avec envoi automatique d'un lien de paiement.
  - Création automatique d'un Draft Order dans Shopify avec toutes les informations client.
  - Envoi d'un email invoice via l'API Shopify avec lien de paiement sécurisé.
- **API Admin Shopify** : Intégration de l'API Admin Shopify avec authentification OAuth Client Credentials Grant.
  - Génération automatique de tokens d'accès frais (valides 24h).
  - Gestion des customers (création, recherche par email).
  - Gestion des draft orders (création, envoi d'invoices).
- **Normalisation des téléphones** : Normalisation automatique des numéros de téléphone français au format E.164 pour Shopify.
  - Support des formats : `0612345678`, `06 12 34 56 78`, `+33612345678`, `33612345678`.
  - Validation avec regex et nettoyage automatique.

### Modifié
- **Panier** : Refonte complète des boutons d'action avec nouvelle mise en forme.
  - Bouton 1 : "Valider le panier" (fond vert, texte blanc) avec "⚡ Expédition 1 jour ouvré après commande".
  - Bouton 2 : "Recevoir mon estimation par e-mail" (fond blanc, bordure) avec "⏳ Je peux commander plus tard".
  - Suppression complète de la notion de téléchargement PDF.
- **Calcul du total** : Le total du panier est maintenant calculé manuellement (somme des produits) au lieu d'utiliser `cart.cost.totalAmount`.
  - Les frais de port ne sont plus inclus dans le total affiché au panier.
  - Les frais de port seront calculés uniquement au checkout Shopify.
- **Draft Orders** : Retrait de la réduction `appliedDiscount` car les prix sont déjà réduits de 15% dans les line items.
  - La ligne "Réduction sur la commande" n'apparaît plus dans l'email invoice.

### Technique
- Création de `/lib/shopify-admin.ts` : Client pour l'API Admin Shopify avec OAuth.
- Création de `/lib/shopify-customers.ts` : Gestion des customers Shopify.
- Création de `/lib/shopify-draft-orders.ts` : Gestion des draft orders et invoices.
- Création de `/lib/utils/phone.ts` : Normalisation des téléphones au format E.164.
- Création de `/app/api/sinistre/checkout/route.ts` : Route API pour gérer le checkout (2 modes : direct + draft order).
- Modification de `/lib/shopify-cart.ts` : Ajout de `updateCartBuyerIdentity()` pour pré-remplir le checkout.
- Modification de `/app/sinistre/panier/page.tsx` : Intégration des nouveaux boutons et appel à `updateCartBuyerIdentity()` avant redirection.
- Refactor de `/app/api/shopify/customer/route.ts` : Séparation client/serveur avec utilisation de `lib/shopify-customers.ts`.

### Sécurité
- ✅ Aucun secret hardcodé dans le code.
- ✅ Tous les secrets stockés dans les variables d'environnement.
- ✅ Tokens OAuth générés à la demande (valides 24h).
- ✅ Validation des données utilisateur avant envoi à Shopify.
- ✅ Gestion des erreurs avec messages génériques pour l'utilisateur.

## [1.6.0] - 2026-01-28

### Ajouté
- **Gestion des kits personnalisables** : Les kits matériel sont maintenant composés de **composants individuels** au lieu d'un bundle unique, permettant à l'utilisateur de personnaliser sa sélection.
  - Détection automatique du type de kit (petite surface ≤ 30 m² / grande surface > 30 m²).
  - Notification toast élégante lors du changement automatique de kit.
  - Badge "✓ Kit complet" affiché dans le panier si tous les composants sont présents.
  - Sous-total matériel avec prix barrés dans le panier.
  - Configuration centralisée dans `/lib/kits-config.ts`.
- **Synchronisation bidirectionnelle Étape 5 ↔ Étape 6** : Les suppressions de composants/produits dans le panier sont maintenant répercutées dans l'étape Options, et vice-versa.
  - Décochage automatique des options si tous les produits sont supprimés.
  - Source de vérité unique via `localStorage` (`colibri-sinistre-options`).
- **React Hot Toast** : Intégration de la bibliothèque `react-hot-toast` pour des notifications utilisateur professionnelles et élégantes.
- **Images Shopify** : Affichage des images des produits (composants kit et produits rénovation) dans l'étape 5 (Options).

### Modifié
- **Harmonisation de l'étape 5 (Options)** : Refonte complète de l'interface pour une cohérence visuelle et fonctionnelle.
  - Suppression de la tuile "Sous-couche" (obligatoire, affichée uniquement dans le panier).
  - Structure identique pour les tuiles "Kit matériel" et "Préparation des surfaces" (question + phrase explicative + checkbox).
  - Affichage type panier avec vignettes produits (images Shopify).
  - Possibilité de supprimer des composants/produits individuellement avec bouton `[×]`.
  - Boutons "Réinitialiser" (outline) pour restaurer les listes complètes.
  - Suppression de la tuile "Coût matériel estimé" en bas de page.
- **API Shopify** : Modification de `/api/shopify/products/variants/route.ts` pour inclure `id`, `handle`, `title` et `featuredImage` dans la réponse JSON.
- **Attributs de panier** : Les produits de rénovation stockent maintenant le `handle` (au lieu du titre) dans l'attribut `produit` pour faciliter l'identification.

### Technique
- Création de `/lib/kits-config.ts` avec configuration des kits (petite/grande surface) et fonction `determinerKit()`.
- Fonction `findVariantByFilter()` générique dans `cart-mapper.ts` pour filtrer les variants Shopify par `selectedOptions`.
- Fonction `mapKitToCartLines()` pour ajouter les composants individuels avec attributs (`type`, `kit_type`, `composant`, `composant_nom`).
- Fonction `mapRenovationToCartLines()` pour filtrer les produits de rénovation selon la sélection utilisateur.
- Modification de `handleRemoveLine()` dans `panier/page.tsx` pour synchroniser avec `localStorage` (`colibri-sinistre-options`).

## [1.5.0] - 2026-01-28

### Ajouté
- **Assureurs** : Ajout de **ALLIANZ** à la liste des assureurs partenaires dans le formulaire d'identification.
- **Interface (UI)** : Affichage du coût global au m² dans le récapitulatif du panier, calculé selon la formule Colibri (Peintures + Sous-couches / Surface × 3).
- **Interface (UI)** : Affichage des prix barrés (original vs remisé) pour chaque article, pour le total et pour le coût au m².
- **Interface (UI)** : Réorganisation complète du panier en **4 sections** (Peintures, Sous-couches, Kit, Préparation) avec compteurs de produits pour une meilleure clarté.
- **Interface (UI)** : Ajout d'une **bannière d'économies assureur** valorisant le montant total économisé grâce au partenariat.

### Modifié
- **Logique métier** : Mise à jour de la règle de détermination des sous-couches basée sur le champ meta `base` :
  - `blanc`, `BLC`, `B` → Sous-couche blanche.
  - `C` → Sous-couche grise.
- **Expérience (UX)** : La sélection de la sous-couche à l'étape 5 est désormais obligatoire et non désélectionnable.
- **Documentation** : Mise à jour complète du `README.md` et de `ARCHITECTURE.md` pour refléter les dernières règles métier et fonctionnalités.
- **Interface (UI)** : Simplification de l'étape 5 (Options) par la suppression de l'accordéon "Peintures de finition" et de la tuile "Résumé projet" pour une expérience plus fluide.

### Technique
- Optimisation de l'algorithme de calcul pour intégrer les nouvelles règles de sous-couche.
- Amélioration de l'affichage des prix dans le panier pour gérer les remises de 15% de manière plus transparente.

## [1.4.0] - 2026-01-22

### Ajouté
- **Identité Visuelle Premium** : Application complète de la charte graphique de la nouvelle landing page à l'ensemble du tunnel d'assurance.
- **Typographie** : Intégration de **Playfair Display** (Serif) pour les titres et **Inter** (Sans-serif) pour le corps de texte via Google Fonts.
- **Palette de Couleurs** : Adoption du **Vert Foncé Premium (`#1e3a34`)** et du fond **Blanc Cassé (`#f9fbfb`)**.

### Modifié
- **Interface (UI)** : Refonte des composants `Card`, `Button` et `StepIndicator` pour un aspect plus haut de gamme et épuré.
- **Header & Footer** : Mise en place d'un header "sticky" avec effet de flou (`backdrop-blur`) et d'un footer institutionnel avec logo en filigrane.
- **Accueil** : Transformation de la Hero section avec une typographie Serif imposante et un branding plus sobre ("Assurances").
- **Expérience (UX)** : Harmonisation des info-boxes et des états de sélection avec la nouvelle palette de couleurs.

### Technique
- Mise à jour de `tailwind.config.ts` avec les nouvelles variables de thème.
- Injection des polices Google Fonts dans `app/layout.tsx` avec support des variables CSS.
- Optimisation des transitions et des ombres portées sur l'ensemble des composants UI.

## [1.3.1] - 2026-01-21

### Corrigé
- **Intégration Shopify** : Simplification de l'API route `/api/shopify/products/variants` pour utiliser `lib/shopify.ts` (GraphQL Storefront API) au lieu de `execSync` avec le MCP CLI.
- **Performance** : Amélioration de la rapidité et de la fiabilité des appels API Shopify.
- **Cache** : Intégration du cache Next.js (1 heure) pour réduire la latence et les appels API.

### Technique
- Remplacement de `execSync` par `getProduct()` de `lib/shopify.ts` dans l'API route.
- Suppression du parsing de texte + JSON pour un mapping TypeScript propre.
- Meilleure gestion d'erreur avec retour 404 si produit introuvable.

## [1.2.0] - 2026-01-21

### Ajouté
- **Identité Visuelle** : Intégration du logo officiel Colibri sur l'ensemble de l'application.
- **Expérience Utilisateur (UX)** : Refonte de l'étape de sélection des pièces avec des visuels professionnels (images Shopify) à la place des émojis.
- **Parcours Client** : Introduction de deux sorties claires dans le panier : "Commander sous 72h" (Urgence) ou "Sauvegarder l'estimation PDF" (Attente d'indemnisation).
- **Interface (UI)** : Ajout d'effets de survol (zoom, checkmark) sur les cartes de sélection des pièces.
- **Optimisation** : Transformation de la section Peintures en accordéon rétractable dans l'étape Options pour alléger la lecture.

### Modifié
- **Branding** : Remplacement de la mention "Partenaire Covea" par "**Partenaire de votre assureur**" pour une meilleure neutralité.
- **Header** : Épure du header avec suppression du texte "Colibri" pour mettre en avant le logo et la mention partenaire.
- **Accueil** : Simplification du titre en "Assurances" pour éviter les répétitions avec le logo.
- **Nettoyage** : Suppression des liens externes vers la boutique dans l'écran de confirmation pour maximiser la rétention.

### Technique
- Optimisation du chargement des images avec `loading="eager"` et `referrerPolicy="no-referrer"`.
- Mise en place d'un système de fallback visuel pour les images de pièces en cas d'erreur réseau.
- Amélioration de la hiérarchie visuelle des CTA (Call to Action) avec distinction primaire/secondaire.

## [1.1.0] - 2026-01-21

### Ajouté
- **Fonctionnalité multi-murs** : possibilité d'ajouter jusqu'à 4 murs avec des couleurs distinctes par pièce.
- **Migration automatique** des données localStorage de l'ancien format vers le nouveau format.
- **Affichage détaillé** de chaque mur dans le récapitulatif et le PDF.
- **Agrégation automatique** des surfaces par couleur dans l'algorithme de calcul.

### Modifié
- Interface `Piece` : remplacement de `surfaceMurs` et `couleurMurs` par un tableau `murs: Mur[]`.
- Page de saisie des surfaces (`app/sinistre/surfaces/page.tsx`) : refonte complète pour gérer les murs multiples.
- Algorithme de calcul (`lib/calcul/index.ts`) : adaptation pour agréger les surfaces par couleur.
- Page récapitulatif : affichage de tous les murs individuellement avec leur numéro, surface et couleur.
- Génération PDF : affichage de tous les murs de chaque pièce.

### Technique
- Ajout de l'interface `Mur` dans `lib/types.ts`.
- Fonction de migration `migratePieceToNewFormat` dans `lib/store/sinistreStore.ts`.
- Héritage automatique de la couleur du mur précédent lors de l'ajout d'un nouveau mur.
- Validation individuelle pour chaque mur (surface + couleur).

## [1.0.0] - 2026-01-21

### Ajouté
- MVP complet de l'application de déclaration de sinistre Colibri x Covea.
- Formulaire d'identification de l'assuré en 7 étapes.
- Sélection des pièces à peindre avec types prédéfinis.
- Saisie des surfaces (murs, plafond, boiseries) avec sélection de couleurs.
- Intégration Shopify API pour récupérer les produits et variants en temps réel.
- Algorithme de calcul v2.0 avec formule optimisée.
- Optimisation dynamique des contenants (1L, 3L, 12L).
- Sélection automatique des sous-couches.
- Kits matériels et produits de rénovation.
- Génération de PDF récapitulatif.
- Persistance des données dans localStorage.
