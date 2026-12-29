// THE FIFTH POSTULATE · FP.renderer · 20261226-fifth-render

// Generated from src/ by node tools/build.mjs. No runtime imports.

(function fifthPostulateRenderer(){
'use strict';

const GLSL=Object.freeze({
  "rect": "#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\n\nconst float PI = 3.14159265358979323846;\nconst float TAU = 6.28318530717958647692;\nfloat sq(float x) { return x*x; }\nfloat sat(float x) { return clamp(x,0.,1.); }\nfloat det(vec2 a,vec2 b) { return a.x*b.y-a.y*b.x; }\nvec2 turn(vec2 d) { return vec2(-d.y,d.x); }\n// Explicit axes keep atan(y,x) independent of signed-zero handling.\n// In particular, the negative x axis has angle pi, not zero.\nfloat axisAngle(vec2 p) {\n    if (p.y==0.) return p.x<0.?PI:0.;\n    if (p.x==0.) return sign(p.y)*.5*PI;\n    return atan(p.y,p.x);\n}\nvec2 rotateBy(vec2 a,vec2 phase) { return a.x*phase+a.y*turn(phase); }\nvec2 unrotate(vec2 a,vec2 phase) { return vec2(dot(a,phase),det(phase,a)); }\nvec2 unit(vec2 a) { return a*inversesqrt(max(dot(a,a),1e-30)); }\nvec3 unit(vec3 a) { return a*inversesqrt(max(dot(a,a),1e-30)); }\nfloat asinhPositive(float x) {\n    if (x<.05) return x*(1.+x*x*(-1./6.+.075*x*x));\n    if (x>4096.) return log(x)+.69314718056;\n    return log(x+sqrt(1.+x*x));\n}\n// Avoid subtracting nearly equal numbers in (1-exp(-2x))/(1+exp(-2x)).\n// Truncate the tanh continued fraction at 7. The first missing term is x^9/99225.\nfloat smallTanh(float x) {\n    float y=x*x;\n    return x*((105.+10.*y)/(105.+y*(45.+y)));\n}\nfloat radialDisc(float r,float e) {\n    return r<.9?smallTanh(.5*r):(1.-e)/(1.+e);\n}\nfloat radialKlein(float r,float tail) {\n    return r<.45?smallTanh(r):1.-tail;\n}\nfloat sigmoidTail(float r) {\n    float e=exp(-2.*r);\n    return 2.*e/(1.+e);\n}\n// Plane E in an eye-local Klein disc. E.z = 1 − tanh(abs(signed distance)).\n// The squared chord avoids loss of all radial bits when dot(E.xy,az) ≈ 1.\nfloat planeSide(vec4 E,vec2 az,float tail,float radius,float offset) {\n    // The direct form retains small physical scales in the near-flat limit.\n    if (tail>.25) return sign(E.w)*(radius*dot(E.xy,az)-offset);\n    vec2 delta=az-E.xy;\n    return sign(E.w)*(E.z-tail-.5*(1.-tail)*dot(delta,delta));\n}\nuniform vec3 uForward;\nuniform vec3 uRight;\nuniform vec3 uUp;\nuniform vec2 uRowResidual; // signed double-precision residual at the nearest horizon/pole row\nuniform vec4 uLens;      // horizontal/vertical half-angle tangent, near, far\nuniform vec4 uViewport;  // lower left (pixels), dimensions\nuniform float uKappa;\nuniform vec2 uLevels;  // floor, ceiling relative to the current (also mirrored) eye\nuniform highp sampler2D uFaces;\nvec4 record(int index,int field) {\n    return texelFetch(uFaces,ivec2((index & 127)*8+field,index >> 7),0);\n}\nvec3 rayThrough(vec2 ndc) {\n    vec2 slopes=ndc*uLens.xy;\n    vec3 v=uForward+uRight*slopes.x+uUp*slopes.y;\n    // At most one pixel centre row can satisfy either cancellation test.\n    // Preserve the sign of small genuine slopes instead of snapping a band.\n    if (abs(v.z)<4.e-7*abs(uForward.z)) v.z=uRowResidual.x;\n    if (abs(uUp.z-uForward.z*slopes.y)<4.e-7*abs(uUp.z))\n        v.xy=turn(uRight.xy)*uRowResidual.y+uRight.xy*slopes.x;\n    return normalize(v);\n}\nflat out int vFace;\nuniform highp sampler2D uProxies;\nvoid main() {\n    vFace=gl_InstanceID+1;\n    ivec2 cell=ivec2((vFace & 127)*3+(gl_VertexID>>1),vFace>>7);\n    vec4 pair=texelFetch(uProxies,cell,0);\n    gl_Position=vec4((gl_VertexID&1)==0?pair.xy:pair.zw,0.,1.);\n}\n",
  "screen": "#version 300 es\nprecision highp float;\nout vec2 vUV;\nvoid main() {\n    vUV=vec2((gl_VertexID<<1)&2,gl_VertexID&2);\n    gl_Position=vec4(vUV*2.-1.,0.,1.);\n}\n",
  "visibility": "#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\n\nconst float PI = 3.14159265358979323846;\nconst float TAU = 6.28318530717958647692;\nfloat sq(float x) { return x*x; }\nfloat sat(float x) { return clamp(x,0.,1.); }\nfloat det(vec2 a,vec2 b) { return a.x*b.y-a.y*b.x; }\nvec2 turn(vec2 d) { return vec2(-d.y,d.x); }\n// Explicit axes keep atan(y,x) independent of signed-zero handling.\n// In particular, the negative x axis has angle pi, not zero.\nfloat axisAngle(vec2 p) {\n    if (p.y==0.) return p.x<0.?PI:0.;\n    if (p.x==0.) return sign(p.y)*.5*PI;\n    return atan(p.y,p.x);\n}\nvec2 rotateBy(vec2 a,vec2 phase) { return a.x*phase+a.y*turn(phase); }\nvec2 unrotate(vec2 a,vec2 phase) { return vec2(dot(a,phase),det(phase,a)); }\nvec2 unit(vec2 a) { return a*inversesqrt(max(dot(a,a),1e-30)); }\nvec3 unit(vec3 a) { return a*inversesqrt(max(dot(a,a),1e-30)); }\nfloat asinhPositive(float x) {\n    if (x<.05) return x*(1.+x*x*(-1./6.+.075*x*x));\n    if (x>4096.) return log(x)+.69314718056;\n    return log(x+sqrt(1.+x*x));\n}\n// Avoid subtracting nearly equal numbers in (1-exp(-2x))/(1+exp(-2x)).\n// Truncate the tanh continued fraction at 7. The first missing term is x^9/99225.\nfloat smallTanh(float x) {\n    float y=x*x;\n    return x*((105.+10.*y)/(105.+y*(45.+y)));\n}\nfloat radialDisc(float r,float e) {\n    return r<.9?smallTanh(.5*r):(1.-e)/(1.+e);\n}\nfloat radialKlein(float r,float tail) {\n    return r<.45?smallTanh(r):1.-tail;\n}\nfloat sigmoidTail(float r) {\n    float e=exp(-2.*r);\n    return 2.*e/(1.+e);\n}\n// Plane E in an eye-local Klein disc. E.z = 1 − tanh(abs(signed distance)).\n// The squared chord avoids loss of all radial bits when dot(E.xy,az) ≈ 1.\nfloat planeSide(vec4 E,vec2 az,float tail,float radius,float offset) {\n    // The direct form retains small physical scales in the near-flat limit.\n    if (tail>.25) return sign(E.w)*(radius*dot(E.xy,az)-offset);\n    vec2 delta=az-E.xy;\n    return sign(E.w)*(E.z-tail-.5*(1.-tail)*dot(delta,delta));\n}\nuniform vec3 uForward;\nuniform vec3 uRight;\nuniform vec3 uUp;\nuniform vec2 uRowResidual; // signed double-precision residual at the nearest horizon/pole row\nuniform vec4 uLens;      // horizontal/vertical half-angle tangent, near, far\nuniform vec4 uViewport;  // lower left (pixels), dimensions\nuniform float uKappa;\nuniform vec2 uLevels;  // floor, ceiling relative to the current (also mirrored) eye\nuniform highp sampler2D uFaces;\nvec4 record(int index,int field) {\n    return texelFetch(uFaces,ivec2((index & 127)*8+field,index >> 7),0);\n}\nvec3 rayThrough(vec2 ndc) {\n    vec2 slopes=ndc*uLens.xy;\n    vec3 v=uForward+uRight*slopes.x+uUp*slopes.y;\n    // At most one pixel centre row can satisfy either cancellation test.\n    // Preserve the sign of small genuine slopes instead of snapping a band.\n    if (abs(v.z)<4.e-7*abs(uForward.z)) v.z=uRowResidual.x;\n    if (abs(uUp.z-uForward.z*slopes.y)<4.e-7*abs(uUp.z))\n        v.xy=turn(uRight.xy)*uRowResidual.y+uRight.xy*slopes.x;\n    return normalize(v);\n}\nflat in int vFace;\nuniform bool uPolar;\nuniform float uAzimuth;\nuniform float uClipLow;\nlayout(location=0) out vec4 tag;\nfloat signedPlane(vec3 head,vec3 tail,ivec3 pixel) {\n    ivec3 h=ivec3(head)*pixel;\n    return float(h.x+h.y+h.z)+dot(tail,vec3(pixel));\n}\nvoid main() {\n    vec2 ndc=(2.*(gl_FragCoord.xy-uViewport.xy)-uViewport.zw)/uViewport.zw;\n    vec3 D;\n    if (uPolar) {\n        vec2 angle=ndc*vec2(PI,.5*PI);\n        angle.x+=uAzimuth;\n        D=vec3(cos(angle.y)*vec2(cos(angle.x),sin(angle.x)),sin(angle.y));\n    } else {\n        D=rayThrough(ndc);\n    }\n    vec4 face=record(vFace,1);\n    // A constant height expansion creates arbitrarily long ghost walls as\n    // pitch -> 0. Treat the two eye-relative height bounds independently.\n    vec2 ztol=min(vec2(1.e-6),2.e-6*abs(face.xy));\n    float q=length(D.xy);\n    vec2 az=q<1e-10?vec2(1,0):D.xy/q;\n    float s;\n    float wallU=0.;\n    if (face.w<.5) {\n        if (q<1e-10) discard;\n        vec4 K=record(vFace,2);\n        vec4 g=record(vFace,3);\n        vec4 h=record(vFace,4);\n        vec2 weights=sign(h.x)*vec2(det(az,K.zw),det(K.xy,az));\n        // A tiny relative tolerance closes shared vertices in finite precision.\n        vec2 len=vec2(length(K.zw),length(K.xy));\n        // Do not turn a sub-ulp angular miss on a radial wall into a near occluder.\n        float angular=abs(h.x)/max(1.e-28,len.x*len.y);\n        if (any(lessThan(weights,-min(2.1e-7,.002*angular)*len))) discard;\n        weights=max(vec2(0.),weights);\n        vec2 m=weights*g.xy;\n        float M=sqrt(sq(m.x+m.y)+2.*m.x*m.y*g.z);\n        if (M<=1e-25) discard;\n        float numerator=dot(K.xy,K.zw)>0. ? dot(az,weights.x*K.xy+weights.y*K.zw) : abs(h.x);\n        if (numerator<=0.) discard;\n        s=asinhPositive(numerator/M)/(uKappa*q);\n        float z=s*D.z;\n        if (z<face.x-ztol.x || z>face.y+ztol.y) discard;\n        vec4 cut=record(vFace,7);\n        if (!uPolar || cut.y>0.) {\n            float arc=asinhPositive(m.y*g.w/M)/uKappa;\n            wallU=sat(arc/h.w);\n            if (cut.y>0.) {\n                vec4 panel=record(vFace,5);\n                vec2 offset=vec2(arc+panel.x,z-face.x+panel.z)-cut.zw;\n                if (dot(offset,offset)<cut.x*cut.x || dot(offset,offset)>cut.y*cut.y) discard;\n            }\n        }\n    } else if (face.w>4.5) {\n        if (q<1.e-10) discard;\n        vec4 a=record(vFace,2),b=record(vFace,3),wall=record(vFace,4);\n        float cosine=dot(wall.yz,az),sine=det(wall.yz,az-wall.yz);\n        float sh;\n        if (uPolar) {\n            // Angle map has no linear screen coordinates.\n            vec2 sides=vec2(b.w*cosine)+vec2(-1.,1.)*(a.w*sine);\n            if (min(sides.x,sides.y)<=0.) discard;\n            sh=a.w*inversesqrt(max(sides.x*sides.y,1.e-35));\n        } else {\n            ivec3 pixel=ivec3(2.*(gl_FragCoord.xy-uViewport.xy)-uViewport.zw,1.);\n            vec4 lo=record(vFace,0);\n            float l=signedPlane(a.xyz,lo.xyz,pixel);\n            float r=signedPlane(b.xyz,record(vFace,7).xyz,pixel);\n            // Bound low-part rounding in units of the split coefficient.\n            float err=2.e-6+3.e-7*float(abs(pixel.x)+abs(pixel.y));\n            if (min(l,r)<=err) discard;\n            float norm=q*length(vec3(ndc*uLens.xy,1.));\n            sh=a.w*norm*inversesqrt(l*r)/lo.w;\n        }\n        s=asinhPositive(sh)/(uKappa*q);\n        float z=s*D.z;\n        if (z<face.x-ztol.x || z>face.y+ztol.y) discard;\n        if (!uPolar) {\n            float arc=wall.x*sign(sine)*asinhPositive(sh*abs(sine))/uKappa;\n            wallU=sat(.5+.5*arc/uLens.w);\n        }\n    } else if (face.w>2.5) {\n        // A product of a true geodesic disc with a vertical interval.\n        vec4 C=record(vFace,2);\n        float h=det(az,C.xy), b=dot(az,C.xy), m=sqrt(1.+h*h);\n        if (abs(h)>C.z) discard;\n        float foot=sign(b)*asinhPositive(abs(b)/m);\n        float extent=asinhPositive(sqrt(max(0.,(C.z-abs(h))*(C.z+abs(h))))/m);\n        vec2 rr=foot+vec2(-extent,extent);\n        float speed=uKappa*q;\n        s=uLens.w;\n        wallU=.5;\n        for (int j=0;j<2;j++) {\n            if (q>1e-10) {\n                float t=rr[j]/speed,z=t*D.z;\n                if (t>=uLens.z && t<s && z>=uClipLow && z>=face.x-ztol.x && z<=face.y+ztol.y) {\n                    s=t; wallU=.375+.25*float(j);\n                }\n            }\n            if (C.w>.5 && abs(D.z)>1.e-10) {\n                float t=face[j]/D.z, r=t*speed;\n                float capTol=1.e-6*uKappa+2.4e-7*(abs(foot)+extent+abs(r));\n                if (t>=uLens.z && t<s && face[j]>=uClipLow && r>=rr.x-capTol && r<=rr.y+capTol) {\n                    s=t; wallU=float(j);\n                }\n            }\n        }\n    } else {\n        if (abs(D.z)<1e-10) discard;\n        s=face.x/D.z;\n        if (s<uLens.z || s>=uLens.w) discard;\n        if (face.w<1.5) {\n            float x=uKappa*s*q,tail=sigmoidTail(x),radial=radialKlein(x,tail);\n            vec3 offsets=record(vFace,5).xyz;\n            for (int j=2;j<=4;j++) {\n                vec4 edge=record(vFace,j);\n                float offset=offsets[j-2];\n                float tol=2.4e-7*(tail>.25?radial+offset+1e-15:sqrt(edge.z)+sqrt(tail)+1e-6);\n                if (planeSide(edge,az,tail,radial,offset)>tol) discard;\n            }\n        }\n    }\n    if (!(s>=uLens.z && s<uLens.w) || s*D.z<uClipLow) discard;\n    gl_FragDepth=s/uLens.w;\n    int a=int(floor(wallU*65535.+.5));\n    if (uPolar) {\n        int sheet=int(record(vFace,6).z);\n        tag=vec4(sheet&255,(sheet>>8)&255,(sheet>>16)&255,255)/255.;\n    } else {\n        tag=vec4(vFace&255,vFace>>8,a&255,a>>8)/255.;\n    }\n}\n",
  "lattice": "#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\n\nconst float PI = 3.14159265358979323846;\nconst float TAU = 6.28318530717958647692;\nfloat sq(float x) { return x*x; }\nfloat sat(float x) { return clamp(x,0.,1.); }\nfloat det(vec2 a,vec2 b) { return a.x*b.y-a.y*b.x; }\nvec2 turn(vec2 d) { return vec2(-d.y,d.x); }\n// Explicit axes keep atan(y,x) independent of signed-zero handling.\n// In particular, the negative x axis has angle pi, not zero.\nfloat axisAngle(vec2 p) {\n    if (p.y==0.) return p.x<0.?PI:0.;\n    if (p.x==0.) return sign(p.y)*.5*PI;\n    return atan(p.y,p.x);\n}\nvec2 rotateBy(vec2 a,vec2 phase) { return a.x*phase+a.y*turn(phase); }\nvec2 unrotate(vec2 a,vec2 phase) { return vec2(dot(a,phase),det(phase,a)); }\nvec2 unit(vec2 a) { return a*inversesqrt(max(dot(a,a),1e-30)); }\nvec3 unit(vec3 a) { return a*inversesqrt(max(dot(a,a),1e-30)); }\nfloat asinhPositive(float x) {\n    if (x<.05) return x*(1.+x*x*(-1./6.+.075*x*x));\n    if (x>4096.) return log(x)+.69314718056;\n    return log(x+sqrt(1.+x*x));\n}\n// Avoid subtracting nearly equal numbers in (1-exp(-2x))/(1+exp(-2x)).\n// Truncate the tanh continued fraction at 7. The first missing term is x^9/99225.\nfloat smallTanh(float x) {\n    float y=x*x;\n    return x*((105.+10.*y)/(105.+y*(45.+y)));\n}\nfloat radialDisc(float r,float e) {\n    return r<.9?smallTanh(.5*r):(1.-e)/(1.+e);\n}\nfloat radialKlein(float r,float tail) {\n    return r<.45?smallTanh(r):1.-tail;\n}\nfloat sigmoidTail(float r) {\n    float e=exp(-2.*r);\n    return 2.*e/(1.+e);\n}\n// Plane E in an eye-local Klein disc. E.z = 1 − tanh(abs(signed distance)).\n// The squared chord avoids loss of all radial bits when dot(E.xy,az) ≈ 1.\nfloat planeSide(vec4 E,vec2 az,float tail,float radius,float offset) {\n    // The direct form retains small physical scales in the near-flat limit.\n    if (tail>.25) return sign(E.w)*(radius*dot(E.xy,az)-offset);\n    vec2 delta=az-E.xy;\n    return sign(E.w)*(E.z-tail-.5*(1.-tail)*dot(delta,delta));\n}\nuniform vec3 uForward;\nuniform vec3 uRight;\nuniform vec3 uUp;\nuniform vec2 uRowResidual; // signed double-precision residual at the nearest horizon/pole row\nuniform vec4 uLens;      // horizontal/vertical half-angle tangent, near, far\nuniform vec4 uViewport;  // lower left (pixels), dimensions\nuniform float uKappa;\nuniform vec2 uLevels;  // floor, ceiling relative to the current (also mirrored) eye\nuniform highp sampler2D uFaces;\nvec4 record(int index,int field) {\n    return texelFetch(uFaces,ivec2((index & 127)*8+field,index >> 7),0);\n}\nvec3 rayThrough(vec2 ndc) {\n    vec2 slopes=ndc*uLens.xy;\n    vec3 v=uForward+uRight*slopes.x+uUp*slopes.y;\n    // At most one pixel centre row can satisfy either cancellation test.\n    // Preserve the sign of small genuine slopes instead of snapping a band.\n    if (abs(v.z)<4.e-7*abs(uForward.z)) v.z=uRowResidual.x;\n    if (abs(uUp.z-uForward.z*slopes.y)<4.e-7*abs(uUp.z))\n        v.xy=turn(uRight.xy)*uRowResidual.y+uRight.xy*slopes.x;\n    return normalize(v);\n}\n// Analytic face-by-face propagation through a periodic {p,q} archive.\n// All horizontal intermediate states live in the SAME small reference polygon.\nuniform bool uPolar;\nuniform float uClipLow;\nuniform int uP;\nuniform vec2 uSide[12];\nuniform vec4 uCell;   // sinh and cosh of inradius, κ·half opening, clear height\nuniform vec4 uFolded; // camera coordinates and rotation in the reference cell\nuniform vec4 uCellZ;  // relative bottom and top, κ·edge length, κ·far\nlayout(location=0) out vec4 tag;\n\nvoid main() {\n    vec2 ndc=(2.*(gl_FragCoord.xy-uViewport.xy)-uViewport.zw)/uViewport.zw;\n    vec3 D;\n    if (uPolar) {\n        vec2 angle=ndc*vec2(PI,.5*PI);\n        D=vec3(cos(angle.y)*vec2(cos(angle.x),sin(angle.x)),sin(angle.y));\n    } else D=rayThrough(ndc);\n    float q=length(D.xy);\n    if (q<1.e-8) discard;\n    vec2 p=uFolded.xy,az=rotateBy(D.xy/q,uFolded.zw);\n    float w=2./(1.-dot(p,p));\n    vec3 X=vec3(p*w,w-1.);\n    vec3 U=vec3(az+X.xy*dot(az,p),dot(X.xy,az));\n    float sh=uCell.x,ch=uCell.y;\n    float total=0.;\n    int previous=-1;\n    for (int hop=0;hop<64;hop++) {\n        int edge=-1;\n        float best=1.;\n        for (int i=0;i<12;i++) {\n            if (i>=uP) break;\n            if (i==previous) continue;\n            vec2 n=uSide[i];\n            float gap=max(0.,X.z*sh-dot(X.xy,n)*ch);\n            float speed=dot(U.xy,n)*ch-U.z*sh;\n            if (speed>0. && gap<best*speed) { edge=i;best=gap/speed; }\n        }\n        if (edge<0 || best>=1.) discard;\n        vec2 n=uSide[edge],T=turn(n);\n        total+=atanh(best);\n        if (total>=q*uCellZ.w) discard;\n        float path=total/(uKappa*q),z=path*D.z;\n        if ((z>uCellZ.y && D.z>=0.) || (z<uCellZ.x && D.z<=0.)) discard;\n        float gain=inversesqrt((1.-best)*(1.+best));\n        float a=dot(X.xy+best*U.xy,T)*gain;\n        float c=sqrt(1.+a*a);\n        float ell=sign(a)*asinhPositive(abs(a));\n        vec3 arrival=(U+best*X)*gain;\n        vec2 heading=unit(vec2(dot(arrival.xy,n)*ch-arrival.z*sh,dot(arrival.xy,T)/c));\n        if (path>=uLens.z && z>=max(uCellZ.x,uClipLow) && z<=uCellZ.y &&\n            (abs(ell)>=uCell.z || z>=uCellZ.x+uCell.w)) {\n            gl_FragDepth=path/uLens.w;\n            if (uPolar) tag=vec4(0.);\n            else {\n                // In a lattice frame tag.g=255 reserves two 12-bit quantities.\n                int u=int(floor(4095.*sat(.5+ell/uCellZ.z)+.5));\n                int v=int(floor(4095.*sat(.5+axisAngle(heading)/PI)+.5));\n                tag=vec4(u&255,255,(u>>8)+((v&15)<<4),v>>4)/255.;\n            }\n            return;\n        }\n        vec3 M=vec3(n*sh,ch),N=vec3(n*ch,sh);\n        X=c*M-a*vec3(T,0.);\n        U=-heading.x*N+heading.y*(a*M-c*vec3(T,0.));\n        previous=edge;\n    }\n    discard;\n}\n",
  "shade": "#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\n\nconst float PI = 3.14159265358979323846;\nconst float TAU = 6.28318530717958647692;\nfloat sq(float x) { return x*x; }\nfloat sat(float x) { return clamp(x,0.,1.); }\nfloat det(vec2 a,vec2 b) { return a.x*b.y-a.y*b.x; }\nvec2 turn(vec2 d) { return vec2(-d.y,d.x); }\n// Explicit axes keep atan(y,x) independent of signed-zero handling.\n// In particular, the negative x axis has angle pi, not zero.\nfloat axisAngle(vec2 p) {\n    if (p.y==0.) return p.x<0.?PI:0.;\n    if (p.x==0.) return sign(p.y)*.5*PI;\n    return atan(p.y,p.x);\n}\nvec2 rotateBy(vec2 a,vec2 phase) { return a.x*phase+a.y*turn(phase); }\nvec2 unrotate(vec2 a,vec2 phase) { return vec2(dot(a,phase),det(phase,a)); }\nvec2 unit(vec2 a) { return a*inversesqrt(max(dot(a,a),1e-30)); }\nvec3 unit(vec3 a) { return a*inversesqrt(max(dot(a,a),1e-30)); }\nfloat asinhPositive(float x) {\n    if (x<.05) return x*(1.+x*x*(-1./6.+.075*x*x));\n    if (x>4096.) return log(x)+.69314718056;\n    return log(x+sqrt(1.+x*x));\n}\n// Avoid subtracting nearly equal numbers in (1-exp(-2x))/(1+exp(-2x)).\n// Truncate the tanh continued fraction at 7. The first missing term is x^9/99225.\nfloat smallTanh(float x) {\n    float y=x*x;\n    return x*((105.+10.*y)/(105.+y*(45.+y)));\n}\nfloat radialDisc(float r,float e) {\n    return r<.9?smallTanh(.5*r):(1.-e)/(1.+e);\n}\nfloat radialKlein(float r,float tail) {\n    return r<.45?smallTanh(r):1.-tail;\n}\nfloat sigmoidTail(float r) {\n    float e=exp(-2.*r);\n    return 2.*e/(1.+e);\n}\n// Plane E in an eye-local Klein disc. E.z = 1 − tanh(abs(signed distance)).\n// The squared chord avoids loss of all radial bits when dot(E.xy,az) ≈ 1.\nfloat planeSide(vec4 E,vec2 az,float tail,float radius,float offset) {\n    // The direct form retains small physical scales in the near-flat limit.\n    if (tail>.25) return sign(E.w)*(radius*dot(E.xy,az)-offset);\n    vec2 delta=az-E.xy;\n    return sign(E.w)*(E.z-tail-.5*(1.-tail)*dot(delta,delta));\n}\nuniform vec3 uForward;\nuniform vec3 uRight;\nuniform vec3 uUp;\nuniform vec2 uRowResidual; // signed double-precision residual at the nearest horizon/pole row\nuniform vec4 uLens;      // horizontal/vertical half-angle tangent, near, far\nuniform vec4 uViewport;  // lower left (pixels), dimensions\nuniform float uKappa;\nuniform vec2 uLevels;  // floor, ceiling relative to the current (also mirrored) eye\nuniform highp sampler2D uFaces;\nvec4 record(int index,int field) {\n    return texelFetch(uFaces,ivec2((index & 127)*8+field,index >> 7),0);\n}\nvec3 rayThrough(vec2 ndc) {\n    vec2 slopes=ndc*uLens.xy;\n    vec3 v=uForward+uRight*slopes.x+uUp*slopes.y;\n    // At most one pixel centre row can satisfy either cancellation test.\n    // Preserve the sign of small genuine slopes instead of snapping a band.\n    if (abs(v.z)<4.e-7*abs(uForward.z)) v.z=uRowResidual.x;\n    if (abs(uUp.z-uForward.z*slopes.y)<4.e-7*abs(uUp.z))\n        v.xy=turn(uRight.xy)*uRowResidual.y+uRight.xy*slopes.x;\n    return normalize(v);\n}\n// Differential geometry of the visible sample in the eye-local conformal frame.\nuniform highp sampler2D uTags;\nuniform highp sampler2D uDepth;\nuniform highp sampler2D uMaterials;\nuniform highp sampler2D uNoise;\nuniform highp sampler2D uPlates;\nuniform float uTime;\nuniform int uMode;\nuniform int uDetail;\nuniform int uTileCount;\nuniform vec2 uTileSide[12];\nuniform vec4 uTileEye;\nuniform float uTileRadius;\n\nstruct Surface {\n    vec3 N;         // eye-facing geometric normal, parallel frame\n    vec3 T;         // along arc length on walls\n    vec3 B;         // vertical on walls\n    vec2 uv;        // physical texture coordinates\n    vec2 st;        // normalized plate coordinates\n    vec2 span;      // uncut panel dimensions\n    vec2 width;     // first-order RMS axis lengths for texture filtering\n    vec2 polar;     // invariant plane radius and bearing\n    vec3 polarWidth; // radial and transverse lengths, angle in radians\n    vec2 point;     // hit in T_eye disc\n    float z;\n    float edge;\n    float arc;\n    float shc;\n    float value;\n    float gain;\n    float highlight;\n    int mat;\n    int kind;\n    int sheet;\n};\nvec2 discRelative(vec2 a,vec2 b) {\n    vec2 den=vec2(1.-dot(a,b),-det(a,b));\n    return unrotate(b-a,den)/max(1.e-25,dot(den,den));\n}\nfloat signedAsinh(float x) { return sign(x)*asinhPositive(abs(x)); }\n\n// Repeating floor and ceiling panels. The nearest cell and then nearest\n// side determine material coordinates. Parallel transport is tracked by\n// the complex phase of each conformal map, including its minus sign.\nvoid tiledPlane(inout Surface m,out vec2 radialAxis,out float angularScale,out float metricV) {\n    vec2 c=uTileEye.xy,w=rotateBy(m.point,uTileEye.zw);\n    vec2 d=vec2(1.+dot(c,w),det(c,w));\n    vec2 p=unrotate(c+w,d)/dot(d,d);\n    vec2 phase=unrotate(unrotate(uTileEye.zw,d),d)/dot(d,d);\n    vec2 axis=vec2(1.,0.);\n    for (int hop=0;hop<16;hop++) {\n        float best=-2.;\n        for (int i=0;i<12;i++) {\n            if (i>=uTileCount) break;\n            float b=dot(p,uTileSide[i]);\n            if (b>best) { best=b;axis=uTileSide[i]; }\n        }\n        if (2.*best<=uTileRadius*(1.+dot(p,p))+1.e-6) break;\n        vec2 a=axis*uTileRadius;\n        d=vec2(1.-dot(a,p),-det(a,p));\n        p=unrotate(a-p,d)/dot(d,d);\n        phase=-unrotate(unrotate(phase,d),d)/dot(d,d);\n    }\n    phase=unit(phase);\n    vec2 local=unrotate(p,axis);\n    float omega=max(1.e-6,1.-dot(p,p));\n    vec2 H=2.*local/omega;\n    metricV=inversesqrt(1.+sq(H.x));\n    m.uv=vec2(signedAsinh(H.x),signedAsinh(H.y*metricV))/uKappa;\n    vec2 grad=unit(vec2(omega+2.*sq(local.x),2.*local.x*local.y));\n    vec2 tangent=unrotate(rotateBy(grad,axis),phase);\n    m.T=vec3(tangent,0.);\n    m.B=vec3(turn(tangent),0.);\n    float sh=length(H);\n    m.polar=vec2(asinhPositive(sh)/uKappa,sh>1.e-10?axisAngle(H):0.);\n    m.st=fract(m.uv);\n    radialAxis=unrotate(unit(p),phase);\n    angularScale=uKappa/max(1.e-8,sh);\n    float gap=(uTileRadius*(1.+dot(p,p))-2.*local.x)/omega;\n    m.edge=asinhPositive(max(0.,gap)*inversesqrt(1.-sq(uTileRadius)))/uKappa;\n}\n\n// A one-pixel ray perturbation gives two independent Jacobi components.\n// The last term slides the endpoint back onto the actual tangent plane.\nvec3 footprint(vec3 screenAxis,vec3 D,vec3 transverse,vec3 N,float areaScale,float pix) {\n    vec3 delta=screenAxis-D*dot(D,screenAxis);\n    vec3 J=(delta+(areaScale-1.)*dot(delta,transverse)*transverse)*pix;\n    return J-D*(dot(J,N)/min(-.00001,dot(D,N)));\n}\nSurface surfaceAt(int id, float tagU, float incidence, vec3 D, float s) {\n    Surface m;\n    vec4 face=record(id,1),loc=record(id,5),info=record(id,6);\n    m.mat=int(face.z+.5);\n    m.kind=int(face.w+.5);\n    m.span=vec2(1.);\n    m.z=s*D.z;\n    m.value=info.x;\n    m.gain=info.y;\n    m.highlight=info.w;\n    m.sheet=int(info.z);\n    float q=length(D.xy);\n    vec2 u=q>1.e-10?D.xy/q:vec2(1,0),v=turn(u);\n    float r=min(26.,uKappa*s*q);\n    float er=exp(-r);\n    m.arc=r/uKappa;\n    m.shc=r<.01?1.+r*r/6.:(1.-er*er)/max(2.*r*er,1.e-25);\n    m.point=u*radialDisc(r,er);\n    m.edge=1e4;\n    m.polar=vec2(0);\n    m.polarWidth=vec3(0.);\n    vec2 radialAxis=vec2(0.);\n    float angularScale=0.;\n    float metricV=1.;\n    bool cylinder=m.kind==3;\n    if (cylinder || m.kind==0 || m.kind==5) m.span=max(loc.yw,vec2(1e-6));\n    float localZ=s*D.z-face.x;\n    float zEdge=min(localZ,face.y-face.x-localZ);\n    if (m.kind==0 || m.kind==5) {\n        vec4 wall=record(id,4);\n        float sech=2.*er/(1.+er*er);\n        vec2 N=unit(-(u*(dot(wall.yz,u)*sech)+v*dot(wall.yz,v)));\n        m.N=vec3(N,0.);\n        m.T=vec3(-sign(wall.x)*turn(N),0.);\n        m.B=vec3(0,0,1);\n        float along=m.kind==5?(2.*tagU-1.)*uLens.w:tagU*wall.w;\n        m.uv=vec2(along+loc.x,localZ+loc.z);\n        m.st=m.uv/loc.yw;\n        if (m.kind==5) m.st.x=fract(m.st.x);\n        // Readable plates face the observer on either side of a sheet.\n        if (wall.x>0.) m.st.x=1.-m.st.x;\n        m.edge=m.kind==5?zEdge:min(zEdge,min(m.uv.x,loc.y-m.uv.x));\n        vec4 aperture=record(id,7);\n        if (m.kind==0 && aperture.y>0.) {\n            vec2 p=m.uv-aperture.zw;\n            float radius=length(p);\n            m.edge=min(aperture.x>0.?radius-aperture.x:1.e5,aperture.y-radius);\n            m.polar=vec2(radius,radius>0.?axisAngle(p):0.);\n        }\n    } else if (m.kind==4) {\n        vec4 room=record(id,2);\n        m.N=vec3(-cos(incidence)*u+sin(incidence)*v,0.);\n        m.T=vec3(sin(incidence)*u+cos(incidence)*v,0.);\n        m.B=vec3(0,0,1);\n        m.uv=vec2(tagU*loc.y,localZ);\n        m.span=loc.yw;\n        m.st=vec2(1.-tagU,localZ/loc.w);\n        float fromMid=abs(m.uv.x-loc.y*.5);\n        m.polar=vec2(fromMid-.5*room.y,room.z);\n        m.edge=min(zEdge,loc.y*.5-fromMid);\n        m.edge=min(m.edge,length(max(vec2(m.polar.x,localZ-room.z),vec2(0.))));\n    } else if (cylinder && abs(tagU-.5)<.25) {\n        vec4 center=record(id,3);\n        vec4 C=record(id,2);\n        // At the hit the center's transverse hyperboloid component is h.\n        // Use the selected root to keep T oriented when viewing from inside.\n        float root=tagU<.5?1.:-1.;\n        float h=det(u,C.xy), b=dot(u,C.xy);\n        float y=clamp(h/C.z,-1.,1.);\n        vec2 N=-sqrt(max(0.,1.-y*y))*u-root*y*v;\n        m.N=vec3(N,0.);\n        m.T=vec3(root*turn(N),0.);\n        m.B=vec3(0,0,1);\n        float zc=sqrt(1.+dot(C.xy,C.xy)),t=radialDisc(r,er);\n        float dr=b>0.?1.+(1.+h*h)/(zc+b)+b*2.*er/(1.+er):1.+zc-b*t;\n        vec2 den=unit(vec2(dr,h*t));\n        vec2 w=unrotate(unrotate(unrotate(root*N,den),den),center.zw);\n        float theta=axisAngle(w);\n        m.uv=vec2(fract(theta/TAU)*loc.y+loc.x,localZ);\n        m.st=m.uv/loc.yw;\n        m.edge=zEdge;\n    } else if (m.kind==2 && uTileCount>0) {\n        m.N=vec3(0.,0.,-sign(D.z));\n        tiledPlane(m,radialAxis,angularScale,metricV);\n    } else {\n        m.N=vec3(0.,0.,-sign(D.z));\n        vec4 A=record(id,7);\n        // Fermi chart re-based to the foot of the eye on its datum line.\n        // X=sinh(U0) cosh(r) + cosh(U0) sinh(r) cos(angle).\n        float x0=clamp(A.z,-1.e16,1.e16),c0=sqrt(1.+x0*x0);\n        float sr=m.shc*r,cr=sqrt(1.+sr*sr);\n        float a=dot(u,A.xy),b=det(A.xy,u);\n        float X=x0*cr+c0*sr*a, Xr=x0*sr+c0*cr*a;\n        if (a*sign(x0)<-.9 && abs(x0)>.5) {\n            // Near a return along the datum normal the exponentials cancel.\n            vec2 diff=u+sign(x0)*A.xy;\n            float chord=.5*dot(diff,diff), small=sr/(c0+abs(x0));\n            X=sign(x0)*(abs(x0)*er-small+c0*sr*chord);\n            Xr=sign(x0)*(-c0*er-small+c0*cr*chord);\n        }\n        vec2 gradU=unit((Xr/c0)*u-b*v);\n        m.T=vec3(gradU,0.); m.B=vec3(turn(gradU),0.);\n        metricV=abs(X)>4096.?1./abs(X):inversesqrt(1.+X*X);\n        float V=A.w+signedAsinh(b*sr*metricV);\n        m.uv=vec2(signedAsinh(X),V)/uKappa;\n        float sv=abs(V)<.014?V*(1.+V*V/6.):sinh(clamp(V,-37.,37.));\n        vec2 polar=vec2(X*metricV,sv);\n        float shRad=length(polar)/metricV;\n        m.polar=vec2(asinhPositive(shRad)/uKappa,shRad>1.e-15?axisAngle(polar):0.);\n        radialAxis=unit(min(1.e16,max(-1.e16,X))*gradU+(sv*inversesqrt(1.+sv*sv))*turn(gradU));\n        angularScale=uKappa/max(1.e-12,shRad);\n        m.st=fract(m.uv);\n        if (cylinder) {\n            float rad=record(id,4).x;\n            m.st=.5+.5*m.uv/rad;\n            m.edge=abs(rad-m.polar.x);\n        } else if (m.kind==1) {\n            float tail=sigmoidTail(r),radial=radialKlein(r,tail);\n            for(int i=2;i<=4;i++) {\n                vec4 edge=record(id,i);\n                if (abs(edge.w)>1.5) continue; // internal triangulation\n                float side=abs(planeSide(edge,u,tail,radial,loc[i-2]));\n                float norm=sqrt(max(edge.z*(2.-edge.z)*tail*(2.-tail),1.e-24));\n                m.edge=min(m.edge,asinhPositive(side/norm)/uKappa);\n            }\n        }\n    }\n    vec2 dp=s*(2.*uLens.xy/uViewport.zw)*max(1.e-7,dot(D,uForward));\n    vec3 S=vec3(v,0.);\n    vec3 dx=footprint(uRight,D,S,m.N,m.shc,dp.x);\n    vec3 dy=footprint(uUp,D,S,m.N,m.shc,dp.y);\n    vec2 px=vec2(dot(dx,m.T),dot(dx,m.B)*metricV);\n    vec2 py=vec2(dot(dy,m.T),dot(dy,m.B)*metricV);\n    m.width=clamp(sqrt(px*px+py*py),vec2(.00002),vec2(.35));\n    if (angularScale>0.) {\n        vec2 ax=unrotate(dx.xy,radialAxis),ay=unrotate(dy.xy,radialAxis);\n        vec2 lengths=sqrt(ax*ax+ay*ay);\n        m.polarWidth=vec3(lengths,lengths.y*angularScale);\n    }\n    return m;\n}\n// All pigments and light accumulation use linear RGB. Detail is fixed to the\n// geometry. Avoid derivatives and implicit texture gradients in material branches.\nstruct Finish {\n    vec3 albedo;\n    vec3 N;\n    float rough;\n    float metal;\n    float ao;\n    vec3 emission;\n};\nfloat stripe(float sd,float halfWidth,float px) {\n    float w=max(1.e-5,.65*px);\n    return (1.-smoothstep(halfWidth-w,halfWidth+w,abs(sd)))*sat(halfWidth/w+.15);\n}\nfloat repeatDist(float u,float span) {\n    return abs(fract(u/span+.5)-.5)*span;\n}\nfloat grid(float v,float period,float w,float footprint) {\n    return stripe(repeatDist(v,period),w,footprint)*(1.-smoothstep(.28,.9,footprint/period));\n}\nvec4 noiseField(vec2 u,vec2 freq,vec2 width) {\n    vec2 f=width*freq;\n    return textureLod(uNoise,u*freq/256.,max(0.,log2(max(max(f.x,f.y),.001))));\n}\nfloat hash21(vec2 cell) {\n    vec3 p=fract(cell.xyx*vec3(.1031,.1030,.0973));\n    p+=dot(p,p.yzx+33.33);\n    return fract((p.x+p.y)*p.z);\n}\nvec3 readPlate(int plate,vec2 st,vec2 fp) {\n    vec2 corner=vec2(plate&3,plate>>2);\n    float level=clamp(log2(512.*max(max(fp.x,fp.y),1.e-5)),0.,5.);\n    float border=exp2(ceil(level))*(.74/512.);\n    vec2 uv=clamp(vec2(st.x,1.-st.y),vec2(border),vec2(1.-border));\n    return textureLod(uPlates,(corner+uv)*vec2(.25,.5),level).rgb;\n}\n\n// Survey instrument on the upper cap of a hyperbolic cylinder.\n// s.polar.y is in the transported frame. Subtract s.value to recover the\n// stationary frame of the housing, including its machining and glass normal.\n\n// Signed distance along a diameter to the perpendicular foot, and signed\n// distance off that diameter. H contains the two spatial hyperboloid entries.\n// sinh(k v)=H.y, sinh(k u)=H.x/cosh(k v). Return both in units of radius R.\nvec2 compassFermi(vec2 H,float kR) {\n    return vec2(signedAsinh(H.x*inversesqrt(1.+H.y*H.y)),signedAsinh(H.y))/kR;\n}\n\nvoid compassDial(Surface s, inout Finish m) {\n    // The side's developed length is 2 pi sinh(k R)/k.\n    float kR=max(1.e-6,asinhPositive(uKappa*s.span.x/TAU));\n    float invR=uKappa/kR;\n    float r=clamp(s.polar.x*invR,0.,1.);\n    float sh=sinh(kR*r),ch=sqrt(1.+sh*sh);\n    float theta=s.polar.y-s.value;\n    vec2 datum=vec2(cos(theta),sin(theta));\n    vec2 moving=vec2(cos(s.polar.y),sin(s.polar.y));\n    vec2 a=compassFermi(sh*moving,kR);\n    vec2 b=compassFermi(sh*datum,kR);\n\n    // Explicit Jacobi footprints remain valid inside divergent material code.\n    float dr=max(.0001,s.polarWidth.x*invR);\n    float da=clamp(s.polarWidth.z,.0001,PI);\n    float px=max(dr,s.polarWidth.y*invR);\n    float detail=1.-smoothstep(.028,.089,px);\n    float aa=clamp(.62*px,.0001,.21);\n    float resolve=1.-smoothstep(.19,.50,px);\n\n    // A rolled lip, an inset rubber seal and four slotted retaining screws.\n    // The bronze underneath keeps the incoming patina of the cylinder sides.\n    vec4 wear=noiseField(s.uv,uKappa*vec2(148.,295.),s.width);\n    float tool=grid(r,.014,.002,dr);\n    float rim=smoothstep(.891-aa,.891+aa,r);\n    float seal=stripe(r-.876,.015,dr);\n    float lip=stripe(r-.912,.012,dr);\n    float edge=stripe(r-.986,.011,dr);\n    float boss=length(vec2(r-.948,.948*repeatDist(theta-PI*.25,PI*.5)));\n    float screw=detail*(1.-smoothstep(.029-aa,.029+aa,boss));\n    float slot=screw*stripe(r-.948,.005,dr);\n    vec3 brass=m.albedo*(1.12+.32*(wear.b-.5)-.18*tool);\n    vec3 alloy=brass*(1.+.50*lip-.38*edge-.69*screw-.18*slot);\n    alloy+=vec3(.35,.26,.12)*stripe(boss-.027,.004,px)*detail;\n    vec3 enamel=vec3(.013,.039,.038)*(.96+.25*wear.g-.43*r*r);\n    vec3 base=mix(enamel*(1.-.74*seal),alloy,rim);\n\n    // Ninety-six divisions, every fourth medium, every twelfth long.\n    // The four cardinal bars extend further towards the axis. Cull unresolved\n    // divisions independently so they cannot form a second moving ring.\n    float fine=grid(theta,TAU/96.,.006,da)*stripe(r-.828,.024,dr);\n    float mid=grid(theta,TAU/24.,.012,da)*stripe(r-.809,.043,dr);\n    float major=grid(theta,TAU/8.,.018,da)*stripe(r-.786,.066,dr);\n    float upright=grid(theta,TAU/4.,.033,da)*stripe(r-.768,.084,dr);\n    float marks=max(max(.62*fine,.81*mid),max(major,upright));\n    float track=stripe(r-.668,.005,dr)+.62*stripe(r-.259,.006,dr);\n    vec3 ivory=vec3(.79,.63,.35)*(.79+.24*wear.r);\n    base=mix(base,brass,.69*track);\n    base=mix(base,ivory,marks);\n    vec3 glow=ivory*(.23*marks+.045*track)+brass*.10*rim;\n\n    // A dim arc reads the smaller angle between the two rays. Fade near the\n    // ambiguous half-turn. Both tests are continuous across the polar seam.\n    float side=det(datum,moving);\n    float cosine=dot(datum,moving);\n    float sector=min(moving.y*sign(side),-datum.y*sign(side));\n    float sweep=smoothstep(-da,da,sector)*smoothstep(.002,.027,1.-cosine)\n        *smoothstep(-.999,-.963,cosine);\n    float witness=sweep*stripe(r-.574,.014,dr);\n    base=mix(base,vec3(.18,.34,.28),witness);\n    glow+=witness*vec3(.046,.26,.21);\n\n    // The fixed index has a round ice-blue jewel beyond the moving tip.\n    // Hyperbolic haversines give its true circular footprint even very close\n    // to the centre of the jewel. The stem is hidden at exact coincidence.\n    vec2 chord=datum-vec2(1.,0.);\n    float capH=sq(sinh(.5*kR*(r-.802)))+.25*sh*sinh(.802*kR)*dot(chord,chord);\n    float cap=2.*asinhPositive(sqrt(capH))/kR;\n    float bead=cap-clamp(1.15*px,.078,.116);\n    float stem=max(abs(b.y)-clamp(.53*px,.019,.071),abs(b.x-.403)-.403);\n    float split=smoothstep(.0002,.009,1.-cosine);\n    float fixedSD=min(bead,stem+.21*(1.-split));\n    float cool=1.-smoothstep(-aa,aa,fixedSD);\n    float guard=1.-smoothstep(.025-aa,.025+aa,fixedSD);\n    vec3 ice=vec3(.068,.72,.69);\n    base=mix(base,vec3(.007,.014,.013),guard);\n    base=mix(base,ice,cool);\n    glow=glow*(1.-guard)+cool*vec3(.046,1.14,1.29);\n    glow+=vec3(.42,.50,.36)*(1.-smoothstep(.036-aa,.036+aa,cap))*detail;\n\n    // A single-ended amber lance. Its asymmetric shoulders and the blue\n    // bead keep the two directions legible without relying on hue alone.\n    float shaft=max(abs(a.y)-clamp(.61*px,.025,.078),abs(a.x-.247)-.247);\n    float head=max(.452-.25*abs(a.y)-a.x,.90*(abs(a.y)+.50*(a.x-.693)));\n    float lance=min(shaft,head);\n    float hot=1.-smoothstep(-aa,aa,lance);\n    float outline=1.-smoothstep(.022-aa,.022+aa,lance);\n    base=mix(base,vec3(.024,.014,.006),outline);\n    base=mix(base,vec3(.89,.36,.042),hot);\n    glow=glow*(1.-outline)+hot*vec3(2.24,.593,.047);\n\n    // Brass pivot with a dark circumferential reveal and a steel centre pin.\n    float hub=1.-smoothstep(.130-aa,.130+aa,r);\n    float inset=stripe(r-.107,.013,dr);\n    float pin=1.-smoothstep(.049-aa,.049+aa,r);\n    base=mix(base,brass*(1.42-.97*inset),hub);\n    base=mix(base,vec3(.062,.09,.086),pin);\n    glow=mix(glow,brass*.24*(1.-pin),hub);\n\n    // Convert the polar gradient to the stationary Fermi tangent frame.\n    // Only the finish normal changes. The cap stays a horizontal H² slice.\n    vec2 radial=unit(vec2(ch*datum.x,datum.y));\n    vec3 outward=s.T*radial.x+s.B*radial.y;\n    float metal=max(rim,hub);\n    float slope=.052*r*(1.-metal)-.28*lip+.31*edge+.20*inset;\n    m.N=unit(mix(s.N,m.N,.7*metal)+resolve*slope*outward);\n    m.rough=clamp(mix(.337,m.rough,metal)+.10*(wear.r-.5)+.14*max(hot,cool),.22,.64);\n    m.metal=mix(.081,m.metal,metal);\n    m.ao*=1.-.27*seal-.16*inset;\n    m.albedo=clamp(mix(vec3(.104,.085,.047),base,resolve),vec3(.0003),vec3(.97));\n    m.emission+=s.gain*resolve*glow;\n}\n// Parallel-angle range. The wall is gamma x R with gamma parametrised by\n// signed arc length. Its induced metric is dx² + dy². All dimensions below\n// are in metres, independent of curvature and of the length of a wall proxy.\n\n// Exact box coverage of an interval along one axis. The two axis footprints\n// are the first-order estimates supplied by surfaceAt, not screen derivatives.\nfloat rangingBand(float d,float h,float w) {\n    return sat(min(2.*h,h+.5*w-abs(d))/w);\n}\nfloat rangingRepeat(float x,float period,float h,float w) {\n    float d=repeatDist(x,period);\n    float ink=rangingBand(d,h,w)+rangingBand(period-d,h,w);\n    // A distant ruler tends to the mean area of each graduation. Complete\n    // this transition before the .35 m footprint clamp in surfaceAt.\n    float fade=smoothstep(min(.19*period,.13),min(.63*period,.326),w);\n    return mix(ink,2.*h/period,fade);\n}\n\n// Stamped numerals. The rounded bowls share the same punch, with an open\n// left or right half where needed. Distances are in units of glyph height.\nfloat rangingStroke(vec2 p,vec2 a,vec2 b) {\n    vec2 v=b-a;\n    return length(p-a-v*sat(dot(p-a,v)/dot(v,v)));\n}\nfloat rangingBowl(vec2 p,float height,bool openLeft) {\n    if (openLeft && p.x<0.) return length(vec2(min(0.,p.x+.211),abs(p.y)-height));\n    vec2 q=abs(p)-vec2(.222,height)+.137;\n    return abs(length(max(q,0.))+min(max(q.x,q.y),0.)-.137);\n}\nfloat rangingDigit(vec2 p,int n) {\n    if (n==0) return rangingBowl(p,.412,false);\n    if (n==1) {\n        float top=rangingStroke(p,vec2(-.153,.273),vec2(.042,.412));\n        float stem=rangingStroke(p,vec2(.042,.412),vec2(.042,-.412));\n        return min(min(top,stem),length(vec2(max(0.,abs(p.x)-.185),p.y+.412)));\n    }\n    if (n==4) {\n        float arm=rangingStroke(p,vec2(.097,.412),vec2(-.249,-.105));\n        float bar=rangingStroke(p,vec2(-.249,-.105),vec2(.238,-.105));\n        return min(min(arm,bar),rangingStroke(p,vec2(.117,.412),vec2(.117,-.412)));\n    }\n    if (n==7) {\n        float cap=length(vec2(max(0.,abs(p.x)-.222),p.y-.412));\n        return min(cap,rangingStroke(p,vec2(.222,.412),vec2(-.128,-.412)));\n    }\n    float a=(n==5 || n==6)?-p.x:p.x;\n    float b=n==2?-p.x:p.x;\n    float top=rangingBowl(vec2(a,p.y-.206),.206,n!=8 && n!=9);\n    float bottom=rangingBowl(vec2(b,p.y+.206),.206,n!=6 && n!=8);\n    return min(top,bottom);\n}\nfloat rangingNumber(vec2 p,float station,vec2 fw) {\n    // 00, +01, -01, ... . Never wrap the number on a very long wall.\n    if (abs(station)>99999. || abs(p.y)>.149 || abs(p.x)>.276) return 0.;\n    int n=int(abs(station));\n    int digits=n<100?2:n<1000?3:n<10000?4:5;\n    int count=digits+(n>0?1:0);\n    float squeeze=min(1.,3./float(count));\n    float pitch=.173*squeeze;\n    int place=int(floor(.5*float(count)-p.x/pitch));\n    if (place<0 || place>=count) return 0.;\n    p.x+=(float(place)-.5*float(count-1))*pitch;\n    vec2 size=vec2(.231*squeeze,.231);\n    p/=size;\n    float px=max(fw.x/size.x,fw.y/size.y);\n    float d;\n    if (place==digits) {\n        d=length(vec2(max(0.,abs(p.x)-.212),p.y));\n        if (station>0.) d=min(d,length(vec2(max(0.,abs(p.y)-.217),p.x)));\n    } else {\n        int unitValue=place==0?1:place==1?10:place==2?100:place==3?1000:10000;\n        d=rangingDigit(p,(n/unitValue)%10);\n    }\n    float aa=.61*px;\n    return (1.-smoothstep(.068-aa,.068+aa,d))*(1.-smoothstep(.102,.205,px));\n}\n\n// Central maker's seal: a Poincare construction for k*d=1. The normal\n// meets the arc at tanh(1/2). Both ideal rays end at (+/-sech 1,tanh 1).\n// This is a fixed engraved diagram, independent of the current observer.\nfloat rangingSeal(vec2 p,float px) {\n    p/=.231;\n    px/=.231;\n    float r=length(p);\n    float border=rangingBand(r-1.,.027,px);\n    float arc=length(p-vec2(0.,1.3130352855))-.8509181282;\n    float ray=abs(p.x)*.761594156-p.y*.648054274;\n    float lines=max(rangingBand(arc,.024,px),rangingBand(ray,.019,px)*step(0.,p.y));\n    float post=rangingBand(p.x,.014,px)*rangingBand(p.y-.231,.231,px);\n    float nodes=min(r,length(abs(p)-vec2(.648054274,.761594156)));\n    float dotMark=rangingBand(nodes,.056,px)*step(-.1,p.y);\n    return max(max(border,dotMark),max(lines,post)*rangingBand(r,.985,px));\n}\n\nvoid rangingFinish(Surface s, inout Finish m) {\n    vec2 fw=max(s.width,vec2(.00002));\n    float x=s.uv.x,y=s.uv.y,dx=fw.x,dy=fw.y;\n    float px=max(dx,dy);\n    float closeUp=1.-smoothstep(.035,.117,px);\n    float bays=1.-smoothstep(.121,.324,dx);\n    float station=floor(x+.5),u=x-station;\n    float zero=1.-step(.5,abs(station));\n    float local=(hash21(vec2(station,5.))-.5)*bays;\n    vec4 stain=noiseField(s.uv,vec2(5.2,.93),fw);\n    vec4 grain=noiseField(s.uv,vec2(84.,151.),fw);\n    float dust=(grain.r-.5)*.32+(stain.b-.5)*.35;\n    float runoff=smoothstep(.46,.87,stain.r*.66+stain.g*.42);\n    vec3 soot=vec3(.014,.020,.019);\n    vec3 teal=vec3(.028,.079,.071);\n    vec3 copper=mix(vec3(.45,.198,.068),vec3(.073,.145,.114),.62*runoff);\n    vec3 ivory=vec3(.79,.681,.454);\n    vec3 base=vec3(.181,.186,.157)*(.93+.16*local-.27*runoff);\n    vec3 glow=vec3(0.);\n    float rough=.83,metal=.05,ao=1.;\n    vec2 slope=(grain.gb-.5)*.105;\n\n    // Painted skirting and the bank of pressed steel baffles. All vertical\n    // joints miss the integer stations by half a metre.\n    float apron=1.-smoothstep(.656-dy,.656+dy,y);\n    float shoe=rangingBand(y-.074,.074,dy);\n    base=mix(base,teal*(.85-.47*runoff),apron);\n    base=mix(base,soot,shoe);\n    float upper=rangingBand(y-3.139,1.323,dy);\n    float recess=rangingRepeat(x,1.,.344,dx)*upper;\n    float folds=rangingRepeat(x,1./12.,.014,dx);\n    float mullion=rangingRepeat(x-.5,1.,.074,dx);\n    float joint=rangingRepeat(x-.5,1.,.014,dx);\n    float ribs=(rangingRepeat(x-.411,1.,.013,dx)+rangingRepeat(x+.411,1.,.013,dx))*upper;\n    float pocket=recess*rangingBand(y-3.857,.319,dy);\n    float vents=rangingRepeat(y,.072,.013,dy);\n    base=mix(base,vec3(.061,.089,.086)*(1.+.38*local-.50*folds),recess);\n    base=mix(base,soot*(1.25+1.37*vents),pocket);\n    base=mix(base,vec3(.046,.052,.047),mullion);\n    base*=1.-.65*joint;\n    base=mix(base,copper,ribs);\n    metal=max(.42*recess,max(.53*mullion,.71*ribs));\n    rough-=.23*recess+.21*ribs;\n    ao*=1.-.21*joint-.24*pocket;\n    slope.x+=.135*recess*(rangingRepeat(x+.014,1./12.,.009,dx)\n                         -rangingRepeat(x-.014,1./12.,.009,dx));\n    slope.y+=.12*pocket*(rangingRepeat(y+.012,.072,.009,dy)-rangingRepeat(y-.012,.072,.009,dy));\n\n    // Switched pilot lamps in recessed iron cages. Leave the central bay\n    // for the brass diagram. Average out the whole fixture at grazing angles.\n    if (abs(y-2.55)<.62 && bays>0.) {\n        vec2 p=vec2(u,y-2.55);\n        float mask=rangingBand(p.x,.122,dx)*rangingBand(p.y,.303,dy);\n        float frame=rangingBand(p.x,.092,dx)*rangingBand(p.y,.254,dy);\n        float bulb=rangingBand(p.x,.041,dx)*rangingBand(p.y,.182,dy);\n        float cage=rangingBand(abs(p.y)-.126,.008,dy);\n        float power=(.82+.28*local)*(1.-.82*cage);\n        vec3 light=station<0.?vec3(1.27,.473,.104):vec3(.29,.772,.875);\n        float lamp=(1.-zero)*bays;\n        base=mix(base,copper*.52,mask*lamp);\n        base=mix(base,soot,frame*lamp);\n        base=mix(base,light*.55,bulb*lamp*power);\n        glow+=light*(bulb+.08*frame)*lamp*power;\n        if (zero>.5) {\n            float disk=rangingBand(length(p),.278,px);\n            float rim=rangingBand(length(p)-.272,.011,px);\n            float seal=rangingSeal(p,px)*closeUp;\n            base=mix(base,teal*.38,disk*bays);\n            base=mix(base,copper*(1.+.61*seal),max(seal,rim*bays));\n            glow+=vec3(.33,.156,.045)*seal;\n        }\n    }\n\n    // The blackened rule is a single uninterrupted strip at eye level.\n    float rail=rangingBand(y-1.21,.541,dy);\n    float cap=rangingBand(abs(y-1.21)-.542,.033,dy);\n    float welt=rangingBand(abs(y-1.21)-.557,.006,dy);\n    base=mix(base,soot*(1.28+.18*local),rail);\n    base=mix(base,copper*(.71+.43*welt),cap);\n    rough=mix(rough,.46,rail);\n    metal=mix(metal,.27,rail);\n    metal=mix(metal,.74,cap);\n    slope=mix(slope,(grain.gb-.5)*.036,rail);\n    slope.y+=sign(y-1.21)*.16*welt;\n    if (abs(y-1.21)<.74) {\n        // A centimetre comb, 5 cm and 10 cm strokes, half-metre and metre\n        // bars share the same zero. Keep the luminous datum centred on .940.\n        float h=y-.94;\n        float cm=rangingRepeat(x,.01,.00074,dx)*rangingBand(h-.036,.019,dy);\n        float fifth=rangingRepeat(x,.05,.00165,dx)*rangingBand(h-.054,.037,dy);\n        float tenth=rangingRepeat(x,.1,.0031,dx)*rangingBand(h-.079,.062,dy);\n        float halfBar=rangingRepeat(x,.5,.0058,dx)*rangingBand(h-.111,.094,dy);\n        float metre=rangingRepeat(x,1.,.0105,dx)*rangingBand(h-.145,.128,dy);\n        float ink=max(max(.52*cm,.76*fifth),max(tenth,max(halfBar,metre)));\n        float datum=rangingBand(h,.0065,dy);\n        float lug=rangingRepeat(x,1.,.026,dx)*rangingBand(h+.069,.039,dy);\n        float seat=rangingBand(h+.124,.004,dy);\n        base=mix(base,copper,seat);\n        base=mix(base,ivory,max(ink,lug));\n        glow+=vec3(.28,.189,.081)*ink+vec3(.51,.317,.094)*lug;\n        if (abs(x)<.33 && abs(h)<.33) {\n            float d=length(vec2(x,h));\n            float target=rangingBand(d-.074,.006,px);\n            float crossbar=rangingBand(x,.005,dx)*rangingBand(h,.108,dy);\n            float mark=max(target,crossbar)*bays;\n            base=mix(base,ivory,mark);\n            glow+=vec3(.94,.435,.072)*mark;\n        }\n        base=mix(base,vec3(.975,.55,.139),datum);\n        glow+=vec3(1.18,.446,.073)*datum;\n\n        // Individual enamel plates hang over their metre marks. The zero\n        // plate reverses the ground and lettering. All other signs are explicit.\n        float v=y-1.459;\n        float plate=rangingRepeat(x,1.,.351,dx)*rangingBand(v,.177,dy);\n        float field=rangingRepeat(x,1.,.337,dx)*rangingBand(v,.164,dy);\n        float screw=rangingBand(length(vec2(abs(u)-.296,v)),.013,px)*closeUp;\n        float label=rangingNumber(vec2(u,v),station,fw);\n        float origin=zero*bays;\n        vec3 paint=mix(teal*(1.05+.34*local),vec3(.648,.343,.093),origin);\n        base=mix(base,copper*.83,plate);\n        base=mix(base,paint,field);\n        base=mix(base,copper*.53,screw);\n        base=mix(base,mix(ivory,soot,origin),label);\n        glow+=vec3(.173,.069,.009)*field*origin*(1.-label);\n        glow+=vec3(.392,.287,.159)*label*(1.-origin);\n        metal=mix(metal,.19,field);\n        rough=mix(rough,.38,field);\n    }\n    float dirt=1.-smoothstep(.04,.58,y+.136*(stain.x-.5));\n    m.albedo=clamp(base*(1.+dust-.39*dirt),vec3(.001),vec3(.975));\n    m.N=unit(s.N+s.T*slope.x+s.B*slope.y);\n    m.rough=clamp(rough+.23*dust+.15*dirt,.21,.95);\n    m.metal=clamp(metal,0.,.88);\n    m.ao=ao*(1.-.33*dirt);\n    m.emission=glow*s.gain;\n}\nFinish materialAt(Surface s) {\n    vec4 first=texelFetch(uMaterials,ivec2(0,s.mat),0);\n    vec4 coat=texelFetch(uMaterials,ivec2(1,s.mat),0);\n    int type=int(first.w+.5);\n    if (type==19) { Finish target; rangingFinish(s,target); return target; }\n    bool dial=type==17 && s.kind==3 && s.N.z>.9999;\n    if (type==17) type=4;\n    float scale=type==8?1.:coat.w;\n    vec2 uv=s.uv*scale,fw=s.width*scale;\n    float px=max(fw.x,fw.y);\n    vec3 base=first.rgb;\n    float rough=coat.x,metal=coat.y,ao=1.;\n    float glow=coat.z*s.gain;\n    vec2 bump=vec2(0.);\n    vec3 additive=vec3(0.);\n    vec4 fine=noiseField(uv,vec2(102.),fw);\n    vec4 coarse=noiseField(uv,vec2(2.6),fw);\n    vec4 sand=uDetail==0?fine:noiseField(uv,vec2(455.),fw);\n    float grit=(fine.r-.5)*.38+(coarse.g-.5)*.27+(sand.b-.5)*.42;\n    vec2 heightSlope=(fine.gb-.5)+.78*(sand.rg-.5);\n    if (type==0 || type==2) {\n        // Board-formed concrete. Runoff follows gravity, with tie holes on the panel lattice.\n        bool roof=type==2;\n        vec2 panel=roof?vec2(.92,1.4):vec2(.84,1.15);\n        vec2 d=(fract(uv/panel+.5)-.5)*panel;\n        vec2 pid=floor(uv/panel);\n        float seam=max(grid(uv.x,panel.x,.0036,fw.x),grid(uv.y,panel.y,.0042,fw.y));\n        float bevel=max(grid(uv.x-.008,panel.x,.0021,fw.x),grid(uv.y-.008,panel.y,.0023,fw.y));\n        vec4 pores=noiseField(uv+coarse.xy*.007,vec2(24.,1.55),fw);\n        vec4 stains=noiseField(uv+.2*coarse.gb,vec2(5.8,.78),fw);\n        float grooves=grid(uv.x+.003*(pores.x-.5),.14,.0014,fw.x);\n        vec2 holes=abs(d)-vec2(.136,.164);\n        float hole=length(holes);\n        float tie=(1.-smoothstep(.009-px*.5,.012+px*.6,hole))*sat(.025/px);\n        float rim=stripe(hole-.014,.0026,px);\n        float chip=smoothstep(.6,.85,fine.w*.62+coarse.b*.38);\n        float blotch=smoothstep(.2,.87,stains.r*.8+pores.b*.4-.24);\n        float rain=smoothstep(.47,.95,pores.x*.8+stains.r*.4);\n        float grime=max(.0,1.-smoothstep(0.,.63,s.z-uLevels.x+.17*coarse.z))*float(!roof);\n        base*=.91+.17*hash21(pid)+grit+.24*(pores.y-.5)+.38*(stains.x-.5);\n        base=mix(base,vec3(.083,.084,.056),.24*rain+.12*blotch);\n        base=mix(base,vec3(.13,.063,.029),chip*.23+.09*rain);\n        base*=1.-.47*seam+.18*bevel-.14*grooves-.77*tie+.15*rim;\n        if (!roof) {\n            float stripeY=s.z-uLevels.x-.82;\n            float wallpaint=1.-smoothstep(-.003,.003,stripeY+.016*(fine.r-.5));\n            float erase=smoothstep(.57,.86,coarse.r*.4+fine.z*.6);\n            base=mix(base,vec3(.047,.081,.071)*(1.+grit*.94+pores.r*.16),\n                wallpaint*(.93-.64*erase));\n            base=mix(base,vec3(.47,.32,.12),stripe(stripeY+.045,.011,fw.y)*(.75-.4*erase));\n            ao*=1.-.48*grime;\n        }\n        bump=.18*heightSlope+vec2(.06*(pores.y-.5),0.);\n        rough=clamp(rough-.12*blotch+.21*grit,.33,1.);\n    } else if (type==1 || type==14 || type==11 || type==18) {\n        // Floor and glazed wall tiles. Distance rings are genuine geodesic circles.\n        vec2 cell=type==11?vec2(.21,.105):vec2(.62,.62);\n        vec2 q=uv;\n        if (type==11) q.x+=.5*cell.x*mod(floor(uv.y/cell.y),2.);\n        vec2 gid=floor(q/cell);\n        vec2 tile=fract(q/cell);\n        float grout=max(grid(q.x,cell.x,.003,fw.x),grid(q.y,cell.y,.003,fw.y));\n        float bevel=max(grid(q.x-.005,cell.x,.003,fw.x),grid(q.y-.005,cell.y,.003,fw.y));\n        vec4 pool=noiseField(uv+.024*coarse.yz,vec2(1.6,2.38),fw);\n        float wet=smoothstep(.29,.75,pool.x+.18*coarse.x-.14);\n        base*=.86+.23*hash21(gid)+grit*.74;\n        base*=1.-.52*grout+.17*bevel;\n        bump=heightSlope*.055+.05*(coarse.xy-.5);\n        if (type==11) {\n            vec2 bend=tile*(1.-tile);\n            bump+=.09*(tile-.5)*(bend.x+bend.y);\n            base*=1.+.1*(pool.y-.5);\n        } else {\n            rough=mix(.55,.19,wet);\n            base*=1.-wet*.34;\n            float fleck=smoothstep(.69,.9,fine.w);\n            base=mix(base,vec3(.34,.29,.22),.33*fleck);\n            if (type==18) {\n                // Invariant radial station. Cross-track distance to the ray\n                // is asinh(sinh(r)*sin(theta)) on the dimensionless plane.\n                float r=s.polar.x*uKappa,phi=s.polar.y-s.value;\n                float arc=s.polarWidth.y*uKappa,h=max(.0002,s.polarWidth.x*uKappa);\n                float ring=grid(r,.125,.0018,h);\n                float ticks=grid(s.polar.y,TAU/60.,.006,s.polarWidth.z)*stripe(r-.493,.012,h);\n                float rays=grid(s.polar.y-.3*PI,TAU/5.,.007,s.polarWidth.z);\n                float track=max(.55*ring,max(ticks,.66*rays));\n                base=mix(base,vec3(.43,.29,.12),track*(.84+.31*grit));\n                float distanceLine=abs(signedAsinh(sinh(min(20.,r))*sin(phi)));\n                float beam=stripe(distanceLine,.0053,arc)*step(0.,cos(phi));\n                additive=vec3(.21,1.33,1.73)*beam*s.gain;\n                rough=.51;metal=.32;\n            } else if (type==1) {\n                float r=s.polar.x,theta=s.polar.y;\n                float h=max(.0002,s.polarWidth.x);\n                float ring=grid(r,.75,.009,h);\n                float inner=grid(r-.038,.75,.0028,h);\n                bool registerFloor=s.kind==2 && uTileCount>0;\n                float radial=registerFloor?abs(theta):repeatDist(theta,TAU/5.);\n                float dist=abs(signedAsinh(sinh(min(20.,uKappa*r))*sin(radial))/uKappa);\n                float ray=stripe(dist,.009,s.polarWidth.y)*(1.-smoothstep(.06,.48,s.polarWidth.y));\n                float ticks=grid(theta,TAU/120.,.003,s.polarWidth.z)\n                    *(1.-smoothstep(.024,.075,repeatDist(r,.75)))*(1.-smoothstep(.04,.18,h));\n                float mask=max(max(.76*ring,.66*inner),max(ticks,ray));\n                if (registerFloor) {\n                    float rail=stripe(s.edge-.046,.009,px);\n                    float peg=1.-smoothstep(.031,.045,r);\n                    mask=max(mask,max(.67*rail,peg));\n                }\n                mask*=1.-smoothstep(.6,.98,coarse.z*.37+.68*fine.y);\n                base=mix(base,vec3(.42,.277,.088),mask);\n                metal=mix(metal,.7,mask); rough=mix(rough,.32,mask);\n            }\n        }\n    } else if (type==3 || type==4 || type==5 || type==6 || type==9 || type==10 || type==13) {\n        // Rolled steel, phosphor bronze, chipped instrument enamel and louvered panels.\n        vec4 brush=noiseField(uv,vec2(4.,286.),fw);\n        vec4 rust=noiseField(uv+coarse.gb*.024,vec2(17.,8.),fw);\n        float oxide=smoothstep(.53,.89,rust.x*.47+fine.g*.25+coarse.z*.34);\n        float edgeWear=exp(-max(0.,s.edge)*162.);\n        base*=.94+grit*.53+.28*(brush.b-.5);\n        if (type==4) {\n            base*=1.+.22*(brush.r-.5);\n            base=mix(base,vec3(.04,.13,.093),oxide*.49);\n            rough+=.13*(brush.y-.5);\n        } else {\n            float chip=oxide*mix(.53,.92,edgeWear);\n            base=mix(base,vec3(.181,.064,.021),chip);\n            base+=edgeWear*(.042+.04*rust.y);\n            rough=mix(rough,.88,chip);\n            metal*=1.-chip;\n        }\n        if (type==6) {\n            vec2 st=s.st;\n            float rim=min(min(st.x,1.-st.x),min(st.y,1.-st.y));\n            float cut=stripe(rim-.054,.008,px)+stripe(rim-.075,.003,px);\n            float seam=grid(uv.x,.165,.0035,fw.x);\n            base*=1.-.6*sat(cut)-.23*seam;\n            float hazard=(1.-smoothstep(.077,.081,abs(st.y-.17)))*\n                  (1.-smoothstep(.415,.42,abs(st.x-.5)));\n            float paint=smoothstep(.46,.55,fract(uv.x*5.+uv.y*3.8));\n            base=mix(base,mix(vec3(.021,.024,.025),vec3(.56,.321,.059),paint),hazard*(.9-.55*oxide));\n            float windowMask=(1.-smoothstep(.125,.132,abs(st.y-.719)))*\n                  (1.-smoothstep(.336,.352,abs(st.x-.5)));\n            float wire=max(grid(uv.x+.5*uv.y,.037,.002,px),grid(uv.x-.5*uv.y,.037,.002,px));\n            base=mix(base,vec3(.017,.037,.039)+.043*wire,windowMask);\n            metal=mix(metal,.4,windowMask);\n            rough=mix(rough,.22,windowMask);\n        } else if (type==9 || type==13) {\n            float p=type==9?.047:.072;\n            float coord=type==9?uv.x:uv.y;\n            float ft=type==9?fw.x:fw.y;\n            float y=fract(coord/p);\n            float clear=1.-smoothstep(.21,.63,ft/p);\n            float groove=smoothstep(.14,.28,y)*(1.-smoothstep(.83,.98,y));\n            base*=mix(.74,.24+groove*(.95-.6*y),clear);\n            bump+=(type==9?vec2(1,0):vec2(0,1))*.29*(y-.5)*clear;\n        }\n        bump+=heightSlope*.068;\n    } else if (type==7) {\n        float band=grid(uv.x,.022,.002,fw.x);\n        base*=.93+.14*coarse.r-.15*band;\n        bump=heightSlope*.02;\n    } else if (type==8) {\n        int plate=int(coat.w+.5);\n        vec2 st=clamp(s.st,0.,1.);\n        vec3 pigment=readPlate(plate,st,s.width/s.span);\n        base*=pigment;\n        if (plate==1) {\n            vec2 p=st-.5;\n            vec2 a=vec2(cos(s.value),sin(s.value));\n            float t=dot(a,p);\n            float needle=stripe(det(a,p),.006,.004)*step(-.07,t)*step(t,.363);\n            base=mix(base,vec3(.65,.072,.019),needle);\n            base=mix(base,vec3(.3,.19,.068),1.-smoothstep(.018,.022,length(p)));\n        }\n        if (plate==4) {\n            float indicator=stripe(st.y-.94,.006,.002)*stripe(st.x-.91,.016,.002);\n            additive=vec3(1.,.18,.015)*indicator*(.5+.44*sin(2.*uTime+3.2));\n        }\n        bump=heightSlope*.034;\n    } else if (type==16) {\n        // Archival binders in a regular tessellation. Horizontal and vertical\n        // coordinates are true wall lengths even after many cell transitions.\n        float edge=s.polar.x;\n        float h=s.uv.y-s.polar.y;\n        float corner=min(uv.x,s.span.x-uv.x);\n        float column=1.-smoothstep(.072,.074,edge);\n        float jamb=1.-smoothstep(.104,.111,corner);\n        float cabinet=max(jamb,column);\n        float row=floor((uv.y-.115)/.391);\n        vec2 st=vec2(fract(uv.x/.41+.23*row),fract((uv.y-.115)/.391));\n        vec3 books=readPlate(7,st,fw/vec2(.41,.391));\n        books*=mix(vec3(1.,.93,.81),vec3(.74,1.13,1.19),hash21(vec2(row,2.)));\n        vec3 timber=vec3(.061,.067,.052)*(1.+grit+.23*(coarse.r-.5));\n        vec3 brass=vec3(.415,.22,.056)*(1.+grit*.5);\n        base=mix(books*1.47,timber,cabinet);\n        if (uv.y<.116) base=timber*.46;\n        float jambEdge=max(stripe(edge-.024,.007,fw.x),stripe(corner-.066,.009,fw.x));\n        if (edge<.045 && h>=0.) {\n            base=timber;\n            float slat=grid(uv.x,.043,.004,fw.x);\n            base*=1.-.5*slat;\n            // A symmetric five-punch register, with no repeated wayfinding arrows.\n            vec2 mark=vec2(uv.x-.5*s.span.x,h-.214);\n            if (abs(mark.y)<.083 && abs(mark.x)<.207) {\n                vec2 hole=vec2(repeatDist(mark.x,.071),mark.y);\n                float punch=1.-smoothstep(.012-max(.001,px),.016+px,length(hole));\n                float lip=stripe(length(hole)-.019,.0025,px);\n                float trim=max(stripe(abs(mark.x)-.196,.0025,fw.x),stripe(abs(mark.y)-.073,.0025,fw.y));\n                float wear=1.-smoothstep(.017,.061,px);\n                base=brass*(.47+.2*grit+wear*(.5*trim+.39*lip-.37*punch));\n                additive=vec3(1.4,.55,.15)*punch*wear*s.gain;\n            }\n        }\n        float trim=max(jambEdge,stripe(h-.046,.025,fw.y));\n        base=mix(base,brass,trim);\n        float source=max(stripe(h-.062,.009,fw.y)*step(edge,.045),\n            stripe(corner-.036,.009,fw.x)*step(.154,uv.y)*step(h,-.065));\n        additive+=vec3(2.4,.93,.245)*source*s.gain;\n        additive+=vec3(.97,.62,.33)*base*(.35+.48*exp(-abs(h)*1.78))*s.gain;\n        metal=.08+.51*trim;\n        rough=.69-.36*trim;\n        bump=.055*heightSlope;\n    } else if (type==15) {\n        // The vertical geodesic sheet is intrinsically flat. Engrave a true\n        // angle scale on that sheet, not on a billboard facing the camera.\n        float theta=s.polar.y-s.value;\n        float arc=max(.01,s.polar.x);\n        float major=grid(theta,TAU/20.,.009,px/arc);\n        float minor=grid(theta,TAU/100.,.0037,px/arc);\n        float line=max(major,minor*(1.-smoothstep(.012,.037,s.edge)));\n        float rim=stripe(s.edge-.007,.003,px);\n        base*=1.+grit*.61;\n        base*=1.-.81*line-.51*rim;\n        bump=heightSlope*.068;\n    } else {\n        base*=1.+grit*.3;\n    }\n    vec3 N=unit(s.N+s.T*bump.x+s.B*bump.y);\n    Finish m=Finish(max(base,vec3(.0003)),N,clamp(rough,.09,.98),clamp(metal,0.,1.),ao,\n        max(vec3(0),base)*glow+additive);\n    if (dial) {\n        s.polar.y+=s.value;\n        compassDial(s,m);\n    }\n    return m;\n}\nconst int MAX_LIGHTS=16;\nuniform int uLightCount;\nuniform vec4 uLightPos[MAX_LIGHTS];    // unit horizontal bearing, height, local-frame rotation\nuniform vec4 uPower[MAX_LIGHTS];       // linear RGB intensity and finite core radius\nuniform vec4 uLightInfo[MAX_LIGHTS];   // range, shadow slot, κ·horizontal light distance, haze gain\nuniform vec4 uGlow[MAX_LIGHTS];        // direction and distance at the eye\nuniform vec4 uCone[MAX_LIGHTS];        // oriented lamp axis, outer cosine\nuniform vec4 uEmitter[MAX_LIGHTS];     // inner cosine, scatter strength, sinh R, cosh R\nuniform sampler2D uShadow;\nuniform sampler2D uShadowIds;\nuniform vec4 uShadowGrid;               // slot width, slot height, number of slots, taps\nuniform vec4 uTorch;                    // intensity, cos(outer), cos(inner), radius\nuniform vec3 uTorchColor;\nuniform vec3 uFogColor;\nuniform float uDensity;\nuniform float uAmbient;\nuniform float uOcclusion;\nuniform bool uHaze;\nuniform sampler2D uReflection;\nuniform vec2 uReflect;\nuniform float uContact;\n\n// Local, screen-limited contact obscurance. A depth discontinuity on its own\n// is not a contact. Measure nearness and elevation with log_hit(neighbor).\nfloat contactAO(Surface m,float path) {\n    if (uContact<=0. || path>6.5) return 1.;\n    vec2 dims=uViewport.zw;\n    float scale=clamp(.088*dims.y/(uLens.y*path),4.,34.);\n    vec2 d=vec2(.92388,.38268);\n    float obscured=0.;\n    for (int i=0;i<8;i++) {\n        vec2 pixel=floor(gl_FragCoord.xy+d*(1.4+scale*sq((float(i)+.5)/8.)))+.5;\n        d=rotateBy(d,vec2(-.73736888,.67549029));\n        if (pixel.x<0. || pixel.y<0. || pixel.x>=dims.x || pixel.y>=dims.y) continue;\n        float s=texelFetch(uDepth,ivec2(pixel),0).r*uLens.w;\n        if (abs(s-path)>.28 || s>=uLens.w) continue;\n        vec3 D=rayThrough((2.*pixel-dims)/dims);\n        float r=uKappa*s*length(D.xy);\n        vec2 P=unit(D.xy)*radialDisc(r,exp(-r));\n        vec2 w=discRelative(m.point,P);\n        float radius=length(w);\n        if (radius<.49) {\n            float rho=2.*atanh(radius)/uKappa;\n            vec3 X=vec3(unit(w)*rho,s*D.z-m.z);\n            float dist=max(.0001,length(X));\n            float lift=max(0.,(dot(X,m.N)-.002)/dist-.032);\n            obscured+=lift*(1.-smoothstep(.035,.28,dist));\n        }\n    }\n    return 1.-min(.66,obscured*.255*uContact);\n}\n\nfloat areaFactor(float x) {\n    // x/sinh(x) = 1−x²/6+… near the vertical axis.\n    if (x<.018) return 1.-x*x/6.;\n    float a=exp(-x);\n    return 2.*x*a/(1.-a*a);\n}\nfloat coneMask(int i,vec2 back,float rho,float dz,float dist) {\n    vec4 axis=uCone[i];\n    if (axis.w< -1.) return 1.;\n    float c=dot(axis.xyz,vec3(back*rho,-dz))/dist;\n    float fade=sat((c-axis.w)/max(1.e-6,uEmitter[i].x-axis.w));\n    return fade*fade*(3.-2.*fade);\n}\nfloat readShadow(vec2 slotUV,float slot,float test,int sheet) {\n    vec2 uv=vec2(fract(slotUV.x),(slot+clamp(slotUV.y,.5/uShadowGrid.y,1.-.5/uShadowGrid.y))/uShadowGrid.z);\n    if (test<=textureLod(uShadow,uv,0.).r) return 1.;\n    // A geodesic and a totally geodesic sheet have at most one isolated\n    // intersection. Reject a re-sample of that sheet, never a curved cylinder.\n    if (sheet>0) {\n        ivec3 id=ivec3(floor(textureLod(uShadowIds,uv,0.).rgb*255.+.5));\n        if (sheet==id.x+256*id.y+65536*id.z) return 1.;\n    }\n    return 0.;\n}\nfloat visibility(float slot,vec2 az,float phase,float rho,float dz,float dist,float range,float cosI,int sheet) {\n    if (slot<0.) return 1.;\n    float theta=rho>1e-7?axisAngle(az)-phase:0.;\n    float phi=axisAngle(vec2(max(1.e-8,rho),-dz));\n    vec2 st=vec2(theta/TAU,phi/PI)+.5;\n    float slope=sqrt(max(0.,1.-cosI*cosI))/max(.22,cosI);\n    float bias=.0012+min(.024,dist*PI/uShadowGrid.y*(.15+.35*slope));\n    float test=max(0.,dist-bias)/range;\n    if (uShadowGrid.w<2.) return readShadow(st,slot,test,sheet);\n    // Bilinear interpolation of comparisons, never of depths at silhouettes.\n    vec2 uv=st*uShadowGrid.xy-.5;\n    vec2 f=fract(uv),base=(floor(uv)+.5)/uShadowGrid.xy;\n    vec2 dx=vec2(1./uShadowGrid.x,0.),dy=vec2(0.,1./uShadowGrid.y);\n    return mix(mix(readShadow(base,slot,test,sheet),readShadow(base+dx,slot,test,sheet),f.x),\n               mix(readShadow(base+dy,slot,test,sheet),readShadow(base+dx+dy,slot,test,sheet),f.x),f.y);\n}\n// Optional single scattering on the actual product geodesic. Project a lamp\n// onto the horizontal ray's Fermi baseline and integrate only a rigorous\n// enclosing interval. See docs/air.zh-CN.md for the derivation and limitations.\nuniform vec3 uAir;     // number of selected lights, quadrature order, HG g\nuniform ivec4 uAirIds;\nuniform vec4 uAirRule[16]; // Whole interval node/weight, split node/weight\nfloat sinhSmooth(float x) {\n    return abs(x)<.014?x*(1.+x*x/6.):sinh(x);\n}\nfloat scatterPhase(float mu,float g) {\n    float den=max(.0001,1.+g*g-2.*g*clamp(mu,-1.,1.));\n    return (1.-g*g)/((4.*PI)*den*sqrt(den));\n}\nvec3 airRadiance(vec3 D,float end) {\n    vec3 sum=vec3(0.);\n    float q=length(D.xy);\n    for (int j=0;j<4;j++) {\n        if (float(j)>=uAir.x) break;\n        int i=uAirIds[j];\n        vec4 lamp=uLightPos[i],info=uLightInfo[i],aux=uEmitter[i],power=uPower[i];\n        vec2 l=lamp.xy;\n        vec2 u=q>1.e-9?D.xy/q:l;\n        float cosine=dot(u,l),sine=det(u,l-u);\n        float chord=cosine>0.?sine*sine/(1.+cosine):1.-cosine;\n        float h=sine*aux.z,A=sqrt(1.+h*h);\n        float foot=signedAsinh(cosine*aux.z/A);\n        float lateral=signedAsinh(h)/uKappa,z=lamp.z;\n        float center=q*(foot/uKappa)+D.z*z;\n        float B2=sq(D.z*(foot/uKappa)-q*z)+sq(lateral);\n        float reach2=sq(info.x)-B2;\n        if (reach2<=0.) continue;\n        float reach=sqrt(reach2);\n        float nearT=max(0.,center-reach),farT=min(end,center+reach);\n        if (farT<=nearT) continue;\n        // d(light,ray(t))² ≥ B²+(t-center)². A Cauchy change of variable\n        // resolves narrow peaks near a lamp without assuming a Euclidean ray.\n        float core2=max(1.e-8,sq(power.w)),b=sqrt(B2+core2);\n        float start=atan((nearT-center)/b);\n        float finish=atan((farT-center)/b);\n        float mid=clamp(0.,start,finish);\n        // Near the axis the incoming direction can reverse abruptly. Use\n        // fixed counts on the two panels there. Blend ordered nodes and\n        // weights continuously, avoiding a discrete reallocation on motion.\n        float whole=uAir.y<2.?1.:smoothstep(.125,.375,sqrt(B2/core2));\n        float total=0.;\n        float R=info.z;\n        for (int n=0;n<16;n++) {\n            if (float(n)>=uAir.y) break;\n            vec4 node=uAirRule[n];\n            float span=node.z<0.?mid-start:finish-mid;\n            float angle=mix(mid+span*node.z,mix(start,finish,node.x),whole);\n            float delta=mix(span*node.w,(finish-start)*node.y,whole);\n            if (delta<=0.) continue;\n            float x=b*tan(angle);\n            float t=clamp(center+x,nearT,farT);\n            float d=uKappa*q*t,dz=z-D.z*t;\n            float H=A*sinhSmooth(foot-d);\n            float sh=length(vec2(H,h)),r=asinhPositive(sh);\n            float rho=r/uKappa,dist2=sq(rho)+sq(dz);\n            if (dist2>=sq(info.x)) continue;\n            float dist=sqrt(max(1.e-12,dist2));\n            float weight=sh<.014?1.-sq(r)/6.:r/sh;\n            float mu=(q*H*(weight/uKappa)+D.z*dz)/dist;\n            float incoming=1.;\n            if (info.y>=0. || uCone[i].w>=-1.) {\n                // Bearing in the lamp's parallel frame. Use an angular chord\n                // when the two high-radius hyperboloid vectors are aligned.\n                float sd=sinhSmooth(d);\n                float a=sinhSmooth(d-R)-chord*aux.w*sd;\n                vec2 back=unit(a*l-(sine*sd)*turn(l));\n                incoming=coneMask(i,back,rho,dz,dist);\n                if (incoming>0. && info.y>=0.)\n                    incoming*=visibility(info.y,back,lamp.w,rho,dz,dist,info.x,1.,0);\n            }\n            float jac=(B2+core2+x*x)/b;\n            float flux=weight*sq(1.-sq(dist2/sq(info.x)))/(dist2+core2);\n            total+=delta*jac*flux*incoming*exp(-uDensity*(dist+t))*scatterPhase(mu,uAir.z);\n        }\n        sum+=power.rgb*(aux.y*uDensity*total);\n    }\n    return sum;\n}\nvec3 response(Finish m,vec3 V,vec3 L) {\n    float nl=sat(dot(m.N,L));\n    if (nl<=0.) return vec3(0.);\n    vec3 H=unit(V+L);\n    float nv=max(.035,dot(m.N,V)), nh=sat(dot(m.N,H)), vh=sat(dot(V,H));\n    float a2=sq(sq(m.rough)),k=sq(1.+m.rough)*.125;\n    float nd=a2/max(.00001,sq(1.+nh*nh*(a2-1.)));\n    float mask=.25/max(.0001,(nl*(1.-k)+k)*(nv*(1.-k)+k));\n    vec3 f0=mix(vec3(.037),m.albedo,m.metal);\n    vec3 F=f0+(1.-f0)*pow(1.-vh,5.);\n    vec3 spec=F*min(18.,nd*mask);\n    // Intensities are in artistic units including the diffuse 1/π normalization.\n    return nl*(m.albedo*(1.-F)*(1.-m.metal)+spec);\n}\nvec3 illuminate(Surface s,Finish m,vec3 D,float path,out float shadow) {\n    vec3 V=-D;\n    float vertical=abs(s.N.z);\n    float high=sat((s.z-uLevels.x)/max(.04,uLevels.y-uLevels.x));\n    float occl=(1.-vertical)*max(exp(-max(0.,s.z-uLevels.x)*5.6),exp(-max(0.,uLevels.y-s.z)*4.9));\n    float cavity=m.ao*(1.-occl*uOcclusion*.61)*contactAO(s,path);\n    vec3 fill=mix(vec3(.159,.164,.147),vec3(.41,.59,.66),sat(.49+.45*m.N.z+.18*high));\n    vec3 F0=mix(vec3(.034),m.albedo,m.metal);\n    float fresnel=pow(1.-sat(dot(m.N,V)),4.);\n    vec3 base=m.albedo*(1.-.64*m.metal)+F0*(.2+.48*m.metal)\n        +vec3(.065,.087,.104)*fresnel*(1.-m.rough);\n    vec3 lit=fill*base*uAmbient*cavity+m.emission;\n    vec3 mist=vec3(0.);\n    // A surface footprint can saturate without shortening the light path.\n    float x=uKappa*path*length(D.xy);\n    float sx=x>26.?.5*exp(min(82.,x)):s.shc*x;\n    float cx=x>26.?sx:sqrt(1.+sx*sx);\n    vec2 u=length(D.xy)>1.e-10?normalize(D.xy):vec2(1.,0.);\n    shadow=1.;\n    for (int i=0;i<MAX_LIGHTS;i++) {\n        if (i>=uLightCount) break;\n        vec4 light=uLightPos[i],power=uPower[i],info=uLightInfo[i];\n        vec4 g=uGlow[i];\n        // The log map at the eye does not increase distance in H²×R.\n        // Its Euclidean ball is only used for conservative light rejection.\n        vec3 deltaLog=D*path-g.xyz*g.w;\n        float range2=info.x*info.x;\n        if (info.z<=56. && x<=82. && dot(deltaLog,deltaLog)<=range2*1.00002+1.e-7) {\n            // Hyperbolic haversine and both directions in the parallel frame.\n            // Never subtract two saturated Poincare radii. Only small signed\n            // radial differences and the angular chord need high precision.\n            vec4 source=uEmitter[i];\n            vec2 l=light.xy;\n            float cosine=dot(u,l),sine=det(u,l-u);\n            float chord=cosine>0.?sine*sine/(1.+cosine):1.-cosine;\n            // Avoid overflow for extremely remote, angularly separated pairs.\n            if (x+info.z>84. && chord>exp(84.-x-info.z)) continue;\n            float radial=sinhSmooth(.5*(info.z-x));\n            float halfSh=sqrt(radial*radial+.5*chord*source.z*sx);\n            float r=2.*asinhPositive(halfSh);\n            float rho=r/uKappa, dz=light.z-s.z, D2=rho*rho+dz*dz;\n            if (D2<range2) {\n                float dist=sqrt(max(.0000001,D2));\n                float dr=2.*radial*sqrt(1.+sq(radial));\n                float sh=2.*halfSh*sqrt(1.+sq(halfSh));\n                float area=halfSh<.009?1.-sq(r)/6.:r/sh;\n                vec2 toLight=(dr-chord*source.z*cx)*u+(sine*source.z)*turn(u);\n                vec3 L=vec3(toLight*(area/uKappa),dz)/dist;\n                float inc=dot(s.N,L);\n                if (inc>0.) {\n                    float fall=area*sq(1.-sq(D2/range2))/(D2+sq(power.w));\n                    float vis=1.;\n                    if (info.y>=0. || uCone[i].w>=-1.) {\n                        vec2 back=((-dr-chord*sx*source.w)*l-(sine*sx)*turn(l))/max(sh,1.e-25);\n                        fall*=coneMask(i,back,rho,dz,dist);\n                        if (info.y>=0. && fall>0.) {\n                            vis=visibility(info.y,back,light.w,rho,dz,dist,info.x,inc,s.sheet);\n                            shadow=min(shadow,vis);\n                        }\n                    }\n                    if (uEmitter[i].y>0.) fall*=exp(-uDensity*dist);\n                    lit+=power.rgb*(fall*vis*cavity)*response(m,V,L);\n                }\n            }\n        }\n        // A restrained halo around a visible lamp. Not a second shadow estimator.\n        if (uHaze && info.w>0. && uCone[i].w< -1.) {\n            vec3 delta=D-g.xyz;\n            float ray2=dot(delta,delta)*g.w*g.w;\n            if (ray2<1.45 && path>g.w-.002) {\n                float radius=max(.09,power.w);\n                float mask=smoothstep(g.w-.002,g.w+.02,path);\n                mist+=power.rgb*(info.w*.0045*mask*exp(-2.6*ray2)/(ray2+sq(radius)+.015));\n            }\n        }\n    }\n    if (uTorch.x>0.) {\n        float cone=smoothstep(uTorch.y,uTorch.z,dot(uForward,D));\n        cone=cone*(.38+.62*cone);\n        float fall=cone*uTorch.x*areaFactor(x)/(path*path+sq(uTorch.w));\n        lit+=uTorchColor*(fall*cavity)*response(m,V,V);\n    }\n    float Tr=exp(-uDensity*path);\n    Tr*=1.-smoothstep(.81,1.,path/uLens.w);\n    vec3 air=uFogColor*(.87+.32*D.z);\n    vec3 result=mix(air,lit,Tr)+mist*sqrt(Tr);\n    if (uReflect.x>0. && abs(s.z-uReflect.y)<.0002 && s.N.z>.9999) {\n        vec2 uv=gl_FragCoord.xy/uViewport.zw;\n        vec2 st=vec2(uv.x,1.-uv.y);\n        // Height reflection is an isometry of the product. Blur and local\n        // wetness are material approximations, not the visibility solution.\n        float rough=m.rough;\n        float puddle=1.-smoothstep(.17,.62,rough);\n        float edge=pow(1.-sat(dot(s.N,V)),3.);\n        vec3 mirror=textureLod(uReflection,st,.27+rough*6.6).rgb;\n        float gain=uReflect.x*(.035+.26*puddle+.42*edge)*(1.-.4*rough);\n        result=mix(result,mirror*mirror*12.,gain);\n    }\n    return result;\n}\nin vec2 vUV;\nuniform int uCellId;\nout vec4 result;\nvoid main() {\n    ivec2 pixel=ivec2(gl_FragCoord.xy);\n    ivec4 tag=ivec4(floor(texelFetch(uTags,pixel,0)*255.+.5));\n    bool repeatCell=uCellId!=0 && tag.g==255;\n    int id=repeatCell?uCellId:tag.r+256*tag.g;\n    vec3 D=rayThrough((2.*gl_FragCoord.xy-uViewport.zw)/uViewport.zw);\n    float s=texelFetch(uDepth,pixel,0).r*uLens.w;\n    if (uMode==3) {\n        float v=log(1.+s)/log(1.+uLens.w);\n        result=vec4(vec3(v),1.); return;\n    }\n    vec3 air=vec3(0.);\n    if ((uMode==0 || uMode==9) && uAir.x>0.) air=airRadiance(D,s);\n    if (uMode==9) { result=vec4(sqrt(clamp(air,0.,1.)),1.); return; }\n    if (id==0) {\n        vec3 sky=uFogColor*(.87+.32*D.z)+air;\n        result=vec4(uMode==0?sqrt(max(sky,vec3(0.))/12.):vec3(.03,.045,.05),1.);\n        return;\n    }\n    float u=repeatCell?float(tag.r+256*(tag.b&15))/4095.:float(tag.b+256*tag.a)/65535.;\n    float incidence=repeatCell?(float((tag.b>>4)+16*tag.a)/4095.-.5)*PI:0.;\n    Surface m=surfaceAt(id,u,incidence,D,s);\n    if (uMode==2) { result=vec4(.5+.5*m.N,1.); return; }\n    if (uMode==1) {\n        float line=1.-smoothstep(.24,1.36,m.edge/max(.00005,min(.04,max(m.width.x,m.width.y))));\n        float gridline=max(grid(m.uv.x,.25,.002,m.width.x),grid(m.uv.y,.25,.002,m.width.y));\n        vec3 tone=m.kind==0?vec3(.11,.23,.24):vec3(.08,.15,.18);\n        result=vec4(mix(tone+.22*gridline*vec3(.53,.94,.94),vec3(.99,.75,.32),line),1.);\n        return;\n    }\n    if (uMode==4) { result=vec4(fract(m.uv),.28,1.); return; }\n    Finish finish=materialAt(m);\n    float visibilityValue;\n    vec3 light=illuminate(m,finish,D,s,visibilityValue)+air;\n    if (uMode==5) { result=vec4(vec3(visibilityValue),1.); return; }\n    if (m.highlight>0.) {\n        light+=vec3(.37,.214,.055)*(.15+.85*exp(-max(0.,m.edge)*105.))*m.highlight;\n    }\n    // Store a bounded high range in RGBA8 (sqrt encoding). No float FBO extension.\n    result=vec4(sqrt(clamp(light/12.,0.,1.)),1.);\n}\n",
  "present": "#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\n\nconst float PI = 3.14159265358979323846;\nconst float TAU = 6.28318530717958647692;\nfloat sq(float x) { return x*x; }\nfloat sat(float x) { return clamp(x,0.,1.); }\nfloat det(vec2 a,vec2 b) { return a.x*b.y-a.y*b.x; }\nvec2 turn(vec2 d) { return vec2(-d.y,d.x); }\n// Explicit axes keep atan(y,x) independent of signed-zero handling.\n// In particular, the negative x axis has angle pi, not zero.\nfloat axisAngle(vec2 p) {\n    if (p.y==0.) return p.x<0.?PI:0.;\n    if (p.x==0.) return sign(p.y)*.5*PI;\n    return atan(p.y,p.x);\n}\nvec2 rotateBy(vec2 a,vec2 phase) { return a.x*phase+a.y*turn(phase); }\nvec2 unrotate(vec2 a,vec2 phase) { return vec2(dot(a,phase),det(phase,a)); }\nvec2 unit(vec2 a) { return a*inversesqrt(max(dot(a,a),1e-30)); }\nvec3 unit(vec3 a) { return a*inversesqrt(max(dot(a,a),1e-30)); }\nfloat asinhPositive(float x) {\n    if (x<.05) return x*(1.+x*x*(-1./6.+.075*x*x));\n    if (x>4096.) return log(x)+.69314718056;\n    return log(x+sqrt(1.+x*x));\n}\n// Avoid subtracting nearly equal numbers in (1-exp(-2x))/(1+exp(-2x)).\n// Truncate the tanh continued fraction at 7. The first missing term is x^9/99225.\nfloat smallTanh(float x) {\n    float y=x*x;\n    return x*((105.+10.*y)/(105.+y*(45.+y)));\n}\nfloat radialDisc(float r,float e) {\n    return r<.9?smallTanh(.5*r):(1.-e)/(1.+e);\n}\nfloat radialKlein(float r,float tail) {\n    return r<.45?smallTanh(r):1.-tail;\n}\nfloat sigmoidTail(float r) {\n    float e=exp(-2.*r);\n    return 2.*e/(1.+e);\n}\n// Plane E in an eye-local Klein disc. E.z = 1 − tanh(abs(signed distance)).\n// The squared chord avoids loss of all radial bits when dot(E.xy,az) ≈ 1.\nfloat planeSide(vec4 E,vec2 az,float tail,float radius,float offset) {\n    // The direct form retains small physical scales in the near-flat limit.\n    if (tail>.25) return sign(E.w)*(radius*dot(E.xy,az)-offset);\n    vec2 delta=az-E.xy;\n    return sign(E.w)*(E.z-tail-.5*(1.-tail)*dot(delta,delta));\n}\nuniform vec3 uForward;\nuniform vec3 uRight;\nuniform vec3 uUp;\nuniform vec2 uRowResidual; // signed double-precision residual at the nearest horizon/pole row\nuniform vec4 uLens;      // horizontal/vertical half-angle tangent, near, far\nuniform vec4 uViewport;  // lower left (pixels), dimensions\nuniform float uKappa;\nuniform vec2 uLevels;  // floor, ceiling relative to the current (also mirrored) eye\nuniform highp sampler2D uFaces;\nvec4 record(int index,int field) {\n    return texelFetch(uFaces,ivec2((index & 127)*8+field,index >> 7),0);\n}\nvec3 rayThrough(vec2 ndc) {\n    vec2 slopes=ndc*uLens.xy;\n    vec3 v=uForward+uRight*slopes.x+uUp*slopes.y;\n    // At most one pixel centre row can satisfy either cancellation test.\n    // Preserve the sign of small genuine slopes instead of snapping a band.\n    if (abs(v.z)<4.e-7*abs(uForward.z)) v.z=uRowResidual.x;\n    if (abs(uUp.z-uForward.z*slopes.y)<4.e-7*abs(uUp.z))\n        v.xy=turn(uRight.xy)*uRowResidual.y+uRight.xy*slopes.x;\n    return normalize(v);\n}\nuniform highp sampler2D uSource;\nuniform highp sampler2D uDepth;\nuniform highp sampler2D uNoise;\nuniform vec4 uPost;        // exposure, vignette, bloom, grain\nuniform vec4 uFocus;       // focus distance, aperture radius, max CoC pixels, edge AA\nuniform vec2 uOutputSize;  // visible canvas, independent of the working resolution\nuniform int uMode;\nin vec2 vUV;\nout vec4 result;\n\nvec3 sampleColor(vec2 uv,float level) {\n    vec3 a=textureLod(uSource,uv,level).rgb;\n    return a*a*12.;\n}\nfloat pathLength(vec2 uv) { return textureLod(uDepth,uv,0.).r*uLens.w; }\nfloat betaCoth(float beta,float s) {\n    float x=beta*s;\n    if (x<.015) return (1.+x*x/3.)/s;\n    float e=exp(-2.*x);\n    return beta*(1.+e)/(1.-e);\n}\nvec2 imageDifferential(vec3 P,vec2 slopes,vec2 factor) {\n    return (vec2(dot(P,uRight),dot(P,uUp))-slopes*dot(P,uForward))*factor;\n}\nvec3 focusPass(vec3 rgb,vec2 uv) {\n    if (uFocus.y<=.000001) return rgb;\n    float s=max(.001,pathLength(uv));\n    vec2 ndc=2.*uv-1.;\n    vec3 D=rayThrough(ndc);\n    float q=length(D.xy),beta=uKappa*q;\n    vec2 az=q<1.e-7?vec2(1,0):D.xy/q;\n    vec3 h=vec3(turn(az),0.),v=vec3(-D.z*az,q);\n    float f=uFocus.x;\n    // Jacobi field of a paraxial aperture, projected into screen coordinates.\n    vec2 radii=uFocus.y*abs(vec2(betaCoth(beta,s)-betaCoth(beta,f),1./s-1./f));\n    vec2 factor=.5*uOutputSize/(uLens.xy*max(.001,dot(D,uForward)));\n    vec2 dx=imageDifferential(h,ndc*uLens.xy,factor*radii.x);\n    vec2 dy=imageDifferential(v,ndc*uLens.xy,factor*radii.y);\n    // Oblique pinhole projection need not preserve the angle between dx and dy.\n    // Bound the entire blur ellipse by the largest singular value, not its columns.\n    float a=dot(dx,dx),b=dot(dy,dy),c=dot(dx,dy);\n    float major2=.5*(a+b+length(vec2(a-b,2.*c)));\n    if (min(major2,uFocus.z*uFocus.z)<.16) return rgb;\n    float cap=min(1.,uFocus.z*inversesqrt(max(major2,1.e-12)));\n    dx*=cap;dy*=cap;\n    // Three-node Radau rule for t = radius^2, with t=0 evaluated already.\n    // Two interleaved regular pentagons integrate angular modes 1..4 to zero.\n    // The unmasked kernel exactly preserves the centroid and covariance.\n    vec2 axis=vec2(1.,0.);\n    vec3 sum=rgb/9.;\n    float weight=1./9.;\n    for (int j=0;j<10;j++) {\n        bool outer=(j&1)!=0;\n        vec2 offset=(axis.x*dx+axis.y*dy)*(outer?.91921106079:.59586158269);\n        vec2 st=uv+offset/uOutputSize;\n        float t=pathLength(st);\n        // Suppress bleeding foreground onto a distant surface.\n        float w=(outer?.07528061254:.10249716524)*smoothstep(-.21,-.03,(t-s)/max(s,.1));\n        sum+=w*sampleColor(st,0.);\n        weight+=w;\n        axis=rotateBy(axis,vec2(.80901699437,.58778525229));\n    }\n    return sum/weight;\n}\nfloat luma(vec3 x) { return dot(x,vec3(.22,.68,.10)); }\nvec3 edgeAA(vec3 rgb) {\n    if (uFocus.w<.01) return rgb;\n    vec2 px=1./uViewport.zw;\n    vec3 a=textureLod(uSource,vUV+vec2(-.62,.62)*px,0.).rgb;\n    vec3 b=textureLod(uSource,vUV+vec2(.62,.62)*px,0.).rgb;\n    vec3 c=textureLod(uSource,vUV+vec2(-.62,-.62)*px,0.).rgb;\n    vec3 d=textureLod(uSource,vUV+vec2(.62,-.62)*px,0.).rgb;\n    vec2 gradient=vec2(luma(b+d-a-c),luma(a+b-c-d));\n    float blend=smoothstep(.042,.155,length(gradient));\n    if (blend<=0.) return rgb;\n    vec2 line=unit(turn(gradient))*.54*px;\n    vec3 filterColor=.5*(sampleColor(vUV-line,0.)+sampleColor(vUV+line,0.));\n    return mix(rgb,filterColor,.61*blend*uFocus.w);\n}\nvec3 tone(vec3 x) {\n    // Rational shoulder with a slightly lifted toe. Work in linear luminance.\n    x=max(vec3(0.),x);\n    vec3 y=x*(x+.171)/(x*(x+.635)+.115);\n    vec3 bright=vec3(1.04,1.015,.975);\n    vec3 dark=vec3(.89,.975,1.03);\n    y*=mix(dark,bright,smoothstep(.035,.78,luma(y)));\n    vec3 srgbLo=12.92*y,srgbHi=1.055*pow(y,vec3(1./2.4))-.055;\n    return mix(srgbLo,srgbHi,step(vec3(.0031308),y));\n}\nvec3 resolvePrimary() {\n    // Only use the grid resolve if BOTH dimensions survived the pixel budget.\n    // Resolve luminosity after decoding sqrt storage, before tone mapping.\n    if (all(equal(uViewport.zw,uOutputSize*2.))) {\n        ivec2 base=ivec2(gl_FragCoord.xy)*2;\n        vec3 a=texelFetch(uSource,base,0).rgb;\n        vec3 b=texelFetch(uSource,base+ivec2(1,0),0).rgb;\n        vec3 c=texelFetch(uSource,base+ivec2(0,1),0).rgb;\n        vec3 d=texelFetch(uSource,base+ivec2(1,1),0).rgb;\n        return (a*a+b*b+c*c+d*d)*3.;\n    }\n    return edgeAA(sampleColor(vUV,0.));\n}\nvoid main() {\n    if (uMode!=0) { result=vec4(textureLod(uSource,vUV,0.).rgb,1.); return; }\n    vec3 light=focusPass(resolvePrimary(),vUV);\n    if (uPost.z>0.) {\n        // Mips of sqrt intensity approximate a restrained point spread function.\n        vec3 bloom=.43*sampleColor(vUV,2.)+.36*sampleColor(vUV,3.6)+.21*sampleColor(vUV,5.);\n        float peak=max(max(bloom.r,bloom.g),bloom.b);\n        light+=uPost.z*bloom*smoothstep(.11,.85,peak);\n    }\n    vec2 pos=vUV*2.-1.;\n    float vignette=1.-uPost.y*smoothstep(.23,2.,dot(pos,pos));\n    vec3 rgb=tone(uPost.x*vignette*light);\n    float grain=texelFetch(uNoise,ivec2(gl_FragCoord.xy)&ivec2(255),0).a-.5;\n    result=vec4(clamp(rgb+grain*(1./255.+uPost.w),0.,1.),1.);\n}\n",
  "read": "#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\n\nconst float PI = 3.14159265358979323846;\nconst float TAU = 6.28318530717958647692;\nfloat sq(float x) { return x*x; }\nfloat sat(float x) { return clamp(x,0.,1.); }\nfloat det(vec2 a,vec2 b) { return a.x*b.y-a.y*b.x; }\nvec2 turn(vec2 d) { return vec2(-d.y,d.x); }\n// Explicit axes keep atan(y,x) independent of signed-zero handling.\n// In particular, the negative x axis has angle pi, not zero.\nfloat axisAngle(vec2 p) {\n    if (p.y==0.) return p.x<0.?PI:0.;\n    if (p.x==0.) return sign(p.y)*.5*PI;\n    return atan(p.y,p.x);\n}\nvec2 rotateBy(vec2 a,vec2 phase) { return a.x*phase+a.y*turn(phase); }\nvec2 unrotate(vec2 a,vec2 phase) { return vec2(dot(a,phase),det(phase,a)); }\nvec2 unit(vec2 a) { return a*inversesqrt(max(dot(a,a),1e-30)); }\nvec3 unit(vec3 a) { return a*inversesqrt(max(dot(a,a),1e-30)); }\nfloat asinhPositive(float x) {\n    if (x<.05) return x*(1.+x*x*(-1./6.+.075*x*x));\n    if (x>4096.) return log(x)+.69314718056;\n    return log(x+sqrt(1.+x*x));\n}\n// Avoid subtracting nearly equal numbers in (1-exp(-2x))/(1+exp(-2x)).\n// Truncate the tanh continued fraction at 7. The first missing term is x^9/99225.\nfloat smallTanh(float x) {\n    float y=x*x;\n    return x*((105.+10.*y)/(105.+y*(45.+y)));\n}\nfloat radialDisc(float r,float e) {\n    return r<.9?smallTanh(.5*r):(1.-e)/(1.+e);\n}\nfloat radialKlein(float r,float tail) {\n    return r<.45?smallTanh(r):1.-tail;\n}\nfloat sigmoidTail(float r) {\n    float e=exp(-2.*r);\n    return 2.*e/(1.+e);\n}\n// Plane E in an eye-local Klein disc. E.z = 1 − tanh(abs(signed distance)).\n// The squared chord avoids loss of all radial bits when dot(E.xy,az) ≈ 1.\nfloat planeSide(vec4 E,vec2 az,float tail,float radius,float offset) {\n    // The direct form retains small physical scales in the near-flat limit.\n    if (tail>.25) return sign(E.w)*(radius*dot(E.xy,az)-offset);\n    vec2 delta=az-E.xy;\n    return sign(E.w)*(E.z-tail-.5*(1.-tail)*dot(delta,delta));\n}\nuniform vec3 uForward;\nuniform vec3 uRight;\nuniform vec3 uUp;\nuniform vec2 uRowResidual; // signed double-precision residual at the nearest horizon/pole row\nuniform vec4 uLens;      // horizontal/vertical half-angle tangent, near, far\nuniform vec4 uViewport;  // lower left (pixels), dimensions\nuniform float uKappa;\nuniform vec2 uLevels;  // floor, ceiling relative to the current (also mirrored) eye\nuniform highp sampler2D uFaces;\nvec4 record(int index,int field) {\n    return texelFetch(uFaces,ivec2((index & 127)*8+field,index >> 7),0);\n}\nvec3 rayThrough(vec2 ndc) {\n    vec2 slopes=ndc*uLens.xy;\n    vec3 v=uForward+uRight*slopes.x+uUp*slopes.y;\n    // At most one pixel centre row can satisfy either cancellation test.\n    // Preserve the sign of small genuine slopes instead of snapping a band.\n    if (abs(v.z)<4.e-7*abs(uForward.z)) v.z=uRowResidual.x;\n    if (abs(uUp.z-uForward.z*slopes.y)<4.e-7*abs(uUp.z))\n        v.xy=turn(uRight.xy)*uRowResidual.y+uRight.xy*slopes.x;\n    return normalize(v);\n}\nuniform highp sampler2D uDepth;\nout vec4 result;\nvoid main() {\n    // Portable 24-bit depth readback on WebGL2 without depth-texture readPixels.\n    float d=texelFetch(uDepth,ivec2(gl_FragCoord.xy),0).r;\n    int z=int(roundEven(clamp(d,0.,1.)*16777215.));\n    result=vec4(z&255,(z>>8)&255,z>>16,255)/255.;\n}\n",
  "copy": "#version 300 es\nprecision highp float;\nprecision highp sampler2D;\nuniform sampler2D uSource;\nin vec2 vUV;\nout vec4 color;\nvoid main() {\n    color=texture(uSource,vec2(vUV.x,1.-vUV.y));\n}\n"
});

// ─── src/space.js ───
// Coordinates on the public disc are conformal. All lengths below are physical.
const TAU = 2 * Math.PI;
const HALF_PI = Math.PI / 2;
const EPS = 1e-12;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const dot2 = (a, b) => a[0] * b[0] + a[1] * b[1];
const det2 = (a, b) => a[0] * b[1] - a[1] * b[0];
const dot3 = (a, b) => dot2(a, b) + a[2] * b[2];
const sub2 = (a, b) => [a[0] - b[0], a[1] - b[1]];
const len2 = v => Math.hypot(v[0], v[1]);
const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a));
const finite = (x, where) => {
  if (!Number.isFinite(x)) throw new TypeError((where || 'Value') + ' must be finite');
  return x;
};
function positive(x, where) {
  finite(x, where);
  if (x <= 0) throw new RangeError((where || 'Length') + ' must be positive');
  return x;
}
function getKappa(curvature = -1) {
  finite(curvature, 'curvature');
  if (curvature >= 0) throw new RangeError('H² × R requires curvature < 0');
  return Math.sqrt(-curvature);
}
function point(p, where = 'point') {
  const x = finite(p?.[0] ?? p?.x, where + '.x');
  const y = finite(p?.[1] ?? p?.y, where + '.y');
  if (x*x+y*y >= 1) throw new RangeError(where + ' must lie inside the open Poincaré disc');
  return [x,y];
}
function local(c, p) {
  // (p-c)/(1-conj(c)*p) ; the differential at c has zero phase.
  const dx = p[0]-c[0], dy = p[1]-c[1];
  const r = 1-dot2(c,p), i = -det2(c,p), q = 1/(r*r+i*i);
  return [(dx*r+dy*i)*q, (dy*r-dx*i)*q];
}
function world(c, v) {
  const x = v[0]+c[0], y = v[1]+c[1];
  const r = 1+dot2(c,v), i = det2(c,v), q = 1/(r*r+i*i);
  return [(x*r+y*i)*q, (y*r-x*i)*q];
}
function klein(p) {
  const a = 2/(1+dot2(p,p));
  return [p[0]*a,p[1]*a];
}
function unitDistance(a,b) {
  const w = (1-dot2(a,a))*(1-dot2(b,b));
  return 2*Math.asinh(Math.hypot(a[0]-b[0],a[1]-b[1])/Math.sqrt(w));
}
function directedAlong(c,ux,uy,r) {
  if (Math.abs(r)<12) {
    const t=Math.tanh(.5*r);
    return world(c,[ux*t,uy*t]);
  }
  // Preserve the tail when tanh(r/2) rounds to 1, even if travelling
  // from one near-ideal endpoint back through the origin to the other.
  // Rotate to the heading frame and clear (1+e^-r) in the disk translation.
  if (r<0) { r=-r;ux=-ux;uy=-uy; }
  const a=ux*c[0]+uy*c[1],b=ux*c[1]-uy*c[0],e=Math.exp(-r);
  const m=1+a,n=(1-a)*e;
  const x=m-n,y=b*(1+e),s=m+n,t=b*(1-e);
  const scale=1/(s*s+t*t),X=(x*s-y*t)*scale,Y=(x*t+y*s)*scale;
  return [ux*X-uy*Y,uy*X+ux*Y];
}
function rayPosition(c,d,s) {
  const q=len2(d);
  return q?directedAlong(c,d[0]/q,d[1]/q,s*q):c.slice();
}
function unitAlong(origin, angle, r) {
  if (Math.abs(angle)===Math.PI) return directedAlong(origin,-1,0,r);
  if (Math.abs(angle)===HALF_PI) return directedAlong(origin,0,Math.sign(angle),r);
  return directedAlong(origin,Math.cos(angle),Math.sin(angle),r);
}
function unitLerp(a,b,t) {
  if (t === 0) return a.slice();
  if (t === 1) return b.slice();
  // Hyperboloid geodesic interpolation with positive weights. This avoids
  // moving nearly 1 in the chart of a distant endpoint and losing the midpoint.
  if (t>0 && t<1) {
    const L=unitDistance(a,b);
    if (!L) return a.slice();
    const ca=1-dot2(a,a),cb=1-dot2(b,b);
    const x=Math.sinh((1-t)*L)/ca,y=Math.sinh(t*L)/cb;
    const w=.5*(x*(2-ca)+y*(2-cb)+Math.sinh(L));
    return [(x*a[0]+y*b[0])/w,(x*a[1]+y*b[1])/w];
  }
  const w = local(a,b);
  return unitAlong(a,Math.atan2(w[1],w[0]),t*unitDistance(a,b));
}
function cameraOf(input = {}) {
  const cam = {
    position: point(input.position ?? input.pos ?? [0,0], 'camera.position'),
    yaw: wrapAngle(finite(input.yaw ?? input.heading ?? Math.PI/2,'camera.yaw')),
    pitch: finite(input.pitch ?? 0,'camera.pitch'),
    eyeHeight: finite(input.eyeHeight ?? input.z ?? 1.5, 'camera.eyeHeight'),
    fov: finite(input.fov ?? input.fovY ?? 1.12, 'camera.fov')
  };
  if (Math.abs(cam.pitch)>HALF_PI) throw new RangeError('pitch must be in [-π/2, π/2]');
  if (!(cam.fov>0.01 && cam.fov<Math.PI-0.01)) throw new RangeError('fov must be a vertical angle in radians in (0.01, π−0.01)');
  return cam;
}
function makeFrame(camera,width,height) {
  positive(width,'width'); positive(height,'height');
  const {yaw,pitch,fov} = camera;
  const x = Math.cos(yaw), y = Math.sin(yaw), a = Math.cos(pitch), b = Math.sin(pitch);
  const ty = Math.tan(0.5*fov);
  return {F:[x*a,y*a,b], R:[y,-x,0], U:[-x*b,-y*b,a],
    tx:ty*width/height,ty,width,height};
}
function cancelSum(a,b) {
  const sum=a+b;
  return Math.abs(sum)<=16*Number.EPSILON*Math.abs(a)?0:sum;
}
function rowRemainder(a,b,height) {
  if (b===0) return a;
  const row=clamp(Math.round(.5*(height-1+height*a/b)),0,height-1);
  return cancelSum(a,b*((height-2*row-1)/height));
}
function frameRay(frame,x,y) {
  const {F,R,U,width,height,tx,ty} = frame;
  const u = ((2*x+1-width)/width)*tx, v = ((height-2*y-1)/height)*ty;
  const d = 1/Math.sqrt(1+u*u+v*v);
  const forward=cancelSum(U[2],-F[2]*v);
  return [(-R[1]*forward+u*R[0])*d,(R[0]*forward+u*R[1])*d,cancelSum(F[2],v*U[2])*d];
}
function projectPoint(camera,p,z,width,height,curvature=-1) {
  const cam = cameraOf(camera), k = getKappa(curvature);
  const {F,R,U,tx,ty} = makeFrame(cam,width,height);
  const b = point(p), a = local(cam.position,b), l = len2(a);
  const rho = unitDistance(cam.position,b)/k, scale = l>0 ? rho/l : 0;
  const V = [a[0]*scale,a[1]*scale,finite(z,'z')-cam.eyeHeight];
  const depth = dot3(V,F);
  if (depth<=EPS) return null;
  const x = dot3(V,R)/(tx*depth), y = dot3(V,U)/(ty*depth);
  return {x:(x+1)*0.5*width-0.5,y:(1-y)*0.5*height-0.5,
    distance:Math.hypot(rho,V[2]),inside:Math.max(Math.abs(x),Math.abs(y))<=1};
}
function moveCamera(camera, forward, right, curvature=-1) {
  const cam = cameraOf(camera);
  const k = getKappa(curvature);
  const d = Math.hypot(finite(forward,'forward'),finite(right,'right'));
  if (!d) return cam;
  if (k*d>=12) {
    const co=Math.abs(cam.yaw)===HALF_PI?0:Math.cos(cam.yaw);
    const si=Math.abs(cam.yaw)===Math.PI?0:Math.sin(cam.yaw);
    const ux=(forward*co+right*si)/d,uy=(forward*si-right*co)/d;
    const c=cam.position,e=Math.exp(-k*d),a=c[0]*ux+c[1]*uy;
    const yaw=wrapAngle(cam.yaw-2*Math.atan2((1-e)*(c[0]*uy-c[1]*ux),1+a+(1-a)*e));
    return {...cam,position:point(directedAlong(c,ux,uy,k*d),'moved camera'),yaw};
  }
  const bearing = cam.yaw + Math.atan2(-right,forward);
  const t = Math.tanh(0.5*k*d), u = [Math.cos(bearing)*t,Math.sin(bearing)*t];
  const c = cam.position;
  const yaw = wrapAngle(cam.yaw-2*Math.atan2(det2(c,u),1+dot2(c,u)));
  return {...cam,position:point(world(c,u),'moved camera'),yaw};
}
function rayPoint(camera,dir,s,curvature=-1) {
  const cam = cameraOf(camera);
  const d = direction(dir);
  finite(s,'distance');
  const position=rayPosition(cam.position,d,s*getKappa(curvature));
  return {position,positionInDisc:dot2(position,position)<1,z:cam.eyeHeight+s*d[2]};
}
function direction(d) {
  const x = finite(d?.[0],'direction.x'), y = finite(d?.[1],'direction.y'), z = finite(d?.[2],'direction.z');
  const m = positive(Math.hypot(x,y,z),'direction length');
  return [x/m,y/m,z/m];
}

