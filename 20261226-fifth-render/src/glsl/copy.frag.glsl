precision highp float;
precision highp sampler2D;
uniform sampler2D uSource;
in vec2 vUV;
out vec4 color;
void main() {
    color=texture(uSource,vec2(vUV.x,1.-vUV.y));
}
