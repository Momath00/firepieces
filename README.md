# FirePieces — Boutique en ligne de pièces pour systèmes d'extinction de cuisine

Boutique bilingue **français / anglais** de pièces de rechange (buses Kidde/Ansul/Amerex, joints,
liens fusibles, filtres et moteurs Perfect Fry…) avec un **tableau de bord d'administration**.

| Couche | Technologie |
|---|---|
| Backend / API | Django 6 · Django REST Framework · JWT (SimpleJWT) · PostgreSQL 17 |
| Frontend | Next.js 16 (App Router) · React 19 · Tailwind CSS v4 · Zustand |
| Infra | Docker Compose (dev + prod) |

## Démarrage rapide

```bash
cp .env.example .env        # ajuster les mots de passe / la clé secrète
docker compose up --build
```

| URL | |
|---|---|
| http://localhost:3000 | Boutique (redirige vers `/fr` ou `/en` selon le navigateur) |
| http://localhost:3000/fr/admin | Tableau de bord (identifiants `.env` : `admin` / `admin12345`) |
| http://localhost:8000/api/ | API REST |
| http://localhost:8000/django-admin/ | Admin Django natif (secours) |
| http://localhost:8025 | Mailpit : boîte de réception de dev (codes de vérification) |

Au premier démarrage, `SEED_DEMO_DATA=1` crée le super-utilisateur, un catalogue de 18 pièces
(FR + EN) et ~50 commandes fictives pour alimenter les graphiques. Mettre `SEED_DEMO_DATA=0` en production.

## Structure

```
.
├── docker-compose.yml          # dev : hot reload front + back
├── docker-compose.prod.yml     # prod : gunicorn + Next standalone
├── backend/
│   ├── config/                 # settings (pilotés par variables d'env), urls, pagination
│   └── apps/
│       ├── catalog/            # Category, Brand, SuppressionSystem, Product, ProductImage + seed_demo
│       ├── orders/             # Order, OrderItem, checkout, calcul TPS/TVQ + livraison
│       ├── dashboard/          # API admin : stats, CRUD produits/commandes/catalogue, upload images
│       └── accounts/           # JWT login / me
└── frontend/src/
    ├── i18n/                   # dictionnaires fr.ts / en.ts + provider
    ├── proxy.ts                # redirection automatique vers /fr ou /en
    ├── app/[lang]/(shop)/      # accueil, catalogue filtrable, fiche produit, panier, commande
    ├── app/[lang]/admin/       # login + tableau de bord, produits, commandes, catégories/marques
    ├── components/{shop,admin,ui}/
    ├── lib/                    # client API, client admin (JWT + refresh), formatage CAD
    └── store/cart.ts           # panier persistant (localStorage)
```

## Identité visuelle
Logo vectoriel sur mesure : un **écrou hexagonal en cube 3D** (la pièce), une **flamme** et une
**goutte d'agent extincteur** ajourée ; dans le logotype, le point du « i » est remplacé par une goutte.

| Fichier | Usage |
|---|---|
| `frontend/public/brand/firepieces-logo.svg` | Logo complet, fond clair (ouvrable et modifiable dans Illustrator / Figma) |
| `frontend/public/brand/firepieces-logo-white.svg` | Logo complet, fond sombre |
| `frontend/public/brand/firepieces-mark.svg` | Pictogramme seul (avatar, réseaux sociaux) |
| `frontend/public/brand/*.png` | Exports PNG haute résolution |
| `frontend/src/app/icon.svg`, `apple-icon.png`, `[lang]/opengraph-image.png` | Favicon, icône iOS, image de partage |

Couleurs : rouge flamme `#E42D10`, dégradé `#FF7A45 → #E42D10 → #A81C0A`, encre `#0B0F17`.
Typographie : Space Grotesk Bold (titres, logotype vectorisé), Inter (texte).
Le logotype est régénérable avec `design/generate_logo.py <SpaceGrotesk.ttf> <dossier_sortie>` (fontTools).

