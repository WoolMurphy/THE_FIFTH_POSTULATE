const int MAX_LIGHTS=16;
uniform int uLightCount;
uniform vec4 uLightPos[MAX_LIGHTS];    // unit horizontal bearing, height, local-frame rotation
uniform vec4 uPower[MAX_LIGHTS];       // linear RGB intensity and finite core radius
uniform vec4 uLightInfo[MAX_LIGHTS];   // range, shadow slot, κ·horizontal light distance, haze gain
uniform vec4 uGlow[MAX_LIGHTS];        // direction and distance at the eye
uniform vec4 uCone[MAX_LIGHTS];        // oriented lamp axis, outer cosine
uniform vec4 uEmitter[MAX_LIGHTS];     // inner cosine, scatter strength, sinh R, cosh R
uniform sampler2D uShadow;
uniform sampler2D uShadowIds;
uniform vec4 uShadowGrid;               // slot width, slot height, number of slots, taps
uniform vec4 uTorch;                    // intensity, cos(outer), cos(inner), radius
uniform vec3 uTorchColor;
uniform vec3 uFogColor;
uniform float uDensity;
uniform float uAmbient;
uniform float uOcclusion;
uniform bool uHaze;
uniform sampler2D uReflection;
uniform vec2 uReflect;
uniform float uContact;

// Local, screen-limited contact obscurance. A depth discontinuity on its own
// is not a contact. Measure nearness and elevation with log_hit(neighbor).
float contactAO(Surface m,float path) {
    if (uContact<=0. || path>6.5) return 1.;
    vec2 dims=uViewport.zw;
    float scale=clamp(.088*dims.y/(uLens.y*path),4.,34.);
    vec2 d=vec2(.92388,.38268);
    float obscured=0.;
    for (int i=0;i<8;i++) {
        vec2 pixel=floor(gl_FragCoord.xy+d*(1.4+scale*sq((float(i)+.5)/8.)))+.5;
        d=rotateBy(d,vec2(-.73736888,.67549029));
        if (pixel.x<0. || pixel.y<0. || pixel.x>=dims.x || pixel.y>=dims.y) continue;
        float s=texelFetch(uDepth,ivec2(pixel),0).r*uLens.w;
        if (abs(s-path)>.28 || s>=uLens.w) continue;
        vec3 D=rayThrough((2.*pixel-dims)/dims);
        float r=uKappa*s*length(D.xy);
        vec2 P=unit(D.xy)*radialDisc(r,exp(-r));
        vec2 w=discRelative(m.point,P);
        float radius=length(w);
        if (radius<.49) {
            float rho=2.*atanh(radius)/uKappa;
            vec3 X=vec3(unit(w)*rho,s*D.z-m.z);
            float dist=max(.0001,length(X));
            float lift=max(0.,(dot(X,m.N)-.002)/dist-.032);
            obscured+=lift*(1.-smoothstep(.035,.28,dist));
        }
    }
    return 1.-min(.66,obscured*.255*uContact);
}