// Recenter in double precision. Compute the conformal weight without 1−|local|².
function viewPoint(c,p) {
  const v = local(c,p);
  const b = 1-dot2(c,p), a = det2(c,p);
  const conformal = (1-dot2(c,c))*(1-dot2(p,p))/(b*b+a*a);
  const q = 1+dot2(v,v);
  return {p:v, K:[2*v[0]/q,2*v[1]/q],sech:conformal/q,r:unitDistance(c,p)};
}
function radialSheet(a,b,det) {
  return Math.abs(det)<=32*Number.EPSILON*len2(a)*len2(b);
}
function segmentData(A,B) {
  const a=A.K,b=B.K;
  const det = det2(a,b), dx = b[0]-a[0], dy = b[1]-a[1];
  const scale = Math.sign(det)/(Math.hypot(dx,dy)||1);
  return {det, nx:dy*scale, ny:-dx*scale};
}
function closestKlein(a,b) {
  const v = sub2(b,a);
  const t = clamp(-dot2(a,v)/(dot2(v,v)||1),0,1);
  return Math.hypot(a[0]+v[0]*t,a[1]+v[1]*t);
}
function radialNormal(nx,ny,ux,uy,sech) {
  const r = -(nx*ux+ny*uy)*sech;
  const t = nx*uy-ny*ux;
  const f = 1/(Math.hypot(r,t)||1);
  return [(r*ux-t*uy)*f,(r*uy+t*ux)*f,0];
}
function withinRelativeHeight(dz,lo,hi) {
  return dz>=lo-EPS*Math.min(1,Math.abs(lo)) && dz<=hi+EPS*Math.min(1,Math.abs(hi));
}
function intersectVertical(A,B,segment,L,k,camera,d,lo,hi) {
  const q = len2(d);
  if (q<1e-15 || radialSheet(A.K,B.K,segment.det)) return null;
  const u = [d[0]/q,d[1]/q], sign = Math.sign(segment.det);
  let a = sign*det2(u,B.K), b = sign*det2(A.K,u);
  // The finite segment subtends the minor angle at the eye. No back extension.
  const tol=Math.min(3e-15,.002*Math.abs(segment.det)/(len2(A.K)*len2(B.K)));
  if (a < -tol*len2(B.K) || b < -tol*len2(A.K)) return null;
  a=Math.max(0,a);b=Math.max(0,b);
  const numerator=dot2(A.K,B.K)>0 ? a*dot2(u,A.K)+b*dot2(u,B.K) : Math.abs(segment.det);
  if (numerator<=0) return null;
  a*=A.sech;b*=B.sech;
  const M = Math.hypot(a+b,2*Math.sqrt(a*b)*Math.sinh(L*0.5));
  if (!M) return null;
  const sh = numerator/M;
  const distance = Math.asinh(sh)/(k*q);
  const vertical=d[2]*distance;
  if (!withinRelativeHeight(vertical,lo-camera.eyeHeight,hi-camera.eyeHeight)) return null;
  const z = camera.eyeHeight+vertical;
  const U = Math.asinh(b*Math.sinh(L)/M)/k;
  return {distance,u:U,z,normal:radialNormal(segment.nx,segment.ny,u[0],u[1],1/Math.hypot(1,sh))};
}
function hitWall(camera,dir,wall,curvature=-1) {
  const cam = cameraOf(camera), d = direction(dir), k = getKappa(curvature);
  const a = point(wall.a), b = point(wall.b);
  const A = viewPoint(cam.position,a), B = viewPoint(cam.position,b);
  const lo = finite(wall.bottom ?? wall.z0 ?? 0);
  const hi = finite(wall.top ?? wall.z1 ?? (wall.height==null?3.4:lo+wall.height));
  if (lo>hi) throw new RangeError('wall.top must be >= wall.bottom');
  if (hi===lo) return null;
  return intersectVertical(A,B,segmentData(A,B),unitDistance(a,b),k,cam,d,lo,hi);
}
// A complete geodesic defined by its origin a and positive direction a -> b.
// Its Fermi chart supplies the closest foot, BOTH ideal endpoints and the
// orientation of the developed wall, without manufacturing distant endpoints.
function orientedLine(line) {
  const a=point(line.a,'line.a'),b=point(line.b,'line.b'),t=local(a,b),len=len2(t);
  if (!(len>1e-14)) throw new RangeError('A line requires distinct a and b');
  return {a,axis:[t[0]/len,t[1]/len]};
}
function lineFrame(P,line,k) {
  const {a,axis:t}=line;
  const v=viewPoint(a,P),p=v.p;
  const h=det2(t,v.K)/v.sech;
  const ch=Math.hypot(1,h),sign=h>=-32*Number.EPSILON?1:-1;
  const foot=Math.asinh(dot2(t,v.K)/(v.sech*ch))/k;
  // Unit normal pointing from the observer to the perpendicular foot.
  // In T_a coordinates the left gradient is (Jt + h p) / cosh(distance).
  const x=-t[1]+h*p[0],y=t[0]+h*p[1],l=-sign/Math.hypot(x,y);
  const phase=-2*Math.atan2(det2(a,P),1-dot2(a,P));
  const c=Math.cos(phase)*l,s=Math.sin(phase)*l;
  const e=[c*x-s*y,s*x+c*y],sh=Math.abs(h);
  return {e,sign,foot,d:Math.asinh(sh),sh,ch,T:sh/ch,sech:1/ch};
}
function lineProbe(observer,yaw,line,curvature=-1) {
  const k=getKappa(curvature),F=lineFrame(point(observer),orientedLine(line),k);
  const u=[Math.cos(finite(yaw,'yaw')),Math.sin(yaw)];
  const cosine=dot2(F.e,u),sine=det2(F.e,u),a=Math.abs(cosine),b=Math.abs(sine);
  const angle=Math.atan2(sine,cosine),parallelAngle=Math.atan2(1,F.sh);
  // Use whichever angular component changes faster at the limit.
  const gap=F.T<.70710678?a-F.T:F.sech-b;
  const eps=32*Number.EPSILON;
  let relation,signedDistance=null,clearance=0;
  if (F.sh<=eps) {
    relation=a<=eps?'coincident':'through';
    if (relation==='through') signedDistance=0;
  } else if (Math.abs(gap)<=eps) relation='limiting';
  else if (gap>0) {
    relation='crossing';
    const delta=gap*(F.T<.70710678?a+F.T:F.sech+b);
    signedDistance=Math.sign(cosine)*Math.asinh(F.T/Math.sqrt(delta))/k;
  } else {
    relation='ultraparallel';
    const delta=-gap*(F.T<.70710678?a+F.T:F.sech+b);
    clearance=Math.asinh(F.ch*Math.sqrt(delta))/k;
  }
  return {relation,signedDistance,clearance,footDistance:F.d/k,footU:F.foot,
    normalYaw:Math.atan2(F.e[1],F.e[0]),angle,parallelAngle};
}
function intersectLine(f,cam,d,k) {
  const q=len2(d);
  if (q<1e-15) return null;
  const F=lineFrame(cam.position,f.line,k);
  if (F.sh<=32*Number.EPSILON) return null;
  const u=[d[0]/q,d[1]/q],c=dot2(F.e,u),b=det2(F.e,u);
  if (!(c>0)) return null;
  const gap=F.T<.70710678?c-F.T:F.sech-Math.abs(b);
  if (!(gap>32*Number.EPSILON)) return null;
  const delta=gap*(F.T<.70710678?c+F.T:F.sech+Math.abs(b));
  const sr=F.T/Math.sqrt(delta),s=Math.asinh(sr)/(k*q);
  const dz=s*d[2];
  if (!withinRelativeHeight(dz,f.bottom-cam.eyeHeight,f.top-cam.eyeHeight)) return null;
  return {distance:s,z:cam.eyeHeight+dz,u:F.foot+F.sign*Math.asinh(sr*b)/k,
    normal:radialNormal(F.e[0],F.e[1],u[0],u[1],1/Math.hypot(1,sr))};
}
function insideTriangle(a,b,c,p,eps=1e-13) {
  const A = det2(sub2(b,a),sub2(p,a));
  const B = det2(sub2(c,b),sub2(p,b));
  const C = det2(sub2(a,c),sub2(p,c));
  return (A>=-eps && B>=-eps && C>=-eps)||(A<=eps && B<=eps && C<=eps);
}
function lightFalloff(horizontal,dz,curvature=-1,radius=0) {
  const r = getKappa(curvature)*finite(horizontal);
  const s2 = horizontal*horizontal+finite(dz)**2+finite(radius)**2;
  return (r===0 ? 1 : r/Math.sinh(r))/s2;
}
// Parallel transport along the geodesic a -> b in the conformal chart.
// The differential of w -> (a+w)/(1+conj(a) w) gives this angle.
function transportYaw(a,b,yaw) {
  const start=point(a),end=point(b);
  return wrapAngle(finite(yaw,'yaw')-2*Math.atan2(det2(start,end),1-dot2(start,end)));
}

