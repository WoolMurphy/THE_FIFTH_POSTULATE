/** THE FIFTH POSTULATE · 20261226-fifth-math · browser global and CommonJS
 * Horizontal points are in the open Poincaré unit disk. Vector components
 * use an orthonormal frame. True lengths, radians, +x right, +y up, +z high.
 * See docs/api.md for exceptional cases, conditioning and examples.
 */
declare const geometry: geometry.Geometry;
export = geometry;
type FifthGeometryAPI = geometry.Geometry;
declare const geometryWallBrand: unique symbol;

declare global {
  namespace FP {
    const geometry: FifthGeometryAPI;
  }
}

declare namespace geometry {
  interface Point { x: number; y: number }
  type Vec2 = Point;
  type IdealPoint = Point;
  type KleinPoint = Point;
  interface Hyperboloid extends Point { t: number }
  interface Point3 extends Point { z: number }
  type Vec3 = Point3;
  interface Pose { point: Point; heading: number }
  type Parity = 1 | -1;
  interface Isometry extends Pose { orientation: Parity }
  interface SU11 { a: Vec2; b: Vec2; conjugate: boolean }
  interface Precision {
    gap: number; radialDistance: number; doubleUnit: number; floatUnit: number; kleinGap: number;
  }
  interface Geodesic {
    distance: number; heading: number; arrivalHeading: number;
    at(distance: number): Point;
  }
  interface Triangle {
    a: number; b: number; c: number; A: number; B: number; C: number;
    defect: number; area: number;
  }
  interface DiskCircle { center: Point; radius: number }
  interface CircleMetrics { radius: number; circumference: number; area: number }
  interface RegularMetrics {
    n: number; circumradius: number; inradius: number; angle: number;
    sideLength: number; perimeter: number; area: number;
  }
  type Circumcycle =
    | { kind: 'circle'; center: Point | null; radius: number }
    | { kind: 'horocycle'; ideal: IdealPoint; level: number }
    | { kind: 'hypercycle' | 'geodesic'; axis: { normalAngle: number; offset: number }; distance: number };
  interface LocationOptions {
    rule?: 'evenodd' | 'nonzero'; exact?: boolean; tolerance?: number;
  }
  type Location =
    | { location: 'inside' | 'outside'; winding: number; edgeIndex: null }
    | { location: 'boundary'; winding: null; edgeIndex: number };
  interface Holonomy { signedArea: number; rotation: number; angle: number }
  interface HolonomyShape { vertices: Point[]; radius: number; rotation: number; signedArea: number }
  type Network = 'primal' | 'dual' | 'both';
  interface HolonomyRecipe {
    index: number; angle: number; primalLoops: number; dualLoops: number; edges: number;
  }
  interface HolonomyLattice {
    readonly p: number; readonly q: number; readonly network: Network;
    readonly order: number; readonly quantum: number; readonly primal: number; readonly dual: number;
    solve(index: number): HolonomyRecipe;
    nearest(angle: number): HolonomyRecipe & { error: number };
  }

