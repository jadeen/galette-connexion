# Comprendre le code

Ce guide s'adresse à toute personne curieuse, même sans expérience du jeu vidéo ou de la 3D. Il explique comment une ville entière tient dans un navigateur, puis par où entrer dans le code.

## L'idée en une minute

Le jeu ne contient ni modèle 3D, ni image, ni son enregistré. Tout est **fabriqué par des règles** au démarrage, à partir d'un plan :

```
 OpenStreetMap ──▶ tools/map.mjs ──▶ data/plan.json, data/secteurs/ ─┐
 Horaires STAR ──▶ tools/star.mjs ─▶ data/star/ ─────────────────────┤
 Tracé du métro ─▶ tools/metro.mjs ▶ data/metro.json ────────────────┤
                                                                     ▼
                           src/ (les règles)     ──▶ la ville en 3D, à l'écran
```

Le plan dit « ici, un bâtiment de quatre étages, à pans de bois, avec ce contour ». Le code en déduit des murs, des fenêtres, des volets, un toit et des cheminées. Le hasard intervient, mais il part toujours de la position du bâtiment : la ville est donc la même à chaque partie.

## Trois questions auxquelles le code répond

### 1. Comment dessiner des dizaines de milliers de bâtiments sans ralentir ?

Un écran affiche 60 images par seconde : il reste environ 16 millisecondes pour tout faire. Quatre astuces rendent cela possible.

| Astuce | En clair | Où |
| --- | --- | --- |
| Regrouper | Mille murs de la même matière sont envoyés en un seul objet : un gros colis plutôt que mille petits | `Sac` dans `ville/sac.ts` |
| Répéter | Un volet n'est modelé qu'une fois, puis recopié partout par la carte graphique | `ville/relief.ts` |
| Oublier | Seul ce qui entoure le joueur existe ; le reste est effacé, puis reconstruit au besoin | `ville/quartiers.ts` |
| Écrire | Le nom de chaque commerce est écrit une seule fois, sur une planche propre à son carré de ville | `ville/enseignes.ts` (noms) et `ville/commerces.ts` (style de chaque métier) |
| Étaler | Un gros chantier est coupé en tranches de quelques millisecondes, une par image | les fonctions `*installe` (`ville/quartiers.ts`) et `*sol` (`ville/sols.ts`) |

### 2. Comment savoir où l'on peut marcher ?

Vus du ciel, les murs sont des segments et les arbres des ronds. Quand le joueur avance, le code cherche les obstacles proches et le repousse hors de ceux qu'il touche (`push` dans `ville/obstacles.ts`). Pour ne pas comparer avec tous les murs de Rennes, ils sont rangés dans une grille de cases : on ne regarde que les cases voisines.

### 3. Comment faire croire au temps réel ?

`transports/star.ts` connaît l'heure de Rennes et les horaires officiels. Pour chaque bus, il cherche entre quels arrêts il devrait se trouver à cet instant, puis corrige avec les retards diffusés en direct. Pour le métro, seul l'horaire est public : les rames sont donc à l'heure prévue, pas à leur position réelle.

## Une image, étape par étape

Le navigateur appelle `loop` (dans `jeu/boucle.ts`) à chaque image :

1. mesurer le temps écoulé depuis l'image précédente, `dt` ;
2. `step(dt)` : faire avancer le monde de `dt` secondes (joueur, voitures, passants, mission, caméra) ;
3. construire un petit morceau de ville s'il en manque ;
4. dessiner la scène, puis ajouter les effets de cinéma (`image/film.ts`).

Multiplier chaque vitesse par `dt` est la règle d'or : le joueur parcourt la même distance par seconde sur une machine lente ou rapide.

## Le plan du code

Chaque dossier de `src/` correspond à une partie du jeu, et chaque fichier s'ouvre sur une explication de son rôle.

| Dossier | On y trouve |
| --- | --- |
| `jeu/` | le démarrage, la boucle, le joueur, la conduite, la circulation, les dialogues, les commandes |
| `ville/` | la construction de Rennes : bâtiments, sols, arbres, obstacles, chargement par quartiers |
| `lieux/` | les endroits dessinés à la main : Mairie, Opéra, Parlement, halles, République, Chézy, gare ; dans `janvier/` le TNB, l'Ubu, France 3, le lycée Zola, Le Liberté, le Pathé, la tour de la Sécurité sociale, les impôts, la cité Ricœur, les Champs Libres (où l'on entre : `hall.ts`) et l'esplanade Charles-de-Gaulle ; et dans `rues/` les rues refaites d'après photos (une fiche par rue) |
| `personnages/` | le squelette, le corps, les cheveux, la marche, l'animation, les émotions, la garde-robe |
| `transports/` | les horaires, les bus et les vélos ; le métro dans `transports/metro/` |
| `image/` | les textures, les effets de film, la qualité d'image |
| `commun/` | le vocabulaire (types), la forme de base et les sons |

### Par où commencer

1. **`jeu/histoire.ts`** : que du texte. On peut changer un dialogue et voir le résultat tout de suite.
2. **`commun/types.ts`** : le vocabulaire commun, c'est-à-dire ce qu'est un bâtiment, une rue, un point.
3. **`commun/geo.ts`** : une centaine de lignes, toute la 3D en miniature (points, triangles, lumière).
4. **`main.ts`**, puis `jeu/etat.ts`, `jeu/boucle.ts` et `jeu/demarrage.ts` : comment le jeu démarre et avance.
5. **`ville/ville.ts`**, puis ses voisins : la construction de la ville.

