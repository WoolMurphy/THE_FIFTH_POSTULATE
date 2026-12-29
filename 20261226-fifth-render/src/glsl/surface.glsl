// Differential geometry of the visible sample in the eye-local conformal frame.
uniform highp sampler2D uTags;
uniform highp sampler2D uDepth;
uniform highp sampler2D uMaterials;
uniform highp sampler2D uNoise;
uniform highp sampler2D uPlates;
uniform float uTime;
uniform int uMode;
uniform int uDetail;
uniform int uTileCount;
uniform vec2 uTileSide[12];
uniform vec4 uTileEye;
uniform float uTileRadius;

struct Surface {
    vec3 N;         // eye-facing geometric normal, parallel frame
    vec3 T;         // along arc length on walls
    vec3 B;         // vertical on walls
    vec2 uv;        // physical texture coordinates
    vec2 st;        // normalized plate coordinates
    vec2 span;      // uncut panel dimensions
    vec2 width;     // first-order RMS axis lengths for texture filtering
    vec2 polar;     // invariant plane radius and bearing
    vec3 polarWidth; // radial and transverse lengths, angle in radians
    vec2 point;     // hit in T_eye disc
    float z;
    float edge;
    float arc;
    float shc;
    float value;
    float gain;
    float highlight;
    int mat;
    int kind;
    int sheet;
};
vec2 discRelative(vec2 a,vec2 b) {
    vec2 den=vec2(1.-dot(a,b),-det(a,b));
    return unrotate(b-a,den)/max(1.e-25,dot(den,den));
}
float signedAsinh(float x) { return sign(x)*asinhPositive(abs(x)); }

// Repeating floor and ceiling panels. The nearest cell and then nearest
// side determine material coordinates. Parallel transport is tracked by
// the complex phase of each conformal map, including its minus sign.
void tiledPlane(inout Surface m,out vec2 radialAxis,out float angularScale,out float metricV) {
    vec2 c=uTileEye.xy,w=rotateBy(m.point,uTileEye.zw);
    vec2 d=vec2(1.+dot(c,w),det(c,w));
    vec2 p=unrotate(c+w,d)/dot(d,d);
    vec2 phase=unrotate(unrotate(uTileEye.zw,d),d)/dot(d,d);
    vec2 axis=vec2(1.,0.);
    for (int hop=0;hop<16;hop++) {
        float best=-2.;
        for (int i=0;i<12;i++) {
            if (i>=uTileCount) break;
            float b=dot(p,uTileSide[i]);
            if (b>best) { best=b;axis=uTileSide[i]; }
        }
        if (2.*best<=uTileRadius*(1.+dot(p,p))+1.e-6) break;
        vec2 a=axis*uTileRadius;
        d=vec2(1.-dot(a,p),-det(a,p));
        p=unrotate(a-p,d)/dot(d,d);
        phase=-unrotate(unrotate(phase,d),d)/dot(d,d);
    }
    phase=unit(phase);
    vec2 local=unrotate(p,axis);
    float omega=max(1.e-6,1.-dot(p,p));
    vec2 H=2.*local/omega;
    metricV=inversesqrt(1.+sq(H.x));
    m.uv=vec2(signedAsinh(H.x),signedAsinh(H.y*metricV))/uKappa;
    vec2 grad=unit(vec2(omega+2.*sq(local.x),2.*local.x*local.y));
    vec2 tangent=unrotate(rotateBy(grad,axis),phase);
    m.T=vec3(tangent,0.);
    m.B=vec3(turn(tangent),0.);
    float sh=length(H);
    m.polar=vec2(asinhPositive(sh)/uKappa,sh>1.e-10?axisAngle(H):0.);
    m.st=fract(m.uv);
    radialAxis=unrotate(unit(p),phase);
    angularScale=uKappa/max(1.e-8,sh);
    float gap=(uTileRadius*(1.+dot(p,p))-2.*local.x)/omega;
    m.edge=asinhPositive(max(0.,gap)*inversesqrt(1.-sq(uTileRadius)))/uKappa;
}