  interface ViewOptions {
    format?: 'poincare' | 'klein' | 'hyperboloid' | 'log' | 'logSplit';
    stride?: number; offset?: number;
  }
  interface View {
    readonly origin: Readonly<Point>; readonly heading: number;
    toLocal(p: Point): Point;
    fromLocal(q: Point): Point;
    localHeading(worldPoint: Point, worldAngle: number): number;
    worldHeading(localPoint: Point, localAngle: number): number;
    pack<T extends Float32Array | Float64Array>(points: readonly Point[],
      options: ViewOptions & {output: T}): T;
    pack(points: readonly Point[], options?: ViewOptions): Float64Array;
  }
  interface CameraOptions {
    position: Point3; heading?: number; pitch?: number; roll?: number;
    verticalFov?: number; aspect?: number;
  }
  interface Projection extends Point {
    depth: number; distance: number; visible: boolean;
  }
  interface Camera {
    readonly position: Readonly<Point3>; readonly forward: Readonly<Vec3>;
    readonly right: Readonly<Vec3>; readonly up: Readonly<Vec3>;
    ray(x: number, y: number): Vec3;
    project(p: Point3): Projection | null;
    at(x: number, y: number, distance: number): Point3;
  }
  interface Wall3 { a: Point; b: Point; minZ: number; maxZ: number }
  interface PlaneHit { point: Point3; distance: number; endDistance: number; normal: Vec3 }
  interface WallHit { point: Point3; distance: number; endDistance: number; normal: Vec3 | null; u: number }
  interface Product {
    distance(a: Point3, b: Point3): number;
    log(a: Point3, b: Point3): Vec3;
    exp(a: Point3, v: Vec3): Point3;
    interpolate(a: Point3, b: Point3, t: number): Point3;
    parallelTransport(a: Point3, b: Point3, v: Vec3): Vec3;
    sectionalCurvature(a: Vec3, b: Vec3): number;
    areaDensity(direction: Vec3, distance: number): number;
    camera(options: CameraOptions): Camera;
    rayAt(origin: Point3, direction: Vec3, distance: number): Point3;
    rayPlane(origin: Point3, direction: Vec3, z: number, maxDistance?: number): PlaneHit | null;
    rayWall(origin: Point3, direction: Vec3, wall: Wall3, maxDistance?: number): WallHit | null;
  }

  type Wall = { a: Point; b: Point; id?: unknown } | readonly [Point, Point];
  interface PreparedWalls { readonly count: number; readonly [geometryWallBrand]: true }
  type Walls = readonly Wall[] | PreparedWalls;
  interface LineProjection {
    point: Point; distance: number; signedDistance: number; along: number; normal: Vec2;
  }
  type Feature = 'edge' | 'a' | 'b' | 'point';
  interface ClosestPoint {
    point: Point; distance: number; along: number; t: number; feature: Feature; normal: Vec2;
  }
  type LineRelation = 'intersecting' | 'asymptotic' | 'ultraparallel' | 'coincident';
  type LineHit =
    | { kind: 'point'; point: Point; distance: number; along: number; alongB: number; t: number; u: number }
    | { kind: 'coincident'; point: null };
  interface RayHit {
    kind: 'point' | 'overlap'; point: Point; endPoint: Point; distance: number;
    endDistance: number; u: number; endU: number; normal: Vec2 | null;
  }
  interface WallIndex { wallIndex: number; id: unknown }
  interface SegmentHit extends RayHit { t: number; endT: number }
  interface PointPair { distance: number; point: Point; wallPoint: Point; t: number; u: number }
  interface ClosestSegments extends PointPair { kind: 'endpoint' | 'perpendicular' | 'point' | 'overlap' }
  interface OffsetSample {
    s: number; point: Point; wallPoint: Point; heading: number; normal: Vec2; u: number;
    feature: 'right' | 'end' | 'left' | 'start' | 'point';
  }
  interface OffsetBoundary {
    readonly length: number; readonly radius: number;
    readonly edgeLength: number; readonly capLength: number;
    readonly perimeter: number; readonly area: number;
    sample(s?: number): OffsetSample;
    transportDelta(s0: number, s1: number): number;
  }
  interface StaticClearance extends PointPair {
    lower: number; upper: number; roundoffAllowance: number; evaluations: number;
  }
  interface MotionOptions {
    tolerance?: number; blockingOnly?: boolean; resolve?: boolean;
    maxCorrection?: number; slide?: boolean; maxIterations?: number;
  }
  interface Contact extends WallIndex {
    point: Point; wallPoint: Point; normal: Vec2; feature: Feature;
    u: number; distance: number; clearance: number;
  }
  interface Sweep extends WallIndex {
    kind: 'overlap' | 'hit' | 'touch'; point: Point; distance: number; fraction: number;
    normal: Vec2; contacts: Contact[]; tolerance: number;
  }
  type Resolution = {point: Point; distance: number; contacts: Contact[]} & (
    | {ok: true; status: 'clear' | 'resolved'}
    | {ok: false; status: 'disabled' | 'infeasible' | 'limit' | 'precision'});
  interface Motion {
    status: 'clear' | 'contact' | 'slid' | 'blocked' | 'limit' | 'unresolved';
    point: Point; distance: number; remaining: number; heading: number; rotation: number;
    travelHeading: number | null; pending: number; path: Point[]; contacts: Contact[];
    iterations: number; resolution: Resolution;
  }