const math = Object.freeze({
  distance:(a,b,K=-1)=>unitDistance(point(a),point(b))/getKappa(K),
  relative:(c,p)=>local(point(c),point(p)),
  fromLocal:(c,p)=>point(world(point(c),point(p))),
  klein:p=>klein(point(p)),
  along:(p,yaw,s,K=-1)=>point(unitAlong(point(p),finite(yaw),finite(s)*getKappa(K))),
  lerp:(a,b,t)=>point(unitLerp(point(a),point(b),finite(t))),
  bearing:(a,b)=>{const w=local(point(a),point(b)); return Math.atan2(w[1],w[0]);},
  ray:(cam,x,y,width,height)=>frameRay(makeFrame(cameraOf(cam),width,height),finite(x),finite(y)),
  rayPoint, moveCamera, transportYaw, project:projectPoint, hitWall, lineProbe, lightFalloff
});

// ─── src/palette.js ───
// Input colors are display sRGB. Intensities, shading and fog are linear.
function srgb(c) {
  if (typeof c === 'string') {
    if (!/^#[0-9a-f]{6}$/i.test(c)) throw new TypeError('Expected #rrggbb color');
    return [1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255);
  }
  if (!c || c.length!==3) throw new TypeError('Expected #rrggbb or a three-component sRGB color');
  return Array.from(c,x=>clamp(finite(x,'color'),0,1));
}
function linearRGB(c) {
  return srgb(c).map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4);
}
const types = Object.freeze({
  concrete:0, stone:1, ceiling:2, steel:3, brass:4, enamel:5,
  door:6, lamp:7, plate:8, rib:9, painted:10, tile:11, matte:12,
  grille:13, terrazzo:14, scale:15, stacks:16, compass:17, survey:18, ranging:19
});
const finish = (type,color,roughness,metalness,emission=0,extra={}) =>
  Object.freeze({type,color,roughness,metalness,emission,...extra});
