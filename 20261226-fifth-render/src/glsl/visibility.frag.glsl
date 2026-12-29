#include "common.glsl"
flat in int vFace;
uniform bool uPolar;
uniform float uAzimuth;
uniform float uClipLow;
layout(location=0) out vec4 tag;
float signedPlane(vec3 head,vec3 tail,ivec3 pixel) {
    ivec3 h=ivec3(head)*pixel;
    return float(h.x+h.y+h.z)+dot(tail,vec3(pixel));
}
void main() {
    vec2 ndc=(2.*(gl_FragCoord.xy-uViewport.xy)-uViewport.zw)/uViewport.zw;
    vec3 D;
    if (uPolar) {
        vec2 angle=ndc*vec2(PI,.5*PI);
        angle.x+=uAzimuth;
        D=vec3(cos(angle.y)*vec2(cos(angle.x),sin(angle.x)),sin(angle.y));
    } else {
        D=rayThrough(ndc);
    }
    vec4 face=record(vFace,1);
    // A constant height expansion creates arbitrarily long ghost walls as
    // pitch -> 0. Treat the two eye-relative height bounds independently.
    vec2 ztol=min(vec2(1.e-6),2.e-6*abs(face.xy));
    float q=length(D.xy);
    vec2 az=q<1e-10?vec2(1,0):D.xy/q;
    float s;
    float wallU=0.;
    if (face.w<.5) {
        if (q<1e-10) discard;
        vec4 K=record(vFace,2);
        vec4 g=record(vFace,3);
        vec4 h=record(vFace,4);
        vec2 weights=sign(h.x)*vec2(det(az,K.zw),det(K.xy,az));
        // A tiny relative tolerance closes shared vertices in finite precision.
        vec2 len=vec2(length(K.zw),length(K.xy));
        // Do not turn a sub-ulp angular miss on a radial wall into a near occluder.
        float angular=abs(h.x)/max(1.e-28,len.x*len.y);
        if (any(lessThan(weights,-min(2.1e-7,.002*angular)*len))) discard;
        weights=max(vec2(0.),weights);
        vec2 m=weights*g.xy;
        float M=sqrt(sq(m.x+m.y)+2.*m.x*m.y*g.z);
        if (M<=1e-25) discard;
        float numerator=dot(K.xy,K.zw)>0. ? dot(az,weights.x*K.xy+weights.y*K.zw) : abs(h.x);
        if (numerator<=0.) discard;
        s=asinhPositive(numerator/M)/(uKappa*q);
        float z=s*D.z;
        if (z<face.x-ztol.x || z>face.y+ztol.y) discard;
        vec4 cut=record(vFace,7);
        if (!uPolar || cut.y>0.) {
            float arc=asinhPositive(m.y*g.w/M)/uKappa;
            wallU=sat(arc/h.w);
            if (cut.y>0.) {
                vec4 panel=record(vFace,5);
                vec2 offset=vec2(arc+panel.x,z-face.x+panel.z)-cut.zw;
                if (dot(offset,offset)<cut.x*cut.x || dot(offset,offset)>cut.y*cut.y) discard;
            }
        }
    } else if (face.w>4.5) {
        if (q<1.e-10) discard;
        vec4 a=record(vFace,2),b=record(vFace,3),wall=record(vFace,4);
        float cosine=dot(wall.yz,az),sine=det(wall.yz,az-wall.yz);
        float sh;
        if (uPolar) {
            // Angle map has no linear screen coordinates.
            vec2 sides=vec2(b.w*cosine)+vec2(-1.,1.)*(a.w*sine);
            if (min(sides.x,sides.y)<=0.) discard;
            sh=a.w*inversesqrt(max(sides.x*sides.y,1.e-35));
        } else {
            ivec3 pixel=ivec3(2.*(gl_FragCoord.xy-uViewport.xy)-uViewport.zw,1.);
            vec4 lo=record(vFace,0);
            float l=signedPlane(a.xyz,lo.xyz,pixel);
            float r=signedPlane(b.xyz,record(vFace,7).xyz,pixel);
            // Bound low-part rounding in units of the split coefficient.
            float err=2.e-6+3.e-7*float(abs(pixel.x)+abs(pixel.y));
            if (min(l,r)<=err) discard;
            float norm=q*length(vec3(ndc*uLens.xy,1.));
            sh=a.w*norm*inversesqrt(l*r)/lo.w;
        }
        s=asinhPositive(sh)/(uKappa*q);
        float z=s*D.z;
        if (z<face.x-ztol.x || z>face.y+ztol.y) discard;
        if (!uPolar) {
            float arc=wall.x*sign(sine)*asinhPositive(sh*abs(sine))/uKappa;
            wallU=sat(.5+.5*arc/uLens.w);
        }
    } else if (face.w>2.5) {
        // A product of a true geodesic disc with a vertical interval.
        vec4 C=record(vFace,2);
        float h=det(az,C.xy), b=dot(az,C.xy), m=sqrt(1.+h*h);
        if (abs(h)>C.z) discard;
        float foot=sign(b)*asinhPositive(abs(b)/m);
        float extent=asinhPositive(sqrt(max(0.,(C.z-abs(h))*(C.z+abs(h))))/m);
        vec2 rr=foot+vec2(-extent,extent);
        float speed=uKappa*q;
        s=uLens.w;
        wallU=.5;
        for (int j=0;j<2;j++) {
            if (q>1e-10) {
                float t=rr[j]/speed,z=t*D.z;
                if (t>=uLens.z && t<s && z>=uClipLow && z>=face.x-ztol.x && z<=face.y+ztol.y) {
                    s=t; wallU=.375+.25*float(j);
                }
            }
            if (C.w>.5 && abs(D.z)>1.e-10) {
                float t=face[j]/D.z, r=t*speed;
                float capTol=1.e-6*uKappa+2.4e-7*(abs(foot)+extent+abs(r));
                if (t>=uLens.z && t<s && face[j]>=uClipLow && r>=rr.x-capTol && r<=rr.y+capTol) {
                    s=t; wallU=float(j);
                }
            }
        }
    } else {
        if (abs(D.z)<1e-10) discard;
        s=face.x/D.z;
        if (s<uLens.z || s>=uLens.w) discard;
        if (face.w<1.5) {
            float x=uKappa*s*q,tail=sigmoidTail(x),radial=radialKlein(x,tail);
            vec3 offsets=record(vFace,5).xyz;
            for (int j=2;j<=4;j++) {
                vec4 edge=record(vFace,j);
                float offset=offsets[j-2];
                float tol=2.4e-7*(tail>.25?radial+offset+1e-15:sqrt(edge.z)+sqrt(tail)+1e-6);
                if (planeSide(edge,az,tail,radial,offset)>tol) discard;
            }
        }
    }
    if (!(s>=uLens.z && s<uLens.w) || s*D.z<uClipLow) discard;
    gl_FragDepth=s/uLens.w;
    int a=int(floor(wallU*65535.+.5));
    if (uPolar) {
        int sheet=int(record(vFace,6).z);
        tag=vec4(sheet&255,(sheet>>8)&255,(sheet>>16)&255,255)/255.;
    } else {
        tag=vec4(vFace&255,vFace>>8,a&255,a>>8)/255.;
    }
}