  interface TilingMetrics {
    p: number; q: number; angle: number; inradius: number; centerDistance: number;
    circumradius: number; sideLength: number; connectorClearance: number; area: number;
  }
  type ParentMode = 'canonical' | 'seeded';
  interface TilingOptions {
    p?: number; q?: number; seed?: string | number;
    parentMode?: ParentMode; loopProbability?: number;
  }
  interface Neighbor { id: string; back: number }
  interface Edge extends Neighbor { key: string; tree: boolean; open: boolean }
  interface RouteOptions {
    passages?: 'doors' | 'all' | ((edge: Readonly<Edge & {from: string; side: number}>) => boolean);
    maxRooms?: number; maxStates?: number;
  }
  interface PointerRoutes {
    readonly from: string; readonly modulus: number; readonly tick: number;
    readonly step: number; readonly order: number;
    readonly componentSize: number; readonly stateCount: number;
    offset(to: string): number | null;
    canReach(to: string, ticks: number): boolean;
    shortestPath(to: string, ticks: number): number[] | null;
  }
  interface Transition extends Neighbor { transform: Isometry }
  interface Room { id: string; depth: number }
  interface PatchRoom extends Room { transform: Isometry }
  interface ExpansionOptions { maxRooms?: number; passagesOnly?: boolean }
  interface TraceOptions {
    maxCrossings?: number; respectDoors?: boolean; doorWidth?: number; tolerance?: number;
  }
  interface Crossing extends Transition {
    from: string; side: number; distance: number; point: Point; nextPoint: Point;
  }
  interface Trace {
    status: 'complete' | 'blocked' | 'boundary' | 'ambiguous' | 'limit';
    reason: 'distance' | 'endpoint-side' | 'endpoint-vertex' | 'start-vertex' | 'start-grazing'
      | 'vertex' | 'door-post' | 'precision' | 'closed' | 'outside-opening' | 'max-crossings';
    id: string; roomId: string | null; point: Point; heading: number; rotation: number;
    distance: number; remaining: number; sides: number[]; crossings: Crossing[];
    tolerance: number; precisionBits: number;
  }
  interface RecenterOptions { tolerance?:number; maxCrossings?:number; maxBits?:number }
  interface ChartStep { from:string; id:string; side:number; back:number }
  type RecenterResult = {id:string; steps:ChartStep[]; precisionBits:number; tolerance:number} & (
    | (({status:'interior';roomId:string}|{status:'seam';roomId:null}) &
        {point:Point; rotation:number; sides:number[]; bounds:{x:Interval;y:Interval;rotation:Interval}})
    | {status:'limit'|'inconclusive';roomId:null});
  interface Tiling {
    readonly root: string; readonly seed: number | string;
    readonly parentMode: ParentMode; readonly loopProbability: number;
    readonly metrics: Readonly<TilingMetrics>; readonly vertices: readonly Readonly<Point>[];
    isRoom(id: unknown): id is string;
    neighbor(id: string, side: number): Neighbor;
    walk(id: string, sides: Iterable<number>): string;
    graphDistance(from: string, to: string): number;
    shortestPath(from: string, to: string): number[];
    parent(id: string): string | null;
    edge(id: string, side: number): Edge;
    transition(id: string, side: number): Transition;
    neighborhood(id: string, depth: number, options?: ExpansionOptions): Room[];
    patch(id: string, depth: number, options?: ExpansionOptions): PatchRoom[];
    cover(id: string, point: Point, radius: number, options?: {maxRooms?: number}): PatchRoom[];
    recenter(id:string,point:Point,options?:RecenterOptions):RecenterResult;
    traceGeodesic(id: string, point: Point, angle: number, distance: number, options?: TraceOptions): Trace;
    pointerRoutes(from: string, ids: readonly string[], options?: RouteOptions): PointerRoutes;
  }

