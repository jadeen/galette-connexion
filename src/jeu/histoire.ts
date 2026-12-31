/**
 * Histoire et dialogues. Tout est inventé.
 *
 * Aucune logique ici, seulement des textes : on peut modifier l'histoire sans toucher au reste du jeu.
 * Une réplique s'écrit [qui parle, texte, émotion de qui parle, émotion de qui écoute].
 */
/**
 * Histoire et dialogues. Tout est inventé.
 *
 * Aucune logique ici, seulement des textes : on peut modifier l'histoire sans toucher au reste du jeu.
 * Une réplique s'écrit [qui parle, texte, émotion de qui parle, émotion de qui écoute].
 */
/**
 * La mission.
 * - who : personnages, avec leur nom et la hauteur de leur voix
 * - labels : noms de lieux écrits sur la carte, avec leur position
 * - intro : premières répliques ; steps : étapes de la mission, dans l'ordre
 * Une étape : txt (objectif affiché), at (lieu à rejoindre), type (« talk » parler, « get » monter en voiture,
 * « park » se garer, « chase » poursuivre), start (mise en scène au début), time (temps limité en secondes),
 * pay (gain en euros), back (étape où l'on revient en cas d'échec), lines (dialogue à l'arrivée).
 */
export const STORY = {
  who: {
    nol: ['Nolwenn', 1.15],
    mado: ['Mado', 0.9],
    gwen: ['Gwenolé, le boucher', 0.7],
    kev: ['Kévin, étudiant', 1.05],
    juge: ['Le juge Le Goff', 0.6],
    mickael: ['Mickael, attablé au Piccante', 0.8],
    gwenPiccante: ['Gwen, attablé au Piccante', 1],
  },
  labels: [
    ['Les Lices', -300, -205],
    ['Mairie', 0, -30],
    ['Opéra', 105, -30],
    ['Parlement', 162, -150],
    ['Sainte-Anne', -40, -300],
    ['Cathédrale', -250, -60],
    ['République', 62, 170],
    ['La Criée', 28, 420],
    ['Le Thabor', 860, -330],
    ['Gare', 565, 830],
    ['Roazhon Park', -2443, 330],
    ['Le Colombier', -20, 720],
    ['Les Horizons', -739, -110],
    ['Villejean', -2006, -862],
    ['Beauregard', -1605, -2242],
    ['Maurepas', 1475, -1869],
    ['Les Gayeulles', 3006, -3221],
    ['Beaulieu', 3013, -882],
    ['Baud-Chardonnet', 2755, 237],
    ['La Poterie', 2969, 2046],
    ['Le Blosne', 1807, 2769],
    ['Bréquigny', -939, 2898],
    ['Cleunay', -1929, 1074],
    ['Saint-Martin', -219, -1427],
    ['Sainte-Thérèse', 957, 1731],
    ['Route de Lorient', -3533, 657],
    ['La Prévalaye', -3300, 1900],
    ['Villeneuve', -130, 1460],
    ['Saint-Laurent', 1756, -2890],
    ['Rue Saint-Michel', -165, -280],
  ],
  intro: [
    ['nol', 'Samedi matin, place de la Mairie. Il fait beau. À Rennes. C’est louche.', 'reflexion'],
    [
      'nol',
      'Message de Mado : « Viens aux Lices. Vite. C’est une question de vie, de mort et de saucisse. »',
      'surprise',
    ],
  ],
  steps: [
    {
      txt: 'Rejoins Mado au marché des Lices',
      at: 'lices',
      type: 'talk',
      with: 'mado',
      lines: [
        [
          'mado',
          'Nolwenn ! Une catastrophe. Quarante galettes prêtes, et plus une saucisse.',
          'peur',
          'surprise',
        ],
        ['nol', 'Une galette sans saucisse… c’est juste une crêpe triste.', 'triste', 'triste'],
        ['mado', 'Des gens sont repartis avec du jambon. Du JAMBON, Nolwenn.', 'colere', 'gene'],
        [
          'mado',
          'Prends ma camionnette et file voir Gwenolé, à la Criée. Et roule doucement au retour : une saucisse, ça se respecte.',
          'fier',
          'joie',
        ],
      ],
    },
    { txt: 'Monte dans la camionnette de Mado', at: 'van', type: 'get', start: 'van' },
    {
      txt: 'Conduis jusqu’aux halles de la Criée',
      at: 'criee',
      type: 'park',
      lines: [
        ['gwen', 'Ah, l’ambulance ! J’ai chargé trois caisses, encore fumantes.', 'joie', 'joie'],
        ['nol', 'Tu as mis de la moutarde avec ?', 'malice', 'surprise'],
        ['gwen', 'On va faire comme si je n’avais rien entendu.', 'colere', 'gene'],
        [
          'gwen',
          'Tu as trois minutes avant qu’elles refroidissent. Et pas de choc, sinon c’est du hachis.',
          'fier',
          'peur',
        ],
      ],
    },
    { txt: 'Remonte dans la camionnette', at: 'van', type: 'get' },
    {
      txt: 'Rapporte les saucisses à Mado sans les abîmer',
      at: 'lices',
      type: 'park',
      start: 'load',
      time: 180,
      pay: 40,
      back: 4,
      lines: [
        ['mado', 'Elles sont là ! Et presque entières. Tu es une championne.', 'rire', 'fier'],
        ['nol', 'Mado… c’est qui, le gars avec ta caisse de galettes ?', 'reflexion', 'surprise'],
        ['kev', 'Euh… je fais une étude de marché !', 'gene', 'colere'],
        ['mado', 'KÉVIN ! Rattrape-le, il file vers la rue de la Soif !', 'colere', 'surprise'],
      ],
    },
    {
      txt: 'Rattrape Kévin à pied (Maj pour courir)',
      at: 'kev',
      type: 'chase',
      start: 'chase',
      back: 5,
      lines: [
        ['kev', 'Pitié ! C’était pour nourrir toute ma coloc !', 'peur', 'colere'],
        ['nol', 'Combien vous êtes ?', 'reflexion', 'gene'],
        ['kev', 'Deux.', 'gene', 'surprise'],
        ['nol', 'Quarante galettes pour deux.', 'colere', 'peur'],
        ['kev', 'On a des partiels lundi…', 'triste', 'tendre'],
        [
          'nol',
          'Garde-en deux. Le reste part au Parlement : le juge attend la sienne depuis onze heures.',
          'tendre',
          'joie',
        ],
      ],
    },
    {
      txt: 'Livre sa galette au juge, devant le Parlement',
      at: 'parl',
      type: 'talk',
      with: 'juge',
      start: 'gavel',
      pay: 60,
      end: true,
      lines: [
        ['juge', 'Pièce à conviction numéro un, je présume ?', 'reflexion', 'fier'],
        ['nol', 'Pur porc, galette froide, saucisse chaude. Sans sauce, votre honneur.', 'fier', 'surprise'],
        ['juge', 'La cour a délibéré. Elle a même repris une bouchée.', 'malice', 'joie'],
        ['juge', 'Verdict : coupable d’être délicieuse. L’affaire est mangée !', 'rire', 'rire'],
      ],
    },
  ],
};

