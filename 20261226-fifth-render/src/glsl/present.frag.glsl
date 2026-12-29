#include "common.glsl"
uniform highp sampler2D uSource;
uniform highp sampler2D uDepth;
uniform highp sampler2D uNoise;
uniform vec4 uPost;        // exposure, vignette, bloom, grain
uniform vec4 uFocus;       // focus distance, aperture radius, max CoC pixels, edge AA
uniform vec2 uOutputSize;  // visible canvas, independent of the working resolution
uniform int uMode;
in vec2 vUV;
out vec4 result;

vec3 sampleColor(vec2 uv,float level) {
    vec3 a=textureLod(uSource,uv,level).rgb;
    return a*a*12.;
}
float pathLength(vec2 uv) { return textureLod(uDepth,uv,0.).r*uLens.w; }
float betaCoth(float beta,float s) {
    float x=beta*s;
    if (x<.015) return (1.+x*x/3.)/s;
    float e=exp(-2.*x);
    return beta*(1.+e)/(1.-e);
}
vec2 imageDifferential(vec3 P,vec2 slopes,vec2 factor) {
    return (vec2(dot(P,uRight),dot(P,uUp))-slopes*dot(P,uForward))*factor;
}
vec3 focusPass(vec3 rgb,vec2 uv) {
    if (uFocus.y<=.000001) return rgb;
    float s=max(.001,pathLength(uv));
    vec2 ndc=2.*uv-1.;
    vec3 D=rayThrough(ndc);
    float q=length(D.xy),beta=uKappa*q;
    vec2 az=q<1.e-7?vec2(1,0):D.xy/q;
    vec3 h=vec3(turn(az),0.),v=vec3(-D.z*az,q);
    float f=uFocus.x;
    // Jacobi field of a paraxial aperture, projected into screen coordinates.
    vec2 radii=uFocus.y*abs(vec2(betaCoth(beta,s)-betaCoth(beta,f),1./s-1./f));
    vec2 factor=.5*uOutputSize/(uLens.xy*max(.001,dot(D,uForward)));
    vec2 dx=imageDifferential(h,ndc*uLens.xy,factor*radii.x);
    vec2 dy=imageDifferential(v,ndc*uLens.xy,factor*radii.y);
    // Oblique pinhole projection need not preserve the angle between dx and dy.
    // Bound the entire blur ellipse by the largest singular value, not its columns.
    float a=dot(dx,dx),b=dot(dy,dy),c=dot(dx,dy);
    float major2=.5*(a+b+length(vec2(a-b,2.*c)));
    if (min(major2,uFocus.z*uFocus.z)<.16) return rgb;
    float cap=min(1.,uFocus.z*inversesqrt(max(major2,1.e-12)));
    dx*=cap;dy*=cap;
    // Three-node Radau rule for t = radius^2, with t=0 evaluated already.
    // Two interleaved regular pentagons integrate angular modes 1..4 to zero.
    // The unmasked kernel exactly preserves the centroid and covariance.
    vec2 axis=vec2(1.,0.);
    vec3 sum=rgb/9.;
    float weight=1./9.;
    for (int j=0;j<10;j++) {
        bool outer=(j&1)!=0;
        vec2 offset=(axis.x*dx+axis.y*dy)*(outer?.91921106079:.59586158269);
        vec2 st=uv+offset/uOutputSize;
        float t=pathLength(st);
        // Suppress bleeding foreground onto a distant surface.
        float w=(outer?.07528061254:.10249716524)*smoothstep(-.21,-.03,(t-s)/max(s,.1));
        sum+=w*sampleColor(st,0.);
        weight+=w;
        axis=rotateBy(axis,vec2(.80901699437,.58778525229));
    }
    return sum/weight;
}
float luma(vec3 x) { return dot(x,vec3(.22,.68,.10)); }
vec3 edgeAA(vec3 rgb) {
    if (uFocus.w<.01) return rgb;
    vec2 px=1./uViewport.zw;
    vec3 a=textureLod(uSource,vUV+vec2(-.62,.62)*px,0.).rgb;
    vec3 b=textureLod(uSource,vUV+vec2(.62,.62)*px,0.).rgb;
    vec3 c=textureLod(uSource,vUV+vec2(-.62,-.62)*px,0.).rgb;
    vec3 d=textureLod(uSource,vUV+vec2(.62,-.62)*px,0.).rgb;
    vec2 gradient=vec2(luma(b+d-a-c),luma(a+b-c-d));
    float blend=smoothstep(.042,.155,length(gradient));
    if (blend<=0.) return rgb;
    vec2 line=unit(turn(gradient))*.54*px;
    vec3 filterColor=.5*(sampleColor(vUV-line,0.)+sampleColor(vUV+line,0.));
    return mix(rgb,filterColor,.61*blend*uFocus.w);
}
vec3 tone(vec3 x) {
    // Rational shoulder with a slightly lifted toe. Work in linear luminance.
    x=max(vec3(0.),x);
    vec3 y=x*(x+.171)/(x*(x+.635)+.115);
    vec3 bright=vec3(1.04,1.015,.975);
    vec3 dark=vec3(.89,.975,1.03);
    y*=mix(dark,bright,smoothstep(.035,.78,luma(y)));
    vec3 srgbLo=12.92*y,srgbHi=1.055*pow(y,vec3(1./2.4))-.055;
    return mix(srgbLo,srgbHi,step(vec3(.0031308),y));
}
vec3 resolvePrimary() {
    // Only use the grid resolve if BOTH dimensions survived the pixel budget.
    // Resolve luminosity after decoding sqrt storage, before tone mapping.
    if (all(equal(uViewport.zw,uOutputSize*2.))) {
        ivec2 base=ivec2(gl_FragCoord.xy)*2;
        vec3 a=texelFetch(uSource,base,0).rgb;
        vec3 b=texelFetch(uSource,base+ivec2(1,0),0).rgb;
        vec3 c=texelFetch(uSource,base+ivec2(0,1),0).rgb;
        vec3 d=texelFetch(uSource,base+ivec2(1,1),0).rgb;
        return (a*a+b*b+c*c+d*d)*3.;
    }
    return edgeAA(sampleColor(vUV,0.));
}
void main() {
    if (uMode!=0) { result=vec4(textureLod(uSource,vUV,0.).rgb,1.); return; }
    vec3 light=focusPass(resolvePrimary(),vUV);
    if (uPost.z>0.) {
        // Mips of sqrt intensity approximate a restrained point spread function.
        vec3 bloom=.43*sampleColor(vUV,2.)+.36*sampleColor(vUV,3.6)+.21*sampleColor(vUV,5.);
        float peak=max(max(bloom.r,bloom.g),bloom.b);
        light+=uPost.z*bloom*smoothstep(.11,.85,peak);
    }
    vec2 pos=vUV*2.-1.;
    float vignette=1.-uPost.y*smoothstep(.23,2.,dot(pos,pos));
    vec3 rgb=tone(uPost.x*vignette*light);
    float grain=texelFetch(uNoise,ivec2(gl_FragCoord.xy)&ivec2(255),0).a-.5;
    result=vec4(clamp(rgb+grain*(1./255.+uPost.w),0.,1.),1.);
}
