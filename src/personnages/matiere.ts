/**
 * La matière des personnages : peau, tissu, cheveux, yeux et cuir, dans un seul maillage.
 *
 * Chaque sommet porte un numéro de matière (voir MATIERE). Le programme de la carte graphique s'en sert
 * pour choisir le brillant, et pour sculpter de petits reliefs calculés : trame du tissu, plis, mèches.
 * Un personnage reste ainsi dessiné d'un seul coup, sans aucune image à charger.
 */
import type * as THREE from 'three';
import { toon } from '../image/textures.js';
import { PETIT } from '../image/qualite.js';
import { CENTRE_TETE, tasse } from './squelette.js';

/** Numéros de matière, dans l'ordre des tests du programme ci-dessous. */
export const MATIERE = { peau: 0, tissu: 1, cheveux: 2, oeil: 3, cuir: 4, frise: 5, satin: 6 };

const nombre = (x: number): string => x.toFixed(4),
  /** Hauteurs des plis, une fois le corps tassé : coude, taille et genou. */
  PLIS = [1.12, 1.0, 0.49].map((y) => nombre(tasse(y)));

/** Fonctions ajoutées au programme : un bruit lisse, puis l'inclinaison de la surface selon un relief h. */
const OUTILS = `
flat varying float vMat;
varying vec3 vRepos;
float alea(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float bruit(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(mix(alea(i),alea(i+vec3(1,0,0)),f.x),mix(alea(i+vec3(0,1,0)),alea(i+vec3(1,1,0)),f.x),f.y),
mix(mix(alea(i+vec3(0,0,1)),alea(i+vec3(1,0,1)),f.x),mix(alea(i+vec3(0,1,1)),alea(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 sculpte(vec3 P,vec3 N,float h,float face){vec3 a=dFdx(P),b=dFdy(P),r=cross(b,N),s=cross(N,a);float d=dot(a,r)*face;
return normalize(abs(d)*N-sign(d)*(dFdx(h)*r+dFdy(h)*s));}
float meches(vec3 p){float a=atan(p.x,p.z+.012);return sin(a*46.+bruit(vec3(a*6.,p.y*22.,1.))*5.);}
bool est(float m){return abs(vMat-m)<.5;}
`;

/** Couleur : joues roses fondues dans la peau, mèches plus claires ou plus foncées. */
const COULEUR = `
if(est(0.)){vec3 j=vec3(abs(vRepos.x)-.064,vRepos.y-${nombre(tasse(CENTRE_TETE) - 0.034)},(vRepos.z-.07)*.6);
diffuseColor.rgb*=mix(vec3(1.),vec3(1.1,.66,.64),exp(-dot(j,j)*3400.)*.8);}
else if(est(2.))diffuseColor.rgb*=1.+.13*meches(vRepos);
else if(est(5.))diffuseColor.rgb*=.86+.3*bruit(vRepos*95.);
`;

/** Brillant de chaque matière. */
const BRILLANT = `
float roughnessFactor=est(0.)?.56:est(1.)?.95:est(2.)?.46:est(3.)?.08:est(4.)?.36:est(5.)?.72:.42;
`;

/** Relief : trame et plis du tissu, sillons des cheveux. Il s'efface quand il devient plus fin qu'un point. */
const RELIEF = `
{float pas=length(fwidth(vRepos)),h=0.;
if(est(1.)||est(6.)){
float f=620.,net=1.-smoothstep(.1,.42,pas*f/6.283),pli=0.;
pli=max(pli,1.-abs(vRepos.y-${PLIS[0]})/.1);pli=max(pli,1.-abs(vRepos.y-${PLIS[1]})/.09);pli=max(pli,1.-abs(vRepos.y-${PLIS[2]})/.09);
if(est(1.))h+=net*.0002*sin((vRepos.x+vRepos.z)*f)*sin(vRepos.y*f);
h+=(.0016+.0042*max(pli,0.))*bruit(vec3(vRepos.x*13.,vRepos.y*34.+vRepos.x*9.,vRepos.z*13.));}
else if(est(2.))h+=(1.-smoothstep(.0016,.006,pas))*.0011*meches(vRepos);
else if(est(5.))h+=(1.-smoothstep(.003,.012,pas))*.0045*bruit(vRepos*95.);
if(h!=0.)normal=sculpte(-vViewPosition,normal,h,faceDirection);}
`;

/** Lumière : duvet clair au bord du tissu, peau que la lumière traverse un peu. */
const LUMIERE = `
{float bord=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);vec3 recu=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse;
if(est(0.))reflectedLight.indirectDiffuse+=recu*(vec3(.1,.02,.0)+vec3(.5,.2,.12)*pow(bord,3.));
else if(est(1.))reflectedLight.indirectDiffuse+=recu*.55*pow(bord,2.5);
else if(est(5.))reflectedLight.indirectDiffuse+=recu*.4*pow(bord,2.);}
`;

/** Crée la matière commune à tous les personnages. */
export function matierePersonnage(): THREE.MeshStandardMaterial {
  const m = toon({ vertexColors: true, roughness: 0.78, side: 2 });
  m.onBeforeCompile = (programme) => {
    const remplace = (morceau: string, apres: string) => {
      programme.fragmentShader = programme.fragmentShader.replace(`#include <${morceau}>`, apres);
    };
    programme.vertexShader = programme.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float matiere;flat varying float vMat;varying vec3 vRepos;',
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat=matiere;vRepos=position;');
    remplace('common', '#include <common>' + OUTILS);
    remplace('color_fragment', '#include <color_fragment>' + COULEUR);
    remplace('roughnessmap_fragment', BRILLANT);
    if (!PETIT) remplace('normal_fragment_maps', '#include <normal_fragment_maps>' + RELIEF);
    remplace('lights_fragment_end', '#include <lights_fragment_end>' + LUMIERE);
  };
  return m;
}