/** Petites phrases des passants : quand on leur parle, quand on les bouscule, quand on tombe à l'eau. */
export const QUIPS = {
  talk: [
    ['Il pleut pas, là ? Profitez, ça va pas durer.', 'joie'],
    ['La rue de la Soif ? Tout droit, puis suivez le bruit.', 'malice'],
    ['Vous cherchez une place pour vous garer ? Moi aussi. Depuis mardi.', 'fatigue'],
    ['Ketchup dans la galette-saucisse ? Je vais faire semblant de ne pas vous connaître.', 'colere'],
    ['Rennes, c’est à une heure et demie de Paris. Dans l’autre sens, c’est toujours trop court.', 'fier'],
    ['J’ai pris le métro pour faire deux stations. J’assume.', 'gene'],
    ['La cathédrale est belle, hein ? Elle a mis un moment à sortir de terre.', 'tendre'],
    ['Aux Lices, venez avant dix heures. Après, c’est du sport de combat.', 'fier'],
    ['On dit « il fait doux ». Quand il tombe des cordes aussi.', 'malice'],
    ['Mon parapluie a connu trois maires.', 'reflexion'],
    ['Au Thabor, il y a des oiseaux qui parlent mieux que mon chef.', 'rire'],
  ],
  hit: [
    '« Aïe ! Mon cidre ! » (− 5 €)',
    '« Le piéton est ROI, ici ! » (− 5 €)',
    '« Je note la plaque ! » (− 5 €)',
  ],
  water: [
    'Plouf ! La Vilaine porte bien son nom.',
    'L’eau est à 11 degrés. Tonique.',
    'Une péniche te repêche. Merci la péniche.',
  ],
};

/** La surprise du Piccante, rue Saint-Hélier (gratteurs.ts) : Mickael, Gwen et leurs tickets à gratter. */
export const GRATTEURS = {
  goal: [
    '« GOOOAL ! Dix euros ! » Mickael vient de rembourser la moitié de la pizza.',
    '« GOOOAL ! » Gwen a gagné… un autre ticket.',
  ],
  ticket: [
    ['nol', 'Vous mangez ou vous grattez ?', 'malice', 'surprise'],
    ['mickael', 'Les deux. Main gauche pizza, main droite carrière de footballeur.', 'fier', 'rire'],
    [
      'gwenPiccante',
      'On a dépensé vingt euros pour en gagner six. C’est ce qu’on appelle une remontada.',
      'malice',
    ],
    ['mickael', 'Tiens, prends-en un. Moi, je tape toujours le poteau.', 'tendre', 'joie'],
    ['nol', 'Je gratte… un ballon… deux ballons… GOAL !', 'surprise', 'surprise'],
    ['gwenPiccante', 'Non mais c’est pas vrai. Le premier !', 'colere', 'rire'],
  ],
  gain: 'GOAL ! Ton ticket est gagnant (+ 5 €)',
  apres: [
    [['mickael', 'Le prochain, c’est le bon. Je le dis depuis l’entrée.', 'joie']],
    [['gwenPiccante', 'On arrête après celui-là. Enfin, après la pizza. Enfin, on verra.', 'gene']],
    [['mickael', 'Tu ne voudrais pas gratter le mien ? Tu as la main chaude.', 'malice']],
    [
      [
        'gwenPiccante',
        'Attention, tu as de la sauce piquante sur les doigts. Ne te frotte pas l’œil.',
        'peur',
      ],
    ],
  ],
};
