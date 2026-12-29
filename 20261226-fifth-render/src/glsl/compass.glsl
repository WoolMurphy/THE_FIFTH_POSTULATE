// Survey instrument on the upper cap of a hyperbolic cylinder.
// s.polar.y is in the transported frame. Subtract s.value to recover the
// stationary frame of the housing, including its machining and glass normal.

// Signed distance along a diameter to the perpendicular foot, and signed
// distance off that diameter. H contains the two spatial hyperboloid entries.
// sinh(k v)=H.y, sinh(k u)=H.x/cosh(k v). Return both in units of radius R.
vec2 compassFermi(vec2 H,float kR) {
    return vec2(signedAsinh(H.x*inversesqrt(1.+H.y*H.y)),signedAsinh(H.y))/kR;
}

void compassDial(Surface s, inout Finish m) {
    // The side's developed length is 2 pi sinh(k R)/k.
    float kR=max(1.e-6,asinhPositive(uKappa*s.span.x/TAU));
    float invR=uKappa/kR;
    float r=clamp(s.polar.x*invR,0.,1.);
    float sh=sinh(kR*r),ch=sqrt(1.+sh*sh);
    float theta=s.polar.y-s.value;
    vec2 datum=vec2(cos(theta),sin(theta));
    vec2 moving=vec2(cos(s.polar.y),sin(s.polar.y));
    vec2 a=compassFermi(sh*moving,kR);
    vec2 b=compassFermi(sh*datum,kR);

    // Explicit Jacobi footprints remain valid inside divergent material code.
    float dr=max(.0001,s.polarWidth.x*invR);
    float da=clamp(s.polarWidth.z,.0001,PI);
    float px=max(dr,s.polarWidth.y*invR);
    float detail=1.-smoothstep(.028,.089,px);
    float aa=clamp(.62*px,.0001,.21);
    float resolve=1.-smoothstep(.19,.50,px);

    // A rolled lip, an inset rubber seal and four slotted retaining screws.
    // The bronze underneath keeps the incoming patina of the cylinder sides.
    vec4 wear=noiseField(s.uv,uKappa*vec2(148.,295.),s.width);
    float tool=grid(r,.014,.002,dr);
    float rim=smoothstep(.891-aa,.891+aa,r);
    float seal=stripe(r-.876,.015,dr);
    float lip=stripe(r-.912,.012,dr);
    float edge=stripe(r-.986,.011,dr);
    float boss=length(vec2(r-.948,.948*repeatDist(theta-PI*.25,PI*.5)));
    float screw=detail*(1.-smoothstep(.029-aa,.029+aa,boss));
    float slot=screw*stripe(r-.948,.005,dr);
    vec3 brass=m.albedo*(1.12+.32*(wear.b-.5)-.18*tool);
    vec3 alloy=brass*(1.+.50*lip-.38*edge-.69*screw-.18*slot);
    alloy+=vec3(.35,.26,.12)*stripe(boss-.027,.004,px)*detail;
    vec3 enamel=vec3(.013,.039,.038)*(.96+.25*wear.g-.43*r*r);
    vec3 base=mix(enamel*(1.-.74*seal),alloy,rim);

    // Ninety-six divisions, every fourth medium, every twelfth long.
    // The four cardinal bars extend further towards the axis. Cull unresolved
    // divisions independently so they cannot form a second moving ring.
    float fine=grid(theta,TAU/96.,.006,da)*stripe(r-.828,.024,dr);
    float mid=grid(theta,TAU/24.,.012,da)*stripe(r-.809,.043,dr);
    float major=grid(theta,TAU/8.,.018,da)*stripe(r-.786,.066,dr);
    float upright=grid(theta,TAU/4.,.033,da)*stripe(r-.768,.084,dr);
    float marks=max(max(.62*fine,.81*mid),max(major,upright));
    float track=stripe(r-.668,.005,dr)+.62*stripe(r-.259,.006,dr);
    vec3 ivory=vec3(.79,.63,.35)*(.79+.24*wear.r);
    base=mix(base,brass,.69*track);
    base=mix(base,ivory,marks);
    vec3 glow=ivory*(.23*marks+.045*track)+brass*.10*rim;

    // A dim arc reads the smaller angle between the two rays. Fade near the
    // ambiguous half-turn. Both tests are continuous across the polar seam.
    float side=det(datum,moving);
    float cosine=dot(datum,moving);
    float sector=min(moving.y*sign(side),-datum.y*sign(side));
    float sweep=smoothstep(-da,da,sector)*smoothstep(.002,.027,1.-cosine)
        *smoothstep(-.999,-.963,cosine);
    float witness=sweep*stripe(r-.574,.014,dr);
    base=mix(base,vec3(.18,.34,.28),witness);
    glow+=witness*vec3(.046,.26,.21);

    // The fixed index has a round ice-blue jewel beyond the moving tip.
    // Hyperbolic haversines give its true circular footprint even very close
    // to the centre of the jewel. The stem is hidden at exact coincidence.
    vec2 chord=datum-vec2(1.,0.);
    float capH=sq(sinh(.5*kR*(r-.802)))+.25*sh*sinh(.802*kR)*dot(chord,chord);
    float cap=2.*asinhPositive(sqrt(capH))/kR;
    float bead=cap-clamp(1.15*px,.078,.116);
    float stem=max(abs(b.y)-clamp(.53*px,.019,.071),abs(b.x-.403)-.403);
    float split=smoothstep(.0002,.009,1.-cosine);
    float fixedSD=min(bead,stem+.21*(1.-split));
    float cool=1.-smoothstep(-aa,aa,fixedSD);
    float guard=1.-smoothstep(.025-aa,.025+aa,fixedSD);
    vec3 ice=vec3(.068,.72,.69);
    base=mix(base,vec3(.007,.014,.013),guard);
    base=mix(base,ice,cool);
    glow=glow*(1.-guard)+cool*vec3(.046,1.14,1.29);
    glow+=vec3(.42,.50,.36)*(1.-smoothstep(.036-aa,.036+aa,cap))*detail;

    // A single-ended amber lance. Its asymmetric shoulders and the blue
    // bead keep the two directions legible without relying on hue alone.
    float shaft=max(abs(a.y)-clamp(.61*px,.025,.078),abs(a.x-.247)-.247);
    float head=max(.452-.25*abs(a.y)-a.x,.90*(abs(a.y)+.50*(a.x-.693)));
    float lance=min(shaft,head);
    float hot=1.-smoothstep(-aa,aa,lance);
    float outline=1.-smoothstep(.022-aa,.022+aa,lance);
    base=mix(base,vec3(.024,.014,.006),outline);
    base=mix(base,vec3(.89,.36,.042),hot);
    glow=glow*(1.-outline)+hot*vec3(2.24,.593,.047);

    // Brass pivot with a dark circumferential reveal and a steel centre pin.
    float hub=1.-smoothstep(.130-aa,.130+aa,r);
    float inset=stripe(r-.107,.013,dr);
    float pin=1.-smoothstep(.049-aa,.049+aa,r);
    base=mix(base,brass*(1.42-.97*inset),hub);
    base=mix(base,vec3(.062,.09,.086),pin);
    glow=mix(glow,brass*.24*(1.-pin),hub);

    // Convert the polar gradient to the stationary Fermi tangent frame.
    // Only the finish normal changes. The cap stays a horizontal H² slice.
    vec2 radial=unit(vec2(ch*datum.x,datum.y));
    vec3 outward=s.T*radial.x+s.B*radial.y;
    float metal=max(rim,hub);
    float slope=.052*r*(1.-metal)-.28*lip+.31*edge+.20*inset;
    m.N=unit(mix(s.N,m.N,.7*metal)+resolve*slope*outward);
    m.rough=clamp(mix(.337,m.rough,metal)+.10*(wear.r-.5)+.14*max(hot,cool),.22,.64);
    m.metal=mix(.081,m.metal,metal);
    m.ao*=1.-.27*seal-.16*inset;
    m.albedo=clamp(mix(vec3(.104,.085,.047),base,resolve),vec3(.0003),vec3(.97));
    m.emission+=s.gain*resolve*glow;
}