## Bilingue
- **Interface** : toutes les chaînes sont dans `frontend/src/i18n/dictionaries/{fr,en}.ts`.
- **Contenu** : produits et catégories ont des champs `*_en` (nom, résumé, description, caractéristiques),
  éditables dans le tableau de bord. L'API renvoie la version anglaise avec `?lang=en`, avec repli sur le français.

## API principale
| Méthode | Route | |
|---|---|---|
| GET | `/api/products/?search=&category=&brand=a,b&system=&min_price=&max_price=&in_stock=true&ordering=price&lang=en` | catalogue filtré |
| GET | `/api/products/<slug>/` · `/related/` | fiche produit |
| GET | `/api/categories/` · `/api/brands/` · `/api/systems/` | référentiels |
| POST | `/api/orders/quote/` | sous-total, livraison, TPS/TVQ |
| POST | `/api/orders/` | commande + PaymentIntent Stripe — **compte au courriel vérifié requis** |
| POST | `/api/auth/register/` | inscription (`password` + `password_confirm`) → JWT ; envoie le code |
| POST | `/api/auth/verify-email/` · `/resend/` | vérifier le code à 6 caractères / en redemander un |
| POST | `/api/auth/token/` · `/token/refresh/` | connexion JWT |
| GET/PATCH | `/api/auth/me/` · POST `/api/auth/password/` | profil, adresse, langue · mot de passe |
| GET | `/api/auth/orders/` · `/orders/<n°>/` | historique du client connecté |
| POST/GET | `/api/auth/orders/<n°>/pay/` · `/payment/` | (re)prendre le paiement · état du paiement |
| POST | `/api/payments/webhook/` | webhook Stripe (signature vérifiée) |
| * | `/api/admin/{stats,products,orders,customers,categories,brands,systems}/` | réservé `is_staff` |

## Comptes clients et vérification du courriel
- Un compte est **obligatoire** pour commander ; le mot de passe est saisi deux fois (confirmation) avec bouton « afficher ».
- À l'inscription, un code de **6 caractères lettres + chiffres** (ex. `UF4V6A`, sans 0/O/1/I/L) est envoyé par courriel
  (FR ou EN selon la langue du client). Valide 15 min, 5 essais max, renvoi limité (60 s, 5/heure), stocké haché.
- Tant que le courriel n'est pas vérifié, la commande et le paiement sont refusés (`403 email_not_verified`).
- Production : renseigner `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `EMAIL_USE_TLS=1`.

## Paiement Stripe (carte de crédit uniquement)
1. Créer un compte Stripe, récupérer les clés **test** : https://dashboard.stripe.com/test/apikeys
2. Dans `.env` : `STRIPE_SECRET_KEY=sk_test_…` et `STRIPE_PUBLISHABLE_KEY=pk_test_…`, puis `docker compose up -d backend`.
3. Webhook en local : `stripe listen --forward-to localhost:8010/api/payments/webhook/` → copier le `whsec_…`
   dans `STRIPE_WEBHOOK_SECRET`. En production : créer l'endpoint `https://api.firepieces.ca/api/payments/webhook/`
   (événements `payment_intent.succeeded` et `payment_intent.payment_failed`).
4. Carte de test : `4242 4242 4242 4242`, date future, CVC quelconque (`4000 0000 0000 9995` = refusée).

Fonctionnement : la commande est créée « Paiement en attente » (stock réservé) avec un PaymentIntent limité à `card`.
Le montant vient toujours du serveur. Le paiement est confirmé par le webhook **et** par une vérification directe auprès
de Stripe (montant, devise et n° de commande contrôlés). Annuler une commande payée depuis le tableau de bord
**rembourse** automatiquement la carte. Les commandes non payées sont libérées par :
```bash
# à planifier toutes les 15 min (cron) — délai réglable : PAYMENT_TIMEOUT_MINUTES
docker compose exec backend python manage.py cancel_unpaid_orders
```

## Référencement local (SEO) — provinces, villes, villages et quartiers
Pages générées pour **13 provinces, ~18 900 villes et villages et ~3 150 quartiers** du Canada, en FR et EN :