// A one-pixel ray perturbation gives two independent Jacobi components.
// The last term slides the endpoint back onto the actual tangent plane.
vec3 footprint(vec3 screenAxis,vec3 D,vec3 transverse,vec3 N,float areaScale,float pix) {
    vec3 delta=screenAxis-D*dot(D,screenAxis);
    vec3 J=(delta+(areaScale-1.)*dot(delta,transverse)*transverse)*pix;
    return J-D*(dot(J,N)/min(-.00001,dot(D,N)));
}
Surface surfaceAt(int id, float tagU, float incidence, vec3 D, float s) {
    Surface m;
    vec4 face=record(id,1),loc=record(id,5),info=record(id,6);
    m.mat=int(face.z+.5);
    m.kind=int(face.w+.5);
    m.span=vec2(1.);
    m.z=s*D.z;
    m.value=info.x;
    m.gain=info.y;
    m.highlight=info.w;
    m.sheet=int(info.z);
    float q=length(D.xy);
    vec2 u=q>1.e-10?D.xy/q:vec2(1,0),v=turn(u);
    float r=min(26.,uKappa*s*q);
    float er=exp(-r);
    m.arc=r/uKappa;
    m.shc=r<.01?1.+r*r/6.:(1.-er*er)/max(2.*r*er,1.e-25);
    m.point=u*radialDisc(r,er);
    m.edge=1e4;
    m.polar=vec2(0);
    m.polarWidth=vec3(0.);
    vec2 radialAxis=vec2(0.);
    float angularScale=0.;
    float metricV=1.;
    bool cylinder=m.kind==3;
    if (cylinder || m.kind==0 || m.kind==5) m.span=max(loc.yw,vec2(1e-6));
    float localZ=s*D.z-face.x;
    float zEdge=min(localZ,face.y-face.x-localZ);
    if (m.kind==0 || m.kind==5) {
        vec4 wall=record(id,4);
        float sech=2.*er/(1.+er*er);
        vec2 N=unit(-(u*(dot(wall.yz,u)*sech)+v*dot(wall.yz,v)));
        m.N=vec3(N,0.);
        m.T=vec3(-sign(wall.x)*turn(N),0.);
        m.B=vec3(0,0,1);
        float along=m.kind==5?(2.*tagU-1.)*uLens.w:tagU*wall.w;
        m.uv=vec2(along+loc.x,localZ+loc.z);
        m.st=m.uv/loc.yw;
        if (m.kind==5) m.st.x=fract(m.st.x);
        // Readable plates face the observer on either side of a sheet.
        if (wall.x>0.) m.st.x=1.-m.st.x;
        m.edge=m.kind==5?zEdge:min(zEdge,min(m.uv.x,loc.y-m.uv.x));
        vec4 aperture=record(id,7);
        if (m.kind==0 && aperture.y>0.) {
            vec2 p=m.uv-aperture.zw;
            float radius=length(p);
            m.edge=min(aperture.x>0.?radius-aperture.x:1.e5,aperture.y-radius);
            m.polar=vec2(radius,radius>0.?axisAngle(p):0.);
        }
    } else if (m.kind==4) {
        vec4 room=record(id,2);
        m.N=vec3(-cos(incidence)*u+sin(incidence)*v,0.);
        m.T=vec3(sin(incidence)*u+cos(incidence)*v,0.);
        m.B=vec3(0,0,1);
        m.uv=vec2(tagU*loc.y,localZ);
        m.span=loc.yw;
        m.st=vec2(1.-tagU,localZ/loc.w);
        float fromMid=abs(m.uv.x-loc.y*.5);
        m.polar=vec2(fromMid-.5*room.y,room.z);
        m.edge=min(zEdge,loc.y*.5-fromMid);
        m.edge=min(m.edge,length(max(vec2(m.polar.x,localZ-room.z),vec2(0.))));
    } else if (cylinder && abs(tagU-.5)<.25) {
        vec4 center=record(id,3);
        vec4 C=record(id,2);
        // At the hit the center's transverse hyperboloid component is h.
        // Use the selected root to keep T oriented when viewing from inside.
        float root=tagU<.5?1.:-1.;
        float h=det(u,C.xy), b=dot(u,C.xy);
        float y=clamp(h/C.z,-1.,1.);
        vec2 N=-sqrt(max(0.,1.-y*y))*u-root*y*v;
        m.N=vec3(N,0.);
        m.T=vec3(root*turn(N),0.);
        m.B=vec3(0,0,1);
        float zc=sqrt(1.+dot(C.xy,C.xy)),t=radialDisc(r,er);
        float dr=b>0.?1.+(1.+h*h)/(zc+b)+b*2.*er/(1.+er):1.+zc-b*t;
        vec2 den=unit(vec2(dr,h*t));
        vec2 w=unrotate(unrotate(unrotate(root*N,den),den),center.zw);
        float theta=axisAngle(w);
        m.uv=vec2(fract(theta/TAU)*loc.y+loc.x,localZ);
        m.st=m.uv/loc.yw;
        m.edge=zEdge;
    } else if (m.kind==2 && uTileCount>0) {
        m.N=vec3(0.,0.,-sign(D.z));
        tiledPlane(m,radialAxis,angularScale,metricV);
    } else {
        m.N=vec3(0.,0.,-sign(D.z));
        vec4 A=record(id,7);
        // Fermi chart re-based to the foot of the eye on its datum line.
        // X=sinh(U0) cosh(r) + cosh(U0) sinh(r) cos(angle).
        float x0=clamp(A.z,-1.e16,1.e16),c0=sqrt(1.+x0*x0);
        float sr=m.shc*r,cr=sqrt(1.+sr*sr);
        float a=dot(u,A.xy),b=det(A.xy,u);
        float X=x0*cr+c0*sr*a, Xr=x0*sr+c0*cr*a;
        if (a*sign(x0)<-.9 && abs(x0)>.5) {
            // Near a return along the datum normal the exponentials cancel.
            vec2 diff=u+sign(x0)*A.xy;
            float chord=.5*dot(diff,diff), small=sr/(c0+abs(x0));
            X=sign(x0)*(abs(x0)*er-small+c0*sr*chord);
            Xr=sign(x0)*(-c0*er-small+c0*cr*chord);
        }
        vec2 gradU=unit((Xr/c0)*u-b*v);
        m.T=vec3(gradU,0.); m.B=vec3(turn(gradU),0.);
        metricV=abs(X)>4096.?1./abs(X):inversesqrt(1.+X*X);
        float V=A.w+signedAsinh(b*sr*metricV);
        m.uv=vec2(signedAsinh(X),V)/uKappa;
        float sv=abs(V)<.014?V*(1.+V*V/6.):sinh(clamp(V,-37.,37.));
        vec2 polar=vec2(X*metricV,sv);
        float shRad=length(polar)/metricV;
        m.polar=vec2(asinhPositive(shRad)/uKappa,shRad>1.e-15?axisAngle(polar):0.);
        radialAxis=unit(min(1.e16,max(-1.e16,X))*gradU+(sv*inversesqrt(1.+sv*sv))*turn(gradU));
        angularScale=uKappa/max(1.e-12,shRad);
        m.st=fract(m.uv);
        if (cylinder) {
            float rad=record(id,4).x;
            m.st=.5+.5*m.uv/rad;
            m.edge=abs(rad-m.polar.x);
        } else if (m.kind==1) {
            float tail=sigmoidTail(r),radial=radialKlein(r,tail);
            for(int i=2;i<=4;i++) {
                vec4 edge=record(id,i);
                if (abs(edge.w)>1.5) continue; // internal triangulation
                float side=abs(planeSide(edge,u,tail,radial,loc[i-2]));
                float norm=sqrt(max(edge.z*(2.-edge.z)*tail*(2.-tail),1.e-24));
                m.edge=min(m.edge,asinhPositive(side/norm)/uKappa);
            }
        }
    }
    vec2 dp=s*(2.*uLens.xy/uViewport.zw)*max(1.e-7,dot(D,uForward));
    vec3 S=vec3(v,0.);
    vec3 dx=footprint(uRight,D,S,m.N,m.shc,dp.x);
    vec3 dy=footprint(uUp,D,S,m.N,m.shc,dp.y);
    vec2 px=vec2(dot(dx,m.T),dot(dx,m.B)*metricV);
    vec2 py=vec2(dot(dy,m.T),dot(dy,m.B)*metricV);
    m.width=clamp(sqrt(px*px+py*py),vec2(.00002),vec2(.35));
    if (angularScale>0.) {
        vec2 ax=unrotate(dx.xy,radialAxis),ay=unrotate(dy.xy,radialAxis);
        vec2 lengths=sqrt(ax*ax+ay*ay);
        m.polarWidth=vec3(lengths,lengths.y*angularScale);
    }
    return m;
}
