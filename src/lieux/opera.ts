/**
 * L'Opéra, face à la Mairie.
 */
import { Kit } from './kit.js';
import { arc, statue } from './mairie.js';
import { paths, PIERRE, rvb, TUF, GRANIT, Path, decale } from './contours.js';
import type { City } from '../ville/ville.js';
import type { Point } from '../commun/types.js';

/** Opéra : une façade ronde qui répond au creux de la Mairie. */
export function opera(city: City) {
  const K = new Kit(city, 104, -7),
    cx = 96.6,
    cz = -7,
    R = 16,
    A = arc(cx, cz, -R, -R, 0, Math.PI, 36),
    ring: Point[] = [...A, [96.2, 31.7], [128, 30.8], [127.8, -22.6], [128.6, -44.3], [96.6, -45.5]];
  for (const P of paths(ring)) {
    if (P.p.length > 9) {
      const n = 9;
      K.facade(P, n, [
        {
          h: 7.2,
          m: 'tuf',
          c: PIERRE,
          op: () => ({ w: 3.1, h: 5.7, y: 0.35, r: 1.54, f: 0.3, key: 1, fc: PIERRE, sill: 0 }),
        },
        {
          h: 7.6,
          m: 'tuf',
          c: PIERRE,
          op: () => ({ w: 3, h: 5.7, y: 0.9, r: 1.49, f: 0.3, key: 1, rail: 0.9, fc: PIERRE }),
        },
      ]);
      for (let i = 0; i <= n; i++) {
        const f = P.frame((P.L * i) / n);
        for (const [y, h] of [
          [0.3, 6.3],
          [7.9, 6.2],
        ])
          K.column(f.o[0] + f.n[0] * 0.32, f.o[1] + f.n[1] * 0.32, 0.4, y, h, PIERRE);
        if (i && i < n)
          K.put(
            'uni',
            statue(false)
              .scale(1.25, 1.25, 1.25)
              .rotateY(Math.atan2(f.n[0], f.n[1]))
              .translate(f.o[0] + f.n[0] * 0.55, 15.2, f.o[1] + f.n[1] * 0.55),
            rvb('#fff1d6'),
          );
      }
      continue;
    }
    const west = P.frame(P.L / 2).n[0] < -0.9;
    K.facade(P, Math.round(P.L / 4.4), [
      {
        h: 5,
        m: 'tuf',
        c: PIERRE,
        op: () =>
          west
            ? {
                w: 2.9,
                h: 4.2,
                y: 0,
                r: 1.44,
                d: 1.6,
                g: 'uni',
                gc: rvb('#3a3631'),
                f: 0.2,
                fc: PIERRE,
                sill: 0,
              }
            : { w: 2, h: 3.6, y: 0.5, r: 0.9, fc: PIERRE },
      },
      { h: 4.3, m: 'tuf', c: TUF, op: () => ({ w: 1.4, h: 2.5, y: 0.9, rail: 0.8, fc: PIERRE }) },
      { h: 4.1, m: 'tuf', c: TUF, op: () => ({ w: 1.4, h: 2.2, y: 0.9, fc: PIERRE }) },
    ]);
  }
  K.band(ring, 4.9, 0.3, 0.25);
  K.band(ring, 12.95, 0.5, 0.6);
  const full = arc(cx, cz, -R, -R, 0, Math.PI * 2, 72).slice(0, -1),
    F = paths(ring).find((p) => p.p.length > 9);
  K.band(
    A.concat([
      [cx + 2, 9],
      [cx + 2, -23],
    ]),
    6.7,
    0.5,
    0.75,
  );
  K.band(
    A.concat([
      [cx + 2, 9],
      [cx + 2, -23],
    ]),
    0,
    0.3,
    1.1,
    'granit',
    GRANIT,
  );
  K.band(full, 14.4, 0.4, 0.6);
  K.band(full, 14.8, 0.4, 1);
  const D = new Path([...full, full[0]]);
  K.wall(D, F.L, D.L, 13, { h: 1.9, m: 'tuf', c: PIERRE });
  K.wall(D, 0, D.L, 14.8, { h: 3.3, m: 'tuf', c: PIERRE });
  K.band(full, 17.8, 0.4, 0.35);
  K.slope(decale(full, 0.3), 18.2, decale(full, -11), 20.6, 'zinc');
  K.cap(decale(full, -11), 20.6, 'zinc');
}
