#include "common.glsl"
flat out int vFace;
uniform highp sampler2D uProxies;
void main() {
    vFace=gl_InstanceID+1;
    ivec2 cell=ivec2((vFace & 127)*3+(gl_VertexID>>1),vFace>>7);
    vec4 pair=texelFetch(uProxies,cell,0);
    gl_Position=vec4((gl_VertexID&1)==0?pair.xy:pair.zw,0.,1.);
}