float areaFactor(float x) {
    // x/sinh(x) = 1−x²/6+… near the vertical axis.
    if (x<.018) return 1.-x*x/6.;
    float a=exp(-x);
    return 2.*x*a/(1.-a*a);
}
float coneMask(int i,vec2 back,float rho,float dz,float dist) {
    vec4 axis=uCone[i];
    if (axis.w< -1.) return 1.;
    float c=dot(axis.xyz,vec3(back*rho,-dz))/dist;
    float fade=sat((c-axis.w)/max(1.e-6,uEmitter[i].x-axis.w));
    return fade*fade*(3.-2.*fade);
}
float readShadow(vec2 slotUV,float slot,float test,int sheet) {
    vec2 uv=vec2(fract(slotUV.x),(slot+clamp(slotUV.y,.5/uShadowGrid.y,1.-.5/uShadowGrid.y))/uShadowGrid.z);
    if (test<=textureLod(uShadow,uv,0.).r) return 1.;
    // A geodesic and a totally geodesic sheet have at most one isolated
    // intersection. Reject a re-sample of that sheet, never a curved cylinder.
    if (sheet>0) {
        ivec3 id=ivec3(floor(textureLod(uShadowIds,uv,0.).rgb*255.+.5));
        if (sheet==id.x+256*id.y+65536*id.z) return 1.;
    }
    return 0.;
}
float visibility(float slot,vec2 az,float phase,float rho,float dz,float dist,float range,float cosI,int sheet) {
    if (slot<0.) return 1.;
    float theta=rho>1e-7?axisAngle(az)-phase:0.;
    float phi=axisAngle(vec2(max(1.e-8,rho),-dz));
    vec2 st=vec2(theta/TAU,phi/PI)+.5;
    float slope=sqrt(max(0.,1.-cosI*cosI))/max(.22,cosI);
    float bias=.0012+min(.024,dist*PI/uShadowGrid.y*(.15+.35*slope));
    float test=max(0.,dist-bias)/range;
    if (uShadowGrid.w<2.) return readShadow(st,slot,test,sheet);
    // Bilinear interpolation of comparisons, never of depths at silhouettes.
    vec2 uv=st*uShadowGrid.xy-.5;
    vec2 f=fract(uv),base=(floor(uv)+.5)/uShadowGrid.xy;
    vec2 dx=vec2(1./uShadowGrid.x,0.),dy=vec2(0.,1./uShadowGrid.y);
    return mix(mix(readShadow(base,slot,test,sheet),readShadow(base+dx,slot,test,sheet),f.x),
               mix(readShadow(base+dy,slot,test,sheet),readShadow(base+dx+dy,slot,test,sheet),f.x),f.y);
}
#include "air.glsl"
vec3 response(Finish m,vec3 V,vec3 L) {
    float nl=sat(dot(m.N,L));
    if (nl<=0.) return vec3(0.);
    vec3 H=unit(V+L);
    float nv=max(.035,dot(m.N,V)), nh=sat(dot(m.N,H)), vh=sat(dot(V,H));
    float a2=sq(sq(m.rough)),k=sq(1.+m.rough)*.125;
    float nd=a2/max(.00001,sq(1.+nh*nh*(a2-1.)));
    float mask=.25/max(.0001,(nl*(1.-k)+k)*(nv*(1.-k)+k));
    vec3 f0=mix(vec3(.037),m.albedo,m.metal);
    vec3 F=f0+(1.-f0)*pow(1.-vh,5.);
    vec3 spec=F*min(18.,nd*mask);
    // Intensities are in artistic units including the diffuse 1/π normalization.
    return nl*(m.albedo*(1.-F)*(1.-m.metal)+spec);
}
vec3 illuminate(Surface s,Finish m,vec3 D,float path,out float shadow) {
    vec3 V=-D;
    float vertical=abs(s.N.z);
    float high=sat((s.z-uLevels.x)/max(.04,uLevels.y-uLevels.x));
    float occl=(1.-vertical)*max(exp(-max(0.,s.z-uLevels.x)*5.6),exp(-max(0.,uLevels.y-s.z)*4.9));
    float cavity=m.ao*(1.-occl*uOcclusion*.61)*contactAO(s,path);
    vec3 fill=mix(vec3(.159,.164,.147),vec3(.41,.59,.66),sat(.49+.45*m.N.z+.18*high));
    vec3 F0=mix(vec3(.034),m.albedo,m.metal);
    float fresnel=pow(1.-sat(dot(m.N,V)),4.);
    vec3 base=m.albedo*(1.-.64*m.metal)+F0*(.2+.48*m.metal)
        +vec3(.065,.087,.104)*fresnel*(1.-m.rough);
    vec3 lit=fill*base*uAmbient*cavity+m.emission;
    vec3 mist=vec3(0.);
    // A surface footprint can saturate without shortening the light path.
    float x=uKappa*path*length(D.xy);
    float sx=x>26.?.5*exp(min(82.,x)):s.shc*x;
    float cx=x>26.?sx:sqrt(1.+sx*sx);
    vec2 u=length(D.xy)>1.e-10?normalize(D.xy):vec2(1.,0.);
    shadow=1.;
    for (int i=0;i<MAX_LIGHTS;i++) {
        if (i>=uLightCount) break;
        vec4 light=uLightPos[i],power=uPower[i],info=uLightInfo[i];
        vec4 g=uGlow[i];
        // The log map at the eye does not increase distance in H²×R.
        // Its Euclidean ball is only used for conservative light rejection.
        vec3 deltaLog=D*path-g.xyz*g.w;
        float range2=info.x*info.x;
        if (info.z<=56. && x<=82. && dot(deltaLog,deltaLog)<=range2*1.00002+1.e-7) {
            // Hyperbolic haversine and both directions in the parallel frame.
            // Never subtract two saturated Poincare radii. Only small signed
            // radial differences and the angular chord need high precision.
            vec4 source=uEmitter[i];
            vec2 l=light.xy;
            float cosine=dot(u,l),sine=det(u,l-u);
            float chord=cosine>0.?sine*sine/(1.+cosine):1.-cosine;
            // Avoid overflow for extremely remote, angularly separated pairs.
            if (x+info.z>84. && chord>exp(84.-x-info.z)) continue;
            float radial=sinhSmooth(.5*(info.z-x));
            float halfSh=sqrt(radial*radial+.5*chord*source.z*sx);
            float r=2.*asinhPositive(halfSh);
            float rho=r/uKappa, dz=light.z-s.z, D2=rho*rho+dz*dz;
            if (D2<range2) {
                float dist=sqrt(max(.0000001,D2));
                float dr=2.*radial*sqrt(1.+sq(radial));
                float sh=2.*halfSh*sqrt(1.+sq(halfSh));
                float area=halfSh<.009?1.-sq(r)/6.:r/sh;
                vec2 toLight=(dr-chord*source.z*cx)*u+(sine*source.z)*turn(u);
                vec3 L=vec3(toLight*(area/uKappa),dz)/dist;
                float inc=dot(s.N,L);
                if (inc>0.) {
                    float fall=area*sq(1.-sq(D2/range2))/(D2+sq(power.w));
                    float vis=1.;
                    if (info.y>=0. || uCone[i].w>=-1.) {
                        vec2 back=((-dr-chord*sx*source.w)*l-(sine*sx)*turn(l))/max(sh,1.e-25);
                        fall*=coneMask(i,back,rho,dz,dist);
                        if (info.y>=0. && fall>0.) {
                            vis=visibility(info.y,back,light.w,rho,dz,dist,info.x,inc,s.sheet);
                            shadow=min(shadow,vis);
                        }
                    }
                    if (uEmitter[i].y>0.) fall*=exp(-uDensity*dist);
                    lit+=power.rgb*(fall*vis*cavity)*response(m,V,L);
                }
            }
        }
        // A restrained halo around a visible lamp. Not a second shadow estimator.
        if (uHaze && info.w>0. && uCone[i].w< -1.) {
            vec3 delta=D-g.xyz;
            float ray2=dot(delta,delta)*g.w*g.w;
            if (ray2<1.45 && path>g.w-.002) {
                float radius=max(.09,power.w);
                float mask=smoothstep(g.w-.002,g.w+.02,path);
                mist+=power.rgb*(info.w*.0045*mask*exp(-2.6*ray2)/(ray2+sq(radius)+.015));
            }
        }
    }
    if (uTorch.x>0.) {
        float cone=smoothstep(uTorch.y,uTorch.z,dot(uForward,D));
        cone=cone*(.38+.62*cone);
        float fall=cone*uTorch.x*areaFactor(x)/(path*path+sq(uTorch.w));
        lit+=uTorchColor*(fall*cavity)*response(m,V,V);
    }
    float Tr=exp(-uDensity*path);
    Tr*=1.-smoothstep(.81,1.,path/uLens.w);
    vec3 air=uFogColor*(.87+.32*D.z);
    vec3 result=mix(air,lit,Tr)+mist*sqrt(Tr);
    if (uReflect.x>0. && abs(s.z-uReflect.y)<.0002 && s.N.z>.9999) {
        vec2 uv=gl_FragCoord.xy/uViewport.zw;
        vec2 st=vec2(uv.x,1.-uv.y);
        // Height reflection is an isometry of the product. Blur and local
        // wetness are material approximations, not the visibility solution.
        float rough=m.rough;
        float puddle=1.-smoothstep(.17,.62,rough);
        float edge=pow(1.-sat(dot(s.N,V)),3.);
        vec3 mirror=textureLod(uReflection,st,.27+rough*6.6).rgb;
        float gain=uReflect.x*(.035+.26*puddle+.42*edge)*(1.-.4*rough);
        result=mix(result,mirror*mirror*12.,gain);
    }
    return result;
}
