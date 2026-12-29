// Parallel-angle range. The wall is gamma x R with gamma parametrised by
// signed arc length. Its induced metric is dx² + dy². All dimensions below
// are in metres, independent of curvature and of the length of a wall proxy.

// Exact box coverage of an interval along one axis. The two axis footprints
// are the first-order estimates supplied by surfaceAt, not screen derivatives.
float rangingBand(float d,float h,float w) {
    return sat(min(2.*h,h+.5*w-abs(d))/w);
}
float rangingRepeat(float x,float period,float h,float w) {
    float d=repeatDist(x,period);
    float ink=rangingBand(d,h,w)+rangingBand(period-d,h,w);
    // A distant ruler tends to the mean area of each graduation. Complete
    // this transition before the .35 m footprint clamp in surfaceAt.
    float fade=smoothstep(min(.19*period,.13),min(.63*period,.326),w);
    return mix(ink,2.*h/period,fade);
}

// Stamped numerals. The rounded bowls share the same punch, with an open
// left or right half where needed. Distances are in units of glyph height.
float rangingStroke(vec2 p,vec2 a,vec2 b) {
    vec2 v=b-a;
    return length(p-a-v*sat(dot(p-a,v)/dot(v,v)));
}
float rangingBowl(vec2 p,float height,bool openLeft) {
    if (openLeft && p.x<0.) return length(vec2(min(0.,p.x+.211),abs(p.y)-height));
    vec2 q=abs(p)-vec2(.222,height)+.137;
    return abs(length(max(q,0.))+min(max(q.x,q.y),0.)-.137);
}
float rangingDigit(vec2 p,int n) {
    if (n==0) return rangingBowl(p,.412,false);
    if (n==1) {
        float top=rangingStroke(p,vec2(-.153,.273),vec2(.042,.412));
        float stem=rangingStroke(p,vec2(.042,.412),vec2(.042,-.412));
        return min(min(top,stem),length(vec2(max(0.,abs(p.x)-.185),p.y+.412)));
    }
    if (n==4) {
        float arm=rangingStroke(p,vec2(.097,.412),vec2(-.249,-.105));
        float bar=rangingStroke(p,vec2(-.249,-.105),vec2(.238,-.105));
        return min(min(arm,bar),rangingStroke(p,vec2(.117,.412),vec2(.117,-.412)));
    }
    if (n==7) {
        float cap=length(vec2(max(0.,abs(p.x)-.222),p.y-.412));
        return min(cap,rangingStroke(p,vec2(.222,.412),vec2(-.128,-.412)));
    }
    float a=(n==5 || n==6)?-p.x:p.x;
    float b=n==2?-p.x:p.x;
    float top=rangingBowl(vec2(a,p.y-.206),.206,n!=8 && n!=9);
    float bottom=rangingBowl(vec2(b,p.y+.206),.206,n!=6 && n!=8);
    return min(top,bottom);
}
float rangingNumber(vec2 p,float station,vec2 fw) {
    // 00, +01, -01, ... . Never wrap the number on a very long wall.
    if (abs(station)>99999. || abs(p.y)>.149 || abs(p.x)>.276) return 0.;
    int n=int(abs(station));
    int digits=n<100?2:n<1000?3:n<10000?4:5;
    int count=digits+(n>0?1:0);
    float squeeze=min(1.,3./float(count));
    float pitch=.173*squeeze;
    int place=int(floor(.5*float(count)-p.x/pitch));
    if (place<0 || place>=count) return 0.;
    p.x+=(float(place)-.5*float(count-1))*pitch;
    vec2 size=vec2(.231*squeeze,.231);
    p/=size;
    float px=max(fw.x/size.x,fw.y/size.y);
    float d;
    if (place==digits) {
        d=length(vec2(max(0.,abs(p.x)-.212),p.y));
        if (station>0.) d=min(d,length(vec2(max(0.,abs(p.y)-.217),p.x)));
    } else {
        int unitValue=place==0?1:place==1?10:place==2?100:place==3?1000:10000;
        d=rangingDigit(p,(n/unitValue)%10);
    }
    float aa=.61*px;
    return (1.-smoothstep(.068-aa,.068+aa,d))*(1.-smoothstep(.102,.205,px));
}