  type WalkClass = {
    step: number; turn: number; h: number; criticalTurn: number;
    nearCritical: boolean; criticalResolved: boolean;
  } & (
    | { kind: 'stationary'; bounded: true; positionPeriod: 1 }
    | { kind: 'parabolic'; bounded: false; ideal: IdealPoint }
    | { kind: 'elliptic'; bounded: true; centralAngle: number; rotationNumber: number;
        radius: number; apothem: number; centerBearing: number; backtrack: boolean }
    | { kind: 'hyperbolic'; bounded: false; translationLength: number; axisDistance: number;
        attracting: IdealPoint; repelling: IdealPoint });
  interface ReturnBoundary {rotation: string; competingStep: number; margin: Interval}
  interface ReturnWindow {
    maxSteps: number; bits: number; lower: ReturnBoundary; upper: ReturnBoundary; safeTurnError: number;
  }
  interface ClosedWalk {
    readonly step: number; readonly turn: number; readonly turnResolved: boolean;
    readonly numerator: number; readonly period: number; readonly crossings: number;
    readonly winding: number; readonly signedArea: number; readonly centralAngle: number;
    readonly radius: number; readonly apothem: number;
    crosses(i: number, j: number): boolean;
    at(index: number, initial?: Pose): Pose;
    returnWindow(maxSteps?: number): ReturnWindow;
  }
  interface WalkReturn {
    steps: number; revolutions: number; distance: number; nearCritical: boolean;
    phaseResolution: number | null; numericOnly: true;
  }
  type Interval = [number, number];
  interface LoopOrder { stride:number; period:number; repeats:number }
  interface HolonomyEnvelope {
    achievable:number; upper:number; witness:LoopOrder & {radius:number;upEdges:number};
    perimeterLimit:number; diskLimit:number; chordLimit:number; horizontal:number;
  }
  type StrideProof = ({status:'certified';bits:number} & LoopOrder)
    | {status:'inconclusive';bits:number};
  type OrbitProof = {bits:number} & (
    | {status:'inconclusive'; reason:'precision'}
    | {status:'certified'; kind:'stationary'|'elliptic'|'hyperbolic';
        bounded:boolean; positionPeriod:1|null; framePeriod:1|null;
        halfTraceGap:Interval; rotationNumber:Interval|null; firstCrossing:number|null;
        nearest:{steps:number; revolutions:number|null; distance:Interval}});
  interface Estimate {
    status: 'negative' | 'flat-limit'; k: number; curvature: number;
    bracket: Interval; iterations: number;
  }
  interface Prediction { prediction: number; residual: number; nearSaturation: boolean }
  type ProbeAngles = [number,number,number];
  interface TiltedMeasurement { a:number; b:number; C:number; deflections:ProbeAngles }
  interface ExtraProbe { angle:number; deflection:number; error?:number }
  type TiltedEstimate =
    | {status:'unidentifiable'; reason:'zero'|'resolution'}
    | (Estimate & {status:'negative'; defect:number; inclination:number; gram:[number,number,number];
        horizontal:{a:number; b:number; C:number}; condition:number; nearSaturation:boolean});
  type ThreeStep = {flatDistance: number; saturationDistance: number} & (
    | {status: 'unidentifiable'; reason: 'backtrack' | 'triangle' | 'straight' | 'resolution'}
    | (Estimate & {absTurn: number; turnResolved: boolean; nearSaturation: boolean}));
  interface Bounds { k: Interval; curvature: Interval }
  interface HingeNoise { a?: number; b?: number; c?: number; C?: number }
  interface Sensitivity {
    c: number; dcda: number; dcdb: number; dcdC: number; dcdK: number; sigmaK: number;
  }

