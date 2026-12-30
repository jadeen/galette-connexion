// Rendu « film d'animation » : occlusion douce, halo, profondeur de champ et étalonnage.
import * as THREE from 'three';
import { q } from './qualite.js';
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', IZ = 'uniform sampler2D tD;uniform vec2 nf;float iz(vec2 p){float d=texture2D(tD,p).r;return (nf.y-d*(nf.y-nf.x))/(nf.x*nf.y);}';
export class Film {
  constructor(R) {
    this.R = R; const HF = R.extensions.has('EXT_color_buffer_float') || R.extensions.has('EXT_color_buffer_half_float') ? THREE.HalfFloatType : THREE.UnsignedByteType, T = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: HF, depthBuffer: false, ...o }), mat = (f, u, o = {}) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: VS, fragmentShader: 'varying vec2 u;' + f, uniforms: u, ...o }), V = (v) => ({ value: v });
    this.rt = T({ depthBuffer: true, samples: 4, stencilBuffer: true, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedInt248Type, undefined, undefined, undefined, undefined, undefined, undefined, THREE.DepthStencilFormat) }); this.ao = [0, 1].map(() => T({ type: THREE.UnsignedByteType })); this.dn = [0, 1, 2, 3, 4].map(() => T()); this.up = [0, 1, 2, 3].map(() => T());
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.v = new THREE.Vector2; this.focus = 0; this.dof = 0; const nf = this.nf = V(new THREE.Vector2), tn = this.tn = V(new THREE.Vector2), tD = V(this.rt.depthTexture);
    this.mAO = mat(IZ + `uniform vec2 tn,px;
vec3 P(vec2 p){float z=1./iz(p);return vec3((p*2.-1.)*tn*z,z);}
void main(){vec3 p=P(u);if(p.z>260.){gl_FragColor=vec4(1.);return;}
vec3 a=P(u+vec2(px.x,0.))-p,b=p-P(u-vec2(px.x,0.)),c=P(u+vec2(0.,px.y))-p,d=p-P(u-vec2(0.,px.y));
vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));if(dot(n,p)>0.)n=-n;
float R=mix(.55,2.4,smoothstep(3.,30.,p.z)),s=0.,j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283,m=min(R/(p.z*2.*tn.y),.22);
for(int i=0;i<NB;i++){float t=(float(i)+.5)/float(NB),g=j+float(i)*2.4;vec2 o=vec2(cos(g)*tn.y/tn.x,sin(g))*t*m;vec3 v=P(u+o)-p;float q=dot(v,v),f=max(R*R-q,0.)/(R*R);s+=f*f*max(0.,dot(v,n)/sqrt(q+1e-4)-.12);}
gl_FragColor=vec4(vec3(1.-clamp(s/float(NB)*2.7,0.,1.)),1.);}`, { tD, nf, tn, px: this.pa = V(new THREE.Vector2) }, { defines: { NB: 14 } });
    this.mBl = mat(IZ + `uniform sampler2D tA;uniform vec2 px;void main(){float c=iz(u),s=0.,w=0.;for(int i=-2;i<2;i++)for(int j=-2;j<2;j++){vec2 p=u+(vec2(i,j)+.5)*px;float k=max(.001,1.-abs(iz(p)/c-1.)*12.);s+=texture2D(tA,p).r*k;w+=k;}gl_FragColor=vec4(vec3(s/w),1.);}`, { tD, nf, tA: V(this.ao[0].texture), px: this.pa });
    this.mD = mat(`uniform sampler2D t;uniform vec2 px;uniform float f;vec3 S(float x,float y){vec3 c=texture2D(t,u+vec2(x,y)*px).rgb;return min(c,vec3(12.))/(1.+f*max(c.r,max(c.g,c.b)));}
void main(){vec3 c=S(0.,0.)*.125+(S(-1.,-1.)+S(1.,-1.)+S(-1.,1.)+S(1.,1.))*.125+(S(-2.,0.)+S(2.,0.)+S(0.,-2.)+S(0.,2.))*.0625+(S(-2.,-2.)+S(2.,-2.)+S(-2.,2.)+S(2.,2.))*.03125;gl_FragColor=vec4(f>0.?c/max(1.-max(c.r,max(c.g,c.b)),.05):c,1.);}`, { t: V(null), px: V(new THREE.Vector2), f: V(0) });
    this.mU = mat(`uniform sampler2D t,b;uniform vec2 px;void main(){vec3 c=texture2D(t,u).rgb*4.;for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){if(i==0&&j==0)continue;c+=texture2D(t,u+vec2(i,j)*px).rgb*((i==0||j==0)?2.:1.);}gl_FragColor=vec4(mix(texture2D(b,u).rgb,c/16.,.62),1.);}`, { t: V(null), b: V(null), px: V(new THREE.Vector2) });
    this.m = mat(IZ + `uniform sampler2D tC,tA,tB,b0,b1;uniform vec2 px;uniform float focus,dof,nuit;
void main(){float z=1./iz(u);vec3 c=texture2D(tC,u).rgb;vec3 oc=vec3(1.);
#ifdef AO
float a=texture2D(tA,u).r;a=mix(a,1.,smoothstep(120.,260.,z));oc=mix(mix(vec3(.42,.24,.34),vec3(.2,.16,.36),nuit),vec3(1.),a);c*=oc;
#endif
float k=0.;
#ifdef HALO
k=smoothstep(110.,460.,z)*.45;
#endif
k=max(k,dof*clamp((z-focus-1.1)/6.,0.,1.));k=max(k,dof*clamp((focus-1.-z)/1.4,0.,1.)*.8); // flou du lointain, et du décor pendant les dialogues
if(k>.01){vec3 s=vec3(0.);float w=0.;for(int i=0;i<12;i++){float g=float(i)*2.4,r=sqrt((float(i)+.5)/12.)*k*13.;vec2 p=u+vec2(cos(g),sin(g))*r*px;float q=1./iz(p),e=q<z-1.5&&q<focus+1.1+80.*(1.-dof)?.04:1.;vec3 h=k>.55?texture2D(b1,p).rgb:texture2D(b0,p).rgb;e*=1.+dot(h,vec3(.5));s+=h*e;w+=e;}c=mix(c,s/w*mix(vec3(1.),oc,.6),smoothstep(0.,.25,k));}
#ifdef HALO
vec3 g=texture2D(tB,u).rgb;c=mix(c,g,.07)+max(g-.85,0.)*.35;
#endif
c=1.-exp(-c*1.5);c=mix(c,c*c*(3.-2.*c),.72);float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.3);c=mix(c*vec3(1.02,.96,1.06)+vec3(.018,.006,.03),c*vec3(1.03,1.,.965),smoothstep(.1,.7,l)); // ombres prune, lumières chaudes
vec2 v=u-.5;c*=1.-dot(v,v)*.32;gl_FragColor=vec4(clamp(c,0.,1.),1.);
#include <colorspace_fragment>
}`, { tD, nf, tC: V(this.rt.texture), tA: V(this.ao[1].texture), tB: V(this.up[0].texture), b0: V(this.dn[0].texture), b1: V(this.dn[1].texture), px: V(new THREE.Vector2), focus: V(5), dof: V(0), nuit: V(0) }, { defines: { AO: 1, HALO: 1 } });
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m); this.q.frustumCulled = false;
  }
  regle() { const Q = q(); this.rt.samples = Q.ms; this.rt.dispose(); this.mAO.defines.NB = Q.ao || 4; this.m.defines = { ...(Q.ao && { AO: 1 }), ...(Q.halo && { HALO: 1 }) }; this.m.needsUpdate = this.mAO.needsUpdate = true; }
  size(w, h) { this.rt.setSize(w, h); const d = (k) => [Math.max(2, w >> k), Math.max(2, h >> k)]; this.ao.forEach((t) => t.setSize(...d(1))); this.dn.forEach((t, i) => t.setSize(...d(i + 1))); this.up.forEach((t, i) => t.setSize(...d(i + 1))); }
  pass(m, t) { this.q.material = m; this.R.setRenderTarget(t); this.R.render(this.q, this.cam); }
  render(scene, cam, nuit = 0) {
    const R = this.R, v = R.getDrawingBufferSize(this.v); if (this.rt.width != v.x || this.rt.height != v.y) this.size(v.x, v.y); const t = Math.tan(cam.fov * Math.PI / 360); this.nf.value.set(cam.near, cam.far); this.tn.value.set(t * v.x / v.y, t); this.pa.value.set(2 / v.x, 2 / v.y);
    R.setRenderTarget(this.rt); R.render(scene, cam); const Q = q(); if (Q.ao) { this.pass(this.mAO, this.ao[0]); this.pass(this.mBl, this.ao[1]); }
    let s = this.rt; const D = this.mD.uniforms, U = this.mU.uniforms; if (Q.halo || this.dof > 0) this.dn.forEach((d, i) => { if (i > 1 && !Q.halo) return; D.t.value = s.texture; D.px.value.set(1 / s.width, 1 / s.height); D.f.value = i ? 0 : 1; this.pass(this.mD, d); s = d; });
    if (Q.halo) for (let i = 3; i >= 0; i--) { U.t.value = s.texture; U.b.value = this.dn[i].texture; U.px.value.set(1 / s.width, 1 / s.height); this.pass(this.mU, this.up[i]); s = this.up[i]; }
    const F = this.m.uniforms; F.px.value.set(1080 / v.y / v.x * v.y / 1080, 1 / v.y).multiplyScalar(v.y / 1000); F.focus.value = this.focus; F.dof.value = this.dof; F.nuit.value = nuit; this.pass(this.m, null);
  }
}
