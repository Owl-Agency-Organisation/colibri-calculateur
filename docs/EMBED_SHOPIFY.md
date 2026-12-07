# Intégration Shopify — script hébergé `/embed/colibri.js`

Aucune logique n'est écrite dans le thème Shopify. Toute la logique des pages
Shopify vit dans un script servi par l'app :

```
https://calculateur.colibripeinture.com/embed/colibri.js
```

- Source versionnée : `embed/colibri.js` (sans dépendance, logique pure testée
  par `embed/colibri.test.ts`), servie par `app/embed/colibri.js/route.ts`.
- Cache court (`max-age=300`) : un correctif déployé est pris par les
  navigateurs en 5 minutes au plus.
- Configuration injectée au moment de servir :
  - **origine de l'app = origine du script** : le script servi par un preview
    Vercel pilote ce preview ;
  - **token Wizart** = `NEXT_PUBLIC_WIZART_TOKEN` (variable Vercel, lue au build :
    un ajout ou un changement exige un redéploiement). Absent : pas de
    simulateur (aucune entrée dans l'app, pas de bouton sur les fiches teintes et papier peint,
    message « momentanément indisponible » sur la page Simulateur) ;
  - **ID GA4** = `NEXT_PUBLIC_GA4_ID` (même règle). Absent : aucun événement GA4
    (section 4).
- Chaque page appelle le script en deux lignes : un élément hôte + la balise
  `<script>` avec l'attribut `data-colibri` qui fixe le mode.
- Le simulateur Wizart (Deployment Kit) n'est chargé que sur la page Simulateur
  et à l'ouverture de la surimpression depuis le configurateur.
- Tout le rendu du script (page Simulateur, surimpression et barre, bouton des
  fiches produit) est isolé dans un **Shadow DOM** : les styles du thème ne
  l'atteignent pas ; seule la police est héritée du site.

### Simulateur : Wizart visualise, Colibri retient les teintes

La surimpression (plein écran, au-dessus du site) contient deux parties,
dans cet ordre sur ordinateur comme sur mobile :

