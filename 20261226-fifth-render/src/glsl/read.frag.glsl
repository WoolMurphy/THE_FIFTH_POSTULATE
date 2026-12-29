#include "common.glsl"
uniform highp sampler2D uDepth;
out vec4 result;
void main() {
    // Portable 24-bit depth readback on WebGL2 without depth-texture readPixels.
    float d=texelFetch(uDepth,ivec2(gl_FragCoord.xy),0).r;
    int z=int(roundEven(clamp(d,0.,1.)*16777215.));
    result=vec4(z&255,(z>>8)&255,z>>16,255)/255.;
}
