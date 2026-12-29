#include "common.glsl"
// Analytic face-by-face propagation through a periodic {p,q} archive.
// All horizontal intermediate states live in the SAME small reference polygon.
uniform bool uPolar;
uniform float uClipLow;
uniform int uP;
uniform vec2 uSide[12];
uniform vec4 uCell;   // sinh and cosh of inradius, κ·half opening, clear height
uniform vec4 uFolded; // camera coordinates and rotation in the reference cell
uniform vec4 uCellZ;  // relative bottom and top, κ·edge length, κ·far
layout(location=0) out vec4 tag;

void main() {
    vec2 ndc=(2.*(gl_FragCoord.xy-uViewport.xy)-uViewport.zw)/uViewport.zw;
    vec3 D;
    if (uPolar) {
        vec2 angle=ndc*vec2(PI,.5*PI);
        D=vec3(cos(angle.y)*vec2(cos(angle.x),sin(angle.x)),sin(angle.y));
    } else D=rayThrough(ndc);
    float q=length(D.xy);
    if (q<1.e-8) discard;
    vec2 p=uFolded.xy,az=rotateBy(D.xy/q,uFolded.zw);
    float w=2./(1.-dot(p,p));
    vec3 X=vec3(p*w,w-1.);
    vec3 U=vec3(az+X.xy*dot(az,p),dot(X.xy,az));
    float sh=uCell.x,ch=uCell.y;
    float total=0.;
    int previous=-1;
    for (int hop=0;hop<64;hop++) {
        int edge=-1;
        float best=1.;
        for (int i=0;i<12;i++) {
            if (i>=uP) break;
            if (i==previous) continue;
            vec2 n=uSide[i];
            float gap=max(0.,X.z*sh-dot(X.xy,n)*ch);
            float speed=dot(U.xy,n)*ch-U.z*sh;
            if (speed>0. && gap<best*speed) { edge=i;best=gap/speed; }
        }
        if (edge<0 || best>=1.) discard;
        vec2 n=uSide[edge],T=turn(n);
        total+=atanh(best);
        if (total>=q*uCellZ.w) discard;
        float path=total/(uKappa*q),z=path*D.z;
        if ((z>uCellZ.y && D.z>=0.) || (z<uCellZ.x && D.z<=0.)) discard;
        float gain=inversesqrt((1.-best)*(1.+best));
        float a=dot(X.xy+best*U.xy,T)*gain;
        float c=sqrt(1.+a*a);
        float ell=sign(a)*asinhPositive(abs(a));
        vec3 arrival=(U+best*X)*gain;
        vec2 heading=unit(vec2(dot(arrival.xy,n)*ch-arrival.z*sh,dot(arrival.xy,T)/c));
        if (path>=uLens.z && z>=max(uCellZ.x,uClipLow) && z<=uCellZ.y &&
            (abs(ell)>=uCell.z || z>=uCellZ.x+uCell.w)) {
            gl_FragDepth=path/uLens.w;
            if (uPolar) tag=vec4(0.);
            else {
                // In a lattice frame tag.g=255 reserves two 12-bit quantities.
                int u=int(floor(4095.*sat(.5+ell/uCellZ.z)+.5));
                int v=int(floor(4095.*sat(.5+axisAngle(heading)/PI)+.5));
                tag=vec4(u&255,255,(u>>8)+((v&15)<<4),v>>4)/255.;
            }
            return;
        }
        vec3 M=vec3(n*sh,ch),N=vec3(n*ch,sh);
        X=c*M-a*vec3(T,0.);
        U=-heading.x*N+heading.y*(a*M-c*vec3(T,0.));
        previous=edge;
    }
    discard;
}