const library = Object.freeze({
  concrete:finish('concrete','#89897e',.84,0),
  ash:finish('concrete','#646962',.9,0),
  floor:finish('stone','#5a625f',.39,.08),
  ceiling:finish('ceiling','#606861',.87,0),
  steel:finish('steel','#414b49',.53,.55),
  black:finish('steel','#232c2c',.49,.48),
  brass:finish('brass','#b78b51',.34,.72),
  green:finish('enamel','#304d43',.47,.22),
  door:finish('door','#42554d',.48,.39),
  tungsten:finish('lamp','#ffba66',.28,.1,4.5),
  opal:finish('lamp','#b0d4d8',.3,.05,2.4),
  signal:finish('lamp','#fd3320',.36,.12,2.95),
  ready:finish('lamp','#6ad5a9',.4,.12,1.75),
  chalkboard:finish('plate','#ffffff',.93,.02,0,{plate:0}),
  gauge:finish('plate','#ffffff',.49,.29,0,{plate:1}),
  sector:finish('plate','#ffffff',.6,.14,0,{plate:2}),
  warning:finish('plate','#ffffff',.71,.14,0,{plate:3}),
  relay:finish('plate','#ffffff',.61,.24,0,{plate:4}),
  lightbox:finish('plate','#fff5d8',.56,.09,1.8,{plate:5}),
  plan:finish('plate','#fffcef',.9,0,0,{plate:6}),
  archive:finish('plate','#ffffff',.68,.05,0,{plate:7}),
  rib:finish('rib','#424a45',.55,.52),
  ochre:finish('painted','#c2964b',.56,.18),
  stripe:finish('painted','#d5c8a3',.67,.03),
  tiles:finish('tile','#5b7269',.38,.04),
  matte:finish('matte','#b6b2a4',.78,.01),
  grille:finish('grille','#343e3e',.71,.55),
  terrazzo:finish('terrazzo','#656e67',.36,.03),
  azimuth:finish('scale','#bd9457',.31,.64,.082),
  stacks:finish('stacks','#5b6151',.64,.1),
  compass:finish('compass','#b78b51',.34,.72),
  survey:finish('survey','#364744',.53,.27),
  ranging:finish('ranging','#29494a',.45,.36)
});
function material(def) {
  if (typeof def==='string') {
    if (!(Object.hasOwn(library,def))) throw new RangeError('Unknown material '+def);
    return library[def];
  }
  if (!def || typeof def!=='object') throw new TypeError('Invalid material');
  const baseline = def.base ?? 'concrete';
  if (!Object.hasOwn(library,baseline)) throw new RangeError('Unknown base material '+baseline);
  const m = {...library[baseline],...def};
  if (!Object.hasOwn(types,m.type)) throw new RangeError('Unknown material type '+m.type);
  srgb(m.color);
  m.roughness = clamp(finite(m.roughness),.03,1);
  m.metalness = clamp(finite(m.metalness),0,1);
  m.emission = Math.max(0,finite(m.emission));
  m.scale = positive(m.scale ?? 1,'material.scale');
  m.plate = clamp(Math.trunc(finite(m.plate ?? 0,'plate')),0,7);
  return Object.freeze(m);
}
function palette(overrides={}) {
  const entries = [], ids = new Map();
  for (const [name,def] of Object.entries({...library,...overrides})) {
    ids.set(name,entries.length);
    entries.push(material(def));
  }
  function add(def) {
    if (ids.has(def)) return ids.get(def);
    const m = material(def);
    ids.set(def,entries.length); entries.push(m);
    return entries.length-1;
  }
  function pack() {
    if (entries.length>1024) throw new RangeError('Limit of 1024 materials exceeded');
    const data = new Float32Array(entries.length*8);
    entries.forEach((m,i)=>data.set([...linearRGB(m.color),types[m.type],
      m.roughness,m.metalness,m.emission,m.type==='plate' ? m.plate : (m.scale ?? 1)],8*i));
    return data;
  }
  return {add,pack,entries};
}
function lamp(l,i) {
  const id = l.id ?? 'light-'+i;
  const position = point(l.position ?? l.pos,'light '+id);
  const z = finite(l.z ?? l.height ?? 2.4,'light.z');
  const color = linearRGB(l.color ?? '#ffb35e');
  const intensity = Math.max(0,finite(l.intensity ?? 3.6));
  const range = positive(l.range ?? 5.5,'light.range');
  const radius = positive(l.radius ?? .12,'light.radius');
  const flicker = clamp(finite(l.flicker ?? 0),0,1);
  const phase = finite(l.phase ?? (i*2.719));
  const haze = Math.max(0,finite(l.haze ?? 1,'light.haze'));
  const shadow = l.shadow ?? l.castShadow ?? false;
  const shadowYaw = wrapAngle(finite(l.shadowYaw ?? 0,'light.shadowYaw'));
  const scatter=Math.max(0,finite(l.scatter ?? 0,'light.scatter'));
  let spot=null;
  if (l.spot) {
    const yaw=wrapAngle(finite(l.spot.yaw ?? 0,'spot.yaw'));
    const pitch=finite(l.spot.pitch ?? 0,'spot.pitch');
    const angle=positive(l.spot.angle ?? .48,'spot.angle');
    const inner=finite(l.spot.inner ?? .67*angle,'spot.inner');
    if (Math.abs(pitch)>HALF_PI || inner<0 || !(inner<angle && angle<HALF_PI))
      throw new RangeError('Use |pitch| ≤ π/2 and 0 ≤ inner < angle < π/2 for a spotlight');
    spot={yaw,pitch,angle,inner};
  }
  return {id,position,z,color,intensity,range,radius,flicker,phase,shadow,haze,shadowYaw,spot,scatter,
    active:l.enabled!==false, source:l};
}

