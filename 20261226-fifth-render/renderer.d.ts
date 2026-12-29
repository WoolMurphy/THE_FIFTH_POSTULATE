/** Global script surface. Load renderer.js once before accessing FP.renderer. */
declare namespace FP.renderer {
  const version: string;
  type Id = string | number;
  type XY = [number, number];
  type Point = readonly [number, number] | {x: number; y: number};
  type Direction = readonly [number, number, number];
  type Color = string | readonly [number, number, number];
  type Quality = "low" | "medium" | "high";
  type Mode = "lit" | "wireframe" | "normal" | "depth" | "uv" | "shadow" | "scatter" | "poincare" | "klein" | "model";
  interface Camera {
    position?: Point; yaw?: number; pitch?: number;
    /** Absolute z of the eye. */ eyeHeight?: number;
    /** Vertical field of view, radians. */ fov?: number;
  }
  interface Pose extends Camera {
    position: XY; yaw: number; pitch: number; eyeHeight: number; fov: number;
  }
  type Kind = "concrete" | "stone" | "ceiling" | "steel" | "brass" | "enamel" |
    "door" | "lamp" | "plate" | "rib" | "painted" | "tile" | "matte" | "grille" |
    "terrazzo" | "scale" | "stacks" | "compass" | "survey" | "ranging";
  interface Material {
    base?: string; type?: Kind; color?: Color; roughness?: number; metalness?: number;
    emission?: number; scale?: number; plate?: number;
  }
  type MaterialRef = string | Material;
  interface Attributes {
    id?: Id; material?: MaterialRef; visible?: boolean; castShadow?: boolean;
    interactive?: boolean; solid?: boolean; data?: unknown;
    /** Instrument angle, radians. */ value?: number;
    /** Emission multiplier. */ gain?: number;
  }
  interface Wall extends Attributes {
    a: Point; b: Point; bottom?: number; top?: number; height?: number;
    uOffset?: number; vOffset?: number; uvWidth?: number; uvHeight?: number;
    annulus?: {inner?: number; outer: number; u?: number; v?: number};
  }
  type Line = Omit<Wall, "annulus">;
  interface LineProbe {
    relation: "crossing" | "limiting" | "ultraparallel" | "through" | "coincident";
    signedDistance: number | null; clearance: number; footDistance: number; footU: number;
    normalYaw: number; angle: number; parallelAngle: number;
  }
  interface Door extends Wall {
    mode?: "lift" | "slide" | "split"; open?: number;
  }
  interface Plane extends Attributes {
    z: number; vertices?: Point[]; anchor?: Point; yaw?: number;
  }
  interface Solid extends Attributes {
    position?: Point; vertices?: Point[]; bottom?: number; top?: number; z?: number;
    height?: number; yaw?: number; width?: number; depth?: number; caps?: boolean;
    topMaterial?: MaterialRef; bottomMaterial?: MaterialRef; anchor?: Point;
    sides?: false | (MaterialRef | false | null)[];
  }
  interface Cylinder extends Attributes {
    position: Point; radius: number; bottom?: number; top?: number; z?: number;
    height?: number; yaw?: number; caps?: boolean; uOffset?: number;
  }
  type ObjectInput = Wall | Solid | (Cylinder & {type: "cylinder"});
  interface Room {
    id?: Id; vertices: Point[]; floor?: number | false; ceiling?: number | false;
    floorMaterial?: MaterialRef; ceilingMaterial?: MaterialRef; wallMaterial?: MaterialRef;
    edges?: (false | string | Partial<Wall> | null)[]; walls?: false; anchor?: Point;
  }
  interface Light {
    id?: Id; position: Point; z?: number; color?: Color; intensity?: number;
    range?: number; radius?: number; shadow?: boolean; enabled?: boolean;
    flicker?: number; phase?: number; haze?: number; shadowYaw?: number;
    scatter?: number; spot?: {yaw?:number;pitch?:number;angle?:number;inner?:number} | null;
  }
  interface Lattice {
    id?: Id; p?: number; q?: number; yaw?: number; bottom?: number; top?: number;
    doorWidth?: number; doorHeight?: number; material?: MaterialRef; gain?: number;
    /** Repeating material frame for infinite horizontal surfaces. */ cellUV?: boolean;
    castShadow?: boolean; solid?: boolean; data?: unknown;
  }
  interface Scene {
    camera?: Camera; curvature?: number;
    floor?: false | string | number | Partial<Plane>;
    ceiling?: false | string | number | Partial<Plane>;
    floorMaterial?: MaterialRef; ceilingMaterial?: MaterialRef;
    walls?: Wall[]; segments?: Wall[]; lines?: Line[]; rooms?: Room[]; doors?: Door[];
    slabs?: Plane[]; planes?: Plane[]; cylinders?: Cylinder[];
    objects?: ObjectInput[]; mechanisms?: ObjectInput[]; interactables?: ObjectInput[];
    lights?: Light[]; materials?: Record<string, MaterialRef>; lattice?: Lattice;
    guides?: {a: Point; b: Point; color?: string; width?: number; dash?: boolean; dots?: boolean}[];
    metadata?: unknown;
  }
  interface Settings {
    quality?: Quality; mode?: Mode; modelMix?: number;
    curvature?: number | null; near?: number; far?: number;
    resolutionScale?: number; maxPixels?: number; detail?: 0 | 1;
    ambient?: number; occlusion?: number; contact?: number;
    maxLights?: number; shadows?: boolean; shadowLights?: number; shadowSize?: number; pcf?: boolean;
    flashlight?: boolean; torchPower?: number; torchAngle?: number; torchColor?: Color;
    fogColor?: Color; fogDensity?: number; haze?: boolean; volumeSamples?: number; anisotropy?: number;
    focus?: number; aperture?: number; blurLimit?: number;
    exposure?: number; grain?: number; vignette?: number; bloom?: number; aa?: number;
    reflection?: number; reflectionZ?: number | null; reflectionScale?: number;
    timing?: boolean; unbounded?: boolean; cacheDoors?: boolean;
  }
  interface Options extends Settings {
    scene?: Scene; camera?: Camera; preserveDrawingBuffer?: boolean;
  }
  interface FrameOptions {time?: number; options?: Omit<Settings,"curvature">}
  interface Stats {
    frames: number; width?: number; height?: number; mode?: Mode; faces?: number;
    visibleCandidates?: number; proxyCoverage?: number; rectangleCoverage?: number;
    shadowUpdates?: number; surfaceUpdates?: number; rasterized?: boolean; activeLights?: number; volumeLights?: number; mirrorCandidates?: number;
    primaryCoverage?: number; mirrorCoverage?: number; shadowCoverage?: number;
    shadowRebuilds?: number; shadowCacheBytes?: number;
    cpuMs?: number; gpuMs?: number | null; timerSupported?: boolean;
    curvature?: number; latticeSafeHorizontal?: number; lost?: boolean;
  }
  interface Hit {
    id: Id; distance: number; z: number; position: XY;
    /** False if the global disc coordinate rounded to the ideal boundary. */
    positionInDisc: boolean;
    normal: [number, number, number]; u: number | null; v: number | null;
    kind: "wall" | "triangle" | "plane" | "cylinder" | "lattice" | "line";
    material: Readonly<Material>; interactive: boolean; data?: unknown;
    transitions?: number;
  }
  interface TraceOptions {
    near?: number; far?: number;
    filter?: (face: {id: Id; kind: number; solid: boolean; interactive: boolean}) => boolean;
  }
  interface Visibility {
    width: number; height: number; ids: Uint16Array; keys: (Id|null)[];
    depth: Float32Array; along: Float32Array;
  }
  interface Projection {x: number; y: number; distance: number; inside: boolean}
  interface SurveyOptions {
    mix?: number; center?: Point; rings?: number; pad?: number; labels?: boolean;
    width?: number; height?: number;
  }
  type Context2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  type Canvas = HTMLCanvasElement | OffscreenCanvas;
  interface Prepared {
    readonly curvature: number; readonly faceCount: number;
    castRay(camera: Camera, direction: Direction, options?: TraceOptions): Hit | null;
    drawModel(ctx: Context2D, camera: Camera, options?: SurveyOptions): void;
  }
  class Renderer {
    constructor(canvas: Canvas, options?: Options);
    readonly canvas: Canvas; readonly options: Readonly<Settings>; readonly camera: Pose;
    readonly stats: Stats; readonly lost: boolean;
    resize(width: number, height: number, pixelRatio?: number): this;
    setScene(scene: Scene): this;
    setOptions(options: Settings): this;
    setDoor(id: Id, open: number): this;
    setLight(id: Id, patch: Partial<Light>): this;
    setObject(id: Id, patch: Partial<ObjectInput> | Partial<Cylinder> | Partial<Plane>): this;
    setValue(id: Id, value: number): this;
    highlight(id?: Id | null): this;
    render(camera?: Camera, params?: FrameOptions | number): Stats;
    render(params: FrameOptions & {camera?: Camera; scene?: Scene}): Stats;
    pick(x?: number, y?: number, camera?: Camera): Hit | null;
    castRay(camera: Camera, direction: Direction, opts?: TraceOptions): Hit | null;
    project(p: Point, z: number, camera?: Camera): Projection | null;
    drawModel(ctx: Context2D, options?: SurveyOptions & {camera?: Camera}): void;
    readVisibility(options?: {reflection?: boolean}): Visibility;
    getStats(): Stats;
    dispose(): void;
  }
  function create(canvas: Canvas, options?: Options): Renderer;
  function create(options: Options & {canvas: Canvas}): Renderer;
  function prepare(scene: Scene, curvature?: number): Prepared;
  function createTestScene(options?: {curvature?: number}): Scene & {camera: Pose};
  interface Parts {
    curvature: number; walls: Wall[]; cylinders: Cylinder[];
    objects: ObjectInput[]; slabs: Plane[]; lights: Light[]; doors: Door[];
  }
  interface Placement {
    id: Id; position: Point; curvature?: number; yaw?: number; solid?: boolean; castShadow?: boolean;
    interactive?: boolean; data?: unknown; value?: number;
  }
  namespace assets {
    function panel(input: Placement & {
      z?: number; width?: number; height?: number; depth?: number; rim?: number;
      material?: MaterialRef; housing?: MaterialRef; trim?: MaterialRef; screws?: boolean;
    }): Parts;
    function azimuthRing(input: Placement & {
      z?: number; radius?: number; width?: number; material?: MaterialRef;
      edge?: MaterialRef | false; ceiling?: number | null;
    }): Parts;
    function compass(input: Placement & {bottom?: number;height?: number;radius?: number}): Parts;
    function pendant(input: Placement & {
      z?: number; ceiling?: number; radius?: number; material?: MaterialRef;
      light?: false | Omit<Partial<Light>,"id"|"position"|"z">;
    }): Parts;
    function railing(input: Omit<Placement,"position"|"yaw"|"value"> & {
      a: Point; b: Point; bottom?: number; height?: number; spacing?: number;
      radius?: number; material?: MaterialRef; rail?: MaterialRef;
    }): Parts;
    function combine(...parts: Parts[]): Parts;
  }
  const materials: Readonly<Record<string,Readonly<Material>>>;
  const presets: Readonly<Record<Quality,Readonly<Settings>>>;
  const modes: readonly Mode[];
  namespace math {
    function distance(a: Point,b: Point,curvature?: number): number;
    function relative(center: Point,p: Point): XY;
    function fromLocal(center: Point,p: Point): XY;
    function klein(p: Point): XY;
    function along(p: Point,yaw: number,distance: number,curvature?: number): XY;
    function lerp(a: Point,b: Point,t: number): XY;
    function bearing(a: Point,b: Point): number;
    function transportYaw(a: Point,b: Point,yaw: number): number;
    function ray(camera: Camera,i: number,j: number,width: number,height: number): Direction;
    function rayPoint(camera: Camera,dir: Direction,distance: number,curvature?: number): {position: XY;positionInDisc: boolean;z: number};
    function moveCamera(camera: Camera,forward: number,right: number,curvature?: number): Pose;
    function project(camera: Camera,p: Point,z: number,width: number,height: number,curvature?: number): Projection|null;
    function lineProbe(observer: Point,yaw: number,line: Line,curvature?: number): LineProbe;
    function hitWall(camera: Camera,dir: Direction,wall: Wall,curvature?: number):
      {distance: number; u: number; z: number; normal: Direction}|null;
    function lightFalloff(horizontal: number,dz: number,curvature?: number,radius?: number): number;
  }
  namespace builders {
    interface TileOptions {p?: number;q?: number;center?: Point;yaw?: number;curvature?: number}
    interface Tile {center: XY;vertices: XY[];inradius: number;circumradius: number;side: number;angle: number}
    function regularCell(opts?: TileOptions): Tile;
    function tessellate(opts?: TileOptions & {layers?: number;maxCells?: number;radius?: number}): {
      cells: {id: number;center: XY;vertices: XY[];layer: number;edgeIds: number[];neighbors: (number|null)[]}[];
      edges: {id: number;a: XY;b: XY;cells: number[]}[];truncated: boolean;
      side: number;inradius: number;circumradius: number;
    };
    function opening(opts: Wall & {width?: number;offset?: number;curvature?: number}): {walls: Wall[];door: Door};
    function footprint(obj: Solid,curvature?: number): XY[];
    function reflect(a: Point,b: Point,p: Point): XY;
    function cellSpecification(def?: Lattice,curvature?: number): {
      p: number;q: number;side: number;inradius: number;minGap: number;
      maxCrossings: number;safeHorizontalDistance: number;
    };
    function foldCamera(camera: Camera,def?: Lattice,curvature?: number): Pose & {transitions: number};
    interface ArchiveChart {
      readonly matrix: readonly bigint[];
      readonly steps: number;
      readonly atEntry: boolean;
      readonly centerDistance: number;
      readonly returnGate: {index: number; position: XY} | null;
      reset(): void;
      rebase(camera: Camera): Pose & {transitions: number};
      map(position: Point): XY;
      heading(position: Point, yaw?: number): number;
    }
    /** Exact chart address for p=q=6 and yaw=π/2. */
    function archiveChart(curvature?: number): ArchiveChart;
  }
}
