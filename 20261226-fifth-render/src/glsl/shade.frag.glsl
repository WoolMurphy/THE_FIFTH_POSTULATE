#include "common.glsl"
#include "surface.glsl"
#include "material.glsl"
#include "lighting.glsl"
in vec2 vUV;
uniform int uCellId;
out vec4 result;
void main() {
    ivec2 pixel=ivec2(gl_FragCoord.xy);
    ivec4 tag=ivec4(floor(texelFetch(uTags,pixel,0)*255.+.5));
    bool repeatCell=uCellId!=0 && tag.g==255;
    int id=repeatCell?uCellId:tag.r+256*tag.g;
    vec3 D=rayThrough((2.*gl_FragCoord.xy-uViewport.zw)/uViewport.zw);
    float s=texelFetch(uDepth,pixel,0).r*uLens.w;
    if (uMode==3) {
        float v=log(1.+s)/log(1.+uLens.w);
        result=vec4(vec3(v),1.); return;
    }
    vec3 air=vec3(0.);
    if ((uMode==0 || uMode==9) && uAir.x>0.) air=airRadiance(D,s);
    if (uMode==9) { result=vec4(sqrt(clamp(air,0.,1.)),1.); return; }
    if (id==0) {
        vec3 sky=uFogColor*(.87+.32*D.z)+air;
        result=vec4(uMode==0?sqrt(max(sky,vec3(0.))/12.):vec3(.03,.045,.05),1.);
        return;
    }
    float u=repeatCell?float(tag.r+256*(tag.b&15))/4095.:float(tag.b+256*tag.a)/65535.;
    float incidence=repeatCell?(float((tag.b>>4)+16*tag.a)/4095.-.5)*PI:0.;
    Surface m=surfaceAt(id,u,incidence,D,s);
    if (uMode==2) { result=vec4(.5+.5*m.N,1.); return; }
    if (uMode==1) {
        float line=1.-smoothstep(.24,1.36,m.edge/max(.00005,min(.04,max(m.width.x,m.width.y))));
        float gridline=max(grid(m.uv.x,.25,.002,m.width.x),grid(m.uv.y,.25,.002,m.width.y));
        vec3 tone=m.kind==0?vec3(.11,.23,.24):vec3(.08,.15,.18);
        result=vec4(mix(tone+.22*gridline*vec3(.53,.94,.94),vec3(.99,.75,.32),line),1.);
        return;
    }
    if (uMode==4) { result=vec4(fract(m.uv),.28,1.); return; }
    Finish finish=materialAt(m);
    float visibilityValue;
    vec3 light=illuminate(m,finish,D,s,visibilityValue)+air;
    if (uMode==5) { result=vec4(vec3(visibilityValue),1.); return; }
    if (m.highlight>0.) {
        light+=vec3(.37,.214,.055)*(.15+.85*exp(-max(0.,m.edge)*105.))*m.highlight;
    }
    // Store a bounded high range in RGBA8 (sqrt encoding). No float FBO extension.
    result=vec4(sqrt(clamp(light/12.,0.,1.)),1.);
}