// ─── src/scene.js ───
// A face is an opaque finite vertical sheet, a geodesic triangle or a horizon plane.
// Scene compilation owns its arrays. No mutation of world or geometry module data.
function polygonTriangles(poly) {
  // Projective Klein coordinates preserve simple polygon topology and convexity.
  const n = poly.length;
  if (n<3) throw new RangeError('A horizontal polygon needs at least three vertices');
  const K = poly.map(klein);
  const turn = (a,b,c)=>det2(sub2(b,a),sub2(c,a));
  const scale = Math.max(...K.map(x=>len2(sub2(x,K[0]))));
  const tol = Math.max(1e-29,scale*scale*2e-14);
  let area = 0;
  for (let i=1;i<n-1;i++) area+=turn(K[0],K[i],K[i+1]);
  if (Math.abs(area)<=tol) throw new RangeError('Degenerate horizontal polygon');
  const ids = Array.from({length:n},(_,i)=>area>0?i:n-i-1);
  // Defensive validation matters for rooms authored in another module.
  function on(a,b,c) {
    return Math.abs(turn(a,b,c))<=tol && dot2(sub2(c,a),sub2(c,b))<=tol;
  }
  for (let i=0;i<n;i++) {
    const a=K[i], b=K[(i+1)%n];
    if (len2(sub2(a,b))<1e-15) throw new RangeError('Repeated vertex in horizontal polygon');
    for (let j=i+2;j<n;j++) {
      if (i===0 && j===n-1) continue;
      const c=K[j], d=K[(j+1)%n];
      if ((turn(a,b,c)*turn(a,b,d)<0 && turn(c,d,a)*turn(c,d,b)<0)
        ||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b)) {
        throw new RangeError('Horizontal polygon must be simple');
      }
    }
  }
  const out = [];
  while (ids.length>3) {
    const m=ids.length;
    let removed=false;
    for (let i=0;i<m;i++) {
      const ia=ids[(i+m-1)%m], ib=ids[i], ic=ids[(i+1)%m];
      const a=K[ia],b=K[ib],c=K[ic],g=turn(a,b,c);
      if (g < -tol) continue;
      if (g>tol) {
        if (ids.some(j=>j!==ia && j!==ib && j!==ic && insideTriangle(a,b,c,K[j],tol))) continue;
        out.push([ia,ib,ic]);
      }
      ids.splice(i,1); removed=true; break;
    }
    if (!removed) throw new Error('Could not triangulate horizontal polygon');
  }
  if (Math.abs(turn(...ids.map(i=>K[i])))>tol) out.push(ids);
  return out;
}
function boxFootprint(obj,k) {
  if (obj.vertices) return obj.vertices.map(p=>point(p));
  const center = point(obj.position ?? obj.pos,'object.position');
  const angle = finite(obj.yaw ?? obj.angle ?? 0, 'object.yaw');
  const w = positive(obj.width ?? .3,'object.width')*.5;
  const d = positive(obj.depth ?? .3,'object.depth')*.5;
  return [[-w,-d],[w,-d],[w,d],[-w,d]].map(([x,y])=>
    point(unitAlong(center,angle+Math.atan2(y,x),k*Math.hypot(x,y)),'object corner'));
}
function compileScene(source = {}, curvature = source.curvature ?? -1) {
  const k=getKappa(curvature), materials=palette(source.materials);
  const points=[], faces=[], pointKeys=new Map(), doors=[], values=new Map();
  const lights=(source.lights ?? []).map(lamp);
  if (new Set(lights.map(l=>l.id)).size!==lights.length) throw new RangeError('Duplicate light id');
  const props=[...(source.objects ?? []),...(source.mechanisms ?? []),...(source.interactables ?? []),
    ...(source.cylinders ?? []).map(c=>({...c,type:'cylinder'}))];
  const floorZ=finite(typeof source.floor==='number'?source.floor:source.floor?.z ?? 0,'floor');
  const topZ=finite(typeof source.ceiling==='number'?source.ceiling:source.ceiling?.z ?? 3.4,'ceiling');
  let serial=0,sheet=0;
  function vertex(p,cache=true) {
    const key=cache?p[0]+','+p[1]:null;
    if (cache && pointKeys.has(key)) return pointKeys.get(key);
    const v=points.length;
    points.push(p);
    if (cache) pointKeys.set(key,v);
    return v;
  }
  function flags(s,base,id) {
    return {id:s.id ?? id ?? 'face-'+serial++,mat:materials.add(s.material ?? base),
      casts:s.castShadow!==false, interactive:!!s.interactive,
      solid:s.solid!==false, value:finite(s.value ?? 0,'value'),
      gain:Math.max(0,finite(s.gain ?? 1,'gain')),payload:s.data};
  }
  function addWall(s,id,dynamic=false) {
    if (s.visible===false) return;
    const a=point(s.a ?? s.start,'wall.a'), b=point(s.b ?? s.end,'wall.b');
    const bottom=finite(s.bottom ?? s.z0 ?? floorZ,'wall.bottom');
    const top=finite(s.top ?? s.z1 ?? (s.height==null?topZ:bottom+s.height),'wall.top');
    const length=unitDistance(a,b)/k;
    if (top<bottom) throw new RangeError('wall.top is below wall.bottom');
    if (top===bottom || length<1e-12) return;
    const attr={...flags(s,'concrete',id),sheet:++sheet,door:dynamic};
    // Keep nominally equal 2.2-radius panels from gaining a second face
    // only because libm rounded the endpoint geodesic a few ulps upward.
    const count=Math.max(1,Math.ceil(length*k/2.2-2e-13));
    const fullW=positive(s.uvWidth ?? length,'uvWidth'),fullH=positive(s.uvHeight ?? top-bottom,'uvHeight');
    if (s.annulus) {
      const a=s.annulus;
      const inner=finite(a.inner ?? 0,'annulus.inner'),outer=positive(a.outer,'annulus.outer');
      if (inner<0 || inner>=outer) throw new RangeError('Require 0 ≤ inner < outer');
      attr.annulus=[inner,outer,finite(a.u ?? fullW*.5),finite(a.v ?? fullH*.5)];
    }
    let ia=vertex(a,!dynamic);
    for (let i=0;i<count;i++) {
      const ib=vertex(i+1===count?b:unitLerp(a,b,(i+1)/count),!dynamic);
      const len=length/count, L=k*len;
      faces.push({...attr,kind:0,ia,ib,bottom,top,len,L,
        chm:2*Math.sinh(.5*L)**2,sh:Math.sinh(L),
        u0:finite(s.uOffset ?? 0)+i*len,v0:finite(s.vOffset ?? 0),fullW,fullH});
      ia=ib;
    }
  }
  function addPlane(s,id,base='floor') {
    if (s.visible===false) return;
    const z=finite(s.z,'plane.z'), attr=flags(s,base,id);
    const anchor=vertex(point(s.anchor ?? [0,0],'plane.anchor'));
    const yaw=finite(s.yaw ?? 0,'plane.yaw');
    const common={...attr,sheet:++sheet,anchor,yaw,bottom:z,top:z};
    if (!s.vertices) {
      faces.push({...common,kind:2}); return;
    }
    const V=s.vertices.map(p=>point(p,'plane vertex'));
    const ids=V.map(p=>vertex(p));
    const boundary=(i,j)=>Math.abs(i-j)===1 || Math.abs(i-j)===V.length-1;
    for (const [i,j,h] of polygonTriangles(V)) {
      faces.push({...common,kind:1,ia:ids[i],ib:ids[j],ic:ids[h],
        radius:Math.max(unitDistance(V[i],V[j]),unitDistance(V[i],V[h])),
        edges:[boundary(i,j),boundary(j,h),boundary(h,i)]});
    }
  }
  // Infinite horizontal surfaces are opt-in for rooms and the default for a wall soup.
  const rooms=source.rooms ?? [];
  for (const [key,z] of [['floor',floorZ],['ceiling',topZ]]) {
    const def=source[key];
    if (def===false || def===null || (def===undefined && rooms.length>0)) continue;
    const desc=typeof def==='object'?def:{};
    const mat=typeof def==='string'?def:source[key+'Material'] ?? key;
    addPlane({...desc,z},key,mat);
  }
  for (let n=0;n<rooms.length;n++) {
    const r=rooms[n], id=r.id ?? 'room-'+n;
    const V=r.vertices.map(p=>point(p,'room vertex'));
    const floor=typeof r.floor==='number'?r.floor:r.floorZ ?? floorZ;
    const ceil=typeof r.ceiling==='number'?r.ceiling:r.ceilingZ ?? topZ;
    if (ceil<=floor) throw new RangeError('Room ceiling must be above its floor');
    if (r.floor!==false) addPlane({z:floor,vertices:V,material:r.floorMaterial,anchor:r.anchor},id+'/floor');
    if (r.ceiling!==false) addPlane({z:ceil,vertices:V,material:r.ceilingMaterial,anchor:r.anchor},id+'/ceiling','ceiling');
    if (r.walls!==false) V.forEach((a,i)=>{
      const e=(r.edges ?? r.walls)?.[i];
      if (e===false || e===null) return;
      const opts=typeof e==='string'?{material:e}:e;
      addWall({a,b:V[(i+1)%V.length],...opts,material:opts?.material ?? r.wallMaterial,
        bottom:opts?.bottom ?? opts?.z0 ?? floor,
        top:opts?.top ?? opts?.z1 ?? (opts?.height==null?ceil:undefined)},id+'/wall-'+i);
    });
  }
  for (const s of [...(source.walls ?? []),...(source.segments ?? [])]) addWall(s);
  for (const s of source.lines ?? []) {
    if (s.visible===false) continue;
    if (s.annulus) throw new RangeError('Finite annular cutouts require a wall segment');
    const bottom=finite(s.bottom ?? floorZ,'line.bottom');
    const top=finite(s.top ?? (s.height==null?topZ:bottom+s.height),'line.top');
    if (top<=bottom) throw new RangeError('Empty line height');
    faces.push({...flags(s,'concrete'),kind:5,sheet:++sheet,line:orientedLine(s),bottom,top,
      u0:finite(s.uOffset ?? 0),v0:finite(s.vOffset ?? 0),
      fullW:positive(s.uvWidth ?? 1,'uvWidth'),fullH:positive(s.uvHeight ?? top-bottom,'uvHeight')});
  }
  for (const s of [...(source.planes ?? []),...(source.slabs ?? [])]) addPlane(s);
  for (const obj of props) {
    if (obj.visible===false) continue;
    const id=obj.id ?? 'object-'+serial++;
    if (obj.a || obj.start) { addWall(obj,id); continue; }
    const lo=finite(obj.bottom ?? obj.z ?? floorZ);
    const hi=finite(obj.top ?? lo+positive(obj.height ?? .45,'object.height'));
    if (hi<=lo) throw new RangeError('Object height must be positive');
    const mat=obj.material ?? 'steel';
    if (obj.type==='cylinder') {
      const r=positive(obj.radius,'cylinder.radius');
      const R=k*r;
      if (R>12) throw new RangeError('Cylinder radius exceeds 12 curvature radii');
      const center=vertex(point(obj.position ?? obj.pos,'cylinder.position'));
      faces.push({...flags(obj,mat,id),kind:3,center,bottom:lo,top:hi,r,R,sh:Math.sinh(R),
        yaw:finite(obj.yaw ?? 0),caps:obj.caps!==false,
        fullW:TAU*Math.sinh(R)/k,fullH:hi-lo,u0:finite(obj.uOffset ?? 0),v0:0});
      continue;
    }
    const V=boxFootprint(obj,k);
    if (obj.sides!==false) V.forEach((a,i)=>{
      if (obj.sides?.[i]===false || obj.sides?.[i]===null) return;
      addWall({...obj,material:obj.sides?.[i] ?? mat,a,b:V[(i+1)%V.length],bottom:lo,top:hi},id);
    });
    if (obj.caps!==false) {
      const base={...obj,vertices:V,anchor:obj.anchor ?? obj.position ?? V[0]};
      addPlane({...base,z:hi,material:obj.topMaterial ?? mat},id);
      addPlane({...base,z:lo,material:obj.bottomMaterial ?? mat},id);
    }
  }
  const staticFaces=faces.length, staticPoints=points.length, staticSheets=sheet;
  for (const [i,s] of (source.doors ?? []).entries()) {
    const a=point(s.a,'door.a'),b=point(s.b,'door.b'),id=s.id ?? 'door-'+i;
    if (doors.some(x=>x.id===id)) throw new Error('Duplicate door id '+id);
    const bottom=finite(s.bottom ?? s.z0 ?? floorZ);
    const top=finite(s.top ?? s.z1 ?? bottom+(s.height ?? 2.35));
    if (top<=bottom || unitDistance(a,b)<EPS) throw new RangeError('Empty door '+id);
    const mode=s.mode ?? 'lift';
    if (!['lift','slide','split'].includes(mode)) throw new RangeError('Unknown door mode');
    const def={...s,material:s.material ?? 'door',interactive:s.interactive ?? true,id,a,b,bottom,top,mode,
      open:clamp(finite(s.open ?? 0,'door.open'),0,1)};
    // Validate even a fully retracted leaf now. Otherwise a later edit
    // could discover malformed cutouts halfway through refreshing all doors.
    if (s.annulus) def.annulus={...s.annulus};
    if (def.open===1) addWall({...def,uvWidth:unitDistance(a,b)/k,uvHeight:top-bottom},id,true);
    materials.add(def.material); doors.push(def);
  }
  function refreshDoors() {
    faces.length=staticFaces; points.length=staticPoints;sheet=staticSheets;
    for (const door of doors) {
      const {a,b,bottom,top,open,mode}=door;
      if (open>=1) continue;
      const w=unitDistance(a,b)/k, h=top-bottom;
      const fixed={...door,uvWidth:w,uvHeight:h};
      if (mode==='lift') {
        addWall({...fixed,bottom:bottom+h*open},door.id,true);
      } else if (mode==='slide') {
        addWall({...fixed,a:unitLerp(a,b,open)},door.id,true);
      } else {
        const l=.5*(1-open);
        addWall({...fixed,b:unitLerp(a,b,l),uOffset:.5*w*open},door.id,true);
        addWall({...fixed,a:unitLerp(a,b,1-l),uOffset:.5*w},door.id,true);
      }
    }
  }
  refreshDoors();
  const lattice=source.lattice?compileLattice(source.lattice,curvature,materials):null;
  return {source,k,curvature,materials,points,faces,lights,doors,values,refreshDoors,floorZ,topZ,lattice,
    staticFaces,staticPoints,doorRevision:0};
}
function trace(scene,camera,dir,near=0.002,far=12,filter=null,cached=null) {
  if (finite(near,'near')<0 || typeof far!=='number' || !(far>near)) throw new RangeError('Expected 0 ≤ near < far');
  const cam=cameraOf(camera), d=direction(dir), k=scene.k;
  const V=cached?.camera.position[0]===cam.position[0] && cached.camera.position[1]===cam.position[1]?
    cached.vertices:scene.points.map(p=>viewPoint(cam.position,p));
  let best=null, limit=far;
  if (scene.lattice && (!filter || filter(scene.lattice))) {
    const face=scene.lattice,h=intersectLattice(face,cam,d,near,limit);
    if (h) {
      limit=h.distance;
      best={...h,id:face.id,kind:'lattice',interactive:false,data:face.payload,
        material:scene.materials.entries[face.mat],
          position:rayPosition(cam.position,d,k*limit)};
    }
  }
  for (const face of scene.faces) {
    if (filter && !filter(face)) continue;
    let hit;
    if (!face.kind) {
      const A=V[face.ia], B=V[face.ib];
      hit=intersectVertical(A,B,segmentData(A,B),face.L,k,cam,d,face.bottom,face.top);
      if (hit && face.annulus) {
        const [inner,outer,u,v]=face.annulus;
        const r=Math.hypot(hit.u+face.u0-u,hit.z-face.bottom+face.v0-v);
        if (r<inner-EPS || r>outer+EPS) continue;
      }
    } else if (face.kind===5) {
      hit=intersectLine(face,cam,d,k);
    } else if (face.kind===3) {
      hit=intersectCylinder(V[face.center],face,d,cam,k,near,limit,scene.points[face.center],dir);
    } else {
      if (Math.abs(d[2])<1e-15) continue;
      const t=(face.bottom-cam.eyeHeight)/d[2];
      if (t<near || t>=limit) continue;
      if (face.kind===1) {
        const pos=rayPosition(cam.position,d,k*t);
        if (!(dot2(pos,pos)<1)) continue;
        // Recenter at the target to keep a distant triangle from becoming a sliver.
        // A hyperbolic ball is geodesically convex. Reject remote triangles
        // before their distant, nearly coincident directions lose all area.
        if (unitDistance(pos,scene.points[face.ia])>face.radius+2e-10) continue;
        const a=klein(local(pos,scene.points[face.ia]));
        const b=klein(local(pos,scene.points[face.ib]));
        const c=klein(local(pos,scene.points[face.ic]));
        const maxEdge=Math.max(len2(sub2(b,a)),len2(sub2(c,a)),len2(sub2(b,c)));
        if (!insideTriangle(a,b,c,[0,0],1e-13*maxEdge)) continue;
      }
      hit={distance:t,z:face.bottom,u:null,normal:[0,0,-Math.sign(d[2])]};
    }
    if (!hit || hit.distance<near || hit.distance>=limit) continue;
    limit=hit.distance;
    best={...hit,id:face.id,interactive:face.interactive,data:face.payload,
      material:scene.materials.entries[face.mat],kind:['wall','triangle','plane','cylinder','lattice','line'][face.kind],
      u:hit.u==null?null:hit.u+face.u0,
      v:hit.u==null?null:hit.z-face.bottom+face.v0,
      position:rayPosition(cam.position,d,k*limit)};
  }
  if (best) best.positionInDisc=dot2(best.position,best.position)<1;
  return best;
}

// Rare nearly tangent cylinder intersections lose the sign of the
// discriminant when the horizontal determinant cancels. Evaluate its two
// polynomial factors on a 128-bit binary grid from the original inputs,
// before normalizing the direction. All metric operations stay binary64.
function preciseCrossTrack(eye,center,dir) {
  const max=Math.max(Math.abs(dir[0]),Math.abs(dir[1]));
  const scale=2**-clamp(Math.floor(Math.log2(max)),-1023,1023);
  const fixed=x=>BigInt(Math.round(x*2**128));
  const one=1n<<256n;
  const x=fixed(eye[0]),y=fixed(eye[1]),a=fixed(center[0]),b=fixed(center[1]);
  const u=fixed(dir[0]*scale),v=fixed(dir[1]*scale);
  const dx=a-x,dy=b-y,eyeWeight=one-x*x-y*y,centerWeight=one-a*a-b*b;
  const det=eyeWeight*(u*dy-v*dx)-(dx*dx+dy*dy)*(u*y-v*x);
  return 2*Number(det)/Number(eyeWeight*centerWeight)/Math.hypot(dir[0]*scale,dir[1]*scale);
}
function intersectCylinder(C,face,d,cam,k,near,far,center,dir) {
  const q=len2(d), u=q>1e-15?[d[0]/q,d[1]/q]:[1,0];
  let h=det2(u,C.K)/C.sech;
  if (q>1e-15 && Math.abs(Math.abs(h)-face.sh)<Math.max(1e-8*(1+face.sh),512*Number.EPSILON/C.sech))
    h=preciseCrossTrack(cam.position,center,dir);
  if (Math.abs(h)>face.sh+16*Number.EPSILON*Math.max(1,face.sh)) return null;
  const a=Math.hypot(1,h);
  const foot=Math.asinh(dot2(u,C.K)/(C.sech*a));
  const half=Math.asinh(Math.sqrt(Math.max(0,(face.sh-Math.abs(h))*(face.sh+Math.abs(h))))/a);
  const low=foot-half,high=foot+half;
  let s=far,cap=0,root=1;
  if (q>1e-15) {
    for (const r of [low,high]) {
      const t=r/(q*k);
      if (t>=near && t<s && withinRelativeHeight(d[2]*t,face.bottom-cam.eyeHeight,face.top-cam.eyeHeight)) {
        s=t;root=r===low?1:-1;
      }
    }
  }
  if (face.caps && Math.abs(d[2])>1e-15) {
    for (const z of [face.bottom,face.top]) {
      const t=(z-cam.eyeHeight)/d[2],r=t*k*q;
      const tolerance=EPS*k+32*Number.EPSILON*(Math.abs(foot)+half+Math.abs(r));
      if (t>=near && t<s && r>=low-tolerance && r<=high+tolerance) {
        s=t; cap=-Math.sign(d[2]);
      }
    }
  }
  if (s===far) return null;
  const z=cam.eyeHeight+s*d[2];
  if (cap) return {distance:s,z,u:null,normal:[0,0,cap]};
  // The center's transverse coordinate h in Fermi space is invariant along
  // the ray. Do not compute a direction by subtracting two saturated radii.
  const y=clamp(h/face.sh,-1,1), x=-Math.sqrt(Math.max(0,(1-y)*(1+y)));
  const nx=x*u[0]+root*y*u[1],ny=x*u[1]-root*y*u[0];
  const b=dot2(u,C.K)/C.sech,zc=Math.hypot(a,b),e=Math.exp(-q*s*k);
  const t=(1-e)/(1+e);
  const dr=b>0?1+a*a/(zc+b)+b*2*e/(1+e):1+zc-b*t;
  const ang=2*Math.atan2(det2(cam.position,center),1-dot2(cam.position,center))+face.yaw;
  const theta=Math.atan2(root*ny,root*nx)-2*Math.atan2(h*t,dr)-ang;
  const angle=(wrapAngle(theta)+TAU)%TAU;
  return {distance:s,z,u:angle*face.sh/k,normal:[nx,ny,0]};
}

// ─── src/lattice.js ───
// An infinite periodic architecture in the simply connected cover.
// Each traversed edge is a chart transition by the half-turn about its midpoint.
// There is no global cell graph, simulated teleport delay, ray step or mesh warp.
const MAX_CROSSINGS=64;
function cellSpecification(def={},curvature=-1) {
  const k=getKappa(curvature),p=def.p ?? 6,q=def.q ?? 6;
  if (p>12 || q>12) throw new RangeError('The periodic shader supports p,q ≤ 12');
  const yaw=finite(def.yaw ?? HALF_PI,'lattice.yaw');
  const cell=regularCell({p,q,yaw,curvature});
  const bottom=finite(def.bottom ?? 0),top=finite(def.top ?? 3.4);
  const doorWidth=finite(def.doorWidth ?? cell.side*.5);
  const doorHeight=finite(def.doorHeight ?? Math.min(2.14,top-bottom));
  if (!(top>bottom && doorWidth>=0 && doorWidth<cell.side && doorHeight>=0 && doorHeight<=top-bottom))
    throw new RangeError('One centered door must fit each lattice edge');
  const h=cell.inradius*k,sh=Math.sinh(h),ch=Math.cosh(h),a=.5*k*doorWidth;
  const halfAngle=Math.atan(Math.tanh(a)/sh);
  const minGap=2*Math.asinh(sh*Math.sin(Math.PI/p-halfAngle))/k;
  const normals=Array.from({length:p},(_,i)=>[Math.cos(yaw+i*TAU/p),Math.sin(yaw+i*TAU/p)]);
  return {p,q,yaw,k,h,sh,ch,normals,a,bottom,top,doorWidth,doorHeight,side:cell.side,
    inradius:cell.inradius,minGap,maxCrossings:MAX_CROSSINGS,
    safeHorizontalDistance:(MAX_CROSSINGS-2)*minGap};
}
function compileLattice(def,curvature,materials) {
  const spec=cellSpecification(def,curvature);
  return {...spec,id:def.id ?? 'shelves',kind:4,mat:materials.add(def.material ?? 'stacks'),
    gain:finite(def.gain ?? 1),casts:def.castShadow!==false,solid:def.solid!==false,
    interactive:false,cellUV:def.cellUV===true,payload:def.data};
}
function foldIntoCell(spec,position,itinerary=null) {
  let p=point(position),rotation=0;
  const {normals,sh,ch,h}=spec;
  const radius=Math.tanh(.5*h);
  for (let step=0;step<192;step++) {
    const K=klein(p);
    let violation=sh/ch+4e-14,normal=null;
    for (const n of normals) {
      const d=dot2(n,K);
      if (d>violation) { violation=d;normal=n; }
    }
    if (!normal) return {position:p,rotation:wrapAngle(rotation),steps:step};
    if (itinerary) itinerary.push(normals.indexOf(normal));
    const m=[normal[0]*radius,normal[1]*radius];
    const w=local(m,p);
    // H_m=T_m^{-1} ◦ (−I) ◦ T_m. Track its conformal derivative as well.
    rotation+=Math.PI+2*Math.atan2(det2(m,p),1-dot2(m,p))
      +2*Math.atan2(det2(m,w),1-dot2(m,w));
    p=world(m,[-w[0],-w[1]]);
  }
  throw new RangeError('Cannot reliably recenter this point. Rebase the camera before it reaches the disc rim.');
}
function foldCamera(camera,def={},curvature=-1) {
  const cam=cameraOf(camera),spec=cellSpecification(def,curvature);
  const local=foldIntoCell(spec,cam.position);
  return {...cam,position:local.position,yaw:wrapAngle(cam.yaw+local.rotation),transitions:local.steps};
}
function intersectLattice(spec,cam,dir,near,far) {
  const q=len2(dir);
  if (q<1e-13) return null;
  const az=[dir[0]/q,dir[1]/q];
  const folded=foldIntoCell(spec,cam.position),p=folded.position;
  const angle=Math.atan2(dir[1],dir[0])+folded.rotation;
  const dx=Math.cos(angle),dy=Math.sin(angle);
  const {k,normals,sh,ch}=spec;
  const w=2/(1-dot2(p,p));
  let x=p[0]*w,y=p[1]*w,t=w-1;
  const b=p[0]*dx+p[1]*dy;
  let u=dx+x*b,v=dy+y*b,r=x*dx+y*dy;
  let total=0,previous=-1;
  for (let hop=0;hop<MAX_CROSSINGS;hop++) {
    let edge=-1,lambda=1;
    for (let i=0;i<spec.p;i++) {
      if (i===previous) continue;
      const n=normals[i];
      const a=Math.max(0,t*sh-(x*n[0]+y*n[1])*ch);
      const speed=(u*n[0]+v*n[1])*ch-r*sh;
      if (speed>0 && a<lambda*speed) {edge=i;lambda=a/speed;}
    }
    if (edge<0) return null;
    const [nx,ny]=normals[edge];
    total+=Math.atanh(lambda);
    const distance=total/(k*q),z=cam.eyeHeight+dir[2]*distance;
    if (distance>=far || (z>spec.top && dir[2]>=0) || (z<spec.bottom && dir[2]<=0)) return null;
    const g=1/Math.sqrt(1-lambda*lambda);
    const a=((y+lambda*v)*nx-(x+lambda*u)*ny)*g;
    const c=Math.hypot(1,a),ell=Math.asinh(a);
    let S=((v+lambda*y)*nx-(u+lambda*x)*ny)*g/c;
    let C=(((u+lambda*x)*nx+(v+lambda*y)*ny)*ch-(r+lambda*t)*sh)*g;
    const scale=1/Math.hypot(S,C);
    S*=scale;C*=scale;
    if (distance>=near && z>=spec.bottom && z<=spec.top &&
        (Math.abs(ell)>=spec.a || z>=spec.bottom+spec.doorHeight)) {
      return {distance,z,u:ell/k+.5*spec.side,v:z-spec.bottom,transitions:hop,
        normal:[-C*az[0]-S*az[1],-C*az[1]+S*az[0],0]};
    }
    // X'=cosh(ell)M−sinh(ell)T, U'=−C N−S T(−ell). This orthogonal
    // re-expansion prevents a cumulative drift in |X|, |U| and <X,U>.
    const longitudinal=-C*ch+S*a*sh;
    x=nx*sh*c+ny*a; y=ny*sh*c-nx*a; t=ch*c;
    u=nx*longitudinal+ny*S*c;v=ny*longitudinal-nx*S*c;r=-C*sh+S*a*ch;
    previous=edge;
  }
  return null;
}

// ─── src/archive.js ───
// A floating chart with an exact address for the {6,6} archive.
// Standard Lorentz coordinates are diag(sqrt(2),sqrt(6),1) times address
// coordinates. Edge midpoint half-turns preserve diag(2,6,-1) over Z.
function archiveChart(curvature=-1) {
  const spec=cellSpecification({p:6,q:6,yaw:HALF_PI},curvature);
  const identity=[1n,0n,0n,0n,1n,0n,0n,0n,1n];
  const gates=[[0n,2n],[-1n,1n],[-1n,-1n],[0n,-2n],[1n,-1n],[1n,1n]].map(([a,b])=>[
    -1n-3n*a*a,-3n*a*b,3n*a,
    -a*b,-1n-b*b,b,
    -6n*a,-6n*b,5n
  ]);
  let chart=identity,steps=0,transform=null;
  function change(edge) {
    const G=gates[edge],next=Array(9);
    for (let i=0;i<9;i+=3) for (let j=0;j<3;j++)
      next[i+j]=G[i]*chart[j]+G[i+1]*chart[j+3]+G[i+2]*chart[j+6];
    chart=next;steps++;transform=null;
  }
  function centerDistance() {
    const T=chart[8];
    if (T<1n<<52n) return Math.acosh(Number(T))/spec.k;
    const shift=T.toString(2).length-52;
    return (Math.log(Number(T>>BigInt(shift)))+(shift+1)*Math.LN2)/spec.k;
  }
  function localTransform() {
    if (transform) return transform;
    if (chart[8]>BigInt(Math.floor(Math.cosh(24))))
      throw new RangeError('Entrance beyond 24 curvature radii. Cull its finite objects before converting to disk points.');
    const t=Number(chart[8]);
    const origin=[Math.SQRT2*Number(chart[2])/(1+t),Math.sqrt(6)*Number(chart[5])/(1+t)];
    // For L=Boost(origin) R, trace(L_xy) and the antisymmetric part of
    // L_xy equal (1+Ltt) times cos and sin. No subtraction of a large boost.
    const x=Number(chart[0]+chart[4]);
    const y=Number(3n*chart[3]-chart[1])/Math.sqrt(3);
    const h=1/Math.hypot(x,y);
    return transform={origin,x:x*h,y:y*h,angle:Math.atan2(y,x)};
  }
  function rotate(p,t) {
    const v=point(p);
    return [v[0]*t.x-v[1]*t.y,v[1]*t.x+v[0]*t.y];
  }
  return Object.freeze({
    get matrix() {return chart.slice();},
    get steps() {return steps;},
    get atEntry() {return chart[8]===1n;},
    get centerDistance() {return centerDistance();},
    get returnGate() {
      if (chart[8]===1n) return null;
      let best=chart[8],index=-1;
      for (let i=0;i<6;i++) {
        const G=gates[i];
        const next=G[6]*chart[2]+G[7]*chart[5]+G[8]*chart[8];
        if (next<best) {best=next;index=i;}
      }
      if (index<0) throw new Error('Archive address has no descending edge');
      const n=spec.normals[index],v=Math.tanh(spec.h/2);
      return {index,position:[v*n[0],v*n[1]]};
    },
    reset() {chart=identity;steps=0;transform=null;},
    rebase(camera) {
      const cam=cameraOf(camera),sequence=[];
      const folded=foldIntoCell(spec,cam.position,sequence);
      for (const edge of sequence) change(edge);
      return {...cam,position:folded.position,yaw:wrapAngle(cam.yaw+folded.rotation),transitions:sequence.length};
    },
    map(p) {
      const t=localTransform();
      return point(world(t.origin,rotate(p,t)),'reprojected entrance point');
    },
    heading(p,yaw=0) {
      const t=localTransform(),w=rotate(p,t);
      return wrapAngle(finite(yaw)+t.angle-2*Math.atan2(det2(t.origin,w),1+dot2(t.origin,w)));
    }
  });
}

// ─── src/builders.js ───
// Independent artist tools for the sample, not a dependency on FP.geometry.
function regularCell({p=5,q=4,curvature=-1,center=[0,0],yaw=HALF_PI}={}) {
  if (!Number.isInteger(p) || !Number.isInteger(q) || Math.min(p,q)<3 || 1/p+1/q>=.5)
    throw new RangeError('Use integers p,q ≥ 3 with 1/p + 1/q < 1/2');
  if (p>256 || q>256) throw new RangeError('Use at most 256 sides/cells per vertex');
  const c=point(center), k=getKappa(curvature),A=Math.PI/p,B=Math.PI/q;
  const R=Math.acosh(1/(Math.tan(A)*Math.tan(B)));
  const r=Math.acosh(Math.cos(B)/Math.sin(A));
  const side=2*Math.acosh(Math.cos(A)/Math.sin(B))/k;
  const vertices=Array.from({length:p},(_,i)=>unitAlong(c,finite(yaw)+(2*i-1)*A,R));
  return {center:c,vertices,inradius:r/k,circumradius:R/k,side,angle:2*B};
}
function reflection(a,b) {
  const m=unitLerp(a,b,.5),v=local(m,b);
  const angle=2*Math.atan2(v[1],v[0]),x=Math.cos(angle),y=Math.sin(angle);
  return p=>{
    const w=local(m,p);
    return world(m,[x*w[0]+y*w[1],y*w[0]-x*w[1]]);
  };
}
function tessellate({p=5,q=4,center=[0,0],yaw=HALF_PI,curvature=-1,
    layers=3,maxCells=1024,radius=Infinity}={}) {
  if (!Number.isInteger(layers) || layers<0 || layers>10) throw new RangeError('layers must be 0…10');
  if (!Number.isInteger(maxCells) || maxCells<1 || maxCells>20000) throw new RangeError('maxCells must be 1…20000');
  if (!(radius>0)) throw new RangeError('radius must be positive');
  const k=getKappa(curvature), c=point(center),template=regularCell({p,q,yaw,curvature});
  const cells=[],edges=[],seen=new Map(),sides=new Map(),corners=new Map();
  let truncated=false;
  // Work around (0,0), then apply the requested isometry. Hash keys are for
  // deduplication within this bounded preview, not for the infinite tiling graph.
  const key=p=>Math.round(p[0]*1e8)+'/'+Math.round(p[1]*1e8);
  function offer(origin,V,layer) {
    const label=key(origin);
    if (seen.has(label)) return seen.get(label);
    const r=unitDistance([0,0],origin);
    if (r>radius*k+1e-9 || layer>layers) return null;
    if (r>10 || cells.length>=maxCells) { truncated=true; return null; }
    const id=cells.length;
    const cell={id,layer,center:origin,vertices:V,neighbors:Array(p).fill(null),edgeIds:[]};
    seen.set(label,id);cells.push(cell);
    return id;
  }
  offer(template.center,template.vertices,0);
  for (let i=0;i<cells.length;i++) {
    const cell=cells[i],V=cell.vertices;
    for (let j=0;j<p;j++) {
      const a=V[j],b=V[(j+1)%p],ka=key(a),kb=key(b),label=ka<kb?ka+'~'+kb:kb+'~'+ka;
      let edge=sides.get(label);
      if (!edge) {
        edge={id:edges.length,a,b,cells:[i]};
        edges.push(edge);sides.set(label,edge);
      } else if (edge.cells[0]!==i) edge.cells.push(i);
      cell.edgeIds.push(edge.id);
      if (cell.layer<layers && edge.cells.length===1) {
        const reflect=reflection(a,b);
        offer(reflect(cell.center),V.map(reflect).reverse(),cell.layer+1);
      }
    }
  }
  function canonical(p) {
    const id=key(p);
    if (!corners.has(id)) corners.set(id,world(c,p));
    return corners.get(id);
  }
  for (const cell of cells) {
    cell.center=world(c,cell.center);
    cell.vertices=cell.vertices.map(canonical);
    cell.neighbors=cell.edgeIds.map(e=>edges[e].cells.find(i=>i!==cell.id) ?? null);
  }
  for (const e of edges) { e.a=canonical(e.a); e.b=canonical(e.b); }
  return {cells,edges,truncated,side:template.side,inradius:template.inradius,
    circumradius:template.circumradius};
}
function opening({a,b,bottom=0,top=3.3,width,height=2.24,material='concrete',id='gate',
    curvature=-1,offset=.5}={}) {
  const length=math.distance(a,b,curvature);
  const w=positive(width ?? .75*length,'opening.width')/length;
  finite(top);finite(bottom);finite(offset);positive(height,'opening.height');
  if (offset-w/2 < -EPS || offset+w/2>1+EPS || height>top-bottom+EPS)
    throw new RangeError('Opening must fit inside the wall');
  const left=math.lerp(a,b,clamp(offset-w/2,0,1));
  const right=math.lerp(a,b,clamp(offset+w/2,0,1));
  const walls=[
    {id:id+'/A',a,b:left,bottom,top,material},
    {id:id+'/B',a:right,b,bottom,top,material}
  ];
  if (bottom+height<top) walls.push({id:id+'/lintel',a:left,b:right,bottom:bottom+height,top,material});
  return {walls,door:{id,a:left,b:right,bottom,top:bottom+height,material:'door'}};
}
function createTestScene({curvature=-1}={}) {
  const polygon=regularCell({curvature});
  const V=polygon.vertices,ceil=3;
  const gate=opening({a:V[0],b:V[1],width:.74*polygon.side,height:2.24,top:ceil,curvature});
  const room={id:'pentagon',vertices:V,edges:[false,'concrete','tiles','concrete','ash'],floor:0,ceiling:ceil};
  const camera={position:unitAlong([0,0],-HALF_PI,.26),yaw:HALF_PI,pitch:-.125,eyeHeight:1.42,fov:1.26};
  return {curvature,camera,rooms:[room],walls:gate.walls,
    doors:[{...gate.door,mode:'split',open:0}],
    lights:[{id:'bench',position:[0,0],z:2.22,color:'#ffd096',intensity:1.2,shadow:true}],
    metadata:{name:'正交五边形 · {5,4}',...polygon}};
}
const builders=Object.freeze({regularCell,tessellate,opening,cellSpecification,foldCamera,archiveChart,
  reflect:(a,b,p)=>reflection(point(a),point(b))(point(p)),
  footprint:(obj,K=-1)=>boxFootprint(obj,getKappa(K))});

// ─── src/assets.js ───
// Metric construction library. Every result is ordinary Scene data. No GL state,
// object registry, FP.world dependency or assignment to a host scene.
const assetLists=Object.freeze(['walls','cylinders','objects','slabs','lights','doors']);
function fragment(curvature=-1) {
  getKappa(curvature);
  return {curvature,...Object.fromEntries(assetLists.map(k=>[k,[]]))};
}
function assetBase(input) {
  const {id,curvature=-1,yaw=0}=input;
  if (!(typeof id==='string' && id.length || Number.isFinite(id))) throw new TypeError('Supply a unique asset id');
  const k=getKappa(curvature),pos=point(input.position,'asset.position');
  finite(yaw,'asset.yaw');
  const data=fragment(curvature);
  // Each face at depth d is fully geodesic. The right axis is transported
  // along its common perpendicular. Equal depths share the same support.
  function onFace(distance,d=0) {
    const c=d===0?pos:unitAlong(pos,yaw,k*d);
    return point(unitAlong(c,transportYaw(pos,c,yaw+HALF_PI),k*distance),'asset corner');
  }
  const attr={solid:input.solid ?? false,castShadow:input.castShadow ?? true};
  const main={...attr,id,interactive:input.interactive ?? false,data:input.data,value:finite(input.value ?? 0)};
  return {data,curvature,k,pos,onFace,attr,main,yaw,id};
}
function makePanel(input={}) {
  const {data,onFace,attr,main,id}=assetBase(input);
  const {z=1.43,width=.76,height=.76,depth=.054,rim=.032,material='gauge',
    housing='steel',trim='brass',screws=true}=input;
  finite(z);positive(width,'panel.width');positive(height,'panel.height');
  positive(depth,'panel.depth');positive(rim,'panel.rim');
  const x=.5*width,y=.5*height,U=x+rim,V=y+rim;
  const corners=[onFace(-U),onFace(U),onFace(U,-depth),onFace(-U,-depth)];
  data.objects.push({...attr,id:id+'/box',vertices:corners,bottom:z-V,top:z+V,
    material:housing,sides:[false,housing,housing,housing]});
  const strip=(left,right,lo,hi,mat,flags)=>data.walls.push({...flags,
    a:onFace(left),b:onFace(right),bottom:z+lo,top:z+hi,material:mat});
  strip(-x,x,-y,y,material,main);
  strip(-U,U,y,V,trim,{...attr,id:id+'/cap'});
  strip(-U,U,-V,-y,trim,{...attr,id:id+'/sill'});
  strip(-U,-x,-y,y,trim,{...attr,id:id+'/left'});
  strip(x,U,-y,y,trim,{...attr,id:id+'/right'});
  if (screws) for (const i of [-1,1]) for (const j of [-1,1]) {
    const u=i*(x+.5*rim),v=j*(y+.5*rim),r=.239*rim,d=.083*rim;
    data.walls.push({...attr,id:id+'/rivet'+i+','+j,castShadow:false,material:'black',
      a:onFace(u-r,d),b:onFace(u+r,d),bottom:z+v-r,top:z+v+r,annulus:{outer:r}});
  }
  return data;
}
function makeAzimuthRing(input={}) {
  const {data,onFace,main,attr,id,k}=assetBase(input);
  const {z=1.46,radius=.56,width=.067,material='azimuth',edge='tungsten',
    ceiling=null}=input;
  finite(z,'ring.z');positive(radius,'ring.radius');positive(width,'ring.width');
  if (width>=radius) throw new RangeError('Ring needs 0 < width < radius');
  const face={a:onFace(-radius),b:onFace(radius),bottom:z-radius,top:z+radius};
  const bore=radius-width,border=edge===false?bore:bore+.145*width;
  data.walls.push({...main,...face,material,annulus:{inner:border,outer:radius}});
  if (edge!==false) data.walls.push({...attr,...face,id:id+'/inner',material:edge,
    annulus:{inner:bore,outer:border},castShadow:false});
  if (ceiling!=null) {
    if (finite(ceiling,'ring.ceiling')<=z+radius) throw new RangeError('Ceiling must clear ring');
    const u=.51*radius,bottom=z+Math.sqrt(radius*radius-u*u);
    const r=Math.min(.1*width,.009/k);
    for (const side of [-1,1]) data.cylinders.push({...attr,id:id+'/wire'+side,material:'steel',
      position:onFace(u*side),radius:r,bottom,top:ceiling,castShadow:false});
  }
  return data;
}
function makeCompass(input={}) {
  const {data,pos,yaw,id,main,attr,k}=assetBase(input);
  const {bottom=.001,height=.069,radius=.262}=input;
  finite(bottom,'compass.bottom');positive(height,'compass.height');positive(radius,'compass.radius');
  if (k*radius*1.145>12) throw new RangeError('Compass is too large');
  const piece=(suffix,mat,r,lo,hi)=>data.cylinders.push({...attr,position:pos,yaw,
    radius:r*radius,bottom:bottom+lo*height,top:bottom+hi*height,material:mat,
    ...(suffix?{id:id+suffix}:main)});
  piece('/foot','black',1.145,0,.4);
  piece('/collar','brass',1.076,.4,.81);
  piece('','compass',1,.81,1);
  return data;
}
function makePendant(input={}) {
  const {data,pos,id,k,main,attr}=assetBase(input);
  const {z=2.37,ceiling=3.4,radius=.102,material='tungsten',light={}}=input;
  finite(z,'pendant.z');positive(radius,'pendant.radius');finite(ceiling,'pendant.ceiling');
  if (z+1.6*radius>=ceiling || k*radius*1.41>12) throw new RangeError('Pendant does not fit');
  function piece(suffix,mat,r,lo,hi) {
    data.cylinders.push({...attr,position:pos,material:mat,radius:radius*r,
      bottom:z+radius*lo,top:hi==null?ceiling:z+radius*hi,
      ...(suffix?{id:id+suffix}:main),castShadow:false});
  }
  piece('/flex','black',.092,1.56,null);
  piece('/cap','brass',.47,.89,1.56);
  piece('/hood','steel',1.41,.45,.89);
  piece('',material,1,-.45,.45);
  piece('/lip','brass',1.08,-.6,-.45);
  if (light!==false) {
    const colors={tungsten:'#ffbc79',opal:'#afd9e2',signal:'#ff4525',ready:'#8cffbd'};
    const source={color:colors[material] ?? '#ffcb8d',intensity:1.4,radius:1.17*radius,shadow:true,
      ...light,id:id+'/light',position:pos.slice(),z};
    lamp(source,0);data.lights.push(source);
  }
  return data;
}
function makeRailing(input={}) {
  const {a,b,id,curvature=-1,bottom=0,height=.94,spacing=.44,
    radius=.024,material='steel',rail='brass',solid=true,castShadow=true}=input;
  const {data,attr}=assetBase({...input,position:a,solid,castShadow});
  const length=math.distance(a,b,curvature);
  finite(bottom,'railing.bottom');positive(height,'railing.height');positive(spacing,'railing.spacing');
  positive(radius,'railing.radius');
  const n=Math.ceil(length/spacing);
  if (!n || n>512 || length/n<=radius*2 || height<=radius*5 || getKappa(curvature)*radius>12)
    throw new RangeError('Railing needs 1..512 nonoverlapping spans and sufficient height');
  for (let j=0;j<=n;j++) {
    data.cylinders.push({...attr,id:id+'/post'+j,position:math.lerp(a,b,j/n),radius,
      bottom,top:bottom+height-1.8*radius,material});
  }
  data.walls.push({...attr,id,a:point(a),b:point(b),bottom:bottom+height-1.8*radius,
    top:bottom+height,material:rail,interactive:!!input.interactive,data:input.data});
  data.walls.push({...attr,id:id+'/tie',a:point(a),b:point(b),bottom:bottom+.5*height-radius,
    top:bottom+.5*height,material});
  return data;
}
function combineAssets(...parts) {
  const data=fragment(parts[0]?.curvature),ids=new Set();
  for (const part of parts) {
    if (part.curvature!==data.curvature) throw new RangeError('Cannot combine assets at different curvatures');
    for (const list of assetLists) for (const entity of part[list] ?? []) {
      if (ids.has(entity.id)) throw new RangeError('Duplicate asset component '+entity.id);
      ids.add(entity.id);data[list].push(entity);
    }
  }
  return data;
}
const assets=Object.freeze({panel:makePanel,azimuthRing:makeAzimuthRing,compass:makeCompass,
  pendant:makePendant,railing:makeRailing,combine:combineAssets});

