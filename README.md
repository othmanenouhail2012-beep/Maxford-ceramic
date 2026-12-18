# Maxford Ceramic — site de démonstration

Site vitrine de Maxford Ceramic (salle de bain haut de gamme en vente directe),
construit à partir de `maxford-ceramic.html` et importé sur WordPress.com
en aperçu privé.

## Contenu du dépôt

| Fichier | Rôle |
|---|---|
| `maxford-ceramic.html` | Fichier d'origine (application en un seul fichier), gardé comme source des données et des illustrations |
| `tools/build-site.js` | Génère le dossier `site/` : 47 pages HTML sans JavaScript et 63 images tirées des illustrations SVG |
| `site/` | Le site prêt à importer dans WordPress.com |
| `site/assets/css/site.css` | Le design d'origine (Inter Tight, Instrument Serif, crème, encre, terre cuite, boutons pilule) |
| `A-DEMANDER.md` | Les informations à obtenir du client |

Toute information manquante (e-mail, téléphone, showrooms, réseaux sociaux, pages légales)
s'affiche « Non disponible ». Les 24 produits et leurs prix sont des exemples.

## Régénérer le site

```bash
node tools/build-site.js            # pages + images
node tools/build-site.js --no-img   # pages seules
```

Il faut Node et Playwright (Chromium).

## Réimporter sur WordPress.com

1. Zipper le contenu de `site/` (avec `index.html` à la racine).
2. L'envoyer avec l'outil d'import de site statique du connecteur WordPress.com.
   L'import crée un aperçu privé ; le lien de partage n'est pas versionné ici.

## Pas encore fait

- Boutique (panier, commande, back-office) : prévue avec WooCommerce, qui exige un forfait WordPress.com payant.
- Les boutons « Demander ce produit » mènent pour l'instant au formulaire de contact.
