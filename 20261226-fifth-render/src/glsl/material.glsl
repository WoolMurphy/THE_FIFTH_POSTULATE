// All pigments and light accumulation use linear RGB. Detail is fixed to the
// geometry. Avoid derivatives and implicit texture gradients in material branches.
struct Finish {
    vec3 albedo;
    vec3 N;
    float rough;
    float metal;
    float ao;
    vec3 emission;
};
float stripe(float sd,float halfWidth,float px) {
    float w=max(1.e-5,.65*px);
    return (1.-smoothstep(halfWidth-w,halfWidth+w,abs(sd)))*sat(halfWidth/w+.15);
}
float repeatDist(float u,float span) {
    return abs(fract(u/span+.5)-.5)*span;
}
float grid(float v,float period,float w,float footprint) {
    return stripe(repeatDist(v,period),w,footprint)*(1.-smoothstep(.28,.9,footprint/period));
}
vec4 noiseField(vec2 u,vec2 freq,vec2 width) {
    vec2 f=width*freq;
    return textureLod(uNoise,u*freq/256.,max(0.,log2(max(max(f.x,f.y),.001))));
}
float hash21(vec2 cell) {
    vec3 p=fract(cell.xyx*vec3(.1031,.1030,.0973));
    p+=dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
}
vec3 readPlate(int plate,vec2 st,vec2 fp) {
    vec2 corner=vec2(plate&3,plate>>2);
    float level=clamp(log2(512.*max(max(fp.x,fp.y),1.e-5)),0.,5.);
    float border=exp2(ceil(level))*(.74/512.);
    vec2 uv=clamp(vec2(st.x,1.-st.y),vec2(border),vec2(1.-border));
    return textureLod(uPlates,(corner+uv)*vec2(.25,.5),level).rgb;
}