- en haut, la **barre Colibri**, toujours visible, aux couleurs du site (fond
  `#F5F5F5`, séparation `#e3e2dc` **en bas** de la barre, texte `#13302a`,
  marge de sécurité de l'encoche `env(safe-area-inset-top)` en haut) : le
  logo du site sans fond (640 px et plus, masqué en dessous), le bouton de
  retour (« ← Retour à la boutique » sur la page Simulateur, « ← Retour au
  calculateur » depuis la popup couleur) et « Utiliser mon choix → » /
  « Utiliser mes choix (n) → » (désactivé tant que rien n'est appliqué).
  Rien d'autre : ni libellé « Vos essais », ni pastilles, ni message de barre
  vide. Lecteurs d'écran : la barre s'annonce « Barre Colibri : retour et
  choix », le nombre d'essais « Aucun essai retenu », « 1 essai retenu »,
  « n essais retenus » ; la surimpression s'annonce « Simulateur Colibri » ;
- dessous, la zone Wizart, qui occupe tout le reste (DepKit v1.1.3 en
  `FILL_PARENT`, `locale: 'fr'`, `showBackToWebsiteButton: true`, ouverture
  sur sa galerie depuis la page Simulateur, dans l'intérieur du type de pièce
  (`openInRoom`) depuis la popup couleur, sur une teinte avec
  `openWithProduct`). L'écran d'attente (chargement du DepKit), dans cette
  zone, porte le même bouton de retour.

**Barre en haut, sans pastilles** : décision du 07/12/2026, suite aux retours
de Colibri du 23/11 sur la surimpression. Auparavant, la barre était en bas
(séparation en haut, encoche du bas) et listait les essais (« Vos essais »,
pastilles blanches avec rond de couleur ou vignette de papier peint). Les
essais restent retenus exactement comme avant ; seul leur nombre est visible,
dans le libellé du bouton « Utiliser… ».

**Sous 640 px**, les deux boutons restent côte à côte et se partagent la
largeur selon la longueur de leurs libellés (marge de la barre 12 px, écart
8 px, marge intérieure horizontale des boutons 4 px au lieu de 16 et 20 px,
hauteur minimale 44 px). Sous 400 px, leur texte passe de 14 et 15 px à
13 px : c'est la seule façon de tenir sur une ligne à 360 px avec Inter.
Vérifié dans Chromium le 07/12 (Inter, FreeSans, Carlito) : une ligne par
bouton à 360, 375, 390 et 412 px, page Simulateur et popup couleur, jusqu'à
« Utiliser mes choix (50) → » ; à 320 px, deux lignes (toléré). Avec une
police très large (DejaVu Sans), les deux boutons passent sur deux lignes
avec 12 essais ou plus à 360, 375 et 412 px.

Chaque teinte appliquée sur un mur (`PRODUCT_APPLY`, handle = `article_sku`, à
défaut `article_custom_sku`) est retenue dans l'ordre d'application ; une
teinte réappliquée passe en dernier, la dernière est donc toujours la plus
récente. Nettoyer une surface ne retire rien ; la liste repart de zéro à chaque
ouverture. La sortie passe par la barre ou par le **bouton retour de
Wizart** : `showBackToWebsiteButton: true` l'affiche en haut de Wizart à toutes
les étapes (galerie, téléversement, scène), demande de Colibri du 23/10 ; il
émet `BACK_BUTTON_CLICK`, qui ferme la surimpression comme le bouton de retour
de la barre. Le panier Wizart (`OPEN_IN_STORE`) n'est plus écouté.
`integrationSettings.uploadPhoto` n'est jamais passé : le téléversement de
photo reste ouvert à tous (valeur par défaut du DepKit).

Type des références (`type_produit` des événements GA4, section 4) :
`GET /api/embed/teintes?handles=r1,r2` →
`[{ handle, nom, hex, type, image, lien }]` (CORS limité à
`https://www.colibripeinture.com` et à l'origine de l'app ; cache 5 min ;
jamais de prix). Chaque référence est d'abord cherchée comme handle de teinte,
puis comme SKU de variante papier peint, dans le catalogue des papiers peints
gardé en cache côté serveur (voir ci-dessous) :

| Référence | `type` | `nom` | `hex` | `image` | `lien` |
|---|---|---|---|---|---|
| Teinte (`deguesde-peinture-…`) | `peinture` | nom court (« Deguesde ») | metafield `custom.code_hexadecimal` | `null` | `null` |
| Papier peint (`pp-montg-terracotta-le`) | `papier-peint` | « {Motif} {Coloris} » (« Montgolfières Terracotta », « Rayures bleues ») | `null` | image de la variante | fiche `…/products/{handle}?variant={id}` |
| Inconnue | — absente de la réponse | | | | |

Depuis le 07/12, le script ne lit plus que `type` (`papier-peint`, sinon
`peinture`) : `nom`, `hex`, `image` et `lien` servaient aux pastilles, qui ne
sont plus affichées. La route est inchangée. L'appel reste fait à chaque
application, en un lot pour les références pas encore connues ; il ne bloque
jamais la sortie. Un échec (réseau, erreur serveur) n'est pas mémorisé : le
type est redemandé à l'application suivante. Admin API indisponible : les
teintes sont renvoyées sans les papiers peints (réponse non mise en cache).

### Papiers peints dans le simulateur

Décision du 21/10/2026 : les papiers peints Colibri sont dans le catalogue
Wizart (même surface « murs » que la peinture). **Référence Wizart d'un
papier peint = SKU de sa variante « Lé »** (`unique_sku_id`, donc
`article_sku` dans `PRODUCT_APPLY`), par exemple `pp-montg-terracotta-le` :
unique, stable, et elle respecte le motif des handles. Le handle produit seul
ne dirait pas le coloris. Le script ne distingue jamais une teinte d'un papier
peint : l'app le fait côté serveur (Admin API, la Storefront API ne cherchant
pas par SKU). Le contrat de messages `colibri:simulateur:*` est inchangé : les
SKU passent dans `teintes` tels quels.

Les routes concernées (`/api/embed/teintes`, `/api/shopify/papier-peint/{sku}`)
sont publiques, et les identifiants Admin servent aussi à l'estimation : aucune
requête Admin n'est faite par référence reçue. Le serveur lit le catalogue des
papiers peints en une requête (`products(query: "product_type:'Papier peint'")`
avec leurs variantes) et garde la table SKU → papier peint 10 minutes en
mémoire ; une référence inconnue ne coûte aucun appel. Un échec n'est jamais
mis en cache (relu à la demande suivante).

Un papier peint **ne se calcule pas** : l'app l'affiche avec « Voir la fiche »
(écran d'arrivée, popup couleur, récapitulatif) et le client le commande
depuis sa fiche, ouverte dans un **nouvel onglet** : quitter la page ferait
perdre la saisie en cours (page Surfaces). À l'arrivée, le mur créé reçoit la dernière **peinture**
appliquée ; avec des papiers peints seuls, le mur reste sans couleur.

### Intérieur d'exemple selon le type de pièce

Depuis la **popup couleur** du calculateur, le type de pièce est connu
(`piece` du message `colibri:simulateur:ouvrir` envoyé par l'app) : Wizart
s'ouvre directement dans un intérieur d'exemple de ce type
(`sceneData.openInRoom`, transmis à Wizart en `room_uuid`), combiné avec
`openWithProduct` quand une teinte est demandée. Le client garde « Changer
l'intérieur » (en haut à gauche dans Wizart) pour revenir à la galerie et à
« Télécharger votre photo ». La galerie Wizart ne se filtre pas par type de
pièce : aucun réglage du DepKit ne le permet.

Depuis la **page Simulateur**, Wizart s'ouvre toujours sur sa galerie, sans
`openInRoom` (décision du 26/10, voir la section 2).

Correspondance (table `INTERIEURS_WIZART` de `embed/colibri.js`, relevée le
16/10/2026 sur le compte Colibri) :

| Type Colibri | Intérieur Wizart | `room_uuid` |
|---|---|---|
| `piece-de-vie` | Wizart_012, salon, 3 murs | `0ccc39c1-6379-4070-934d-f7459ce15247` |
| `chambre` | Wizart_017, chambre adulte, 2 murs | `1103ea18-8a07-4f59-a1d3-86d08b406755` |
| `cuisine` | Wizart_018, cuisine avec mur dégagé | `fe9bfc03-6fe5-403d-a6a1-5feb5c71c10c` |
| `salle-de-bain` | Wizart GO-6041 2, salle de bain avec WC | `00bb8d0e-5dcc-4893-93bc-d4b1b79ae60f` |
| `toilettes` | le même (seul intérieur avec WC) | `00bb8d0e-5dcc-4893-93bc-d4b1b79ae60f` |
| `entree` | aucun intérieur adapté | — (galerie) |
| `couloir` | aucun intérieur adapté | — (galerie) |

**Retrouver les UUID** : ouvrir le simulateur, laisser la galerie s'afficher,
puis dans l'onglet Réseau des outils du navigateur, lire la réponse de
`rni.wizart.ai/api/rooms` : chaque intérieur y figure avec son `uuid` et son
type (`room_type_title`). Mettre à jour la table et son test
(`embed/colibri.test.ts`).

**UUID inconnu** (intérieur supprimé ou renommé côté Wizart) : sans risque,
Wizart s'ouvre sur la galerie, comme pour l'entrée et le couloir, sans erreur
visible. Le labo `/labo/pont` affiche l'intérieur demandé par le script
(« Intérieur : chambre (1103ea18…) » ou « Galerie »).

Contrat de messages entre la page et l'iframe : `lib/embed-messages.ts`.

---

## 1. Bloc configurateur — page `/pages/configurateur`

Bloc **HTML personnalisé** (remplace intégralement le code actuel) :

```html
<div id="colibri-configurator"></div>
<script src="https://calculateur.colibripeinture.com/embed/colibri.js" data-colibri="configurateur"></script>
```

Ce que fait le script :

- reprend à l'identique le comportement actuel : création de l'iframe, hauteur
  de secours 900 px, `colibri:resize`, `colibri:scrollTop` (retour en haut
  instantané), `colibri:redirect`, contrôle d'origine des messages ;
- entrée depuis le simulateur : si l'URL porte `?piece=…&teintes=…` (retour de
  la page Simulateur), ou les paramètres Wizart `vendorCode[]` (redirection du
  PIM) avec la pièce mémorisée dans la session, l'iframe ouvre l'écran
  « Votre sélection du simulateur » ; les paramètres sont ensuite retirés de
  l'URL de la page. Un seul mur est créé, avec la dernière teinte appliquée
  (la plus récente) ; toutes les teintes rejoignent « Vos teintes essayées »
  (12 au plus, la plus récente en tête). Wizart n'expose pas l'état de la
  scène (nombre de murs, teinte de chaque mur) : seul l'ordre d'application
  est connu ;
- annonce `colibri:parent:pret` à l'app à chaque chargement de l'iframe (avec
  la capacité `simulateur` seulement si le token Wizart est configuré) ;
- à la demande de l'app (popup couleur d'un mur), ouvre le simulateur en
  surimpression plein écran au-dessus de la page, sur la teinte demandée le cas
  échéant. « Utiliser… » renvoie à l'app les teintes appliquées
  (`colibri:simulateur:selection`, ordre d'application) : la dernière est
  posée sur le mur de la popup, toutes rejoignent « Vos teintes essayées ».
  « ← Retour au calculateur » (ou le bouton retour de Wizart) envoie
  `colibri:simulateur:ferme`. La saisie en cours dans l'app n'est jamais
  perdue. Wizart s'ouvre directement dans la pièce d'exemple du type de
  pièce (ou sa galerie pour l'entrée et le couloir).

## 2. Bloc simulateur — page `/pages/simulateur`

Créer une page Shopify `simulateur` (gabarit page standard) avec un bloc
**HTML personnalisé** :

```html
<div id="colibri-simulateur" data-visuel="https://cdn.shopify.com/s/files/…/visuel-simulateur.jpg"></div>
<script src="https://calculateur.colibripeinture.com/embed/colibri.js" data-colibri="simulateur"></script>
```

- `data-visuel` (facultatif) : URL de l'image de l'en-tête (à déposer dans
  Shopify, Contenu → Fichiers). Sans attribut, l'en-tête tient sur une colonne.

Ce que fait le script : en-tête (surtitre « Simulateur Colibri », « Essayez
nos teintes et nos papiers peints chez vous, avant d'acheter »), « Quelle
pièce voulez-vous transformer ? » (7 cartes, mêmes images et libellés que
l'étape « Pièce » du configurateur), trois étapes, conseil photo ;
`?teinte={handle}` ouvre le simulateur sur ce produit.

Le clic sur une pièce ouvre directement le simulateur **sur la galerie de
Wizart**, sans `openInRoom`, pour toutes les pièces : « Télécharger votre
photo » y vient en premier, les pièces d'exemple à côté. C'est l'accès direct
au téléversement demandé par Colibri le 23/10 ; une étape intermédiaire
« Sur ma photo » / « Dans une pièce d'exemple », un temps prévue, a été
abandonnée le 26/10 : elle ajoutait un clic sans rien apporter. La pièce
cliquée reste transmise au calculateur et `?teinte=` reste appliqué.
« Utiliser… » : navigation vers
`/pages/configurateur?piece={type}&teintes={h1},{h2}` (ordre d'application ;
la dernière est posée sur le Mur 1, toutes rejoignent « Vos teintes
essayées »). « ← Retour à la boutique » (ou le bouton retour de Wizart) :
fermeture de la surimpression, retour à la grille, focus sur la pièce
cliquée.

- `data-configurateur` (facultatif, **pages de test uniquement**, sur la
  balise `<script>`) : chemin du configurateur vers lequel sortir, à la place
  de `/pages/configurateur`. Valeur attendue : un chemin absolu du site
  commençant par `/` (ex. `/pages/test-configurateur`). Toute autre valeur
  (URL complète, chemin relatif, vide…) est ignorée avec un avertissement en
  console, et le chemin par défaut s'applique. Seul le mode `simulateur` le
  lit. Ne jamais le mettre sur la vraie page `/pages/simulateur`.

## 3. Blocs fiches produit — gabarit produit

### Fiche teinte

Bloc **Liquid personnalisé** dans le gabarit produit, affiché seulement pour les
teintes (produits portant le metafield `custom.code_hexadecimal`) :

```liquid
{% if product.metafields.custom.code_hexadecimal != blank %}
  <div id="colibri-bouton-teinte" data-teinte="{{ product.handle | escape }}"></div>
  <script src="https://calculateur.colibripeinture.com/embed/colibri.js" data-colibri="bouton"></script>
{% endif %}
```

Ce que fait le script : bouton « Voir dans ma pièce » vers
`/pages/simulateur?teinte={handle}`. Sans token Wizart, rien n'est affiché.

### Fiche papier peint

Bloc **Liquid personnalisé** dans le même gabarit, affiché seulement pour les
papiers peints. `data-teinte` = SKU de la première variante « Lé » ;
`data-variantes` = table `{ "{id variante}": "{sku}" }` des seules variantes
« Lé » (les échantillons A4 ne sont pas dans Wizart) :

```liquid
{% if product.type == 'Papier peint' %}
  {%- liquid
    assign premier_le = ''
    assign entrees = ''
    for variante in product.variants
      if variante.title contains 'Lé :' and variante.sku != blank
        if premier_le == ''
          assign premier_le = variante.sku
        else
          assign entrees = entrees | append: ','
        endif
        assign cle = variante.id | append: '' | json
        assign valeur = variante.sku | json
        assign entrees = entrees | append: cle | append: ':' | append: valeur
      endif
    endfor
    assign variantes = '{' | append: entrees | append: '}'
  -%}
  {%- if premier_le != '' -%}
    <div id="colibri-bouton-teinte" data-teinte="{{ premier_le | escape }}" data-variantes="{{ variantes | escape }}"></div>
    <script src="https://calculateur.colibripeinture.com/embed/colibri.js" data-colibri="bouton"></script>
  {%- endif -%}
{% endif %}
```

Ce que fait le script : au clic sur « Voir dans ma pièce », si l'URL de la
fiche porte `?variant={id}` (coloris choisi) et que `data-variantes` connaît
cette variante, le bouton ouvre `/pages/simulateur?teinte={sku}` avec son SKU ;
sinon il envoie `data-teinte`. L'URL est relue au clic : le thème change
`?variant=` sans recharger la page. Le SKU est transmis tel quel à Wizart
(`openWithProduct`). `data-variantes` est facultatif : absent, rien ne change
(fiches teintes) ; JSON illisible : ignoré avec un avertissement en console ;
entrées invalides (id non numérique, SKU hors motif) écartées.

## 4. Statistiques GA4 — parcours simulateur et calculateur

Décision du 21/10 : des événements GA4 simples, sans outil supplémentaire.
**Tous les événements partent de la page Shopify**, envoyés par le script
hébergé avec le `gtag` que la boutique charge déjà (propriété
`G-GXWQE6WJRV`) :

- événements du simulateur : émis par le script lui-même ;
- événements du calculateur : l'app les envoie à la page par le message
  `colibri:mesure` (contrat : `lib/embed-messages.ts`), le script les relaie.

Pourquoi la page et pas l'iframe : elle porte le consentement Axeptio et
l'identifiant GA4 du visiteur. Un `gtag` dans l'iframe demanderait une seconde
configuration GA4 et une seconde gestion du consentement, avec un risque de
compter deux fois. L'achat (`purchase`) reste envoyé par l'intégration Google
de Shopify.

**Envoi** : `gtag('event', nom, { …paramètres, send_to: <ID GA4> })`, seulement
si `window.gtag` est une fonction et si l'ID GA4 est configuré. Sinon, rien :
le script ne charge pas `gtag.js`, n'écrit pas dans le `dataLayer` et n'a
aucune solution de repli. **Consentement** : le script n'appelle jamais
`gtag('consent', …)` et n'attend pas Axeptio ; le Consent Mode de la boutique
(`analytics_storage` refusé par défaut) met les événements en attente et
applique lui-même le choix du client.

**ID GA4** : `NEXT_PUBLIC_GA4_ID` (variable Vercel, publique, lue au build :
un ajout ou un changement exige un redéploiement), injecté dans la
configuration du script par la route, comme le token Wizart. Vide ou invalide
(autre chose que `G-…`) : aucun événement. À renseigner en **Production** et
en **Preview** (`G-GXWQE6WJRV`). L'ID vient uniquement de cette configuration,
labo `/labo/pont` compris.

**Aucune donnée personnelle** : jamais d'e-mail, de nom, d'adresse, de texte
libre, de photo ni d'URL de photo. Seulement des valeurs d'une liste fermée,
des références produit (handle de teinte, SKU de papier peint) et des nombres.

### Paramètres communs (ajoutés à chaque événement)

| Paramètre | Valeur |
|---|---|
| `parcours_simulateur` | `oui` si le simulateur a déjà été ouvert pendant la session de navigation (onglet), sinon `non`. Passe à `oui` dès `simulateur_ouvert` |
| `traffic_type` | `internal` seulement sur les pages dont le chemin commence par `/pages/test-` (paramètre lu par le filtre de trafic interne de GA4) ; absent sinon |
| `debug_mode` | `true` quand l'URL de la page contient `colibri_debug=1`, mémorisé pour la session (`colibri_debug=0` l'arrête) ; absent sinon (GA4 passe en debug dès que le paramètre existe, même à `false`). Chaque événement est alors aussi écrit dans la console (`console.info`, « [Colibri] GA4 ») |
| `send_to` | l'ID GA4 configuré |

### Événements du simulateur (script, page Shopify)

`origine` : `page_simulateur` (page Simulateur), `calculateur` (popup couleur
du configurateur) ou `fiche_produit` (page Simulateur ouverte par le bouton
« Voir dans ma pièce » d'une fiche, reconnue à son `?teinte=` : le bouton
lui-même n'envoie rien).

| Événement | Quand | Paramètres |
|---|---|---|
| `simulateur_piece_choisie` | Clic sur une pièce de la page Simulateur | `piece` |
| `simulateur_ouvert` | La surimpression s'ouvre | `origine`, `piece` (type de pièce interne, `chambre`…) |
| `simulateur_photo_importee` | DepKit `CUSTOM_INTERIOR_UPLOAD` (`photo_uploaded`) | `origine` |
| `simulateur_piece_exemple` | DepKit `PREDEFINED_INTERIOR_SELECT` (`predefined_interior_selected`) | `origine` |
| `simulateur_produit_applique` | DepKit `PRODUCT_APPLY`, à chaque application (une teinte réappliquée compte à nouveau) | `origine`, `type_produit` (`peinture` / `papier_peint`), `produit` (handle ou SKU), `rang_essai` |
| `simulateur_choix_utilise` | « Utiliser mon choix → » / « Utiliser mes choix (n) → » | `origine`, `nb_essais` |
| `simulateur_ferme` | Fermeture sans utiliser de choix | `origine`, `sortie`, `nb_essais` |

- `type_produit` vient de `/api/embed/teintes` (appel gardé pour cela seul
  depuis que la barre n'affiche plus de pastilles, 07/12) : le script attend
  sa réponse, 4 s au plus ; référence
  inconnue de la boutique ou API muette : envoyé sans `type_produit`. Les
  événements partent toujours dans l'ordre des actions.
- `rang_essai` : place de la référence dans la liste des essais retenus par
  la barre au moment de l'application (une teinte réappliquée passe en
  dernier) ; de 1 à 50, le maximum de la barre (l'app n'en garde que 12).
  Inchangé depuis que la barre n'affiche plus cette liste (07/12).
- `sortie` : `barre` (« ← Retour à la boutique » / « ← Retour au
  calculateur »), `wizart` (bouton retour de Wizart, `BACK_BUTTON_CLICK`) ou
  `chargement` (bouton de l'écran de chargement, ou simulateur impossible à
  charger).
- Les clés du DepKit sont celles de `WizartDeploymentKit.VISUALIZER_EVENTS`
  (v1.1.3, relevées dans le code du kit le 27/10/2026). Écouter
  `CUSTOM_INTERIOR_UPLOAD` et `PREDEFINED_INTERIOR_SELECT` ne change rien au
  simulateur.

### Événements du calculateur (app → `colibri:mesure` → script)

Envoyés par `mesurer()` (`lib/mesure.ts`) seulement quand l'app est embarquée,
vers l'origine parente (`getParentOrigin()`, jamais `*`), aux mêmes endroits
que les événements Vercel Analytics, qui restent en place. Le script n'accepte
que l'origine de l'iframe et une liste blanche (`MESURES_CALCULATEUR` dans
`embed/colibri.js` = `SCHEMA_MESURES` dans `lib/embed-messages.ts`, vérifié par
test) : nom inconnu → message ignoré ; clé inconnue, chaîne de plus de 100
caractères ou nombre non fini → paramètre ignoré, sans erreur.

| Événement | Point de l'app | Paramètres |
|---|---|---|
| `configurateur_demarre` | « Démarrer un nouveau projet » (`calcul_demarre`), ou suite choisie sur « Votre sélection du simulateur » | `arrivee` (`directe` / `simulateur`) |
| `configurateur_selection_simulateur` | Affichage de l'écran « Votre sélection du simulateur » | `nb_teintes` (références reconnues : teintes et papiers peints) |
| `configurateur_piece_validee` | `piece_validee` | `type_piece` |
| `configurateur_surfaces_saisies` | `surfaces_saisies` | `nombre_murs` |
| `configurateur_options_validees` | `options_validees` | `kit`, `renovation` (`oui` / `non`) |
| `configurateur_panier_atteint` | `panier_atteint` | — |
| `configurateur_sortie` | `sortie_choisie` | `sortie` (`checkout` / `permalink` / `estimation`) |

L'ouverture du simulateur depuis la popup couleur est comptée par
`simulateur_ouvert` (`origine: calculateur`) : pas d'événement de plus.

### Vérifier

- **Labo** `/labo/pont` d'un preview : `gtag` y est remplacé par une fonction de
  test et le « Journal des événements GA4 » affiche chaque événement (nom et
  paramètres), dans l'ordre, sans GA4 réel. Parcours type : popup couleur →
  teinte puis papier peint → « Utiliser… » → rouvrir → « ← Retour au
  calculateur ». Boutons du faux simulateur pour la photo et la pièce
  d'exemple.
- **Boutique** : page de test `/pages/test-…` avec le script du preview et
  `?colibri_debug=1` : événements dans la console et dans DebugView de GA4,
  marqués `traffic_type: internal`.

---

## Tester avant la bascule

1. Créer une page Shopify **masquée** (ex. `/pages/test-configurateur`, non
   publiée dans la navigation) contenant le bloc configurateur ci-dessus.
2. Vérifier : hauteur de l'iframe (aucun scroll interne), retour en haut à
   chaque changement d'étape, « Régler ma commande » (checkout pré-rempli) et
   « Continuer mes achats » (panier boutique).
3. Tant que le token Wizart n'est pas configuré en Production, aucune entrée
   vers le simulateur ne s'affiche : le parcours est strictement celui
   d'aujourd'hui.

Le pont complet (avec un faux simulateur) se teste sur la page `/labo/pont` de
chaque preview Vercel (404 en production).

### Pages de test avec le vrai simulateur

Les pages de test chargent le script d'un **preview Vercel** : leur iframe est
l'app de ce preview, alors que la vraie page `/pages/configurateur` charge
l'app de production (deux stockages de projet différents). Pour qu'un parcours
qui passe par la page Simulateur de test reste sur l'app du preview, la page
`/pages/test-simulateur` sort vers `/pages/test-configurateur` grâce à
`data-configurateur`.

Bloc **HTML personnalisé** de `/pages/test-simulateur` (remplacer l'adresse
du preview par celle du preview testé) :

```html
<div id="colibri-simulateur"></div>
<script src="https://ADRESSE-DU-PREVIEW.vercel.app/embed/colibri.js" data-colibri="simulateur" data-configurateur="/pages/test-configurateur"></script>
```

Bloc de `/pages/test-configurateur` : le bloc configurateur (section 1) avec
la même adresse de preview.

## Bascule

Remplacer le contenu du bloc HTML personnalisé de `/pages/configurateur` par le
bloc configurateur (section 1). Effet immédiat, aucun déploiement de l'app.

## Retour arrière

Recoller dans le bloc HTML personnalisé de `/pages/configurateur` le code
d'origine ci-dessous (relevé le 15/10). L'app continue de fonctionner avec
l'ancienne page : sans annonce `colibri:parent:pret`, elle n'affiche aucune
entrée vers le simulateur.

```html
<div id="colibri-configurator"></div>
<script>
(function () {
  // Sous-domaine technique qui sert l'app — NE PAS RENOMMER tant que le lot
  // « calculateur → configurateur » du backlog n'est pas traité (DNS compris).
  var APP_ORIGIN = 'https://calculateur.colibripeinture.com';

  var host = document.getElementById('colibri-configurator');
  var iframe = document.createElement('iframe');

  iframe.src = APP_ORIGIN;
  iframe.title = 'Configurateur de peinture Colibri';
  iframe.style.width = '100%';
  iframe.style.border = 'none';
  iframe.style.display = 'block';
  // Hauteur de secours tant que l'app n'a pas envoyé sa vraie hauteur
  iframe.style.minHeight = '900px';

  window.addEventListener('message', function (event) {
    // Sécurité : on n'accepte que les messages venant de notre app
    if (event.origin !== APP_ORIGIN) return;
    var data = event.data || {};

    // L'app annonce sa hauteur → l'iframe s'ajuste (pas de scroll interne)
    if (data.type === 'colibri:resize' && typeof data.height === 'number') {
      iframe.style.height = data.height + 'px';
      iframe.style.minHeight = '0px';
    }

    // Changement d'étape → remonter tout en haut de la page.
    // Pas de scroll partiel avec offset : le header auto-masquant du thème
    // se repositionnait de façon erratique sur un scroll programmatique en
    // cours de page. À scrollY = 0, il est dans son état naturel, docké —
    // aucun calcul d'animation possible. Scroll instantané pour la même
    // raison. (À revoir si du contenu est un jour ajouté au-dessus de
    // l'iframe : l'utilisateur le reverrait à chaque étape.)
    if (data.type === 'colibri:scrollTop') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }

    // Sortie de tunnel (checkout, panier boutique) relayée par l'app
    if (data.type === 'colibri:redirect' && typeof data.url === 'string') {
      window.location.href = data.url;
    }
  });

  host.appendChild(iframe);
})();
</script>
```

Pour la page Simulateur et les fiches teintes et papier peint : supprimer les blocs (ou
dépublier la page). Retirer `NEXT_PUBLIC_WIZART_TOKEN` de Vercel puis
redéployer suffit aussi à masquer toutes les entrées vers le simulateur.

## Après la signature Wizart

1. Ajouter `NEXT_PUBLIC_WIZART_TOKEN` dans Vercel (environnement Production),
   puis redéployer.
2. Créer la page `/pages/simulateur` (section 2) et les blocs fiche teinte
   et fiche papier peint (section 3).
3. Côté Wizart : la référence produit des teintes est le handle Shopify,
   celle des papiers peints le SKU de la variante « Lé »
   (`pnpm wizart:export-papiers-peints`, voir `scripts/wizart/README.md`).
   Catalogue complet des teintes (toutes les familles de la popup couleur) :
   `pnpm wizart:export-peintures --complet` (décision du 07/12).
   **Désactiver le panier Wizart dans le PIM** : Configuration → Web →
   « Shopping cart » désactivé. La sortie se fait uniquement par la barre
   Colibri ; sans cette désactivation, les boutons « Acheter » et le panier
   Wizart restent visibles dans le simulateur. (Tant qu'il est actif, une
   redirection PIM vers `/pages/configurateur` avec `vendorCode[]` reste prise
   en charge par le script.)
4. Tester avec le vrai simulateur : popup d'un mur (une teinte, plusieurs
   teintes, réapplication, fermeture), page Simulateur (ordinateur et mobile),
   bouton d'une fiche teinte. Papiers peints (une fois les 12 références
   importées dans le PIM) : compteur du bouton « Utiliser… », arrivée avec teintes et
   papier peint, popup d'un mur avec un papier peint seul, bouton d'une fiche
   papier peint sur un coloris choisi (`?variant=`).