  type Mode = 'scaled' | 'radial' | 'tree' | 'fan';
  interface Attachment { a: number; b: number; t: number }
  interface PlanOptions {
    vertices: readonly Point[]; toCurvature: number; mode?: Mode; anchor?: Point;
    parents?: readonly number[]; attachments?: readonly Attachment[];
  }
  interface PlanFrame {
    k: number; curvature: number; points: Point[];
    headingDeltas: number[]; positionAllowances: number[];
  }
  interface Convexity {
    readonly k: number; readonly angles: readonly number[];
    readonly minTurn: number; readonly allowance: number;
  }
  interface ClearanceOptions {
    margin?: number; maxIntervals?: number; maxDepth?: number; scaleRadius?: boolean;
  }
  interface Blockage {
    t: number; curvature: number; pathIndex: number; wallIndex: number;
    point: Point; wallPoint: Point; pathFraction: number; wallFraction: number;
    distance: number; required: number;
  }
  type Certificate = { evaluations: number; comparisons: number } & (
    | { status: 'clear'; minimumMargin: number }
    | { status: 'inconclusive'; interval: Interval }
    | { status: 'blocked'; witness: Blockage });
  type PathProof = { bits: number; evaluations: number; comparisons: number } & (
    | { status: 'clear'; minimumMargin: number }
    | { status: 'inconclusive'; interval: Interval; reason: 'budget' | 'depth' | 'precision' }
    | { status: 'blocked'; witness: { t: number; pathIndex: number; wallIndex: number;
        distanceUpper: number; requiredLower: number } });
  interface Plan {
    readonly mode: Mode; readonly toCurvature: number;
    readonly speedBounds: readonly number[]; readonly convexity: Convexity | null;
    at(t: number): PlanFrame;
    certifyPath(path: readonly number[], walls: readonly (readonly [number,number])[],
                radius: number, options?: ClearanceOptions): Certificate;
    provePath(path: readonly number[], walls: readonly (readonly [number,number])[],
              radius: number, options?: ClearanceOptions & {bits?: number}): PathProof;
  }

  interface Geometry {
    readonly version: string;
    readonly k: number;
    readonly curvature: number;
    readonly origin: Readonly<Point>;
    create(options?: {curvature?: number}): Geometry;
    isPoint(p: unknown): p is Point;
    assertPoint<T extends Point>(p: T): T;
    wrapAngle(angle: number): number;
    metricScale(p: Point): number;
    precision(p: Point): Precision;
    toKlein(p: Point): KleinPoint;
    fromKlein(p: KleinPoint): Point;
    toHyperboloid(p: Point): Hyperboloid;
    fromHyperboloid(p: Hyperboloid): Point;
    lorentzDot(a: Hyperboloid, b: Hyperboloid): number;
    toLocal(origin: Point, p: Point, heading?: number): Point;
    fromLocal(origin: Point, q: Point, heading?: number): Point;
    distance(a: Point, b: Point): number;
    bearing(a: Point, b: Point): number;
    signedAngle(a: Point, vertex: Point, b: Point): number;
    angleAt(a: Point, vertex: Point, b: Point): number;
    orientation(a: Point, b: Point, c: Point): -1 | 0 | 1;
    transportDelta(a: Point, b: Point): number;
    transportAngle(a: Point, b: Point, angle: number): number;
    parallelTransport(a: Point, b: Point, v: Vec2): Vec2;
    log(a: Point, b: Point): Vec2;
    exp(p: Point, v: Vec2): Point;
    move(p: Point, angle: number, distance: number): Point;
    interpolate(a: Point, b: Point, t: number): Point;
    midpoint(a: Point, b: Point): Point;
    geodesic(a: Point, b: Point): Geodesic;
    idealEndpoint(p: Point, angle: number): IdealPoint;
    pose(point?: Point, heading?: number): Pose;
    advance(state: Pose, distance: number, offset?: number): Pose;
    turn(state: Pose, angle: number): Pose;

