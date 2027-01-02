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
| E | Parler, monter, descendre, prendre le bus ou un vélo |
| M | Carte (molette ou + / − pour zoomer) |
| R / H | Radio, klaxon |
| N | Avancer de six heures (quatre fois : retour à l'heure réelle) |

Sur écran tactile : pouce gauche pour marcher ou tourner, pouce droit pour regarder, boutons pour le reste.

La qualité d'image (légère, moyenne, belle) est choisie d'après la machine et baisse d'elle-même si le jeu ralentit. Le bouton « Image » du menu permet de la fixer, et `?image=0`, `1` ou `2` dans l'adresse de l'essayer.

## Transports en commun

Le jeu vit à l'heure de Rennes, avec le vrai lever et le vrai coucher du soleil.

- **Métro** : les lignes a et b, leurs 28 stations (30 quais, Gares et Sainte-Anne ayant les deux lignes) se visitent et se prennent. On y entre et on en sort en marchant, par les escaliers de la rue, sans touche ni chargement. Les rames suivent l'horaire officiel à la seconde ; leur position réelle n'est pas publiée.
- **Bus** : lignes et horaires officiels, corrigés par les retards et positions diffusés en direct. On peut monter à bord.
- **Arrêts et vélos STAR** : prochains passages, info trafic, vélos et places libres.
- Avec la touche N, le jeu quitte l'heure réelle et n'affiche plus que les horaires prévus.

Les horaires sont régénérés chaque nuit par GitHub Actions (`node tools/star.mjs`). GitHub suspend cette tâche après 60 jours sans activité sur le dépôt ; le jeu réutilise alors les derniers horaires connus.

## Développement

Le code est en TypeScript et commenté en français. Pour le découvrir, même sans connaître la 3D : **[Comprendre le code](docs/COMPRENDRE.md)**.

```bash
npm install
npm run build
npm start
```

`npm run build` vérifie d'abord les types (`npm run types` pour ne faire que cela), puis assemble le jeu en une seule page. Le jeu est alors sur http://localhost:5188/galette-connexion.html. Chaque envoi sur `main` le redéploie sur GitHub Pages.

- `src/main.ts` : point de départ
- `src/jeu/` : démarrage, boucle, joueur, conduite, circulation, histoire, commandes, cartes
- `src/jeu/sauvegarde.ts` : l'avancement du joueur, gardé dans son navigateur, sans compte ni serveur
- `src/ville/` : construction de la ville et chargement par quartiers autour du joueur
- `src/lieux/` : monuments, halles, place de la République, gare, boulevard de Chézy, et, dans `rues/`, une fiche par rue dessinée d'après les photos de rue de [Panoramax](https://panoramax.fr)
- `src/personnages/` : corps, animation, émotions et garde-robe
- `src/transports/` : heure de Rennes, horaires et direct (GTFS-RT), bus, vélos ; métro dans `metro/`
- `src/image/` : textures, effets de film, qualité d'image
- `src/commun/` : types, boîtes aux arêtes arrondies, sons
- `tools/map.mjs` : conversion des exports OpenStreetMap (non inclus) en `data/plan.json` (rues, eau, parcs) et `data/secteurs/` (bâtiments, arbres, commerces)
- `tools/star.mjs` : horaires officiels du réseau STAR vers `data/star/`
- `tools/commerces.mjs` : nom, métier et mur de chaque commerce (OpenStreetMap), ajoutés à `data/secteurs/`
- `tools/metro.mjs` : tracé du métro et bouches (OpenStreetMap) vers `data/metro.json`
- `voix/generer.mjs` : fabrique les voix des personnages avec Gemini ; `tools/voix.mjs` les allège pour le jeu, vers `data/voix/`
- `tools/memoire.mjs` : mémoire occupée par la ville

## Crédits

Plan de la ville et noms des commerces : © les contributeurs d'[OpenStreetMap](https://www.openstreetmap.org/copyright). `data/plan.json` et `data/secteurs/` en sont dérivés et restent sous licence [ODbL](https://opendatacommons.org/licenses/odbl/).

Transports : données du réseau [STAR](https://www.star.fr/), Keolis Rennes et Rennes Métropole, via [transport.data.gouv.fr](https://transport.data.gouv.fr/) et [data.explore.star.fr](https://data.explore.star.fr/), licence ODbL ; `data/star/` et `data/metro.json` en sont dérivés et restent sous cette licence. Le jeu n'a aucun lien avec le STAR. L'architecture des stations est interprétée d'après leurs pages [Wikipédia](https://fr.wikipedia.org/wiki/Stations_du_m%C3%A9tro_de_Rennes).

Affichage 3D : [Three.js](https://threejs.org/) (MIT). L'histoire et les personnages sont inventés, comme les façades et le dessin des vitrines, sauf aux endroits ci-dessous.

Voix : une partie des répliques est générée par intelligence artificielle, avec Gemini (Google), à partir des textes du jeu. Les autres sont lues par la synthèse vocale du navigateur. Ce choix n'est pas figé : le projet est ouvert à de vraies voix. Pour prêter la vôtre, [ouvrez un ticket](https://github.com/jadeen/galette-connexion/issues) ; les textes à lire sont dans `voix/repliques-a-enregistrer.md`.

Boulevard de Chézy, est de la rue Vasselot, rue Saint-Hélier, rue du Pré Botté et boulevard de la Liberté : couleurs et formes redessinées d'après les photos de rue des contributeurs de [Panoramax](https://panoramax.fr) (licence CC-BY-SA 4.0 pour ces quatre dernières rues). Aucune photo n'est dans le jeu. Certains commerces ont changé depuis les photos : le nom est l'actuel, le décor peut être celui d'avant.
