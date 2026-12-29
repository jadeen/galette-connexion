# Galette Connexion

Un jeu 3D en monde ouvert dans toute la ville de Rennes, à jouer dans le navigateur. Quarante galettes, zéro saucisse, et toi.

On explore la ville à pied ou en voiture, on aide Mado à sauver son stand du marché des Lices, et on cherche 40 galettes dorées. Au clavier et à la souris, ou au doigt sur téléphone et tablette.

## Commandes

| Touche | Action |
| --- | --- |
| ZQSD ou flèches | Marcher, conduire |
| Souris | Regarder |
| Maj | Courir |
| Espace | Sauter, frein à main |
| E | Parler, monter, descendre |
| M | Carte (molette ou + / − pour zoomer) |
| R / H | Radio, klaxon |
| N | Avancer de six heures |

Sur écran tactile : pouce gauche pour marcher ou tourner, pouce droit pour regarder, boutons pour le reste.

La qualité d'image (légère, moyenne, belle) est choisie d'après la machine et baisse d'elle-même si le jeu ralentit. Le bouton « Image » du menu permet de la fixer, et `?image=0`, `1` ou `2` dans l'adresse de l'essayer.

## Développement

```bash
npm install
npm run build
npm start
```

Le jeu est alors sur http://localhost:5188/galette-connexion.html. Chaque envoi sur `main` le redéploie sur GitHub Pages.

- `src/city.js` : construction de la ville
- `src/places.js` : monuments et halles
- `src/bays.js` : dessin de chaque travée de façade, partagé par les textures (vue de loin) et le relief (vue de près)
- `src/relief.js` : volumes des façades autour du joueur (encadrements, volets, colombages, balcons, auvents)
- `src/film.js` : image finale façon film d'animation (ombres de contact, halo, flou, étalonnage)
- `src/people.js` : personnages (visages et émotions, mains, garde-robe, démarches)
- `src/qualite.js` : niveaux de qualité d'image
- `src/tactile.js` : commandes au doigt
- `src/quartiers.js` : téléchargement des bâtiments par secteurs de 1 km et construction par carrés de 256 m autour du joueur
- `src/gare.js` : gare, trains et Roazhon Park
- `src/geo.js` : boîtes aux arêtes arrondies
- `src/chezy.js` : boulevard de Chézy et rue de Dinan, dessinés d'après les photos de rue de [Panoramax](https://panoramax.fr)
- `src/actors.js` : véhicules
- `src/story.js` : mission et dialogues
- `src/main.js` : boucle de jeu
- `tools/map.mjs` : conversion des exports OpenStreetMap (non inclus) en `data/plan.json` (rues, eau, parcs) et `data/secteurs/` (bâtiments, arbres, commerces)
- `tools/memoire.mjs` : mémoire occupée par la ville

## Crédits

Plan de la ville : © les contributeurs d'[OpenStreetMap](https://www.openstreetmap.org/copyright). `data/plan.json` et `data/secteurs/` en sont dérivés et restent sous licence [ODbL](https://opendatacommons.org/licenses/odbl/).

Affichage 3D : [Three.js](https://threejs.org/) (MIT). Les façades, les enseignes, l'histoire et les personnages sont inventés.