    isometry(point?: Point, heading?: number, orientation?: Parity): Isometry;
    apply(f: Isometry, p: Point): Point;
    applyAngle(f: Isometry, p: Point, angle: number): number;
    applyVector(f: Isometry, p: Point, v: Vec2): Vec2;
    applyPose(f: Isometry, state: Pose): Pose;
    compose(outer: Isometry, inner: Isometry): Isometry;
    inverse(f: Isometry): Isometry;
    mapFrame(from: Pose, to: Pose, orientation?: Parity): Isometry;
    translation(a: Point, b: Point): Isometry;
    rotation(center: Point, angle: number): Isometry;
    reflectLine(a: Point, b: Point): Isometry;
    toLorentzMatrix(f: Isometry): Float64Array;
    fromLorentzMatrix(matrix: ArrayLike<number>): Isometry;
    toSU11(f: Isometry): SU11;
    fromSU11(f: {a: Vec2; b: Vec2; conjugate?: boolean}): Isometry;

    sideSAS(a: number, b: number, C: number): number;
    triangleSSS(a: number, b: number, c: number): Triangle;
    triangleSAS(a: number, b: number, C: number): Triangle;
    triangleAAA(A: number, B: number, C: number): Triangle;
    triangleASA(A: number, c: number, B: number): Triangle;
    triangleAAS(A: number, B: number, a: number): Triangle;
    triangleSSA(a: number, b: number, A: number): Triangle[];
    angleOfParallelism(distance: number): number;
    circleMetrics(radius: number): CircleMetrics;
    diskCircle(center: Point, radius: number): DiskCircle;
    circleIntersections(a: Point, ra: number, b: Point, rb: number, tolerance?: number): Point[] | null;
    circumcycle(a: Point, b: Point, c: Point): Circumcycle;
    regularPolygon(center: Point, n: number, radius: number, phase?: number): Point[];
    regularPolygonMetrics(n: number, radius: number): RegularMetrics;
    regularForHolonomy(center: Point, n: number, rotation: number, phase?: number, stride?: number): HolonomyShape;
    maxHolonomyForPerimeter(n:number,perimeter:number):number;
    minPerimeterForHolonomy(n:number,rotation:number):number;
    maxHolonomyInDisk(n:number,radius:number):LoopOrder & {defect:number};
    minDiskForHolonomy(n:number,rotation:number):LoopOrder & {radius:number};
    proveDiskStride(n:number,radius:number,options?:{maxBits?:number}):StrideProof;
    holonomyEnvelope(n:number,perimeter:number,radius:number,verticalTravel?:number):HolonomyEnvelope;
    pathLength(points: readonly Point[], closed?: boolean): number;
    pathTransport(points: readonly Point[], heading?: number, closed?: boolean):
      { rotation: number; heading: number };
    signedArea(points: readonly Point[]): number;
    area(points: readonly Point[]): number;
    holonomy(points: readonly Point[]): Holonomy;
    holonomyLattice(p: number, q: number, network?: Network): HolonomyLattice;
    locatePoint(vertices: readonly Point[], point: Point, options?: LocationOptions): Location;
    containsPoint(vertices: readonly Point[], point: Point, options?: LocationOptions & {boundary?: boolean}): boolean;
    readonly product: Product;
    createView(origin: Point, heading?: number): View;