// ─── src/batch.js ───
// Conservative projection of log-space directions. See architecture §4.
// A data record occupies 8 RGBA32F texels, 128 records per texture row.
// Record zero is reserved for the sky. No fixed per-ray or per-tile list limit.
const ROW_RECORDS=128, STRIDE=8*4, TEX_WIDTH=ROW_RECORDS*8;
const FULL=[-1,-1,1,1];

function edgeMetric(a,b,sh) {
  const dx=b.K[0]-a.K[0], dy=b.K[1]-a.K[1];
  const det=det2(a.K,b.K);
  const d=Math.hypot(dx,dy);
  const orientation=det<0?-1:1, scale=orientation/(d||1);
  // sinh(distance to supporting geodesic) from its Lorentz unit normal.
  const h=Math.asinh(Math.abs(det)/(a.sech*b.sech*sh||Number.MIN_VALUE));
  const foot=a.K[0]*dx+a.K[1]*dy<=0 && b.K[0]*dx+b.K[1]*dy>=0;
  const min=Math.min(a.r,b.r,foot?h:Infinity);
  const e=Math.exp(-2*h);
  return {nx:dy*scale,ny:-dx*scale,det,orientation,min,delta:2*e/(1+e),tanh:Math.tanh(h)};
}
function boundaryMetric(a,b) {
  const m=Math.sqrt(a.sech*b.sech);
  const dx=a.K[0]-b.K[0],dy=a.K[1]-b.K[1],dw=a.sech-b.sech;
  // (K,sech) lies on the upper hemisphere. Its squared chordal length gives
  // cosh(L)−1 without cancellation, even for a short, nearly radial segment.
  const cm=(dx*dx+dy*dy+dw*dw)/(2*m*m);
  return edgeMetric(a,b,Math.sqrt(cm*(2+cm)));
}
function viewData(scene,camera,doorsOnly=false,reuse=null) {
  const eye=camera.position;
  // Door points and faces always form a suffix; no static record references
  // them. The retained eye view also supplies CPU pick() between two frames.
  const vertices=reuse?.vertices ?? [],items=reuse?.items ?? [];
  if (reuse) {vertices.length=scene.staticPoints;items.length=reuse.staticItems;}
  for (let i=doorsOnly?scene.staticPoints:0;i<scene.points.length;i++)
    vertices[i]=viewPoint(eye,scene.points[i]);
  let staticItems=doorsOnly?items.length:-1;
  for (let i=doorsOnly?scene.staticFaces:0;i<scene.faces.length;i++) {
    if (i===scene.staticFaces) staticItems=items.length;
    const face=scene.faces[i];
    const lo=face.bottom-camera.eyeHeight, hi=face.top-camera.eyeHeight;
    if (face.kind===5) {
      const L=lineFrame(eye,face.line,scene.k);
      if (L.sh<=32*Number.EPSILON) continue;
      // The ideal endpoints span the *complete* Klein chord. The limits of
      // the height term at both endpoints are zero, hence rmax=Infinity.
      const poly=[-1,1].map(sign=>{
        const e=L.e,K=[L.T*e[0]-sign*L.sech*e[1],L.T*e[1]+sign*L.sech*e[0]];
        return {K,p:K};
      });
      items.push({face,lo,hi,poly,rmin:L.d,rmax:Infinity,support:L});continue;
    }
    if (face.kind===2) {
      items.push({face,lo,hi,poly:null,rmin:0,rmax:Infinity}); continue;
    }
    if (face.kind===3) {
      const c=vertices[face.center];
      const rmin=Math.max(0,c.r-face.R),rmax=c.r+face.R;
      let poly=null;
      if (rmin>1e-10) {
        // Klein tangent cone, then a tight rectangle in (radial,transverse).
        const h=clamp(face.sh/Math.sinh(c.r),0,1);
        const x0=Math.tanh(rmin)*Math.sqrt(1-h*h), x1=Math.tanh(rmax), b=x1*h;
        const ux=c.p[0]/len2(c.p),uy=c.p[1]/len2(c.p);
        poly=[[x0,-b],[x1,-b],[x1,b],[x0,b]].map(([x,y])=>{
          const K=[ux*x-uy*y,uy*x+ux*y];
          return {K,p:K};
        });
      }
      items.push({face,lo,hi,poly,rmin,rmax}); continue;
    }
    const a=vertices[face.ia], b=vertices[face.ib];
    if (!face.kind) {
      const line=edgeMetric(a,b,face.sh);
      if (radialSheet(a.K,b.K,line.det)) continue;
      items.push({face,lo,hi,poly:[a,b],rmin:line.min,rmax:Math.max(a.r,b.r),line});
    } else {
      const c=vertices[face.ic], e0=boundaryMetric(a,b),e1=boundaryMetric(b,c),e2=boundaryMetric(c,a);
      const inside=e0.det>=0 && e1.det>=0 && e2.det>=0;
      items.push({face,lo,hi,poly:[a,b,c],rmin:inside?0:Math.min(e0.min,e1.min,e2.min),
        rmax:Math.max(a.r,b.r,c.r),edges:[e0,e1,e2]});
    }
  }
  return {vertices,items,staticItems:staticItems<0?items.length:staticItems,
    camera:{...camera,position:eye.slice()}};
}
function gFactor(r,k) {
  return r<1e-8?k:k*Math.tanh(r)/r;
}
function projectionBounds(item,frame,k,clipW=1e-10*Math.min(k,1)) {
  const {poly,rmin,rmax,lo,hi}=item;
  if (!poly) return FULL;
  const g0=gFactor(rmax,k),g1=gFactor(rmin,k);
  const low=lo*(lo<0?g1:g0), high=hi*(hi<0?g0:g1);
  const {R,F,U,tx,ty}=frame;
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
  const n=poly.length;
  let anyFront=false, anyBehind=false;
  const pts=[];
  function accept(x,y,w) {
    const sx=x/w,sy=y/w;
    x0=Math.min(x0,sx); x1=Math.max(x1,sx);
    y0=Math.min(y0,sy); y1=Math.max(y1,sy);
  }
  for (let j=0;j<2;j++) {
    const h=j?high:low;
    for (let i=0;i<n;i++) {
      const v=poly[i].K;
      const x=dot2(R,v)/tx, y=(dot2(U,v)+h*U[2])/ty, w=dot2(F,v)+h*F[2];
      pts.push([x,y,w]);
      if (w>=clipW) { anyFront=true; accept(x,y,w); }
      else anyBehind=true;
    }
  }
  if (!anyFront) return null;
  if (anyBehind) {
    // Extreme values of the linear-fractional projection occur at clipped vertices.
    function cross(a,b) {
      if ((a[2]>=clipW)===(b[2]>=clipW)) return;
      const t=(clipW-a[2])/(b[2]-a[2]);
      accept(a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),clipW);
    }
    for (let i=0;i<n;i++) {
      const j=(i+1)%n;
      cross(pts[i],pts[i+n]);
      if (n>2 || i===0) {
        cross(pts[i],pts[j]); cross(pts[n+i],pts[n+j]);
      }
    }
  }
  return [x0,y0,x1,y1];
}
function angularBounds(item,k,yaw=0) {
  const {poly,rmin,rmax,lo,hi}=item;
  if (!poly) return FULL;
  let x0=-1,x1=1;
  if (rmin>1e-10) {
    const a=poly[0].p, origin=wrapAngle(Math.atan2(a[1],a[0])-yaw);
    let a0=origin,a1=origin;
    for (let i=1;i<poly.length;i++) {
      const p=poly[i].p;
      const angle=origin+Math.atan2(det2(a,p),dot2(a,p));
      a0=Math.min(a0,angle); a1=Math.max(a1,angle);
    }
    // A seam-straddling interval is conservatively expanded. The pixel test
    // remains exact, and there is no duplicate record to invalidate.
    if (a0>-Math.PI && a1<Math.PI && a1-a0<=Math.PI+1e-9) {
      x0=a0/Math.PI; x1=a1/Math.PI;
    }
  }
  const y0=Math.atan2(lo*k,lo<0?rmin:rmax)/HALF_PI;
  const y1=Math.atan2(hi*k,hi<0?rmax:rmin)/HALF_PI;
  return [x0,y0,x1,y1];
}
// A Fermi frame at the eye: grad U in the conformal axes, sinh(k U)
// and k V. It is shared by every triangle of a floor. This is invariant
// under mirror reflection and avoids reconstructing 1-|w|² on the GPU.
function writeFermi(data,offset,anchor,view,scene,yaw,phase) {
  const w=local(scene.points[anchor],view.camera.position);
  const co=Math.cos(yaw),si=Math.sin(yaw),cp=Math.cos(phase),sp=Math.sin(phase);
  const x=co*w[0]+si*w[1], y=co*w[1]-si*w[0];
  const sech=view.vertices[anchor].sech,omega=2*sech/(1+sech);
  const a=omega+2*x*x,b=2*x*y,s=1/Math.hypot(a,b);
  const sh=2*x/omega, v=Math.asinh((2*y/omega)/Math.hypot(1,sh));
  data.set([(cp*a-sp*b)*s,(sp*a+cp*b)*s,sh,v],offset+28);
}
// Each side of a complete chord has a linear half-plane test in NDC. Pack
// the integer part and residual separately to preserve the angle of parallelism
// at arbitrary pixels, not just on the principal ray. Integer dot products
// remain below 2^30 even after multiplying by the signed pixel coordinates.
function writeLine(data,offset,item,frame) {
  const L=item.support,f=item.face,[x,y]=L.e;
  const scale=2**29/(1+Math.abs(frame.tx)+Math.abs(frame.ty));
  for(let j=0;j<2;j++) {
    const sign=j?1:-1;
    const n=[L.sech*x-sign*L.T*y,L.sech*y+sign*L.T*x];
    const v=[dot2(n,frame.R)*frame.tx/frame.width,dot2(n,frame.U)*frame.ty/frame.height,dot2(n,frame.F)];
    for (let i=0;i<3;i++) {
      const value=v[i]*scale,whole=Math.fround(Math.round(value));
      data[offset+8+4*j+i]=whole;
      data[offset+28*j+i]=value-whole;
    }
  }
  data[offset+3]=1/scale;data[offset+11]=L.T;data[offset+15]=L.sech;
  data.set([L.sign,x,y,0,L.foot+f.u0,f.fullW,f.v0,f.fullH],offset+16);
  data[offset+31]=0;
}
function writeGeometry(data,offset,item,view,scene,frame) {
  const {face:f,lo,hi,poly}=item;
  data[offset+4]=lo; data[offset+5]=hi;
  data[offset+6]=f.mat; data[offset+7]=f.kind;
  if (!f.kind) {
    const [a,b]=poly;
    data.set([a.K[0],a.K[1],b.K[0],b.K[1],a.sech,b.sech,f.chm,f.sh,
      item.line.det,item.line.nx,item.line.ny,f.len,f.u0,f.fullW,f.v0,f.fullH],offset+8);
    if (f.annulus) data.set(f.annulus,offset+28);
    else data.fill(0,offset+28,offset+32);
  } else if (f.kind===5) {
    writeLine(data,offset,item,frame);
  } else if (f.kind===3) {
    const p=scene.points[f.center], c=view.camera.position, C=view.vertices[f.center];
    const phase=-2*Math.atan2(-det2(c,p),1-dot2(c,p))+f.yaw;
    data.set([C.K[0]/C.sech,C.K[1]/C.sech,f.sh,f.caps?1:0,
      C.p[0],C.p[1],Math.cos(phase),Math.sin(phase),
      f.r,f.R,C.r,0, f.u0,f.fullW,0,f.fullH],offset+8);
    writeFermi(data,offset,f.center,view,scene,f.yaw,phase);
  } else {
    if (f.kind===1) {
      for (let i=0;i<3;i++) {
        const e=item.edges[i];
        data.set([e.nx,e.ny,e.delta,e.orientation*(f.edges[i]?1:2)],offset+8+4*i);
        data[offset+20+i]=e.tanh;
      }
    }
    // The phase of d(T_eye) at the plane's origin is needed for fixed floor UVs.
    const p=scene.points[f.anchor],c=view.camera.position;
    const phase=-2*Math.atan2(-det2(c,p),1-dot2(c,p))+f.yaw;
    writeFermi(data,offset,f.anchor,view,scene,f.yaw,phase);
  }
  // All current instrument values are angles. Reduce before Float32 storage.
  data[offset+24]=wrapAngle(scene.values.get(f.id) ?? f.value);
  data[offset+25]=f.gain;
  data[offset+26]=f.sheet ?? 0;
  data[offset+27]=0;
}
// Exact horizontal angular culling. After camera pitch a narrow vertical
// cable spans a large diagonal rectangle. Clip against its two azimuth planes
// in NDC. A rectangle intersected by two half-planes has at most six vertices.
function clipAzimuth(poly,v,sign,frame) {
  const nx=-v[1]*sign,ny=v[0]*sign;
  const a=frame.tx*(nx*frame.R[0]+ny*frame.R[1]);
  const b=frame.ty*(nx*frame.U[0]+ny*frame.U[1]);
  const c=nx*frame.F[0]+ny*frame.F[1]
    +.32*(Math.abs(a)/frame.width+Math.abs(b)/frame.height)+2e-6*Math.hypot(nx,ny);
  const out=[];
  let x=poly[poly.length-2],y=poly[poly.length-1],prev=a*x+b*y+c;
  for (let i=0;i<poly.length;i+=2) {
    const X=poly[i],Y=poly[i+1],next=a*X+b*Y+c;
    if ((prev<0)!==(next<0)) {
      const t=prev/(prev-next);
      out.push(x+(X-x)*t,y+(Y-y)*t);
    }
    if (next>=0) out.push(X,Y);
    x=X;y=Y;prev=next;
  }
  return out;
}
function conePolygon(item,frame,coords) {
  const V=item.poly;
  if (!V || item.rmin<1e-9) return coords;
  let a=V[0].K,b=a;
  for (let j=1;j<V.length;j++) {
    if (det2(a,V[j].K)<0) a=V[j].K;
    if (det2(b,V[j].K)>0) b=V[j].K;
  }
  if (det2(a,b)<0) return coords;
  const first=clipAzimuth(coords,a,1,frame);
  return first.length?clipAzimuth(first,b,-1,frame):first;
}
function polygonArea(V) {
  let twice=0,old=V.length-2;
  for (let i=0;i<V.length;i+=2) {
    twice+=V[old]*V[i+1]-V[old+1]*V[i];old=i;
  }
  return Math.abs(twice)*.125;
}
// Every dynamic proxy lies inside its inflated axis-aligned rectangle. The
// union of the old and new rectangles includes both revealed and newly hidden
// pixels. Expand again by one pixel for conversion to the scissor grid.
function dirtyRect(previous,next,w,h) {
  if (!previous && !next) return [0,0,0,0];
  const a=previous ?? next,b=next ?? previous;
  const x0=Math.max(0,Math.floor((1+Math.min(a[0],b[0]))*w*.5)-1);
  const y0=Math.max(0,Math.floor((1+Math.min(a[1],b[1]))*h*.5)-1);
  const x1=Math.min(w,Math.ceil((1+Math.max(a[2],b[2]))*w*.5)+1);
  const y1=Math.min(h,Math.ceil((1+Math.max(a[3],b[3]))*h*.5)+1);
  return [x0,y0,x1-x0,y1-y0];
}
class Batch {
  constructor() {
    this.capacity=0;
    this.indices=[null];
    this.data=null;
  }
  build(scene,view,frame,near,far,shadow=false,unbounded=false,doorsOnly=false) {
    const {width,height}=frame;
    const saved=doorsOnly?this.staticBatch:null;
    const head=saved?.count ?? 0;
    const rows=Math.max(1,Math.ceil((2+head+view.items.length)/ROW_RECORDS));
    if (rows>this.capacity) {
      this.capacity=rows;
      const data=this.data,proxies=this.proxies;
      this.data=new Float32Array(rows*ROW_RECORDS*STRIDE);
      this.proxies=new Float32Array(rows*ROW_RECORDS*12);
      if (saved) {this.data.set(data);this.proxies.set(proxies);}
    }
    this.indices.length=1+head;
    let area=saved?.area ?? 0,rectArea=saved?.rectArea ?? 0;
    let prefix=saved,box=null;
    const dx=2.08/width,dy=2.08/height,k=scene.k;
    // w = s * dot(ray,F) * k*tanh(r)/r where r≤k*s. Keep the
    // clipping plane strictly behind the closest accepted screen ray.
    const clipW=Math.min(1e-10*Math.min(k,1),.5*Math.tanh(k*near)/Math.hypot(1,frame.tx,frame.ty));
    for (const item of view.items) {
      const {face,lo,hi,rmin,rmax}=item;
      if (face.door && !prefix) prefix={count:this.indices.length-1,area,rectArea};
      if ((face.kind===1||face.kind===2) && lo===0) continue;
      if (shadow && !face.casts) continue;
      const dz=lo>0?lo:(hi<0?-hi:0);
      if (Math.hypot(rmin/k,dz)>far+1e-7 || Math.hypot(rmax/k,Math.max(-lo,hi))<near-1e-7) continue;
      const b=unbounded?FULL:shadow?angularBounds(item,k,view.camera.yaw):projectionBounds(item,frame,k,clipW);
      if (!b) continue;
      const x0=Math.max(-1,b[0]-dx),x1=Math.min(1,b[2]+dx);
      let y0=Math.max(-1,b[1]-dy),y1=Math.min(1,b[3]+dy);
      if (y1>y0 && x1>x0) rectArea+=(x1-x0)*(y1-y0)*.25;
      if (!shadow && !unbounded && frame.U[2]>1e-8) {
        // Since |F+xR+yU| >= 1, any hit above/below the eye also lies
        // above/below the corresponding vertical component bound.
        const sy=frame.U[2]*frame.ty;
        if (lo>0) y0=Math.max(y0,(lo/far-frame.F[2])/sy-dy);
        if (hi<0) y1=Math.min(y1,(hi/far-frame.F[2])/sy+dy);
      }
      if (x1<=x0 || y1<=y0) continue;
      const rect=[x0,y0,x1,y0,x1,y1,x0,y1];
      const coords=!shadow && !unbounded && (x1-x0)*(y1-y0)>.00025?
        conePolygon(item,frame,rect):rect;
      if (coords.length<6) continue;
      if (face.door) {
        if (!box) box=[x0,y0,x1,y1];
        else {
          box[0]=Math.min(box[0],x0);box[1]=Math.min(box[1],y0);
          box[2]=Math.max(box[2],x1);box[3]=Math.max(box[3],y1);
        }
      }
      const id=this.indices.length;
      if (id>65535) throw new RangeError('More than 65535 visible surfaces. Reduce the expanded cell radius.');
      const offset=id*STRIDE;
      this.data.set([x0,y0,x1,y1],offset);
      const base=id*12;
      this.proxies.set(coords,base);
      for (let j=coords.length;j<12;j+=2) {
        this.proxies[base+j]=coords[coords.length-2];
        this.proxies[base+j+1]=coords[coords.length-1];
      }
      writeGeometry(this.data,offset,item,view,scene,frame);
      this.indices.push(face);
      area+=polygonArea(coords);
    }
    this.count=this.indices.length-1;
    this.staticBatch=prefix ?? {count:this.count,area,rectArea};
    this.damage=doorsOnly?dirtyRect(this.doorBox,box,width,height):null;
    this.doorBox=box;
    this.doorRevision=scene.doorRevision;
    this.coverage=this.damage?this.damage[2]*this.damage[3]/(width*height):1;
    this.cell=null;this.cellId=0;
    const cell=scene.lattice;
    if (cell && (!shadow || cell.casts)) {
      if (this.count>=65280) throw new RangeError('Periodic lattice reserves 256 high IDs');
      const id=this.indices.length;
      this.cell=cell;this.cellId=id;
      this.folded=foldIntoCell(cell,view.camera.position);
      this.indices.push(cell);
      this.data.fill(0,id*STRIDE,(id+1)*STRIDE);
      this.data.set([cell.bottom-view.camera.eyeHeight,cell.top-view.camera.eyeHeight,cell.mat,4,
        cell.side,cell.doorWidth,cell.doorHeight,cell.k],id*STRIDE+4);
      this.data.set([0,cell.side,0,cell.top-cell.bottom,cell.doorHeight,cell.gain,0,0],id*STRIDE+20);
    }
    this.rows=Math.ceil(this.indices.length/ROW_RECORDS);
    this.overdraw=area;this.rectArea=rectArea;
    return this;
  }
}

// ─── src/map.js ───
// Survey instrument. This draws a metric model deliberately distinct from vision.
function survey(ctx,scene,camera,{mix=0,center=camera.position,rings=6,pad=.076,labels=true,
    width=ctx.canvas.width,height=ctx.canvas.height}={}) {
  const blend=clamp(finite(mix),0,1), c=point(center),k=scene.k;
  const R=Math.min(width,height)*(.5-pad), x0=width*.5,y0=height*.5;
  function planar(p) {
    const w=local(c,p),f=1+blend*(2/(1+dot2(w,w))-1);
    return [x0+R*w[0]*f,y0-R*w[1]*f];
  }
  function circle(x,y,r,paint,stroke=0) {
    ctx.beginPath();ctx.arc(x,y,Math.max(0,r),0,TAU);
    if (stroke) { ctx.lineWidth=stroke;ctx.strokeStyle=paint;ctx.stroke(); }
    else { ctx.fillStyle=paint;ctx.fill(); }
  }
  function line(a,b,paint,w=1) {
    ctx.strokeStyle=paint;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();
  }
  function text(value,x,y,size,paint='#b3c9bd',align='center') {
    ctx.textAlign=align;ctx.font='500 '+size+'px Consolas, monospace';
    ctx.fillStyle=paint;ctx.fillText(value,x,y);
  }
  ctx.save();
  ctx.fillStyle='#0c171a';ctx.fillRect(0,0,width,height);
  const paper=ctx.createRadialGradient(x0,y0,R*.1,x0,y0,R);
  paper.addColorStop(0,'#203439');paper.addColorStop(1,'#142226');
  circle(x0,y0,R,paper);
  for (let i=0;i<60;i++) {
    const a=i*TAU/60,x=Math.cos(a),y=Math.sin(a);
    const end=i%5===0?1.032:1.011;
    line([x0+x*R,y0+y*R],[x0+x*R*end,y0+y*R*end],i%5===0?'#bba780':'#58706b',1);
    if (i%5===0) line([x0,y0],[x0+x*R,y0+y*R],'#2b4244');
  }
  for (let i=1;i<=rings;i++) {
    const t=Math.tanh(k*i*.5),r=R*((1.-blend)*t+blend*Math.tanh(i*k));
    circle(x0,y0,r,'#3a5051',1);
    if (labels && r<R-12) text(i+'',x0+r-5,y0-4,11,'#83a49d','right');
  }
  const eye=planar(camera.position);
  const heading=camera.yaw;
  // All possible horizontal bearings in the actual pitched view rectangle.
  // When it contains a vertical ray in its interior, every bearing is visible.
  const ty=Math.tan(camera.fov*.5);
  const front=Math.cos(camera.pitch)-Math.abs(Math.sin(camera.pitch))*ty;
  const hf=front<0?Math.PI:Math.atan2(ty*width/height,front);
  const focus=[],extent=5;
  for (let j=1;j<13;j++) focus.push(planar(unitAlong(camera.position,heading-hf,extent*j/13)));
  for (let j=-36;j<=36;j++) {
    const a=heading+hf*j/36;
    focus.push(planar(unitAlong(camera.position,a,extent)));
  }
  for (let j=12;j>0;j--) focus.push(planar(unitAlong(camera.position,heading+hf,extent*j/13)));
  ctx.beginPath();ctx.moveTo(...eye);
  for (const xy of focus) ctx.lineTo(...xy);
  ctx.closePath();ctx.fillStyle='rgba(245,190,87,.103)';ctx.fill();
  const cell=scene.lattice;
  if (cell && camera.eyeHeight>=cell.bottom && camera.eyeHeight<=cell.top) {
    // Nearby context in the folded eye chart. Only the survey drawing is
    // layer-limited. The primary sight rays continue by the analytic walk.
    if (!scene.surveyPieces) {
      const tiles=tessellate({p:cell.p,q:cell.q,yaw:cell.yaw,curvature:scene.curvature,
        layers:cell.p<=6?3:2,maxCells:240});
      const w=.5*(1.-cell.doorWidth/cell.side);
      scene.surveyPieces=tiles.edges.map(e=>{
        const n=10;
        const arc=(a,b)=>Array.from({length:n+1},(_,i)=>unitLerp(e.a,e.b,a+(b-a)*i/n));
        return [arc(0,w),arc(1-w,1),arc(w,1-w)];
      });
    }
    const eyeChart=foldIntoCell(cell,camera.position);
    const ca=Math.cos(eyeChart.rotation),sa=Math.sin(eyeChart.rotation);
    const open=camera.eyeHeight<cell.bottom+cell.doorHeight;
    for (const pieces of scene.surveyPieces) {
      for (let i=0;i<(open?2:3);i++) {
        ctx.beginPath();
        for (const [j,p] of pieces[i].entries()) {
          const w=local(eyeChart.position,p);
          const point=world(camera.position,[w[0]*ca+w[1]*sa,w[1]*ca-w[0]*sa]);
          const xy=planar(point);
          if (j) ctx.lineTo(...xy); else ctx.moveTo(...xy);
        }
        ctx.strokeStyle='#98b9b2';ctx.lineWidth=1.32;ctx.stroke();
      }
    }
  }
  for (const f of scene.faces) {
    const crosses=f.bottom<=camera.eyeHeight && f.top>=camera.eyeHeight;
    if (!crosses) continue;
    const color=f.interactive?'#f2b256':f.solid?'#aecac3':'#758d83';
    if (f.kind===0) {
      const a=scene.points[f.ia],b=scene.points[f.ib];
      const steps=f.annulus?72:blend===1?1:Math.max(2,Math.min(64,Math.ceil(f.L*R*.086)));
      ctx.beginPath();ctx.moveTo(...planar(a));
      for (let j=1;j<=steps;j++) {
        const xy=planar(unitLerp(a,b,j/steps));
        if (f.annulus) {
          const [inner,outer,u,v]=f.annulus;
          const r=Math.hypot(f.u0+f.len*(j-.5)/steps-u,camera.eyeHeight-f.bottom+f.v0-v);
          if (r<inner || r>outer) {ctx.moveTo(...xy);continue;}
        }
        ctx.lineTo(...xy);
      }
      ctx.lineWidth=f.interactive?2.4:1.45;
      ctx.strokeStyle=color;ctx.stroke();
    } else if (f.kind===5) {
      const L=lineFrame(c,f.line,k),[x,y]=L.e;
      const steps=blend===1?1:Math.max(48,Math.min(320,Math.ceil(R*.32)));
      ctx.beginPath();
      for (let i=0;i<=steps;i++) {
        const t=Math.PI*(i/steps-.5),v=L.sech*Math.sin(t);
        const scale=R*(blend+(1-blend)/(1+L.sech*Math.cos(t)));
        const px=x0+scale*(L.T*x-v*y),py=y0-scale*(L.T*y+v*x);
        if (i) ctx.lineTo(px,py);else ctx.moveTo(px,py);
      }
      ctx.lineWidth=2.25;ctx.strokeStyle=color;ctx.stroke();
    } else if (f.kind===3) {
      ctx.beginPath();
      for (let i=0;i<18;i++) {
        const q=planar(unitAlong(scene.points[f.center],i*TAU/18,f.R));
        if (i) ctx.lineTo(...q); else ctx.moveTo(...q);
      }
      ctx.closePath();ctx.fillStyle=color;ctx.fill();
    }
  }
  // Artist-declared measurement traces below or above the current eye slice.
  for (const guide of scene.source.guides ?? []) {
    const a=point(guide.a),b=point(guide.b);
    const steps=blend===1?1:Math.max(10,Math.ceil(unitDistance(a,b)*12));
    const color=guide.color ?? '#e4b879';
    ctx.strokeStyle=color;ctx.lineWidth=guide.width ?? 1.55;
    ctx.beginPath();ctx.moveTo(...planar(a));
    for (let i=1;i<=steps;i++) ctx.lineTo(...planar(unitLerp(a,b,i/steps)));
    if (guide.dash) ctx.setLineDash([4,4]);
    ctx.stroke();ctx.setLineDash([]);
    if (guide.dots) {
      circle(...planar(a),2.6,color);circle(...planar(b),2.6,color);
    }
  }
  for (const light of scene.lights) if (light.active) {
    const xy=planar(light.position);
    circle(...xy,3,'#e4ae5d');circle(...xy,6,'#ecb96666',1);
  }
  const end=planar(unitAlong(camera.position,heading,.55));
  line(eye,end,'#ffcd7d',2.5);
  circle(...eye,7,'#ffcc793d');circle(...eye,3.5,'#ffe3a1');
  circle(x0,y0,R,'#9dada0',1.3);
  if (labels) {
    const size=Math.max(10,Math.min(15,width*.026));
    const name=blend===1?'KLEIN':blend===0?'POINCARÉ':'P → K  '+(blend*100).toFixed(0)+'%';
    text(name+'   /   K '+scene.curvature.toFixed(3),x0,Math.max(size+3,(y0-R)*.56),size,'#dec59b');
    text('H²   ·   z '+camera.eyeHeight.toFixed(2)+'    /    Δρ 1.00',x0,Math.min(height-4,y0+R+(y0-R)*.79),size-1);
  }
  ctx.restore();
}

