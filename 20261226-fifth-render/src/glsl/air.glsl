// Optional single scattering on the actual product geodesic. Project a lamp
// onto the horizontal ray's Fermi baseline and integrate only a rigorous
// enclosing interval. See docs/air.zh-CN.md for the derivation and limitations.
uniform vec3 uAir;     // number of selected lights, quadrature order, HG g
uniform ivec4 uAirIds;
uniform vec4 uAirRule[16]; // Whole interval node/weight, split node/weight
float sinhSmooth(float x) {
    return abs(x)<.014?x*(1.+x*x/6.):sinh(x);
}
float scatterPhase(float mu,float g) {
    float den=max(.0001,1.+g*g-2.*g*clamp(mu,-1.,1.));
    return (1.-g*g)/((4.*PI)*den*sqrt(den));
}
vec3 airRadiance(vec3 D,float end) {
    vec3 sum=vec3(0.);
    float q=length(D.xy);
    for (int j=0;j<4;j++) {
        if (float(j)>=uAir.x) break;
        int i=uAirIds[j];
        vec4 lamp=uLightPos[i],info=uLightInfo[i],aux=uEmitter[i],power=uPower[i];
        vec2 l=lamp.xy;
        vec2 u=q>1.e-9?D.xy/q:l;
        float cosine=dot(u,l),sine=det(u,l-u);
        float chord=cosine>0.?sine*sine/(1.+cosine):1.-cosine;
        float h=sine*aux.z,A=sqrt(1.+h*h);
        float foot=signedAsinh(cosine*aux.z/A);
        float lateral=signedAsinh(h)/uKappa,z=lamp.z;
        float center=q*(foot/uKappa)+D.z*z;
        float B2=sq(D.z*(foot/uKappa)-q*z)+sq(lateral);
        float reach2=sq(info.x)-B2;
        if (reach2<=0.) continue;
        float reach=sqrt(reach2);
        float nearT=max(0.,center-reach),farT=min(end,center+reach);
        if (farT<=nearT) continue;
        // d(light,ray(t))² ≥ B²+(t-center)². A Cauchy change of variable
        // resolves narrow peaks near a lamp without assuming a Euclidean ray.
        float core2=max(1.e-8,sq(power.w)),b=sqrt(B2+core2);
        float start=atan((nearT-center)/b);
        float finish=atan((farT-center)/b);
        float mid=clamp(0.,start,finish);
        // Near the axis the incoming direction can reverse abruptly. Use
        // fixed counts on the two panels there. Blend ordered nodes and
        // weights continuously, avoiding a discrete reallocation on motion.
        float whole=uAir.y<2.?1.:smoothstep(.125,.375,sqrt(B2/core2));
        float total=0.;
        float R=info.z;
        for (int n=0;n<16;n++) {
            if (float(n)>=uAir.y) break;
            vec4 node=uAirRule[n];
            float span=node.z<0.?mid-start:finish-mid;
            float angle=mix(mid+span*node.z,mix(start,finish,node.x),whole);
            float delta=mix(span*node.w,(finish-start)*node.y,whole);
            if (delta<=0.) continue;
            float x=b*tan(angle);
            float t=clamp(center+x,nearT,farT);
            float d=uKappa*q*t,dz=z-D.z*t;
            float H=A*sinhSmooth(foot-d);
            float sh=length(vec2(H,h)),r=asinhPositive(sh);
            float rho=r/uKappa,dist2=sq(rho)+sq(dz);
            if (dist2>=sq(info.x)) continue;
            float dist=sqrt(max(1.e-12,dist2));
            float weight=sh<.014?1.-sq(r)/6.:r/sh;
            float mu=(q*H*(weight/uKappa)+D.z*dz)/dist;
            float incoming=1.;
            if (info.y>=0. || uCone[i].w>=-1.) {
                // Bearing in the lamp's parallel frame. Use an angular chord
                // when the two high-radius hyperboloid vectors are aligned.
                float sd=sinhSmooth(d);
                float a=sinhSmooth(d-R)-chord*aux.w*sd;
                vec2 back=unit(a*l-(sine*sd)*turn(l));
                incoming=coneMask(i,back,rho,dz,dist);
                if (incoming>0. && info.y>=0.)
                    incoming*=visibility(info.y,back,lamp.w,rho,dz,dist,info.x,1.,0);
            }
            float jac=(B2+core2+x*x)/b;
            float flux=weight*sq(1.-sq(dist2/sq(info.x)))/(dist2+core2);
            total+=delta*jac*flux*incoming*exp(-uDensity*(dist+t))*scatterPhase(mu,uAir.z);
        }
        sum+=power.rgb*(aux.y*uDensity*total);
    }
    return sum;
}