#include "compass.glsl"
#include "ranging.glsl"
Finish materialAt(Surface s) {
    vec4 first=texelFetch(uMaterials,ivec2(0,s.mat),0);
    vec4 coat=texelFetch(uMaterials,ivec2(1,s.mat),0);
    int type=int(first.w+.5);
    if (type==19) { Finish target; rangingFinish(s,target); return target; }
    bool dial=type==17 && s.kind==3 && s.N.z>.9999;
    if (type==17) type=4;
    float scale=type==8?1.:coat.w;
    vec2 uv=s.uv*scale,fw=s.width*scale;
    float px=max(fw.x,fw.y);
    vec3 base=first.rgb;
    float rough=coat.x,metal=coat.y,ao=1.;
    float glow=coat.z*s.gain;
    vec2 bump=vec2(0.);
    vec3 additive=vec3(0.);
    vec4 fine=noiseField(uv,vec2(102.),fw);
    vec4 coarse=noiseField(uv,vec2(2.6),fw);
    vec4 sand=uDetail==0?fine:noiseField(uv,vec2(455.),fw);
    float grit=(fine.r-.5)*.38+(coarse.g-.5)*.27+(sand.b-.5)*.42;
    vec2 heightSlope=(fine.gb-.5)+.78*(sand.rg-.5);
    if (type==0 || type==2) {
        // Board-formed concrete. Runoff follows gravity, with tie holes on the panel lattice.
        bool roof=type==2;
        vec2 panel=roof?vec2(.92,1.4):vec2(.84,1.15);
        vec2 d=(fract(uv/panel+.5)-.5)*panel;
        vec2 pid=floor(uv/panel);
        float seam=max(grid(uv.x,panel.x,.0036,fw.x),grid(uv.y,panel.y,.0042,fw.y));
        float bevel=max(grid(uv.x-.008,panel.x,.0021,fw.x),grid(uv.y-.008,panel.y,.0023,fw.y));
        vec4 pores=noiseField(uv+coarse.xy*.007,vec2(24.,1.55),fw);
        vec4 stains=noiseField(uv+.2*coarse.gb,vec2(5.8,.78),fw);
        float grooves=grid(uv.x+.003*(pores.x-.5),.14,.0014,fw.x);
        vec2 holes=abs(d)-vec2(.136,.164);
        float hole=length(holes);
        float tie=(1.-smoothstep(.009-px*.5,.012+px*.6,hole))*sat(.025/px);
        float rim=stripe(hole-.014,.0026,px);
        float chip=smoothstep(.6,.85,fine.w*.62+coarse.b*.38);
        float blotch=smoothstep(.2,.87,stains.r*.8+pores.b*.4-.24);
        float rain=smoothstep(.47,.95,pores.x*.8+stains.r*.4);
        float grime=max(.0,1.-smoothstep(0.,.63,s.z-uLevels.x+.17*coarse.z))*float(!roof);
        base*=.91+.17*hash21(pid)+grit+.24*(pores.y-.5)+.38*(stains.x-.5);
        base=mix(base,vec3(.083,.084,.056),.24*rain+.12*blotch);
        base=mix(base,vec3(.13,.063,.029),chip*.23+.09*rain);
        base*=1.-.47*seam+.18*bevel-.14*grooves-.77*tie+.15*rim;
        if (!roof) {
            float stripeY=s.z-uLevels.x-.82;
            float wallpaint=1.-smoothstep(-.003,.003,stripeY+.016*(fine.r-.5));
            float erase=smoothstep(.57,.86,coarse.r*.4+fine.z*.6);
            base=mix(base,vec3(.047,.081,.071)*(1.+grit*.94+pores.r*.16),
                wallpaint*(.93-.64*erase));
            base=mix(base,vec3(.47,.32,.12),stripe(stripeY+.045,.011,fw.y)*(.75-.4*erase));
            ao*=1.-.48*grime;
        }
        bump=.18*heightSlope+vec2(.06*(pores.y-.5),0.);
        rough=clamp(rough-.12*blotch+.21*grit,.33,1.);
    } else if (type==1 || type==14 || type==11 || type==18) {
        // Floor and glazed wall tiles. Distance rings are genuine geodesic circles.
        vec2 cell=type==11?vec2(.21,.105):vec2(.62,.62);
        vec2 q=uv;
        if (type==11) q.x+=.5*cell.x*mod(floor(uv.y/cell.y),2.);
        vec2 gid=floor(q/cell);
        vec2 tile=fract(q/cell);
        float grout=max(grid(q.x,cell.x,.003,fw.x),grid(q.y,cell.y,.003,fw.y));
        float bevel=max(grid(q.x-.005,cell.x,.003,fw.x),grid(q.y-.005,cell.y,.003,fw.y));
        vec4 pool=noiseField(uv+.024*coarse.yz,vec2(1.6,2.38),fw);
        float wet=smoothstep(.29,.75,pool.x+.18*coarse.x-.14);
        base*=.86+.23*hash21(gid)+grit*.74;
        base*=1.-.52*grout+.17*bevel;
        bump=heightSlope*.055+.05*(coarse.xy-.5);
        if (type==11) {
            vec2 bend=tile*(1.-tile);
            bump+=.09*(tile-.5)*(bend.x+bend.y);
            base*=1.+.1*(pool.y-.5);
        } else {
            rough=mix(.55,.19,wet);
            base*=1.-wet*.34;
            float fleck=smoothstep(.69,.9,fine.w);
            base=mix(base,vec3(.34,.29,.22),.33*fleck);
            if (type==18) {
                // Invariant radial station. Cross-track distance to the ray
                // is asinh(sinh(r)*sin(theta)) on the dimensionless plane.
                float r=s.polar.x*uKappa,phi=s.polar.y-s.value;
                float arc=s.polarWidth.y*uKappa,h=max(.0002,s.polarWidth.x*uKappa);
                float ring=grid(r,.125,.0018,h);
                float ticks=grid(s.polar.y,TAU/60.,.006,s.polarWidth.z)*stripe(r-.493,.012,h);
                float rays=grid(s.polar.y-.3*PI,TAU/5.,.007,s.polarWidth.z);
                float track=max(.55*ring,max(ticks,.66*rays));
                base=mix(base,vec3(.43,.29,.12),track*(.84+.31*grit));
                float distanceLine=abs(signedAsinh(sinh(min(20.,r))*sin(phi)));
                float beam=stripe(distanceLine,.0053,arc)*step(0.,cos(phi));
                additive=vec3(.21,1.33,1.73)*beam*s.gain;
                rough=.51;metal=.32;
            } else if (type==1) {
                float r=s.polar.x,theta=s.polar.y;
                float h=max(.0002,s.polarWidth.x);
                float ring=grid(r,.75,.009,h);
                float inner=grid(r-.038,.75,.0028,h);
                bool registerFloor=s.kind==2 && uTileCount>0;
                float radial=registerFloor?abs(theta):repeatDist(theta,TAU/5.);
                float dist=abs(signedAsinh(sinh(min(20.,uKappa*r))*sin(radial))/uKappa);
                float ray=stripe(dist,.009,s.polarWidth.y)*(1.-smoothstep(.06,.48,s.polarWidth.y));
                float ticks=grid(theta,TAU/120.,.003,s.polarWidth.z)
                    *(1.-smoothstep(.024,.075,repeatDist(r,.75)))*(1.-smoothstep(.04,.18,h));
                float mask=max(max(.76*ring,.66*inner),max(ticks,ray));
                if (registerFloor) {
                    float rail=stripe(s.edge-.046,.009,px);
                    float peg=1.-smoothstep(.031,.045,r);
                    mask=max(mask,max(.67*rail,peg));
                }
                mask*=1.-smoothstep(.6,.98,coarse.z*.37+.68*fine.y);
                base=mix(base,vec3(.42,.277,.088),mask);
                metal=mix(metal,.7,mask); rough=mix(rough,.32,mask);
            }
        }
    } else if (type==3 || type==4 || type==5 || type==6 || type==9 || type==10 || type==13) {
        // Rolled steel, phosphor bronze, chipped instrument enamel and louvered panels.
        vec4 brush=noiseField(uv,vec2(4.,286.),fw);
        vec4 rust=noiseField(uv+coarse.gb*.024,vec2(17.,8.),fw);
        float oxide=smoothstep(.53,.89,rust.x*.47+fine.g*.25+coarse.z*.34);
        float edgeWear=exp(-max(0.,s.edge)*162.);
        base*=.94+grit*.53+.28*(brush.b-.5);
        if (type==4) {
            base*=1.+.22*(brush.r-.5);
            base=mix(base,vec3(.04,.13,.093),oxide*.49);
            rough+=.13*(brush.y-.5);
        } else {
            float chip=oxide*mix(.53,.92,edgeWear);
            base=mix(base,vec3(.181,.064,.021),chip);
            base+=edgeWear*(.042+.04*rust.y);
            rough=mix(rough,.88,chip);
            metal*=1.-chip;
        }
        if (type==6) {
            vec2 st=s.st;
            float rim=min(min(st.x,1.-st.x),min(st.y,1.-st.y));
            float cut=stripe(rim-.054,.008,px)+stripe(rim-.075,.003,px);
            float seam=grid(uv.x,.165,.0035,fw.x);
            base*=1.-.6*sat(cut)-.23*seam;
            float hazard=(1.-smoothstep(.077,.081,abs(st.y-.17)))*
                  (1.-smoothstep(.415,.42,abs(st.x-.5)));
            float paint=smoothstep(.46,.55,fract(uv.x*5.+uv.y*3.8));
            base=mix(base,mix(vec3(.021,.024,.025),vec3(.56,.321,.059),paint),hazard*(.9-.55*oxide));
            float windowMask=(1.-smoothstep(.125,.132,abs(st.y-.719)))*
                  (1.-smoothstep(.336,.352,abs(st.x-.5)));
            float wire=max(grid(uv.x+.5*uv.y,.037,.002,px),grid(uv.x-.5*uv.y,.037,.002,px));
            base=mix(base,vec3(.017,.037,.039)+.043*wire,windowMask);
            metal=mix(metal,.4,windowMask);
            rough=mix(rough,.22,windowMask);
        } else if (type==9 || type==13) {
            float p=type==9?.047:.072;
            float coord=type==9?uv.x:uv.y;
            float ft=type==9?fw.x:fw.y;
            float y=fract(coord/p);
            float clear=1.-smoothstep(.21,.63,ft/p);
            float groove=smoothstep(.14,.28,y)*(1.-smoothstep(.83,.98,y));
            base*=mix(.74,.24+groove*(.95-.6*y),clear);
            bump+=(type==9?vec2(1,0):vec2(0,1))*.29*(y-.5)*clear;
        }
        bump+=heightSlope*.068;
    } else if (type==7) {
        float band=grid(uv.x,.022,.002,fw.x);
        base*=.93+.14*coarse.r-.15*band;
        bump=heightSlope*.02;
    } else if (type==8) {
        int plate=int(coat.w+.5);
        vec2 st=clamp(s.st,0.,1.);
        vec3 pigment=readPlate(plate,st,s.width/s.span);
        base*=pigment;
        if (plate==1) {
            vec2 p=st-.5;
            vec2 a=vec2(cos(s.value),sin(s.value));
            float t=dot(a,p);
            float needle=stripe(det(a,p),.006,.004)*step(-.07,t)*step(t,.363);
            base=mix(base,vec3(.65,.072,.019),needle);
            base=mix(base,vec3(.3,.19,.068),1.-smoothstep(.018,.022,length(p)));
        }
        if (plate==4) {
            float indicator=stripe(st.y-.94,.006,.002)*stripe(st.x-.91,.016,.002);
            additive=vec3(1.,.18,.015)*indicator*(.5+.44*sin(2.*uTime+3.2));
        }
        bump=heightSlope*.034;
    } else if (type==16) {
        // Archival binders in a regular tessellation. Horizontal and vertical
        // coordinates are true wall lengths even after many cell transitions.
        float edge=s.polar.x;
        float h=s.uv.y-s.polar.y;
        float corner=min(uv.x,s.span.x-uv.x);
        float column=1.-smoothstep(.072,.074,edge);
        float jamb=1.-smoothstep(.104,.111,corner);
        float cabinet=max(jamb,column);
        float row=floor((uv.y-.115)/.391);
        vec2 st=vec2(fract(uv.x/.41+.23*row),fract((uv.y-.115)/.391));
        vec3 books=readPlate(7,st,fw/vec2(.41,.391));
        books*=mix(vec3(1.,.93,.81),vec3(.74,1.13,1.19),hash21(vec2(row,2.)));
        vec3 timber=vec3(.061,.067,.052)*(1.+grit+.23*(coarse.r-.5));
        vec3 brass=vec3(.415,.22,.056)*(1.+grit*.5);
        base=mix(books*1.47,timber,cabinet);
        if (uv.y<.116) base=timber*.46;
        float jambEdge=max(stripe(edge-.024,.007,fw.x),stripe(corner-.066,.009,fw.x));
        if (edge<.045 && h>=0.) {
            base=timber;
            float slat=grid(uv.x,.043,.004,fw.x);
            base*=1.-.5*slat;
            // A symmetric five-punch register, with no repeated wayfinding arrows.
            vec2 mark=vec2(uv.x-.5*s.span.x,h-.214);
            if (abs(mark.y)<.083 && abs(mark.x)<.207) {
                vec2 hole=vec2(repeatDist(mark.x,.071),mark.y);
                float punch=1.-smoothstep(.012-max(.001,px),.016+px,length(hole));
                float lip=stripe(length(hole)-.019,.0025,px);
                float trim=max(stripe(abs(mark.x)-.196,.0025,fw.x),stripe(abs(mark.y)-.073,.0025,fw.y));
                float wear=1.-smoothstep(.017,.061,px);
                base=brass*(.47+.2*grit+wear*(.5*trim+.39*lip-.37*punch));
                additive=vec3(1.4,.55,.15)*punch*wear*s.gain;
            }
        }
        float trim=max(jambEdge,stripe(h-.046,.025,fw.y));
        base=mix(base,brass,trim);
        float source=max(stripe(h-.062,.009,fw.y)*step(edge,.045),
            stripe(corner-.036,.009,fw.x)*step(.154,uv.y)*step(h,-.065));
        additive+=vec3(2.4,.93,.245)*source*s.gain;
        additive+=vec3(.97,.62,.33)*base*(.35+.48*exp(-abs(h)*1.78))*s.gain;
        metal=.08+.51*trim;
        rough=.69-.36*trim;
        bump=.055*heightSlope;
    } else if (type==15) {
        // The vertical geodesic sheet is intrinsically flat. Engrave a true
        // angle scale on that sheet, not on a billboard facing the camera.
        float theta=s.polar.y-s.value;
        float arc=max(.01,s.polar.x);
        float major=grid(theta,TAU/20.,.009,px/arc);
        float minor=grid(theta,TAU/100.,.0037,px/arc);
        float line=max(major,minor*(1.-smoothstep(.012,.037,s.edge)));
        float rim=stripe(s.edge-.007,.003,px);
        base*=1.+grit*.61;
        base*=1.-.81*line-.51*rim;
        bump=heightSlope*.068;
    } else {
        base*=1.+grit*.3;
    }
    vec3 N=unit(s.N+s.T*bump.x+s.B*bump.y);
    Finish m=Finish(max(base,vec3(.0003)),N,clamp(rough,.09,.98),clamp(metal,0.,1.),ao,
        max(vec3(0),base)*glow+additive);
    if (dial) {
        s.polar.y+=s.value;
        compassDial(s,m);
    }
    return m;
}
