precision highp float;
precision highp int;
precision highp sampler2D;

const float PI = 3.14159265358979323846;
const float TAU = 6.28318530717958647692;
float sq(float x) { return x*x; }
float sat(float x) { return clamp(x,0.,1.); }
float det(vec2 a,vec2 b) { return a.x*b.y-a.y*b.x; }
vec2 turn(vec2 d) { return vec2(-d.y,d.x); }
// Explicit axes keep atan(y,x) independent of signed-zero handling.
// In particular, the negative x axis has angle pi, not zero.
float axisAngle(vec2 p) {
    if (p.y==0.) return p.x<0.?PI:0.;
    if (p.x==0.) return sign(p.y)*.5*PI;
    return atan(p.y,p.x);
}
vec2 rotateBy(vec2 a,vec2 phase) { return a.x*phase+a.y*turn(phase); }
vec2 unrotate(vec2 a,vec2 phase) { return vec2(dot(a,phase),det(phase,a)); }
vec2 unit(vec2 a) { return a*inversesqrt(max(dot(a,a),1e-30)); }
vec3 unit(vec3 a) { return a*inversesqrt(max(dot(a,a),1e-30)); }
float asinhPositive(float x) {
    if (x<.05) return x*(1.+x*x*(-1./6.+.075*x*x));
    if (x>4096.) return log(x)+.69314718056;
    return log(x+sqrt(1.+x*x));
}
// Avoid subtracting nearly equal numbers in (1-exp(-2x))/(1+exp(-2x)).
// Truncate the tanh continued fraction at 7. The first missing term is x^9/99225.
float smallTanh(float x) {
    float y=x*x;
    return x*((105.+10.*y)/(105.+y*(45.+y)));
}
float radialDisc(float r,float e) {
    return r<.9?smallTanh(.5*r):(1.-e)/(1.+e);
}
float radialKlein(float r,float tail) {
    return r<.45?smallTanh(r):1.-tail;
}
float sigmoidTail(float r) {
    float e=exp(-2.*r);
    return 2.*e/(1.+e);
}
// Plane E in an eye-local Klein disc. E.z = 1 − tanh(abs(signed distance)).
// The squared chord avoids loss of all radial bits when dot(E.xy,az) ≈ 1.
float planeSide(vec4 E,vec2 az,float tail,float radius,float offset) {
    // The direct form retains small physical scales in the near-flat limit.
    if (tail>.25) return sign(E.w)*(radius*dot(E.xy,az)-offset);
    vec2 delta=az-E.xy;
    return sign(E.w)*(E.z-tail-.5*(1.-tail)*dot(delta,delta));
}
uniform vec3 uForward;
uniform vec3 uRight;
uniform vec3 uUp;
uniform vec2 uRowResidual; // signed double-precision residual at the nearest horizon/pole row
uniform vec4 uLens;      // horizontal/vertical half-angle tangent, near, far
uniform vec4 uViewport;  // lower left (pixels), dimensions
uniform float uKappa;
uniform vec2 uLevels;  // floor, ceiling relative to the current (also mirrored) eye
uniform highp sampler2D uFaces;
vec4 record(int index,int field) {
    return texelFetch(uFaces,ivec2((index & 127)*8+field,index >> 7),0);
}
vec3 rayThrough(vec2 ndc) {
    vec2 slopes=ndc*uLens.xy;
    vec3 v=uForward+uRight*slopes.x+uUp*slopes.y;
    // At most one pixel centre row can satisfy either cancellation test.
    // Preserve the sign of small genuine slopes instead of snapping a band.
    if (abs(v.z)<4.e-7*abs(uForward.z)) v.z=uRowResidual.x;
    if (abs(uUp.z-uForward.z*slopes.y)<4.e-7*abs(uUp.z))
        v.xy=turn(uRight.xy)*uRowResidual.y+uRight.xy*slopes.x;
    return normalize(v);
}