### Une seule ville, plusieurs fichiers

La ville, une station et le métro sont de gros objets (`Ville`, `Station`, `Metro`) qui savent faire beaucoup de choses. Pour rester lisibles, leurs savoir-faire sont rangés par thème dans des fichiers voisins : `ville/sols.ts` apprend par exemple à la ville à dessiner ses rues. Dans ces fichiers, `this` désigne la ville, et tout est réuni à la fin de `ville/ville.ts`.

De même, ce que les fichiers de `jeu/` partagent est réuni dans `jeu/etat.ts` : `monde.joueur` est le personnage, `monde.city` la ville, `vue.cap` la direction de la caméra.

## Petites expériences

Lancer `npm run build` puis `npm start`, ouvrir la page, modifier, reconstruire, recharger.

- **Changer une réplique** : dans `jeu/histoire.ts`. Le troisième élément est l'émotion de la personne qui parle.
- **Ajouter une petite scène de rue** : `jeu/gratteurs.ts` est un exemple court et complet (deux clients du Piccante qui grattent des tickets) : le décor, les poses, la suite d'actions et la touche E.
- **Inventer une émotion** : ajouter une ligne au tableau `EMO` de `personnages/expressions.ts`, puis l'utiliser dans une réplique.
- **Changer les trottoirs** : hauteur de la bordure et largeur des dalles sont au début de `ville/trottoirs.ts` ; leurs couleurs sont dans `couches` (`ville/sols.ts`).
- **Repeindre la ville** : modifier les couleurs de `PALETTES` dans `ville/outils.ts`.
- **Changer une station** : modifier sa ligne dans `STATIONS`, dans `transports/metro/catalogue.ts`.
- **Voir le coût d'un effet** : comparer `?image=0` et `?image=2` à la fin de l'adresse.

## Les types, à quoi ça sert

Le code est en TypeScript : du JavaScript où l'on précise la nature des choses. `largeur: number` signifie « ici, un nombre ». Avant chaque construction, un vérificateur relit tout et refuse les incohérences, comme donner un texte là où un nombre est attendu. Ces indications disparaissent ensuite : elles ne pèsent rien dans le jeu.

Le mot `any` signifie « nature non précisée ». Il en reste, surtout pour les données du plan et des horaires et dans le métro. De même, le vérificateur ne signale pas les valeurs qui peuvent être absentes (`strictNullChecks` est désactivé dans `tsconfig.json`). Préciser l'un ou l'autre est un bon premier exercice.

## Conventions

- **Repère** : `x` vers l'est, `z` vers le sud, `y` vers le haut, en mètres. L'origine est la place de la Mairie.
- **Cap** : un angle en radians. À 0, on regarde vers le sud ; l'avant vaut `(sin cap, cos cap)`.
- **Point** : `[x, z]`, vu du ciel. Un contour est une liste de points.
- **Étapes** : une longue construction se lit comme un sommaire. La fonction principale (`body`, `building`, `boot`, `step`…) appelle ses étapes dans l'ordre, et chaque étape est une fonction nommée, placée juste en dessous ou dans un fichier voisin. Quand elles ont beaucoup en commun, un type `Partage…` liste ce qu'elles reçoivent
- **Noms courts** : dans les formules, on garde les habitudes du calcul (`x`, `z`, `u`, `v`, `i`, `L` pour une longueur). Leur sens est donné dans le commentaire de la fonction ou dans `commun/types.ts`.
- **Lettres des données** : les fichiers de `data/` utilisent des clés d'une lettre pour rester légers (`p` pour les points, `k` pour la sorte). `commun/types.ts` les traduit.

## Petit glossaire

- **Maillage** (*mesh*) : une forme faite de triangles.
- **Matière** (*material*) : la façon dont une surface réagit à la lumière, avec sa couleur.
- **Texture** : une image collée sur un maillage. Ici, elle est peinte par le code.
- **Normale** : la direction vers laquelle regarde une surface ; l'éclairage en dépend.
- **Shader** : un petit programme exécuté par la carte graphique, pour chaque point de l'écran.
- **Collision** : l'empêchement de traverser un mur.
- **Os, squelette** : des articulations invisibles qui déforment le maillage d'un personnage.
- **Graphe** : des carrefours reliés par des rues ; il sert à trouver un chemin et à guider les voitures.
- **Travée** : une tranche verticale de façade, de la largeur d'une fenêtre.
- **Générateur** (`function*`) : une fonction qui peut s'interrompre et reprendre plus tard.
- **GTFS, GTFS-RT** : les formats publics des horaires de transport, et de leurs corrections en direct.

## Vérifier qu'on n'a rien cassé

`npm run types` relit les types. Les scripts de `tools/` terminés en `.js` sont des essais à exécuter dans la page du jeu : ils pilotent le joueur par `window.__g`. `tools/vues.js`, chargé avant de cliquer sur « Jouer », coupe le son pendant les essais. Le rôle de chacun est indiqué à sa première ligne.