    prepareWalls(walls: Walls): PreparedWalls;
    projectLine(p: Point, a: Point, b: Point): LineProjection;
    signedDistanceToLine(p: Point, a: Point, b: Point): number;
    distanceToLine(p: Point, a: Point, b: Point): number;
    closestOnSegment(p: Point, a: Point, b: Point): ClosestPoint;
    distanceToSegment(p: Point, a: Point, b: Point): number;
    lineRelation(a: Point, b: Point, c: Point, d: Point): LineRelation;
    lineIntersection(a: Point, b: Point, c: Point, d: Point): LineHit | null;
    raySegment(origin: Point, angle: number, a: Point, b: Point, maxDistance?: number): RayHit | null;
    raycast(origin: Point, angle: number, walls: Walls, maxDistance?: number): (RayHit & WallIndex) | null;
    segmentIntersection(a: Point, b: Point, c: Point, d: Point, options?: {exact?: boolean}): SegmentHit | null;
    closestSegments(a: Point, b: Point, c: Point, d: Point): ClosestSegments;
    offsetBoundary(a: Point, b: Point, radius: number): OffsetBoundary;
    sweepCircle(start: Point, angle: number, distance: number, radius: number, walls: Walls,
                options?: MotionOptions): Sweep | null;
    resolveCircle(start: Point, radius: number, walls: Walls, options?: MotionOptions): Resolution;
    moveCircle(start: Point, angle: number, distance: number, radius: number, walls: Walls,
               options?: MotionOptions): Motion;
    tilingMetrics(p: number, q: number): TilingMetrics;
    createTiling(options?: TilingOptions): Tiling;

    criticalTurn(step: number): number;
    stepTurn(state: Pose, step: number, turn: number): Pose;
    classifyWalk(step: number, turn: number): WalkClass;
    walkDistance(step: number, turn: number, n: number): number;
    closedWalk(step: number, numerator: number, denominator: number): ClosedWalk;
    nearestWalkReturn(step: number, turn: number, maxSteps?: number): WalkReturn;
    proveWalk(step: number, turn: number, options?: {maxSteps?: number; maxBits?: number}): OrbitProof;
    inferCurvature(a: number, b: number, C: number, c: number): Estimate & Prediction & {flatChord: number};
    inferTwoScale(r: number, c1: number, c2: number, outerRadius?: number):
      Estimate & {angle: number; nearSaturation: boolean};
    inferFromHolonomy(a: number, b: number, C: number, defect: number): Estimate;
    measureTiltedHolonomy(o:Point3, a:Point3, b:Point3): TiltedMeasurement;
    measureTiltedProbe(o:Point3, a:Point3, b:Point3, angle:number): number;
    planFourthProbe(deflections:Readonly<ProbeAngles>): {angle:number;indefinite:boolean} | null;
    inferTiltedHolonomy(a:number, b:number, C:number, deflections:Readonly<ProbeAngles>): TiltedEstimate;
    inferAdaptiveHolonomy(a:number,b:number,C:number,deflections:Readonly<ProbeAngles>,fourth:number): TiltedEstimate;
    tiltedBounds(a:number, b:number, C:number, deflections:Readonly<ProbeAngles>,
      errors?:Readonly<ProbeAngles>, options?:{bits?:number;probe?:ExtraProbe}): {k:Interval; curvature:Interval; bits:number} | null;
    hingeSensitivity(a: number, b: number, C: number, noise?: HingeNoise): Sensitivity;
    curvatureBounds(a: number, b: number, C: number, c: number, errors?: HingeNoise): Bounds | null;
    twoScaleBounds(r: number, c1: number, c2: number, errors?: {c1?: number; c2?: number},
                   outerRadius?: number): Bounds | null;
    closureDistance(step: number, n: number, turn?: number): number;
    inferClosure(step: number, n: number, distance: number, turn?: number):
      Estimate & Prediction & {flatDistance: number};
    closureBounds(step: number, n: number, distance: number, errors?:
      {step?: number; turn?: number; distance?: number}, turn?: number): Bounds | null;
    inferThreeStep(step: number, d2: number, d3: number): ThreeStep;
    threeStepBounds(step: number, d2: number, d3: number,
                    errors?: {d2?: number; d3?: number}): Bounds | null;
    segmentClearance(a: Point, b: Point, c: Point, d: Point, options?: {tolerance?: number}): StaticClearance;
    curvaturePlan(options: PlanOptions): Plan;
  }
}