// Central maker's seal: a Poincare construction for k*d=1. The normal
// meets the arc at tanh(1/2). Both ideal rays end at (+/-sech 1,tanh 1).
// This is a fixed engraved diagram, independent of the current observer.
float rangingSeal(vec2 p,float px) {
    p/=.231;
    px/=.231;
    float r=length(p);
    float border=rangingBand(r-1.,.027,px);
    float arc=length(p-vec2(0.,1.3130352855))-.8509181282;
    float ray=abs(p.x)*.761594156-p.y*.648054274;
    float lines=max(rangingBand(arc,.024,px),rangingBand(ray,.019,px)*step(0.,p.y));
    float post=rangingBand(p.x,.014,px)*rangingBand(p.y-.231,.231,px);
    float nodes=min(r,length(abs(p)-vec2(.648054274,.761594156)));
    float dotMark=rangingBand(nodes,.056,px)*step(-.1,p.y);
    return max(max(border,dotMark),max(lines,post)*rangingBand(r,.985,px));
}

void rangingFinish(Surface s, inout Finish m) {
    vec2 fw=max(s.width,vec2(.00002));
    float x=s.uv.x,y=s.uv.y,dx=fw.x,dy=fw.y;
    float px=max(dx,dy);
    float closeUp=1.-smoothstep(.035,.117,px);
    float bays=1.-smoothstep(.121,.324,dx);
    float station=floor(x+.5),u=x-station;
    float zero=1.-step(.5,abs(station));
    float local=(hash21(vec2(station,5.))-.5)*bays;
    vec4 stain=noiseField(s.uv,vec2(5.2,.93),fw);
    vec4 grain=noiseField(s.uv,vec2(84.,151.),fw);
    float dust=(grain.r-.5)*.32+(stain.b-.5)*.35;
    float runoff=smoothstep(.46,.87,stain.r*.66+stain.g*.42);
    vec3 soot=vec3(.014,.020,.019);
    vec3 teal=vec3(.028,.079,.071);
    vec3 copper=mix(vec3(.45,.198,.068),vec3(.073,.145,.114),.62*runoff);
    vec3 ivory=vec3(.79,.681,.454);
    vec3 base=vec3(.181,.186,.157)*(.93+.16*local-.27*runoff);
    vec3 glow=vec3(0.);
    float rough=.83,metal=.05,ao=1.;
    vec2 slope=(grain.gb-.5)*.105;

    // Painted skirting and the bank of pressed steel baffles. All vertical
    // joints miss the integer stations by half a metre.
    float apron=1.-smoothstep(.656-dy,.656+dy,y);
    float shoe=rangingBand(y-.074,.074,dy);
    base=mix(base,teal*(.85-.47*runoff),apron);
    base=mix(base,soot,shoe);
    float upper=rangingBand(y-3.139,1.323,dy);
    float recess=rangingRepeat(x,1.,.344,dx)*upper;
    float folds=rangingRepeat(x,1./12.,.014,dx);
    float mullion=rangingRepeat(x-.5,1.,.074,dx);
    float joint=rangingRepeat(x-.5,1.,.014,dx);
    float ribs=(rangingRepeat(x-.411,1.,.013,dx)+rangingRepeat(x+.411,1.,.013,dx))*upper;
    float pocket=recess*rangingBand(y-3.857,.319,dy);
    float vents=rangingRepeat(y,.072,.013,dy);
    base=mix(base,vec3(.061,.089,.086)*(1.+.38*local-.50*folds),recess);
    base=mix(base,soot*(1.25+1.37*vents),pocket);
    base=mix(base,vec3(.046,.052,.047),mullion);
    base*=1.-.65*joint;
    base=mix(base,copper,ribs);
    metal=max(.42*recess,max(.53*mullion,.71*ribs));
    rough-=.23*recess+.21*ribs;
    ao*=1.-.21*joint-.24*pocket;
    slope.x+=.135*recess*(rangingRepeat(x+.014,1./12.,.009,dx)
                         -rangingRepeat(x-.014,1./12.,.009,dx));
    slope.y+=.12*pocket*(rangingRepeat(y+.012,.072,.009,dy)-rangingRepeat(y-.012,.072,.009,dy));

    // Switched pilot lamps in recessed iron cages. Leave the central bay
    // for the brass diagram. Average out the whole fixture at grazing angles.
    if (abs(y-2.55)<.62 && bays>0.) {
        vec2 p=vec2(u,y-2.55);
        float mask=rangingBand(p.x,.122,dx)*rangingBand(p.y,.303,dy);
        float frame=rangingBand(p.x,.092,dx)*rangingBand(p.y,.254,dy);
        float bulb=rangingBand(p.x,.041,dx)*rangingBand(p.y,.182,dy);
        float cage=rangingBand(abs(p.y)-.126,.008,dy);
        float power=(.82+.28*local)*(1.-.82*cage);
        vec3 light=station<0.?vec3(1.27,.473,.104):vec3(.29,.772,.875);
        float lamp=(1.-zero)*bays;
        base=mix(base,copper*.52,mask*lamp);
        base=mix(base,soot,frame*lamp);
        base=mix(base,light*.55,bulb*lamp*power);
        glow+=light*(bulb+.08*frame)*lamp*power;
        if (zero>.5) {
            float disk=rangingBand(length(p),.278,px);
            float rim=rangingBand(length(p)-.272,.011,px);
            float seal=rangingSeal(p,px)*closeUp;
            base=mix(base,teal*.38,disk*bays);
            base=mix(base,copper*(1.+.61*seal),max(seal,rim*bays));
            glow+=vec3(.33,.156,.045)*seal;
        }
    }

    // The blackened rule is a single uninterrupted strip at eye level.
    float rail=rangingBand(y-1.21,.541,dy);
    float cap=rangingBand(abs(y-1.21)-.542,.033,dy);
    float welt=rangingBand(abs(y-1.21)-.557,.006,dy);
    base=mix(base,soot*(1.28+.18*local),rail);
    base=mix(base,copper*(.71+.43*welt),cap);
    rough=mix(rough,.46,rail);
    metal=mix(metal,.27,rail);
    metal=mix(metal,.74,cap);
    slope=mix(slope,(grain.gb-.5)*.036,rail);
    slope.y+=sign(y-1.21)*.16*welt;
    if (abs(y-1.21)<.74) {
        // A centimetre comb, 5 cm and 10 cm strokes, half-metre and metre
        // bars share the same zero. Keep the luminous datum centred on .940.
        float h=y-.94;
        float cm=rangingRepeat(x,.01,.00074,dx)*rangingBand(h-.036,.019,dy);
        float fifth=rangingRepeat(x,.05,.00165,dx)*rangingBand(h-.054,.037,dy);
        float tenth=rangingRepeat(x,.1,.0031,dx)*rangingBand(h-.079,.062,dy);
        float halfBar=rangingRepeat(x,.5,.0058,dx)*rangingBand(h-.111,.094,dy);
        float metre=rangingRepeat(x,1.,.0105,dx)*rangingBand(h-.145,.128,dy);
        float ink=max(max(.52*cm,.76*fifth),max(tenth,max(halfBar,metre)));
        float datum=rangingBand(h,.0065,dy);
        float lug=rangingRepeat(x,1.,.026,dx)*rangingBand(h+.069,.039,dy);
        float seat=rangingBand(h+.124,.004,dy);
        base=mix(base,copper,seat);
        base=mix(base,ivory,max(ink,lug));
        glow+=vec3(.28,.189,.081)*ink+vec3(.51,.317,.094)*lug;
        if (abs(x)<.33 && abs(h)<.33) {
            float d=length(vec2(x,h));
            float target=rangingBand(d-.074,.006,px);
            float crossbar=rangingBand(x,.005,dx)*rangingBand(h,.108,dy);
            float mark=max(target,crossbar)*bays;
            base=mix(base,ivory,mark);
            glow+=vec3(.94,.435,.072)*mark;
        }
        base=mix(base,vec3(.975,.55,.139),datum);
        glow+=vec3(1.18,.446,.073)*datum;

        // Individual enamel plates hang over their metre marks. The zero
        // plate reverses the ground and lettering. All other signs are explicit.
        float v=y-1.459;
        float plate=rangingRepeat(x,1.,.351,dx)*rangingBand(v,.177,dy);
        float field=rangingRepeat(x,1.,.337,dx)*rangingBand(v,.164,dy);
        float screw=rangingBand(length(vec2(abs(u)-.296,v)),.013,px)*closeUp;
        float label=rangingNumber(vec2(u,v),station,fw);
        float origin=zero*bays;
        vec3 paint=mix(teal*(1.05+.34*local),vec3(.648,.343,.093),origin);
        base=mix(base,copper*.83,plate);
        base=mix(base,paint,field);
        base=mix(base,copper*.53,screw);
        base=mix(base,mix(ivory,soot,origin),label);
        glow+=vec3(.173,.069,.009)*field*origin*(1.-label);
        glow+=vec3(.392,.287,.159)*label*(1.-origin);
        metal=mix(metal,.19,field);
        rough=mix(rough,.38,field);
    }
    float dirt=1.-smoothstep(.04,.58,y+.136*(stain.x-.5));
    m.albedo=clamp(base*(1.+dust-.39*dirt),vec3(.001),vec3(.975));
    m.N=unit(s.N+s.T*slope.x+s.B*slope.y);
    m.rough=clamp(rough+.23*dust+.15*dirt,.21,.95);
    m.metal=clamp(metal,0.,.88);
    m.ao=ao*(1.-.33*dirt);
    m.emission=glow*s.gain;
}