| Page | FR | EN |
|---|---|---|
| Canada | `/fr/livraison` | `/en/delivery` |
| Province | `/fr/livraison/quebec` | `/en/delivery/quebec` |
| Ville / village | `/fr/livraison/quebec/montreal` | `/en/delivery/quebec/montreal` |
| Quartier | `/fr/livraison/quebec/montreal/le-plateau-mont-royal` | `/en/delivery/quebec/montreal/le-plateau-mont-royal` |

Chaque page a un contenu propre (délai de livraison de la province, distance réelle depuis l'entrepôt,
quartiers, villes ou quartiers voisins, FAQ), une balise canonique, les liens `hreflang` FR/EN et des données
structurées schema.org (`Store`, `BreadcrumbList`, `FAQPage`). Pages générées à la demande puis mises en cache 24 h.

- **Plan du site** : `/sitemap.xml` (index) → `/sitemaps/pages.xml`, `/sitemaps/cities-N.xml`, `/sitemaps/neighborhoods.xml`
  (≈ 44 000 URL). À soumettre dans Google Search Console et Bing Webmaster Tools.
- **robots.txt** : `/robots.txt` (exclut admin, compte, panier, paiement).
- **Production** : définir `NEXT_PUBLIC_SITE_URL=https://firepieces.ca`.
- **Délais de livraison** par province : à ajuster dans l'admin Django → *Provinces*. Une ville ou un quartier
  peut être retiré du site (case *is_active*).
- **Données** : GeoNames (geonames.org, licence CC-BY 4.0 — mention requise). Fichier compact fourni :
  `backend/apps/locations/data/canada.json.gz`, importé automatiquement au premier démarrage.
  Mise à jour : `python manage.py build_locations_data` (télécharge GeoNames) puis
  `python manage.py import_locations`.

## Sécurité
- **Paiement** : carte uniquement ; montants recalculés côté serveur ; webhook Stripe signé ; chaque paiement
  est lié à sa commande par une référence unique (`payment_ref`) ; une commande n'est jamais annulée sans
  vérifier chez Stripe qu'elle n'a pas été payée ; remboursement automatique d'une commande payée annulée.
- **Anti « card testing »** : commande annulée après 5 cartes refusées, client bloqué 24 h après 10 refus.
- **Connexion** : limites par IP (5/min, 20/h) et par compte (10/h) ; jetons d'accès de 30 min ;
  jetons de rafraîchissement renouvelés à chaque usage et révoqués à la déconnexion.
- **Compte** : courriel vérifié par code avant toute commande ; mots de passe validés par Django.
- **En-têtes HTTP** : CSP (scripts et cadres limités au site et à Stripe), HSTS, anti-iframe, `nosniff`,
  `Referrer-Policy`, `Permissions-Policy` ; HTTPS forcé en production.
- **Photos** : contenu vérifié (vraie image, 10 Mo max), renommées aléatoirement à l'envoi.
- **Production** : refus de démarrer sans clé secrète forte ; API sans interface navigable ;
  admin Django sur un chemin secret (`DJANGO_ADMIN_URL`).
- **Dans Stripe** (tableau de bord → Radar → Règles) : garder actives « Bloquer si le CVC échoue » et
  « Bloquer si le code postal échoue ».

## Tests
```bash
docker compose exec backend pytest                 # 95 tests : catalogue, commandes, taxes, comptes, code, Stripe (simulé), webhook, admin, zones, sécurité
cd frontend && npm test                            # 52 tests : formats, panier, JWT, formulaires, code à 6 cases, pages, SEO
```

## Commandes utiles
```bash
docker compose exec backend python manage.py createsuperuser
docker compose exec backend python manage.py makemigrations && docker compose exec backend python manage.py migrate
docker compose exec backend python manage.py seed_demo --force
docker compose exec frontend npm run typecheck
```

## Prochaines étapes suggérées
- Courriel de confirmation après paiement / d'expédition
- Mot de passe oublié (réinitialisation par code, même mécanisme que la vérification)
- Prix entreprise par client
- Taxes par province (TVH ON/Maritimes)