// ─── src/plates.js ───
// Internal renderer source. The bundler places this function inside the renderer closure.
function makePlateAtlas() {
  'use strict';
  const S = 512, PI = Math.PI, TAU = 2 * PI;
  const { cos, sin, tanh, sqrt, hypot, atan2 } = Math;
  const surface = (w, h) => {
    if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
      const el = document.createElement('canvas');
      el.width = w;
      el.height = h;
      return el;
    }
    if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(w, h);
    throw new Error('FP.renderer needs a Canvas2D surface for instrument plates');
  };
  const atlas = surface(4 * S, 2 * S);
  const g = atlas.getContext('2d', { alpha: false });
  if (!g) throw new Error('FP.renderer could not create its plate atlas');
  // A small scratch surface serves as both a glyph probe and a layer of enamel grain.
  const patch = surface(128, 128);
  const pg = patch.getContext('2d');
  if (!pg) throw new Error('FP.renderer could not prepare its grain pattern');

  const sans = 'Arial, Helvetica, sans-serif';
  const heavy = '"Arial Black", Impact, "Arial Narrow", Arial, sans-serif';
  const type = '"Courier New", Consolas, monospace';
  const serif = 'Georgia, "Times New Roman", serif';
  const han = '"Microsoft YaHei", "DengXian", "PingFang SC", "Noto Sans CJK SC", "SimHei", "WenQuanYi Zen Hei", sans-serif';
  const ivory = '#e7dfbe', ink = '#182221', brass = '#bc9a61';
  let seed = 0x56b33a71;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const between = (a, b) => a + random() * (b - a);
  const choose = options => options[Math.floor(random() * options.length)];

  // Unknown font family names can pass FontFaceSet.check. Look for actual distinct
  // Han glyphs instead. A privacy-restricted canvas can always use the English copy.
  const hasHan = (() => {
    try {
      pg.font = 'bold 42px ' + han;
      pg.fillStyle = '#fff';
      pg.fillText('测', 4, 46);
      pg.fillText('量', 68, 46);
      const p = pg.getImageData(0, 0, 128, 52).data;
      let diff = 0;
      for (let row = 0; row < 52; ++row) {
        for (let col = 0; col < 64; ++col) {
          const i = (128 * row + col) * 4 + 3;
          if (Math.abs(p[i] - p[i + 256]) > 64) ++diff;
        }
      }
      return diff > 75;
    } catch (_) {
      return false;
    }
  })();

  function stops(gradient, colors) {
    colors.forEach((value, i) => {
      if (Array.isArray(value)) gradient.addColorStop(value[0], value[1]);
      else gradient.addColorStop(i / (colors.length - 1), value);
    });
    return gradient;
  }
  const ramp = (x0, y0, x1, y1, ...colors) =>
    stops(g.createLinearGradient(x0, y0, x1, y1), colors);
  const glow = (x, y, r, ...colors) =>
    stops(g.createRadialGradient(x, y, 0, x, y, r), colors);
  function rounded(x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y);
    g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r);
    g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r);
    g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  }
  function box(x, y, w, h, color, r = 0) {
    g.fillStyle = color;
    if (r > 0) {
      rounded(x, y, w, h, r);
      g.fill();
    } else g.fillRect(x, y, w, h);
  }
  function rim(x, y, w, h, r, color, width) {
    rounded(x, y, w, h, r);
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke();
  }
  function line(points, color, width, fill = false) {
    g.beginPath();
    g.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) g.lineTo(points[i][0], points[i][1]);
    if (fill) {
      g.closePath();
      g.fillStyle = color;
      g.fill();
    } else {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.stroke();
    }
  }
  const bar = (ax, ay, bx, by, color, width) => line([[ax, ay], [bx, by]], color, width);
  function arc(x, y, r, start, end, color, width, reverse = false) {
    g.beginPath();
    g.arc(x, y, r, start, end, reverse);
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke();
  }
  const ring = (x, y, r, color, width) => arc(x, y, r, 0, TAU, color, width);
  function disk(x, y, r, color) {
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fillStyle = color;
    g.fill();
  }
  function label(text, x, y, size, color, max, face = sans, weight = '700', align = 'center', angle = 0) {
    g.save();
    g.translate(x, y);
    if (angle) g.rotate(angle);
    g.font = weight + ' ' + size + 'px ' + face;
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.fillStyle = color;
    g.fillText(text, 0, 0, max);
    g.restore();
  }
  function screw(x, y, r) {
    disk(x + 1, y + 2, r * 1.22, '#090d0da0');
    disk(x, y, r, ramp(x - r, y - r, x + r, y + r, '#494940', '#c5b897', '#605d51', '#39362d'));
    ring(x, y, r * 0.86, '#322f26ad', 1);
    const a = between(0, PI), dx = r * 0.72 * cos(a), dy = r * 0.72 * sin(a);
    bar(x - dx, y - dy, x + dx, y + dy, '#181916', Math.max(1.5, r * 0.28));
  }
  function fasten(w, inset, size) {
    for (const x of [inset, w - inset]) for (const y of [inset, S - inset]) screw(x, y, size);
  }
  // Five punch marks, the last re-scored. Geometric rather than a font glyph.
  function mark(x, y, step, color) {
    for (let i = 0; i < 5; i++) disk(x + i * step, y, step * 0.29, color);
    line([[x + 3.35 * step, y + 0.78 * step], [x + 4 * step, y + 0.78 * step],
      [x + 4 * step, y + 0.46 * step]], color, Math.max(1.5, step * 0.15));
  }
  function arrow(x, y, width, sign, color) {
    const q = [[-0.50,-0.10],[0.095,-0.10],[-0.10,-0.31],[0.05,-0.46],
      [0.5,0],[0.05,0.46],[-0.10,0.31],[0.095,0.10],[-0.5,0.10]];
    line(q.map(([u,v]) => [x + sign * width * u, y + width * v]), color, 1, true);
  }
  function wear(w, count, colors, gap = 11) {
    for (let n = 0; n < count; n++) {
      const edge = n & 3;
      const t = random() ** 3 * gap;
      let x = random() * w, y = random() * S;
      if (edge < 2) x = edge ? t : w - t;
      else y = edge === 2 ? t : S - t;
      const a = 1.3 + random() ** 2 * 9, b = between(0.5, 3.4);
      box(x, y, edge < 2 ? b : a, edge < 2 ? a : b, choose(colors));
    }
  }
  function scratches(w, count, color) {
    for (let i = 0; i < count; i++) {
      const x = between(10, w - 10), y = between(10, S - 10), l = 2 + random() ** 3 * 30;
      bar(x, y, x + l, y - l * between(-0.12, 0.43), color, between(0.35, 1.1));
    }
  }

  // Equation |p-c|^2=|c|^2-1 gives a line in c for each end point p.
  // Inversion in the resulting circle is a reflection in a disc geodesic.
  function circleThrough(a, b) {
    const da = 1 + a[0] * a[0] + a[1] * a[1], db = 1 + b[0] * b[0] + b[1] * b[1];
    const det = 2 * (a[0] * b[1] - a[1] * b[0]);
    if (Math.abs(det) < 1e-10) return null;
    const x = (da * b[1] - db * a[1]) / det;
    const y = (db * a[0] - da * b[0]) / det;
    return [x, y, sqrt(Math.max(0, x * x + y * y - 1))];
  }
  function chalkboard(w) {
    box(0, 0, w, S, ramp(0, 0, 0, S, '#7d5734', '#432d20', '#5d422d', '#211712'));
    box(9, 10, w - 18, S - 28, '#151c17', 3);
    box(16, 17, w - 32, 451, glow(358, 222, 493, '#215044', '#173d35', '#102820', '#0d1d1d'));
    rim(12, 13, w - 24, 459, 3, '#b18f5d99', 1.6);
    // Ghosts of an old calculation under the current one.
    g.save();
    g.beginPath();
    g.rect(17, 18, w - 34, 447);
    g.clip();
    g.lineCap = 'round';
    for (let i = 0; i < 48; i++) {
      const x = between(34, w - 60), y = between(33, 450);
      bar(x, y, x + between(48, 264), y + between(-24, 24),
        i % 3 ? '#eee9be06' : '#071b190c', between(4, 34));
    }
    for (let i = 0; i < 270; i++) {
      const x = between(16, w - 16), y = between(17, 465);
      bar(x, y, x + between(10, 155), y + between(-4, 4), '#e6ebcd0b', between(0.4, 1.5));
    }
    const ox = 229, oy = 240, r = 185;
    const screen = p => [ox + r * p[0], oy - r * p[1]];
    const edge = (a, b, color, width) => {
      const circle = circleThrough(a, b), A = screen(a), B = screen(b);
      if (!circle) { line([A, B], color, width); return; }
      const [x, y] = screen(circle);
      const start = atan2(A[1] - y, A[0] - x), end = atan2(B[1] - y, B[0] - x);
      const sweep = atan2(sin(end - start), cos(end - start));
      arc(x, y, circle[2] * r, start, start + sweep, color, width, sweep < 0);
    };
    const rho = tanh(0.5 * Math.acosh(1 / Math.tan(PI / 5)));
    const P = Array.from({ length: 5 }, (_, i) => {
      const a = PI / 2 + TAU * i / 5;
      return [rho * cos(a), rho * sin(a)];
    });
    ring(ox, oy, r, '#dddcbba0', 2.6);
    arc(ox + 1, oy - 1, r + 1.5, 0.26, 4.79, '#e6e1cf61', 1.6);
    for (let i = 0; i < 5; ++i) {
      const [cx, cy, radius] = circleThrough(P[i], P[(i + 1) % 5]);
      const reflected = P.map(p => {
        const dx = p[0] - cx, dy = p[1] - cy, s = radius ** 2 / (dx * dx + dy * dy);
        return [cx + s * dx, cy + s * dy];
      });
      for (let j = 0; j < 5; j++) {
        if (j !== i) edge(reflected[j], reflected[(j + 1) % 5], '#c1d5bf89', 1.9);
      }
    }
    const chalk = '#ece6cf', yellow = '#e3bb6d';
    for (let i = 0; i < 5; i++) {
      const p = P[i], next = P[(i + 1) % 5], prev = P[(i + 4) % 5];
      const [x, y] = screen(p);
      const tangent = q => {
        const [cx, cy, radius] = circleThrough(p, q);
        const dx = (cy - p[1]) / radius, dy = (p[0] - cx) / radius;
        const sign = dx * (q[0] - p[0]) + dy * (q[1] - p[1]) > 0 ? 1 : -1;
        return [dx * sign * 10, -dy * sign * 10];
      };
      const a = tangent(next), b = tangent(prev);
      edge(p, next, i === 4 ? yellow : chalk, 4);
      line([[x + a[0], y + a[1]], [x + a[0] + b[0], y + a[1] + b[1]],
        [x + b[0], y + b[1]]], yellow, 1.9);
      disk(x, y, 3.1, ivory);
      label('ABCDE'[i], x + p[0] * 57, y - p[1] * 57, 21, ivory, 24, serif, 'italic');
    }
    disk(ox, oy, 3.5, '#ede0af');
    label('O', ox + 13, oy + 8, 19, ivory, 22, serif, 'italic');
    label(hasHan ? '测 线 复 核' : 'TRAVERSE', 612, 78, 39, chalk, 287, hasHan ? han : type, '600', 'center', -0.027);
    bar(449, 111, w - 62, 103, '#d5d4bca6', 2.5);
    bar(451, 114, w - 86, 108, '#d5d4bc55', 1.1);
    label('V', w - 67, 72, 41, yellow, 51, serif, 'italic', 'center', 0.09);
    const formula = (s, x, y, size, color, theta) => {
      label(s, x + 1.6, y + 1.5, size, '#ede8c632', w - x - 37, serif, 'italic', 'left', theta);
      label(s, x, y, size, color, w - x - 37, serif, 'italic', 'left', theta);
    };
    formula('K = −1     {5, 4}', 464, 162, 38, chalk, 0.014);
    formula('α = π / 2', 483, 231, 48, yellow, -0.043);
    formula('A = 3π − 5α', 463, 303, 45, chalk, -0.026);
    formula('=  π / 2', 527, 376, 54, chalk, -0.038);
    bar(525, 411, 714, 402, '#e5c06baa', 3);
    bar(533, 416, 701, 410, '#e8c06261', 2);
    for (let i = 0; i < 580; ++i) {
      box(between(20, w - 20), 456 - 418 * random() ** 3, between(0.45, 2.8), 1.1,
        i % 4 ? '#111f1c62' : '#efeac458');
    }
    g.restore();
    box(4, 468, w - 8, 29, ramp(0, 468, 0, 497, '#181713', '#9c7547', '#422f20', '#211913'));
    box(75, 464, 132, 16, '#27261b', 3);
    box(76, 459, 129, 11, '#8f7450', 2);
    box(w - 205, 469, 63, 9, ivory, 3);
    box(w - 132, 469, 30, 9, '#dbaf5e', 3);
    fasten(w, 8, 4);
  }

  function azimuth() {
    // The animated pointer belongs to the shader. A positive physical angle turns
    // from the right-hand zero towards the top, including on a top-left canvas.
    box(0, 0, S, S, ramp(0, 0, S, S, '#55584b', '#2c3631', '#0e1413'));
    rim(7, 7, 498, 498, 18, '#181e1b', 5);
    rim(12, 12, 488, 488, 16, '#afac872e', 2);
    fasten(S, 35, 12);
    const x = 256, y = 256;
    disk(x, y + 5, 242, '#090d0c');
    disk(x, y, 239, ramp(65, 38, 447, 456, '#a98847', '#e4c883', '#866036', '#413018', '#bc9956', '#563e1e'));
    ring(x, y, 235, '#fff1bb5e', 2);
    ring(x, y, 222, '#4b321d', 5);
    ring(x, y, 218, '#101714', 5);
    disk(x, y, 216, glow(214, 210, 268, '#f0e6bc', '#dbcca4', [0.79, '#c4ad7b'], '#806b42'));
    ring(x, y, 211, '#8d703f', 2);
    ring(x, y, 168, '#362c1f', 2.2);
    ring(x, y, 166, '#6a5836', 1);
    const at = (a, r) => [x + r * cos(a), y - r * sin(a)];
    for (let i = 0; i < 96; i++) {
      const a = TAU * i / 96, major = i % 12 === 0, mid = i % 4 === 0;
      const color = i === 0 ? '#922b1f' : '#30271c';
      line([at(a, major ? 173 : mid ? 184 : 194), at(a, 208)], color, major ? 5 : mid ? 3 : 1.8);
    }
    const legends = ['0','π/4','π/2','3π/4','π','5π/4','3π/2','7π/4'];
    for (let i = 0; i < legends.length; ++i) {
      const [px,py] = at(TAU * i / 8, 137);
      label(legends[i], px, py, i & 1 ? 22 : 26, i ? '#2c271c' : '#84281a', 61, serif);
    }
    ring(x, y, 93, '#705c38ac', 1);
    for (let i = 0; i < 32; i++) {
      const a = TAU * i / 32;
      line([at(a, i % 4 ? 91 : 86), at(a, 96)], '#685633', i % 4 ? 1 : 1.8);
    }
    mark(x - 25, y - 63, 12.5, '#675737');
    label(hasHan ? '方位角' : 'AZIMUTH', x, y - 33, 18, ink, 109, hasHan ? han : sans);
    label('RAD', x, y + 37, 21, '#3f3522', 62, type);
    label('M  05', x, y + 61, 14, '#635237', 70, type);
    disk(x, y, 15, '#655132');
    disk(x, y, 11, ramp(x, 244, x, 267, '#d6b769', '#5c4628'));
    ring(x, y, 4, '#322820', 3);
    for (let i = 0; i < 4; i++) {
      const [bx, by] = at(PI / 4 + i * PI / 2, 229);
      screw(bx, by, 6);
    }
    arc(x, y, 213, 3.55, 5.35, '#fff5c65e', 4);
    scratches(S, 115, '#fff7d02a');
  }

  function gallery() {
    box(0, 0, S, S, '#352f23');
    box(4, 4, 504, 504, ramp(0, 0, 490, 512, '#345f50', '#18463d', '#143e34', '#0e2e27'), 14);
    rim(18, 18, 476, 476, 8, '#ded6ae', 4);
    rim(24, 24, 464, 464, 5, '#dcd5b953', 1.5);
    mark(57, 66, 14, ivory);
    label(hasHan ? '几 何 研 究 所' : 'GEOMETRY INSTITUTE', 283, 68, 26, ivory, 285, hasHan ? han : sans);
    bar(48, 103, 464, 103, ivory, 3);
    label('05', 177, 226, 233, '#ebe1bc', 249, heavy, '900');
    arrow(387, 217, 153, 1, '#eae1bd');
    bar(48, 344, 465, 344, ivory, 3);
    label(hasHan ? '测 量 廊' : 'SURVEY', 256, 390, 57, '#e7dfbe', 341, hasHan ? han : heavy, '800');
    label(hasHan ? 'SURVEY  GALLERY' : 'G A L L E R Y', 256, 450, 24, '#cfccab', 338, sans);
    scratches(S, 90, '#82a08126');
    wear(S, 480, ['#7b512ee3','#383425dc','#aea27298','#9f774881'], 37);
    for (const x of [36, 476]) {
      for (const y of [36, 476]) {
        for (let i = 0; i < 8; i++) {
          const dx = between(-9, 9);
          bar(x + dx, y, x + dx - 1, y + between(9, 34), '#6c462972', between(1, 3));
        }
      }
    }
    fasten(S, 36, 8.5);
  }

  function warning() {
    const red = '#8e2d25', cream = '#e7dcb6';
    box(0, 0, S, S, '#32201a');
    box(5, 5, 502, 502, ramp(30, 0, 385, S, '#ad4232', red, '#601911'), 10);
    rim(19, 19, 474, 474, 7, cream, 5);
    box(36, 36, 440, 252, ramp(0, 35, 450, 276, '#d1c29f', '#eee2bf', '#d4c299'), 3);
    // Cast warning symbol, high-contrast even with the red channel suppressed.
    g.save();
    g.lineJoin = 'round';
    line([[256,65],[370,258],[142,258],[256,65]], '#81271e', 22);
    line([[239,116],[273,116],[265,194],[247,194]], red, 1, true);
    disk(256, 222, 14, red);
    g.restore();
    label(hasHan ? '当 心 机 械' : 'CAUTION', 256, 345, 68, cream, 391, hasHan ? han : heavy, '900');
    label('MOVING PARTS', 256, 408, 31, '#f0e4c0', 378, sans, '800');
    g.save();
    g.beginPath();
    g.rect(40, 440, 432, 28);
    g.clip();
    for (let i = 0; i < 10; i++) bar(14 + i * 52, 474, 51 + i * 52, 435, cream, 17);
    g.restore();
    scratches(S, 170, '#251c1636');
    wear(S, 430, ['#40231c','#ad865d','#7c704e','#e6dbb9b0'], 40);
    fasten(S, 34, 8);
  }

  function relay() {
    box(0, 0, S, S, '#141d1b');
    box(7, 7, 498, 498, ramp(0, 4, 320, S, '#707569', '#495648', '#3f4e48', '#253532'), 7);
    rim(11, 11, 490, 490, 7, '#9ca78b68', 2);
    box(52, 28, 408, 43, '#202822', 3);
    box(56, 30, 400, 37, ramp(56, 23, 380, 73, '#846537', '#c7a46b', '#977748'), 2);
    label(hasHan ? '继 电 器' : 'RELAY', 147, 50, 22, '#251d12', 145, hasHan ? han : sans);
    bar(245, 35, 245, 63, '#453619', 1.7);
    label('R - 024  /  V', 348, 50, 21, '#211e16', 164, type);
    screw(69, 48, 4);
    screw(443, 48, 4);
    box(39, 92, 434, 232, '#85907b', 7);
    box(38, 88, 434, 232, '#111b18', 7);
    box(44, 94, 422, 220, ramp(40, 95, 40, 316, '#080e0c', '#302e23', '#0a100f'), 3);
    for (let row = 0; row < 12; row++) {
      box(52, 105 + 16 * row, 406, 7, '#070b0b', 3);
      bar(57, 113 + 16 * row, 451, 113 + 16 * row, '#63624e55', 1.5);
    }
    for (const [i, x] of [124, 256, 388].entries()) {
      const warm = i !== 1;
      // A glass envelope, dark plate, support rods and a double filament.
      box(x - 45, 113, 90, 172, '#060e0ca8', 35);
      box(x - 42, 109, 84, 174, ramp(x - 43, 100, x + 43, 100,
        '#767c68', '#504e3dcf', '#30291c9c', '#2f2b2066', '#b8afa170'), 33);
      rim(x - 42, 109, 84, 174, 33, '#c4bda170', 2);
      box(x - 26, 140, 52, 100, '#191c17', 7);
      if (warm) disk(x, 208, 72, glow(x, 208, 72, '#f69b4390', '#a9652a39', '#cb762600'));
      for (const s of [-1, 1]) {
        bar(x + s * 20, 140, x + s * 20, 270, '#b18f5c', 3);
        bar(x + s * 9, 158, x + s * 9, 255, warm ? '#efae56' : '#7e7050', 3.3);
      }
      for (let j = 0; j < 7; j++) {
        bar(x - 21, 163 + 12 * j, x + 21, 162 + 12 * j, '#181911c9', 4.5);
        bar(x - 18, 165 + 12 * j, x + 18, 164 + 12 * j, '#b4905b9e', 1.3);
      }
      bar(x - 31, 136, x - 31, 240, '#f8f0d553', 5);
      arc(x, 144, 29, 3.67, 4.71, '#fff4d780', 3.5);
      box(x - 49, 263, 98, 34, ramp(x - 49, 263, x + 49, 263,
        '#1a1914', '#524333', '#181916', '#100f0d', '#4d4837'), 6);
      bar(x - 45, 268, x + 45, 268, '#bd9866', 4);
      label('V' + (i + 1), x, 285, 15, '#c1b099', 44, type);
    }
    for (const [i, x] of [86, 171, 256, 341, 426].entries()) {
      const up = i === 0 || i === 3;
      disk(x, 360, 16, '#131913');
      disk(x, 360, 11, glow(x-3, 357, 16, ...(up ? ['#f9d58f','#c39845','#714322'] : ['#5d6752','#323a2b','#121811'])));
      disk(x, 414, 30, '#1c2321');
      disk(x, 414, 27, ramp(x - 20, 392, x + 22, 440, '#c2b18c', '#5e5949', '#1e201e'));
      disk(x, 414, 18, '#131511');
      const offset = up ? -16 : 16;
      box(x - 8, 414 + Math.min(offset, 0) - 3, 16, 22, ramp(x - 8, 414, x + 8, 414,
        '#736f60', '#e0d1a8', '#6c705f'), 4);
      disk(x, 414 + offset, 9, '#c4bb9f');
      label(String(i + 1).padStart(2, '0'), x, 466, 19, '#cfceb4', 54, type);
    }
    scratches(S, 115, '#c6c9961b');
    wear(S, 240, ['#5f472e','#a68761','#1c261f'], 15);
    fasten(S, 27, 10.5);
  }

  function lightbox(w) {
    box(0, 0, w, S, '#171913');
    box(9, 10, w-18, S-20, ramp(0, 0, w, 0, '#5a5741', '#282e26', '#494432', '#2b2b1f'), 8);
    box(24, 26, w-48, S-52, '#100e09', 11);
    box(32, 34, w-64, S-68, ramp(0, 34, 0, 478, '#895524', '#dda143', '#ffd67a',
      '#f6c560', '#e2a344', '#935623'), 6);
    box(32, 34, w-64, S-68, ramp(32, 34, w - 32, 34, '#4f2b11aa', [0.11,'#74421100'],
      [0.69,'#fff0b335'], [0.89,'#aa731600'], '#623710ac'), 6);
    const dark = '#2c2415';
    for (let i = 0; i < 73; i++) bar(40, 42 + i * 6, w - 40, 42 + i * 6, '#fff2ca14', 1.8);
    arrow(212, 256, 264, -1, dark);
    bar(399, 95, 399, 417, '#382a16cd', 6);
    label(hasHan ? '实验区' : 'LAB', 688, 209, 169, dark, 500, hasHan ? han : heavy, '900');
    label(hasHan ? 'LABORATORY' : 'EXPERIMENTAL WING', 688, 358, hasHan ? 63 : 49, dark, 492, sans, '800');
    scratches(w, 95, '#77400c25');
    wear(w, 210, ['#695738', '#23180b', '#a67c48'], 14);
    fasten(w, 18, 7.5);
  }

  function drawing() {
    box(0, 0, S, S, ramp(0, 0, S, S, '#8c704b', '#ccb88b', '#a18961'));
    box(7, 4, 498, 502, glow(201, 196, 381, '#e3d4b2', '#d9c8a0', '#c2ae89', '#ad9064'));
    const blue = '#304951', red = '#8e3b2e';
    for (let i = 0; i <= 29; i++) {
      const k = 24 + 16 * i, color = i % 5 ? '#465c6120' : '#40575f36';
      bar(k, 24, k, 488, color, 1);
      bar(24, k, 488, k, color, 1);
    }
    rim(24, 24, 464, 464, 0, blue, 2.2);
    label(hasHan ? '平 行 角 复 测' : 'LIMITING PARALLELS', 45, 56, 25, blue, 297, hasHan ? han : type, '700', 'left');
    label('H / 05', 412, 56, 26, blue, 130, type);
    bar(24, 85, 488, 85, blue, 2);
    const x = 195, y = 245, r = 137;
    // d=1, curvature -1. Geodesic normal to the x-axis through tanh(d/2).
    // Its ideal endpoints make angles +/-acos(tanh(d)) at the observer.
    const d = 1, c = 1 / tanh(d), radius = sqrt(c*c - 1), a = Math.acos(tanh(d));
    const bx = x + r * cos(a), by = r * sin(a), foot = x + r * tanh(d / 2);
    ring(x, y, r, blue, 2.6);
    bar(x - r - 12, y, x + r + 12, y, '#38505c90', 1.2);
    bar(x, y - r - 10, x, y + r + 10, '#38505c90', 1.2);
    arc(x + c*r, y, r*radius, PI / 2 + a, 3 * PI / 2 - a, blue, 3);
    for (const s of [-1, 1]) {
      bar(x, y, bx, y + by * s, red, 2.7);
      disk(bx, y + by * s, 4.3, red);
    }
    bar(x, y, foot, y, blue, 2.5);
    line([[foot - 10, y], [foot - 10, y + 10], [foot, y + 10]], blue, 1.8);
    arc(x, y, 35, -a, 0, red, 2.1);
    disk(x, y, 4, blue);
    label('O', x - 14, y + 15, 20, blue, 23, serif, 'italic');
    label('d', x + 29, y + 13, 19, blue, 20, serif, 'italic');
    label('Π', x + 44, y - 15, 16, red, 21, serif, 'italic');
    label('K = −1', 409, 135, 24, blue, 112, serif, 'italic');
    label('d = 1', 409, 171, 25, blue, 112, serif, 'italic');
    bar(357, 199, 465, 199, blue, 1.3);
    label('Π(d)', 410, 230, 25, blue, 99, serif, 'italic');
    label('0.705', 412, 271, 28, red, 109, type);
    label('RAD', 413, 304, 17, blue, 109, type);
    bar(24, 402, 488, 402, blue, 2);
    label('Π = 2 atan(e⁻ᵈ)', 46, 448, 28, blue, 258, serif, 'italic', 'left');
    // Rubber stamp, fold lines and two rusted binding holes.
    g.save();
    g.translate(396, 417);
    g.rotate(-0.17);
    rim(-68, -31, 136, 62, 3, '#90382bd9', 3);
    rim(-63, -26, 126, 52, 2, '#90382bab', 1);
    label(hasHan ? '复  核' : 'CHECK', 0, 2, 30, '#89392bd6', 107, hasHan ? han : type);
    g.restore();
    for (const yy of [152, 361]) {
      disk(30, yy, 8, '#83613da8');
      disk(31, yy, 5, '#423b2a');
    }
    box(221, 4, 28, 501, ramp(221, 0, 249, 0, '#5d452500', '#50391e29', '#fff3cb3e', '#a4782e00'));
    box(8, 307, 496, 20, ramp(0, 307, 0, 327, '#79553200', '#fff7da38', '#4933162a', '#84572200'));
    ring(42, 416, 76, '#77481c24', 3.6);
    arc(43, 418, 74, -1.18, 1.78, '#8e60212a', 2);
    scratches(S, 93, '#ebe3ca65');
    wear(S, 415, ['#776043a6','#806b4a9c','#dfcca5a3'], 19);
  }

  function archive() {
    box(0, 0, S, S, ramp(0, 0, 0, S, '#0d100f', '#251f16', '#0e0f0e'));
    // Stagger the bands and top edges. The fourth jacket lost its paper label.
    const books = [
      [8, 91, 41, '#554833', '#856e4a', 'I'],
      [101, 101, 22, '#283b31', '#4d6450', 'II'],
      [204, 89, 31, '#592c21', '#834939', 'III'],
      [295, 98, 70, '#2d312e', '#57564b', 'IV'],
      [395, 108, 36, '#37332a', '#635945', 'V']
    ];
    for (const [i, [x, width, top, base, light, code]] of books.entries()) {
      const mid = x + width / 2, band = top + (i === 2 ? 72 : 50);
      box(x, top, width, 474 - top, ramp(x, 0, x + width, 0, '#161813', base, light, base, '#121510'), 6);
      box(x+5, top+4, width-10, 12, ramp(0, top, 0, top+16, '#261e15', light, base), 3);
      for (let j = 1; j < width - 1; j += 3) {
        bar(x + j, top + 14, x + j, 463, j % 2 ? '#f8eace0b' : '#090b0b1d', 1);
      }
      for (const h of [band - 14, band - 9, 370 + i * 6, 377 + i * 6]) {
        bar(x + 8, h, x + width - 8, h, '#c1a677bd', 2.5);
      }
      if (i === 3) {
        box(x + 12, band, width - 24, 115, '#29281cad', 1);
        line([[x+13,band+1],[x+width-12,band+1],[x+width-12,band+28],
          [x+47,band+16],[x+35,band+29],[x+13,band+35]], '#b8a77e', 1, true);
        label(code, mid, 321, 33, '#b19d6e', width - 20, serif);
      } else {
        box(x + 12, band + 2, width - 24, 114, '#111710b8', 3);
        box(x + 11, band, width - 24, 111, i % 2 ? '#d0be8d' : '#c5b589', 3);
        rim(x + 15, band + 4, width - 32, 103, 2, '#6a6249', 1.3);
        label('H', mid, band + 21, 15, '#3f4332', width - 38, type);
        bar(x + 23, band + 35, x + width - 23, band + 35, '#594d37', 1.5);
        label(code, mid, band + 73, 32, '#242820', width - 37, serif);
        mark(mid - 16, 309 + 7 * i, 8, '#c7ad77bc');
      }
      const by = 424 + (i % 2) * 7;
      disk(mid, by + 3, 19, '#111712bd');
      disk(mid, by, 18, ramp(mid - 15, by - 16, mid + 15, by + 15, '#58472a', '#b89a5f', '#46331a'));
      disk(mid, by, 11, '#100f0c');
      ring(mid, by, 12, '#413921', 1.5);
      for (let k = 0; k < 64; ++k) {
        const xx = x + between(5, width - 5), yy = top + between(6, 456 - top);
        bar(xx, yy, xx + 1, yy + between(1.2, 6.4), choose(['#241c145c','#c6ae732c']), 1.3);
      }
    }
    box(0, 459, S, 18, ramp(0, 459, 0, 477, '#080b0b00', '#0a0d0cb8'));
    box(0, 475, S, 37, ramp(0, 475, 0, 512, '#b19a70', '#5c4a31', '#302b21', '#453a2a'));
    box(176, 481, 160, 25, brass, 2);
    label('S – 05', 256, 495, 19, ink, 110, type);
    screw(186, 494, 4);
    screw(326, 494, 4);
  }

  // Draw in final display proportions and compress horizontally into a square cell.
  const plates = [[1.65, chalkboard], [1, azimuth], [1, gallery], [1, warning],
    [1, relay], [2, lightbox], [1, drawing], [1, archive]];
  plates.forEach(([aspect, draw], id) => {
    seed = (0x6ac90a5b ^ Math.imul(id + 1, 0x9e3779b1)) >>> 0;
    g.save();
    g.translate((id % 4) * S, Math.floor(id / 4) * S);
    g.beginPath();
    g.rect(0, 0, S, S);
    g.clip();
    g.scale(1 / aspect, 1);
    draw(S * aspect);
    g.restore();
  });

  // No whole-atlas GPU readback. One repeatable 64 KiB grain stamp.
  const grain = pg.createImageData(128, 128), data = grain.data;
  for (let i = 0; i < data.length; i += 4) {
    const shade = random() > 0.58 ? 255 : 0;
    data[i] = data[i + 1] = data[i + 2] = shade;
    data[i + 3] = Math.floor(random() * 12);
  }
  pg.putImageData(grain, 0, 0);
  const pattern = g.createPattern(patch, 'repeat');
  if (pattern) box(0, 0, atlas.width, atlas.height, pattern);
  return atlas;
}

// ─── src/gl.js ───
// WebGL2 only. All render targets are core RGBA8 or DEPTH_COMPONENT24.
function compileProgram(gl,vert,frag,label) {
  const shaders=[];
  const program=gl.createProgram();
  try {
    for (const [type,source] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]) {
      const shader=gl.createShader(type);
      shaders.push(shader);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) {
        const message=gl.getShaderInfoLog(shader);
        const line=Number(message.match(/ERROR:\s+\d+:(\d+)/)?.[1] ?? 0);
        const excerpt=source.split('\n').slice(Math.max(0,line-4),line+3).join('\n');
        throw new Error('FP.renderer '+label+' shader\n'+message+'\n'+excerpt);
      }
      gl.attachShader(program,shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(label+' link\n'+gl.getProgramInfoLog(program));
    const loc=Object.create(null);
    const count=gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);
    for (let i=0;i<count;i++) {
      const {name}=gl.getActiveUniform(program,i);
      loc[name.replace(/\[0\]$/,'')]=gl.getUniformLocation(program,name);
    }
    return {program,loc};
  } catch (err) {
    gl.deleteProgram(program); throw err;
  } finally {
    for (const shader of shaders) gl.deleteShader(shader);
  }
}
function createNoisePixels() {
  let x=0x1dc2a487;
  const pixels=new Uint8Array(256*256*4);
  for (let i=0;i<pixels.length;i++) {
    x^=x<<13; x^=x>>>17; x^=x<<5; pixels[i]=x>>>24;
  }
  return pixels;
}
// Gauss-Legendre nodes on [0,1]. Compute once in binary64. The second pair
// in each texel represents the same ordered node in a two-panel rule.
const airRules=new Map();
function airNodes(n) {
  if (airRules.has(n)) return airRules.get(n);
  function rule(count) {
    const nodes=Array(count);
    for (let j=0;j<Math.ceil(count/2);j++) {
      let t=Math.cos(Math.PI*(j+.75)/(count+.5)),slope=1;
      for (let k=0;k<14;k++) {
        let before=0,poly=1;
        for (let m=1;m<=count;m++) {
          const v=((2*m-1)*t*poly-(m-1)*before)/m;
          before=poly;poly=v;
        }
        slope=count*(before-t*poly)/(1-t*t);
        const step=poly/slope;t-=step;
        if (Math.abs(step)<2e-16) break;
      }
      const w=1/((1-t*t)*slope*slope);
      nodes[j]=[(1-t)*.5,w];nodes[count-1-j]=[(1+t)*.5,w];
    }
    return nodes;
  }
  const whole=rule(n),m=n>>1;
  const pairs=[...rule(m).map(([x,w])=>[x-1,w]),...rule(n-m)];
  const array=new Float32Array(n*4);
  for (let i=0;i<n;i++) array.set([...whole[i],...pairs[i]],4*i);
  airRules.set(n,array);
  return array;
}
function newCanvas(width,height) {
  if (typeof document!=='undefined') {
    const c=document.createElement('canvas'); c.width=width; c.height=height; return c;
  }
  return new OffscreenCanvas(width,height);
}
class GLBackend {
  constructor(canvas,options) {
    const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,
      powerPreference:'high-performance',preserveDrawingBuffer:!!options.preserveDrawingBuffer});
    if (!gl) throw new Error('FP.renderer requires WebGL 2. Check hardware acceleration and browser support.');
    this.gl=gl;
    this.textureLimit=gl.getParameter(gl.MAX_TEXTURE_SIZE);
    this.programs={}; this.textures={}; this.buffers={}; this.queries=[];
    this.vao=gl.createVertexArray();
    this.timer=gl.getExtension('EXT_disjoint_timer_query_webgl2');
    this.gpuMs=null;
    this.liveTimer=false;
    this.shadowBatch=new Batch(); this.mirrorBatch=new Batch();
    try { this.init(); } catch(err) { this.dispose(); throw err; }
  }
  init() {
    const g=this.gl;
    for (const [name,vs,fs] of [
      ['visibility',GLSL.rect,GLSL.visibility],['shade',GLSL.screen,GLSL.shade],
      ['lattice',GLSL.screen,GLSL.lattice],
      ['present',GLSL.screen,GLSL.present],['read',GLSL.screen,GLSL.read],
      ['copy',GLSL.screen,GLSL.copy]
    ]) this.programs[name]=compileProgram(g,vs,fs,name);
    g.bindVertexArray(this.vao);
    g.disable(g.BLEND); g.disable(g.CULL_FACE); g.disable(g.DITHER);
    g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL,g.NONE);
    this.texture('faces'); this.texture('casters'); this.texture('materials');this.texture('proxies');
    this.texture('tags'); this.texture('depth');
    this.texture('mirrorFaces'); this.texture('mirrorTags'); this.texture('mirrorDepth');
    this.texture('mirrorScene',g.LINEAR_MIPMAP_LINEAR);
    this.texture('scene',g.LINEAR);
    this.texture('shadow'); this.texture('shadowIds'); this.texture('packedDepth');
    this.texture('map',g.LINEAR);
    this.texture('noise',g.LINEAR_MIPMAP_LINEAR,g.REPEAT);
    g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,256,256,0,g.RGBA,g.UNSIGNED_BYTE,createNoisePixels());
    g.generateMipmap(g.TEXTURE_2D);
    this.texture('plates',g.LINEAR_MIPMAP_LINEAR);
    const plates=makePlateAtlas();
    g.texImage2D(g.TEXTURE_2D,0,g.SRGB8_ALPHA8,g.RGBA,g.UNSIGNED_BYTE,plates);
    g.generateMipmap(g.TEXTURE_2D);
    this.atlasSize=[plates.width,plates.height];
    for (const name of ['geometry','scene','shadow','read','mirrorGeo','mirrorScene']) this.buffers[name]=g.createFramebuffer();
    g.bindTexture(g.TEXTURE_2D,null);
  }
  texture(name,filter=this.gl.NEAREST,wrap=this.gl.CLAMP_TO_EDGE) {
    const g=this.gl,t=g.createTexture(); this.textures[name]={t,w:0,h:0};
    g.bindTexture(g.TEXTURE_2D,t);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,wrap);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,wrap);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,filter);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,filter===g.NEAREST?g.NEAREST:g.LINEAR);
  }
  storage(name,w,h,depth=false) {
    const g=this.gl,o=this.textures[name];
    if (w===o.w && h===o.h) return false;
    if (Math.max(w,h)>this.textureLimit || Math.min(w,h)<1) throw new RangeError('Unsupported '+name+' size '+w+'×'+h);
    g.activeTexture(g.TEXTURE0);
    g.bindTexture(g.TEXTURE_2D,o.t);
    g.texImage2D(g.TEXTURE_2D,0,depth?g.DEPTH_COMPONENT24:g.RGBA8,w,h,0,
      depth?g.DEPTH_COMPONENT:g.RGBA,depth?g.UNSIGNED_INT:g.UNSIGNED_BYTE,null);
    o.w=w;o.h=h;
    return true;
  }
  target(fb,color,depth=null) {
    const g=this.gl;
    g.bindFramebuffer(g.FRAMEBUFFER,this.buffers[fb]);
    if (color) g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,this.textures[color].t,0);
    else { g.drawBuffers([g.NONE]); g.readBuffer(g.NONE); }
    if (depth) g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.TEXTURE_2D,this.textures[depth].t,0);
    const code=g.checkFramebufferStatus(g.FRAMEBUFFER);
    g.bindFramebuffer(g.FRAMEBUFFER,null);
    if (code!==g.FRAMEBUFFER_COMPLETE) throw new Error('Incomplete '+fb+' framebuffer 0x'+code.toString(16));
  }
  upload(name,w,h,data) {
    const g=this.gl,o=this.textures[name];
    if (h>this.textureLimit) throw new RangeError('Too many '+name+' rows');
    g.activeTexture(g.TEXTURE0);
    g.bindTexture(g.TEXTURE_2D,o.t);
    if (o.w!==w || o.h<h) {
      o.w=w; o.h=Math.min(this.textureLimit,2**Math.ceil(Math.log2(h)));
      g.texImage2D(g.TEXTURE_2D,0,g.RGBA32F,o.w,o.h,0,g.RGBA,g.FLOAT,null);
    }
    g.texSubImage2D(g.TEXTURE_2D,0,0,0,w,h,g.RGBA,g.FLOAT,data);
  }
  resize(width,height) {
    if (width===this.w && height===this.h) return false;
    this.storage('tags',width,height);
    this.storage('depth',width,height,true);
    this.storage('scene',width,height);
    this.target('geometry','tags','depth');
    this.target('scene','scene');
    this.w=width;this.h=height;
    return true;
  }
  use(name,target,width,height,y=0) {
    const g=this.gl,p=this.programs[name];
    g.bindVertexArray(this.vao);
    g.bindFramebuffer(g.FRAMEBUFFER,target?this.buffers[target]:null);
    g.viewport(0,y,width,height);
    g.useProgram(p.program);
    return p.loc;
  }
  bind(location,name,index) {
    const g=this.gl;
    g.activeTexture(g.TEXTURE0+index);
    g.bindTexture(g.TEXTURE_2D,this.textures[name].t);
    g.uniform1i(location,index);
  }
  cameraUniforms(u,camera,frame,k,near,far,y=0,sampleHeight=frame.height) {
    const g=this.gl;
    if (u.uForward) {
      g.uniform3fv(u.uForward,frame.F);g.uniform3fv(u.uRight,frame.R);g.uniform3fv(u.uUp,frame.U);
      if (u.uRowResidual) g.uniform2f(u.uRowResidual,
        rowRemainder(frame.F[2],frame.U[2]*frame.ty,sampleHeight),
        rowRemainder(frame.U[2],-frame.F[2]*frame.ty,sampleHeight));
    }
    if (u.uLens) g.uniform4f(u.uLens,frame.tx,frame.ty,near,far);
    if (u.uViewport) g.uniform4f(u.uViewport,0,y,frame.width,frame.height);
    if (u.uKappa) g.uniform1f(u.uKappa,k);
  }
  raster(batch,camera,frame,k,near,far,shadowSlot=-1,reflectZ=null) {
    const mirror=reflectZ!=null;
    const shadow=shadowSlot>=0,texture=shadow?'casters':mirror?'mirrorFaces':'faces';
    if (!mirror && !shadow) this.primaryCellId=batch.cellId;
    const g=this.gl,y=shadow?shadowSlot*frame.height:0;
    this.upload(texture,TEX_WIDTH,batch.rows,batch.data);
    this.upload('proxies',ROW_RECORDS*3,batch.rows,batch.proxies);
    const u=this.use('visibility',shadow?'shadow':mirror?'mirrorGeo':'geometry',frame.width,frame.height,y);
    this.cameraUniforms(u,camera,frame,k,near,far,y);
    this.bind(u.uFaces,texture,0);
    this.bind(u.uProxies,'proxies',1);
    g.uniform1i(u.uPolar,shadow?1:0);
    g.uniform1f(u.uAzimuth,shadow?camera.yaw:0);
    g.uniform1f(u.uClipLow,mirror?reflectZ-camera.eyeHeight+.0001:-1e20);
    g.enable(g.DEPTH_TEST); g.depthMask(true);g.depthFunc(g.LESS);
    g.clearDepth(1);
    const damage=batch.damage;
    if (shadow || damage) {
      g.enable(g.SCISSOR_TEST);
      if (damage) g.scissor(damage[0],y+damage[1],damage[2],damage[3]);
      else g.scissor(0,y,frame.width,frame.height);
    } else g.disable(g.SCISSOR_TEST);
    g.clearColor(0,0,0,0);g.clear(g.DEPTH_BUFFER_BIT|g.COLOR_BUFFER_BIT);
    if (batch.count) g.drawArraysInstanced(g.TRIANGLE_FAN,0,6,batch.count);
    if (batch.cell) {
      const cell=batch.cell,folded=batch.folded;
      const v=this.use('lattice',shadow?'shadow':mirror?'mirrorGeo':'geometry',frame.width,frame.height,y);
      // Form the complete perspective basis in the reference polygon before
      // rounding to highp. A post-normalization float rotation can send a
      // ray grazing a distant door to a different cell after chart changes.
      const foldedFrame=shadow?frame:makeFrame({...camera,yaw:wrapAngle(camera.yaw+folded.rotation)},frame.width,frame.height);
      foldedFrame.tx=frame.tx;
      this.cameraUniforms(v,camera,foldedFrame,k,near,far,y);
      g.uniform1i(v.uPolar,shadow?1:0);g.uniform1i(v.uP,cell.p);
      g.uniform1f(v.uClipLow,mirror?reflectZ-camera.eyeHeight+.0001:-1e20);
      g.uniform2fv(v.uSide,cell.normals.flat());
      g.uniform4f(v.uCell,cell.sh,cell.ch,cell.a,cell.doorHeight);
      const angle=shadow?folded.rotation+camera.yaw:0;
      g.uniform4f(v.uFolded,...folded.position,Math.cos(angle),Math.sin(angle));
      g.uniform4f(v.uCellZ,cell.bottom-camera.eyeHeight,cell.top-camera.eyeHeight,cell.side*k,far*k);
      g.drawArrays(g.TRIANGLES,0,3);
    }
    if (shadow || damage) g.disable(g.SCISSOR_TEST);
    g.disable(g.DEPTH_TEST);
  }
  updateShadows(scene,chosen,options,revision) {
    const limit=options.shadows?options.shadowLights:0;
    const lights=chosen.filter(l=>l.source.shadow).slice(0,limit);
    const n=Math.max(1,limit);
    const w=limit?Math.min(options.shadowSize,Math.floor(this.textureLimit*2/n)):2;
    const h=Math.max(1,Math.floor(w/2));
    if (this.storage('shadow',w,h*n,true)) {
      this.storage('shadowIds',w,h*n);
      this.target('shadow','shadowIds','shadow'); this.slots=[];
    }
    this.shadowGrid=[w,h,n,options.pcf?4:1];
    let updates=0;
    this.shadowCoverage=0;this.shadowRebuilds=0;
    // The extra cache is CPU-side only, bounded by the total count of packed
    // records. No second depth atlas or partially stale overlay is needed.
    const cache=options.cacheDoors && scene.doors.length>0 && n*scene.faces.length<=48000;
    if (!cache) for (const slot of this.slots) if (slot) slot.batch=null;
    const used=new Set();
    // Preserve slot assignments across changes in the selected light subset.
    for (const item of lights) {
      const slot=this.slots.findIndex((v,i)=>i<limit && v?.light===item.source);
      if (slot>=0) { item.slot=slot;used.add(slot); }
    }
    for (const item of lights) {
      const light=item.source;
      let slot=item.slot;
      if (slot<0) {
        slot=0;while (used.has(slot)) slot++;
        item.slot=slot;used.add(slot);
      }
      const old=this.slots[slot];
      if (old && old.light===light && old.revision===revision) continue;
      const cam=cameraOf({position:light.position,eyeHeight:light.z,yaw:light.shadowYaw});
      const frame=makeFrame(cam,w,h);
      // Replacing a scene or restoring the context clears slots. A change of
      // shadow pose/range replaces the lamp object. Only doors remain here.
      const partial=!!(cache && old?.light===light && old.batch);
      const batch=partial?old.batch:cache?new Batch():this.shadowBatch;
      const view=viewData(scene,cam,partial);
      const near=Math.min(.004,light.range*.001);
      batch.build(scene,view,frame,near,light.range,true,false,partial);
      if (!partial) this.shadowRebuilds++;
      if (batch.coverage>0) {
        this.raster(batch,cam,frame,scene.k,near,light.range,slot);
        this.shadowCoverage+=batch.coverage;updates++;
      }
      this.slots[slot]={light,revision,batch:cache?batch:null};
    }
    this.shadowCacheBytes=this.slots.reduce((sum,s)=>sum+(s?.batch?
      s.batch.data.byteLength+s.batch.proxies.byteLength:0),0);
    return updates;
  }
  // Field 6 holds shader-only attributes. Neither primary visibility nor
  // shadow depth depends on a needle angle or interaction highlight.
  updateAppearance(name,batch,scene,focus=null) {
    const changed=[];
    for (let i=1;i<=batch.count;i++) {
      const face=batch.indices[i],base=i*STRIDE+24;
      const value=Math.fround(wrapAngle(scene.values.get(face.id) ?? face.value));
      const highlight=Number(focus!=null && focus===face.id);
      if (batch.data[base]===value && batch.data[base+3]===highlight) continue;
      batch.data[base]=value;batch.data[base+3]=highlight;
      changed.push(i);
    }
    if (changed.length>8) this.upload(name,TEX_WIDTH,batch.rows,batch.data);
    else if (changed.length) {
      const g=this.gl;
      g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,this.textures[name].t);
      for (const i of changed) {
        g.texSubImage2D(g.TEXTURE_2D,0,(i%ROW_RECORDS)*8+6,Math.floor(i/ROW_RECORDS),1,1,
          g.RGBA,g.FLOAT,batch.data,i*STRIDE+24);
      }
    }
    return changed.length;
  }
  mirror(scene,view,frame,options,time,lights,key,appearance) {
    const level=options.reflectionZ ?? scene.floorZ;
    const eye=view.camera.eyeHeight;
    const cam={...view.camera,pitch:-view.camera.pitch,eyeHeight:2*level-eye};
    const w=Math.max(1,Math.round(frame.width*options.reflectionScale));
    const h=Math.max(1,Math.round(frame.height*options.reflectionScale));
    const other=makeFrame(cam,w,h);other.tx=frame.tx;
    if (this.storage('mirrorTags',w,h)) {
      this.storage('mirrorDepth',w,h,true); this.storage('mirrorScene',w,h);
      this.target('mirrorGeo','mirrorTags','mirrorDepth');
      this.target('mirrorScene','mirrorScene');
      this.mirrorKey=null;
    }
    const targetKey=key+'|'+level;
    this.mirrorCoverage=0;
    if (targetKey!==this.mirrorKey || this.mirrorBatch.doorRevision!==scene.doorRevision) {
      const partial=options.cacheDoors && targetKey===this.mirrorKey && this.mirrorAppearance===appearance;
      const dz=eye-cam.eyeHeight;
      const items=[];
      for (let i=partial?view.staticItems:0;i<view.items.length;i++) {
        const item=view.items[i];
        if (item.face.top>level+.0001)
          items.push({...item,lo:item.lo+dz,hi:item.hi+dz});
      }
      this.mirrorBatch.build(scene,{...view,camera:cam,items},other,options.near,options.far,false,options.unbounded,partial);
      this.raster(this.mirrorBatch,cam,other,scene.k,options.near,options.far,-1,level);
      this.mirrorCoverage=this.mirrorBatch.coverage;
      this.mirrorKey=targetKey;
    } else if (this.mirrorAppearance!==appearance) {
      this.updateAppearance('mirrorFaces',this.mirrorBatch,scene);
    }
    this.mirrorAppearance=appearance;
    // The reflected camera has the same horizontal chart. Re-use the light atlas.
    const reflected=lights.map(light=>{
      const x=light.dir[0]*light.dist,y=light.dir[1]*light.dist,z=light.source.z-cam.eyeHeight;
      const d=Math.max(1e-8,Math.hypot(x,y,z));
      return {...light,dist:d,dir:[x/d,y/d,z/d]};
    });
    this.shade(cam,other,scene,options,0,time,reflected,true);
    return this.mirrorBatch.count;
  }
  shade(camera,frame,scene,options,mode,time,lights,mirror=false) {
    const g=this.gl;
    const u=this.use('shade',mirror?'mirrorScene':'scene',frame.width,frame.height);
    this.cameraUniforms(u,camera,frame,scene.k,options.near,options.far);
    this.bind(u.uFaces,mirror?'mirrorFaces':'faces',0);
    this.bind(u.uTags,mirror?'mirrorTags':'tags',1);
    this.bind(u.uDepth,mirror?'mirrorDepth':'depth',2);
    this.bind(u.uMaterials,'materials',3);
    this.bind(u.uNoise,'noise',4);
    this.bind(u.uPlates,'plates',5);
    this.bind(u.uShadow,'shadow',6);
    this.bind(u.uShadowIds,'shadowIds',7);
    g.uniform1i(u.uCellId,scene.lattice?(mirror?this.mirrorBatch.cellId:this.primaryCellId):0);
    const cell=scene.lattice;
    g.uniform1i(u.uTileCount,cell?.cellUV?cell.p:0);
    if (cell?.cellUV) {
      const pos=foldIntoCell(cell,camera.position);
      g.uniform4f(u.uTileEye,...pos.position,Math.cos(pos.rotation),Math.sin(pos.rotation));
      g.uniform2fv(u.uTileSide,cell.normals.flat());
      g.uniform1f(u.uTileRadius,cell.sh/cell.ch);
    }
    const level=options.reflectionZ ?? scene.floorZ;
    const useMirror=!mirror && mode===0 && options.reflection>0 && camera.eyeHeight>level+.001;
    this.bind(u.uReflection,useMirror?'mirrorScene':'noise',8);
    g.uniform2f(u.uReflect,useMirror?options.reflection:0,level-camera.eyeHeight);
    g.uniform1f(u.uContact,mirror?0:options.contact);
    g.uniform1i(u.uLightCount,lights.length);
    const air=[];
    const integrate=(mode===0 || mode===9) && !mirror && options.volumeSamples>0 && options.fogDensity>0;
    if (lights.length) {
      const p=[],power=[],info=[],glow=[],cone=[],aux=[];
      for (const item of lights) {
        const {source:l,center:a,phase,slot,dir,dist}=item;
        const t=time+l.phase;
        const flicker=l.flicker*(.23+.07*Math.sin(t*7.9)+.1*Math.cos(t*12.7)+.6*Math.pow(Math.max(0,Math.sin(3.3*t)*Math.cos(11.4*t)),8));
        const intensity=l.intensity*(1.-flicker);
        const norm=Math.hypot(...a.p);
        p.push(norm?a.p[0]/norm:1,norm?a.p[1]/norm:0,l.z-camera.eyeHeight,phase);
        power.push(l.color[0]*intensity,l.color[1]*intensity,l.color[2]*intensity,l.radius);
        info.push(l.range,slot,a.r,l.haze);
        glow.push(...dir,dist);
        if (l.spot) {
          const angle=phase-l.shadowYaw+l.spot.yaw,scale=Math.cos(l.spot.pitch);
          cone.push(scale*Math.cos(angle),scale*Math.sin(angle),Math.sin(l.spot.pitch),Math.cos(l.spot.angle));
        } else cone.push(0,0,0,-2);
        // Use the finite analytic attenuation for direct light. Only lights
        // explicitly requesting scattering enter the volume integral.
        if (integrate && air.length<4 && l.scatter>0 && (!l.shadow || slot>=0) && a.r<24)
          air.push(aux.length/4);
        const r=Math.min(56,a.r);
        aux.push(l.spot?Math.cos(l.spot.inner):1,l.scatter,Math.sinh(r),Math.cosh(r));
      }
      g.uniform4fv(u.uLightPos,p); g.uniform4fv(u.uPower,power);
      g.uniform4fv(u.uLightInfo,info); g.uniform4fv(u.uGlow,glow);
      g.uniform4fv(u.uCone,cone);g.uniform4fv(u.uEmitter,aux);
    }
    g.uniform3f(u.uAir,air.length,options.volumeSamples,options.anisotropy);
    if (air.length) {
      g.uniform4iv(u.uAirIds,[...air,0,0,0,0].slice(0,4));
      g.uniform4fv(u.uAirRule,airNodes(options.volumeSamples));
    }
    if (!mirror) this.volumeLights=air.length;
    g.uniform4fv(u.uShadowGrid,this.shadowGrid);
    g.uniform4f(u.uTorch,options.flashlight && !mirror?options.torchPower:0,
      Math.cos(options.torchAngle),Math.cos(options.torchAngle*.52),.18);
    g.uniform3fv(u.uTorchColor,linearRGB(options.torchColor));
    g.uniform3fv(u.uFogColor,linearRGB(options.fogColor));
    g.uniform1f(u.uDensity,options.fogDensity); g.uniform1f(u.uAmbient,options.ambient);
    g.uniform1f(u.uOcclusion,options.occlusion); g.uniform1i(u.uHaze,options.haze?1:0);
    g.uniform2f(u.uLevels,scene.floorZ-camera.eyeHeight,scene.topZ-camera.eyeHeight);
    g.uniform1i(u.uMode,mode); g.uniform1i(u.uDetail,options.detail);
    g.uniform1f(u.uTime,time);
    g.drawArrays(g.TRIANGLES,0,3);
    if (mirror) {
      g.bindFramebuffer(g.FRAMEBUFFER,null);
      g.activeTexture(g.TEXTURE0);
      g.bindTexture(g.TEXTURE_2D,this.textures.mirrorScene.t);
      g.generateMipmap(g.TEXTURE_2D);
      return;
    }
    const p=this.use('present',null,g.drawingBufferWidth,g.drawingBufferHeight);
    this.cameraUniforms(p,camera,frame,scene.k,options.near,options.far,0,g.drawingBufferHeight);
    this.bind(p.uSource,'scene',0);
    const mip=mode===0 && options.bloom>0;
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,mip?g.LINEAR_MIPMAP_LINEAR:g.LINEAR);
    if (mip) g.generateMipmap(g.TEXTURE_2D);
    this.bind(p.uDepth,'depth',1);
    this.bind(p.uNoise,'noise',2);
    g.uniform4f(p.uPost,options.exposure,options.vignette,options.bloom,options.grain);
    g.uniform4f(p.uFocus,options.focus,options.aperture,options.blurLimit,options.aa);
    g.uniform2f(p.uOutputSize,g.drawingBufferWidth,g.drawingBufferHeight);
    g.uniform1i(p.uMode,mode);
    g.drawArrays(g.TRIANGLES,0,3);
  }
  drawMap(draw) {
    const g=this.gl,w=g.drawingBufferWidth,h=g.drawingBufferHeight;
    if (!this.mapCanvas) this.mapCanvas=newCanvas(w,h);
    const c=this.mapCanvas;
    if (c.width!==w || c.height!==h) { c.width=w; c.height=h; }
    draw(c.getContext('2d'),w,h);
    const u=this.use('copy',null,w,h);
    this.bind(u.uSource,'map',0);
    g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,c);
    g.drawArrays(g.TRIANGLES,0,3);
  }
  read(batch,far,reflection=false) {
    const g=this.gl,w=reflection?this.textures.mirrorTags.w:this.w,h=reflection?this.textures.mirrorTags.h:this.h;
    const colors=new Uint8Array(w*h*4),dist=new Uint8Array(w*h*4);
    g.bindFramebuffer(g.FRAMEBUFFER,reflection?this.buffers.mirrorGeo:this.buffers.geometry);
    g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,colors);
    if (this.storage('packedDepth',w,h)) this.target('read','packedDepth');
    const u=this.use('read','read',w,h);
    this.bind(u.uDepth,reflection?'mirrorDepth':'depth',0);
    g.drawArrays(g.TRIANGLES,0,3);
    g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,dist);
    g.bindFramebuffer(g.FRAMEBUFFER,null);
    const ids=new Uint16Array(w*h),depth=new Float32Array(w*h),along=new Float32Array(w*h);
    for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
      const i=y*w+x,j=((h-y-1)*w+x)*4;
      const lattice=batch.cellId && colors[j+1]===255;
      ids[i]=lattice?batch.cellId:colors[j]+colors[j+1]*256;
      depth[i]=(dist[j]+256*dist[j+1]+65536*dist[j+2])*far/16777215;
      const f=batch.indices[ids[i]];
      along[i]=lattice?f.side*(colors[j]+256*(colors[j+2]&15))/4095:
          f?.kind===0?f.u0+f.len*(colors[j+2]+256*colors[j+3])/65535:
          f?.kind===5?batch.data[ids[i]*STRIDE+20]+far*(2*(colors[j+2]+256*colors[j+3])/65535-1):NaN;
    }
    return {width:w,height:h,ids,depth,along,keys:batch.indices.map(f=>f?.id ?? null)};
  }
  startTiming() {
    if (!this.timer || this.liveTimer) return;
    const g=this.gl,q=this.queries;
    const disjoint=g.getParameter(this.timer.GPU_DISJOINT_EXT);
    while (q.length && (disjoint||g.getQueryParameter(q[0],g.QUERY_RESULT_AVAILABLE))) {
      const query=q.shift();
      if (!disjoint) this.gpuMs=g.getQueryParameter(query,g.QUERY_RESULT)/1e6;
      g.deleteQuery(query);
    }
    if (disjoint) this.gpuMs=null;
    if (q.length>5) return;
    const t=g.createQuery();
    g.beginQuery(this.timer.TIME_ELAPSED_EXT,t);q.push(t);
    this.liveTimer=true;
  }
  stopTiming() {
    if (!this.liveTimer) return;
    this.gl.endQuery(this.timer.TIME_ELAPSED_EXT);
    this.liveTimer=false;
  }
  dispose() {
    const g=this.gl;
    this.stopTiming();
    for (const q of this.queries) g.deleteQuery(q);
    for (const {program} of Object.values(this.programs)) g.deleteProgram(program);
    for (const {t} of Object.values(this.textures)) g.deleteTexture(t);
    for (const b of Object.values(this.buffers)) g.deleteFramebuffer(b);
    g.deleteVertexArray(this.vao);
    g.bindFramebuffer(g.FRAMEBUFFER,null);g.bindVertexArray(null);g.useProgram(null);
  }
}

// ─── src/renderer.js ───
const MODES=Object.freeze({lit:0,wireframe:1,normal:2,depth:3,uv:4,shadow:5,scatter:9,poincare:6,klein:7,model:8});
const isSurveyMode=mode=>mode===6 || mode===7 || mode===8;
const PRESETS=Object.freeze({
  low:Object.freeze({maxPixels:480000,maxLights:6,shadowLights:1,shadowSize:256,pcf:false,volumeSamples:0,
    bloom:0,detail:0,aa:.68,haze:false,aperture:0,contact:0,reflection:0,reflectionScale:.33}),
  medium:Object.freeze({maxPixels:1048576,maxLights:10,shadowLights:3,shadowSize:512,pcf:true,volumeSamples:0,
    bloom:.24,detail:1,aa:.92,haze:true,aperture:.0024,contact:.61,reflection:0,reflectionScale:.4}),
  high:Object.freeze({maxPixels:2488320,maxLights:16,shadowLights:5,shadowSize:768,pcf:true,volumeSamples:8,
    bloom:.28,detail:1,aa:1,haze:true,aperture:.003,contact:.82,reflection:.82,reflectionScale:.5})
});
const DEFAULTS=Object.freeze({
  quality:'medium',mode:'lit',modelMix:0,near:.003,far:10,
  curvature:null,resolutionScale:1,ambient:.47,occlusion:.8,fogColor:'#405252',
  fogDensity:.094,anisotropy:.24,exposure:1.13,vignette:.26,grain:.008,
  flashlight:false,torchColor:'#ffe2b6',torchAngle:.392,torchPower:5.8,
  shadows:true,cacheDoors:true,focus:2.4,blurLimit:5.5,timing:false,unbounded:false
});
function optionsOf(old,next={}) {
  const {scene,camera,canvas,time,...fields}=next;
  const quality=fields.quality ?? old.quality;
  if (!Object.hasOwn(PRESETS,quality)) throw new RangeError('quality must be low, medium or high');
  const preset=fields.quality!=null || old===DEFAULTS?PRESETS[quality]:null;
  const opts={...old,...preset,...fields};
  if (!Object.hasOwn(MODES,opts.mode)) throw new RangeError('Unknown view '+opts.mode);
  if (opts.curvature!=null) getKappa(opts.curvature);
  positive(opts.near,'near');
  if (finite(opts.far,'far')<=opts.near) throw new RangeError('far must be greater than near');
  positive(opts.focus,'focus');
  positive(opts.resolutionScale,'resolutionScale');
  positive(opts.maxPixels,'maxPixels');
  for (const key of ['ambient','fogDensity','exposure','vignette','grain','bloom','aperture',
      'blurLimit','aa','occlusion','torchPower','modelMix']) {
    opts[key]=Math.max(0,finite(opts[key],key));
  }
  if (positive(opts.torchAngle,'torchAngle')>=HALF_PI) throw new RangeError('torchAngle must be below π/2');
  opts.maxLights=clamp(Math.floor(finite(opts.maxLights)),0,16);
  opts.shadowLights=clamp(Math.floor(finite(opts.shadowLights)),0,8);
  opts.shadowSize=clamp(Math.floor(finite(opts.shadowSize)),32,2048);
  opts.volumeSamples=clamp(Math.floor(finite(opts.volumeSamples)),0,16);
  opts.anisotropy=clamp(finite(opts.anisotropy),-.85,.85);
  opts.aa=clamp(opts.aa,0,1);
  opts.vignette=clamp(opts.vignette,0,1);
  opts.occlusion=clamp(opts.occlusion,0,1);
  opts.reflection=clamp(finite(opts.reflection),0,1);
  if (opts.reflectionZ!=null) finite(opts.reflectionZ,'reflectionZ');
  opts.reflectionScale=clamp(finite(opts.reflectionScale),.125,1);
  opts.contact=clamp(finite(opts.contact),0,1);
  srgb(opts.fogColor);srgb(opts.torchColor);
  return opts;
}
function chooseLights(scene,camera,settings) {
  const list=[];
  if (settings.maxLights===0) return list;
  for (const [order,l] of scene.lights.entries()) {
    if (!l.active || l.intensity<=0) continue;
    const c=camera.position,center=viewPoint(c,l.position);
    const h=center.r/scene.k,dz=l.z-camera.eyeHeight,dist=Math.hypot(h,dz);
    if (dist>=settings.far+l.range) continue;
    const phase=wrapAngle(l.shadowYaw+2*Math.atan2(det2(c,l.position),1-dot2(c,l.position)));
    const angle=Math.atan2(center.p[1],center.p[0]);
    const scale=1/Math.max(dist,1e-10);
    const dir=[Math.cos(angle)*h*scale,Math.sin(angle)*h*scale,dz*scale];
    const strength=l.intensity/(.15+dist*dist)*(center.r>1e-5?center.r/Math.sinh(center.r):1);
    list.push({source:l,center,phase,dir,dist,slot:-1,strength,order});
  }
  if (list.length>settings.maxLights) {
    list.sort((a,b)=>b.strength-a.strength);
    list.length=settings.maxLights;
    list.sort((a,b)=>a.order-b.order);
  }
  return list;
}
function nowMs() { return globalThis.performance?.now() ?? Date.now(); }

class Renderer {
  constructor(canvas,options={}) {
    if (!canvas?.getContext) throw new TypeError('Pass a canvas to FP.renderer.create');
    this.canvas=canvas;
    this.options=optionsOf(DEFAULTS,options);
    this.camera=cameraOf(options.camera ?? options.scene?.camera);
    this.stats={frames:0};
    this.revision=0; this.appearance=0; this.batch=new Batch();
    this._disposed=false;this.lost=false;
    // Keep the identity of the caller's scene separate from the edited copy.
    this._submittedScene=options.scene ?? {};
    this._scene=compileScene(this._submittedScene,this.options.curvature ?? options.scene?.curvature ?? -1);
    this._lost=e=>{e.preventDefault();this.lost=true;};
    this._restore=()=>{
      this.gpu=new GLBackend(canvas,this.options);
      this._uploadScene();this.lost=false;
    };
    this.gpu=new GLBackend(canvas,this.options);
    this._uploadScene();
    canvas.addEventListener?.('webglcontextlost',this._lost);
    canvas.addEventListener?.('webglcontextrestored',this._restore);
  }
  _check() { if (this._disposed) throw new Error('Renderer is disposed'); }
  _invalidate() { this.revision++;this._view=null;this._key=null;this._lastNear=null;this._lastFar=null; }
  _uploadScene() {
    const lib=this._scene.materials;
    this.gpu.upload('materials',2,lib.entries.length,lib.pack());
    this.gpu.mirrorKey=null;this.gpu.slots=[];this._invalidate();
  }
  setScene(scene) {
    this._check();
    const next=compileScene(scene,this.options.curvature ?? scene.curvature ?? -1);
    next.materials.pack();
    this._submittedScene=scene;
    this._scene=next;
    this._uploadScene();
    return this;
  }
  _retainDynamicState(next) {
    const current=this._scene;
    for (const d of next.doors) d.open=current.doors.find(x=>x.id===d.id)?.open ?? d.open;
    next.refreshDoors();
    next.lights=current.lights;next.values=current.values;
    next.materials.pack();
    this._scene=next;this._uploadScene();
  }
  setObject(id,patch) {
    this._check();
    // Recompile atomically. Use setValue for an instrument needle, setDoor
    // for a moving gate, and reserve this path for structural changes.
    const current=this._scene,desc={...current.source};
    let changes=0;
    for (const key of ['walls','segments','lines','objects','mechanisms','interactables','cylinders','planes','slabs']) {
      const entries=desc[key];
      if (!entries) continue;
      const i=entries.findIndex(x=>x.id!=null && x.id===id);
      if (i<0) continue;
      if (entries.findIndex((x,j)=>j>i && x.id===id)>=0) throw new RangeError('Ambiguous object id '+id);
      const obj={...entries[i],...patch,id};
      if (patch.pos!=null && patch.position==null) obj.position=patch.pos;
      if (patch.angle!=null && patch.yaw==null) obj.yaw=patch.angle;
      desc[key]=entries.slice();desc[key][i]=obj;changes++;
    }
    if (changes!==1) throw new RangeError('Expected one top-level object with id '+id);
    this._retainDynamicState(compileScene(desc,current.curvature));
    if (patch.value!=null) this._scene.values.delete(id);
    return this;
  }
  setOptions(patch) {
    this._check();
    const next=optionsOf(this.options,patch);
    if (next.curvature!==this.options.curvature) {
      const old=this._scene;
      const scene=compileScene(old.source,next.curvature ?? old.source.curvature ?? -1);
      this._retainDynamicState(scene);
    }
    if (next.near!==this.options.near || next.far!==this.options.far) {
      this._key=null;this._lastNear=null;this._lastFar=null;
    }
    this.options=next;
    return this;
  }
  setDoor(id,open) {
    this._check();
    const d=this._scene.doors.find(x=>x.id===id);
    if (!d) throw new RangeError('Unknown door '+id);
    const value=clamp(finite(open,'door.open'),0,1);
    if (d.open!==value) {
      const previous=d.open;
      d.open=value;
      try { this._scene.refreshDoors(); }
      catch (error) { d.open=previous;this._scene.refreshDoors();throw error; }
      this.revision++;this._scene.doorRevision++;
      if (this._view) this._view=viewData(this._scene,this._view.camera,true,this._view);
    }
    return this;
  }
  setLight(id,patch) {
    this._check();
    const lights=this._scene.lights;
    const i=lights.findIndex(x=>x.id===id);
    if (i<0) throw new RangeError('Unknown light '+id);
    const old=lights[i];
    const desc={...old.source,...patch,id};
    if (patch.pos!=null && patch.position==null) desc.position=patch.pos;
    if (patch.height!=null && patch.z==null) desc.z=patch.height;
    if (patch.castShadow!=null && patch.shadow==null) desc.shadow=patch.castShadow;
    const next=lamp(desc,i);
    if (old.position[0]===next.position[0] && old.position[1]===next.position[1] &&
        old.z===next.z && old.range===next.range && old.shadowYaw===next.shadowYaw) Object.assign(old,next);
    else lights[i]=next;
    return this;
  }
  setValue(id,value) {
    this._check();
    if (this._scene.values.get(id)!==value) {
      this._scene.values.set(id,finite(value,'object.value'));
      this.appearance++;
    }
    return this;
  }
  highlight(id=null) {
    this._check();
    if (id!==this._focusId) { this._focusId=id;this.appearance++; }
    return this;
  }
  resize(width,height,pixelRatio=1) {
    this._check();
    positive(pixelRatio,'pixelRatio');
    const w=Math.max(1,Math.round(positive(width,'width')*pixelRatio));
    const h=Math.max(1,Math.round(positive(height,'height')*pixelRatio));
    const c=this.canvas;
    if (c.width!==w) c.width=w;
    if (c.height!==h) c.height=h;
    return this;
  }
  render(input=this.camera,params={}) {
    this._check();
    if (input.camera || input.scene || input.options || input.time!=null) {
      params=input;
      if (input.scene && input.scene!==this._submittedScene) this.setScene(input.scene);
      const pose=['position','pos','yaw','heading','pitch','eyeHeight','z','fov','fovY'].some(key=>key in params);
      input=params.camera ?? (pose?params:this.camera);
    }
    const opt=params.options?optionsOf(this.options,params.options):this.options;
    if (opt.curvature!==this.options.curvature) throw new Error('Change curvature with setOptions() before rendering');
    const time=finite(typeof params==='number'?params:(params.time ?? nowMs()/1000),'time');
    const cam=this.camera=cameraOf(input);
    if (this.lost) return {...this.stats,lost:true};
    const gpu=this.gpu, g=gpu.gl, scene=this._scene;
    const W=g.drawingBufferWidth,H=g.drawingBufferHeight;
    if (!W || !H) return this.stats;
    const ms=nowMs();
    const mode=MODES[opt.mode];
    if (isSurveyMode(mode)) {
      gpu.drawMap(ctx=>survey(ctx,scene,cam,{mix:mode===6?0:mode===7?1:opt.modelMix}));
      this.stats={frames:this.stats.frames+1,mode:opt.mode,width:W,height:H,cpuMs:nowMs()-ms};
      return this.stats;
    }
    const scale=Math.min(opt.resolutionScale,Math.sqrt(opt.maxPixels/(W*H)),gpu.textureLimit/Math.max(W,H));
    const w=Math.max(1,Math.round(W*scale)),h=Math.max(1,Math.round(H*scale));
    const frame=makeFrame(cam,w,h);
    frame.tx=frame.ty*W/H;
    const resized=gpu.resize(w,h);
    const lightList=chooseLights(scene,cam,opt);
    if (opt.timing) gpu.startTiming();
    try {
      const updates=gpu.updateShadows(scene,lightList,opt,this.revision);
      const key=[cam.position[0],cam.position[1],cam.eyeHeight,cam.yaw,cam.pitch,cam.fov,
        opt.near,opt.far,W,H,w,h,+opt.unbounded].join('|');
      const newView=resized || key!==this._key;
      const reraster=newView || this.batch.doorRevision!==scene.doorRevision;
      const partial=reraster && !newView && opt.cacheDoors && this.batchAppearance===this.appearance;
      let surfaceUpdates=0;
      if (reraster) {
        const prev=this._view?.camera;
        if (!prev || cam.position[0]!==prev.position[0] || cam.position[1]!==prev.position[1] ||
            cam.eyeHeight!==prev.eyeHeight) this._view=viewData(scene,cam);
        const view=partial?{...this._view,items:this._view.items.slice(this._view.staticItems)}:this._view;
        const batch=this.batch.build(scene,view,frame,opt.near,opt.far,false,opt.unbounded,partial);
        if (this._focusId!=null) for (let i=1;i<=batch.count;i++) {
          if (batch.indices[i].id===this._focusId) batch.data[i*STRIDE+27]=1;
        }
        gpu.raster(batch,cam,frame,scene.k,opt.near,opt.far);
        this._key=key;
      } else if (this.appearance!==this.batchAppearance) {
        surfaceUpdates=gpu.updateAppearance('faces',this.batch,scene,this._focusId);
      }
      this.batchAppearance=this.appearance;
      let mirrorCandidates=0;
      this._lastMirror=mode===0 && opt.reflection>0 && cam.eyeHeight>(opt.reflectionZ ?? scene.floorZ)+.001;
      if (this._lastMirror) {
        mirrorCandidates=gpu.mirror(scene,{...this._view,camera:cam},frame,opt,time,lightList,key,this.appearance);
      }
      gpu.shade(cam,frame,scene,opt,mode,time,lightList);
      this._lastFar=opt.far;this._lastNear=opt.near;
      this.stats={
        frames:this.stats.frames+1,mode:opt.mode,width:w,height:h,faces:scene.faces.length,
        visibleCandidates:this.batch.count,proxyCoverage:this.batch.overdraw,rectangleCoverage:this.batch.rectArea,
        activeLights:lightList.length,volumeLights:gpu.volumeLights,shadowUpdates:updates,surfaceUpdates,rasterized:reraster,mirrorCandidates,
        primaryCoverage:reraster?this.batch.coverage:0,shadowCoverage:gpu.shadowCoverage,
        shadowRebuilds:gpu.shadowRebuilds,shadowCacheBytes:gpu.shadowCacheBytes,
        mirrorCoverage:this._lastMirror?gpu.mirrorCoverage:0,
        cpuMs:nowMs()-ms,gpuMs:opt.timing?gpu.gpuMs:null,
        timerSupported:!!gpu.timer,curvature:scene.curvature
      };
      if (scene.lattice) this.stats.latticeSafeHorizontal=scene.lattice.safeHorizontalDistance;
    } finally {gpu.stopTiming();}
    return this.stats;
  }
  pick(x=(this.canvas.width-1)*.5,y=(this.canvas.height-1)*.5,camera=this.camera) {
    this._check();
    const c=cameraOf(camera);
    const d=frameRay(makeFrame(c,this.canvas.width,this.canvas.height),finite(x),finite(y));
    return trace(this._scene,c,d,this._lastNear ?? this.options.near,this._lastFar ?? this.options.far,null,this._view);
  }
  castRay(camera,direction,opts={}) {
    this._check();
    return trace(this._scene,camera,direction,opts.near ?? this.options.near,opts.far ?? this.options.far,opts.filter,this._view);
  }
  project(p,z,camera=this.camera) {
    this._check();
    return projectPoint(camera,p,z,this.canvas.width,this.canvas.height,this._scene.curvature);
  }
  drawModel(ctx,options={}) {
    this._check();
    survey(ctx,this._scene,cameraOf(options.camera ?? this.camera),options);
  }
  readVisibility({reflection=false}={}) {
    this._check();
    if (this.lost || !this._key || this.batch.doorRevision!==this._scene.doorRevision ||
        isSurveyMode(MODES[this.stats.mode])) throw new Error('Render a first-person frame before readVisibility()');
    if (reflection && !this._lastMirror) throw new Error('No reflection in the last frame');
    return this.gpu.read(reflection?this.gpu.mirrorBatch:this.batch,this._lastFar ?? this.options.far,reflection);
  }
  getStats() { return {...this.stats}; }
  dispose() {
    if (this._disposed) return;
    this.canvas.removeEventListener?.('webglcontextlost',this._lost);
    this.canvas.removeEventListener?.('webglcontextrestored',this._restore);
    if (!this.lost) this.gpu.dispose();
    this._disposed=true;this._scene=null;this._submittedScene=null;this._view=null;this.batch=null;this.gpu=null;
  }
}
function create(canvas,options={}) {
  if (canvas?.canvas && !canvas.getContext) { options=canvas;canvas=options.canvas; }
  return new Renderer(canvas,options);
}
function prepare(scene,curvature=scene.curvature ?? -1) {
  const data=compileScene(scene,curvature);
  let cached=null;
  return Object.freeze({
    curvature,faceCount:data.faces.length,
    castRay(camera,dir,{near=.003,far=10,filter=null}={}) {
      const cam=cameraOf(camera),p=cam.position;
      if (!cached || cached.camera.position[0]!==p[0] || cached.camera.position[1]!==p[1])
        cached={camera:cam,vertices:data.points.map(v=>viewPoint(p,v))};
      return trace(data,cam,dir,near,far,filter,cached);
    },
    drawModel:(ctx,camera,opts)=>survey(ctx,data,cameraOf(camera),opts)
  });
}

const renderer=Object.freeze({
  version:'1.0.0',create,Renderer,math,builders,assets,prepare,createTestScene,
  materials:library,presets:PRESETS,modes:Object.freeze(Object.keys(MODES))
});
if (globalThis.FP==null) globalThis.FP={};
if (globalThis.FP.renderer && globalThis.FP.renderer.version!==renderer.version)
  throw new Error('FP.renderer is already registered. Load one renderer version.');
if (!globalThis.FP.renderer) globalThis.FP.renderer=renderer;

})();
