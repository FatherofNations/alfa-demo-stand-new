import * as T from "three";

export type Award = "cup" | "compass";
const V = T.Vector3;
const point = (x: number, y: number, z = 0) => new V(x - 465, 465 - y, z);
// The stem in the 930px reference is left of the image centre. Use its
// axis as the pivot of the entire trophy, including the ball in the bowl.
export const cupAxis = 451;
const cupPoint = (x: number, y: number, z = 0) => new V(x - cupAxis, 465 - y, z);
export const cupOrb = { center: cupPoint(cupAxis, 294), radius: 136, finalRadius: 310 };
export const compassCenter = point(444, 489);
const normal = new V(0.38, 0.37, 0.847).normalize();
const horizontal = new V(-0.35, 0.907, -0.24).cross(normal).normalize();
export const tilt = new T.Quaternion().setFromRotationMatrix(
  new T.Matrix4().makeBasis(horizontal, new V().crossVectors(normal, horizontal), normal),
);
export const tau = 2 * Math.PI;
const rand = (i: number) => T.MathUtils.euclideanModulo(Math.sin(i * 37.31 + 45.223) * 45637.671, 1);
type Profile = number[][];
const dialCut = [
  [438, 243],
  [536, 237],
  [586, 250],
  [646, 288],
  [688, 353],
  [674, 416],
  [729, 448],
  [695, 514],
  [654, 543],
  [636, 501],
  [611, 504],
  [593, 464],
  [554, 492],
  [518, 491],
  [480, 535],
  [403, 555],
  [419, 488],
  [390, 446],
  [412, 421],
  [383, 378],
  [435, 348],
  [405, 293],
];
function inside(p: T.Vector3, polygon: Profile) {
  const x = p.x + 465,
    y = 465 - p.y;
  let result = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [a, b] = polygon[i],
      [c, d] = polygon[j];
    if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) result = !result;
  }
  return result;
}

// Curves are measured in the 930-unit orthographic front view. Real depth,
// shared vertices and independent interior walls keep the silhouette on turns.
function profile(rows: Profile) {
  const curve = new T.CatmullRomCurve3(rows.map(([r, y, w = 0]) => new V(r, y, w)));
  return (t: number) => curve.getPointAt(t);
}
type Grid = (
  cols: number,
  rows: number,
  vertex: (u: number, v: number) => [T.Vector3, T.Vector3],
  opening?: (p: T.Vector3) => boolean,
) => void;
// cup() builds the bowl, its frozen top, then the two handles in this order.
export const firstHandle = 2;
const handles = [false, true].map((right) => {
  return new T.CatmullRomCurve3(
    [
      [238, 205],
      [196, 189],
      [186, 151],
      [211, 141],
      [205, 118],
      [171, 98],
      [129, 117],
      [103, 158],
      [101, 213],
      [129, 282],
      [180, 335],
      [230, 373],
      [250, 412],
      [242, 434],
      [221, 430],
      [235, 418],
    ].map(([x, y], i) =>
      cupPoint(
        right ? 2 * cupAxis - x : x,
        y + (right ? 5 * Math.sin(i * 0.22) : 0),
        18 * Math.cos(i * 0.64),
      ),
    ),
  );
});
function cup(grid: Grid) {
  const shape = profile([
    [238, 116],
    [243, 127],
    [238, 165],
    [231, 226],
    [221, 298],
    [201, 366],
    [173, 423],
    [121, 478],
    [75, 512],
    [43, 520],
    [72, 525],
    [62, 537],
    [56, 541],
    [70, 551],
    [52, 566],
    [41, 593],
    [45, 625],
    [56, 648],
    [86, 669],
    [91, 698],
    [76, 724],
    [57, 743],
    [63, 778],
    [91, 811],
    [137, 832],
    [158, 857],
    [156, 879],
    [132, 885],
    [0, 887],
  ]);
  grid(162, 132, (u, v) => {
    const { x: r, y } = shape(v);
    const a = u * tau;
    const ribs = 1 - Math.abs(Math.cos(a * 9));
    const wave = Math.sin(a * 7 + y * 0.047) * 1.3 + Math.sin(a * 21 - y * 0.08) * 0.86;
    const radius = r + wave - ribs * (y < 510 ? 7 : 3.5);
    const lip = Math.max(0, 1 - (y - 116) / 79);
    const pos = (d: number) =>
      cupPoint(
        cupAxis + Math.sin(a) * (radius - d),
        y - (Math.cos(a) * 22 - 19 * (1 - Math.abs(Math.cos(a)))) * lip + wave,
        Math.cos(a) * (radius - d),
      );
    return [pos(0), pos(Math.min(r * 0.75, 14 + 4 * Math.sin(a * 12 + y * 0.12)))];
  });
  // An inset, frozen surface closes the bowl above the sphere. Its shards
  // take part in the same hit selection when the player tilts the trophy.
  grid(96, 20, (u, v) => {
    const a = u * tau;
    const r = v * (234 - 7 * (1 - Math.abs(Math.cos(a * 9))));
    const y = 134 + 18 * v * v + 1.6 * v * Math.sin(6 * a + v * 13);
    const top = cupPoint(cupAxis + r * Math.sin(a), y, r * Math.cos(a));
    return [top, top.clone().setY(top.y - 11)];
  });
  for (const right of [false, true]) {
    const path = handles[Number(right)];
    const segments = 92,
      frames = path.computeFrenetFrames(segments, false);
    grid(24, segments, (u, v) => {
      const i = Math.round(v * segments),
        a = u * tau;
      const axis = frames.normals[i]
        .clone()
        .multiplyScalar(Math.cos(a))
        .addScaledVector(frames.binormals[i], Math.sin(a));
      const r =
        16 +
        12 * Math.sin(v * Math.PI) ** 2 +
        5 * Math.sin(Math.PI * Math.min(1, v * 2)) +
        Math.sin(7 * a + v * 22) * 2.1;
      const c = path.getPointAt(v);
      return [c.clone().addScaledVector(axis, r), c.addScaledVector(axis, r * 0.48)];
    });
  }
}
function compass(grid: Grid) {
  const curve = profile([
    [0, 161],
    [118, 157],
    [215, 150],
    [266, 138],
    [294, 116],
    [311, 72],
    [317, 0],
    [314, -48],
    [297, -94],
    [271, -125],
    [188, -134],
    [0, -137],
  ]);
  grid(
    192,
    111,
    (u, v) => {
      const { x: r, y: z } = curve(v),
        a = u * tau;
      const wave =
        2.2 * Math.sin(13 * a + v * 38) + 1.4 * Math.cos(27 * a - v * 96) + Math.sin(39 * a - v * 263);
      function at(inset: number) {
        const radius = (r + (wave * r) / 317) * (1 - inset * 0.055);
        return new V(Math.cos(a) * radius, Math.sin(a) * radius, (z + wave * 1.35) * (1 - inset * 0.11))
          .applyQuaternion(tilt)
          .add(compassCenter);
      }
      return [at(0), at(1)];
    },
    (p) => p.clone().sub(compassCenter).dot(normal) > 89 && inside(p, dialCut),
  );
  // A thin frozen crest around the metal crown.
  grid(
    94,
    16,
    (u, v) => {
      const a = u * tau,
        b = v * tau;
      function loop(t: number) {
        const r = 79 + Math.cos(b) * t;
        return new V(Math.cos(a) * r, 411 + Math.sin(a) * r, Math.sin(b) * t)
          .applyQuaternion(tilt)
          .add(compassCenter);
      }
      return [loop(14 + 2.7 * Math.sin(a * 19 + b * 7)), loop(10)];
    },
    (p) => p.y < 327 + Math.sin(0.19 * p.x) * 12 || p.x > -87 + Math.sin(0.18 * p.y) * 8,
  );
}
export type Cell = {
  part: number;
  center: T.Vector3;
  area: T.Vector3;
  opening: boolean;
  gone: boolean;
  weight: number;
  id: number;
};

export type Contact = { point: T.Vector3; cell: Cell };

// Local surface area per blow in model units. A new strike has only one
// epicentre, even where the handle and the bowl overlap in screen space.
export const cupStrikes = [
  { area: 2700, radius: 42, handleRadius: 37 },
  { area: 5000, radius: 61, handleRadius: 43 },
  { area: 8000, radius: 83, handleRadius: 51 },
  { area: 10400, radius: 104, handleRadius: 60 },
  { area: 12400, radius: 128, handleRadius: 70 },
  { area: 14800, radius: 151, handleRadius: 78 },
];
export const compassFractions = [0.042, 0.1, 0.195, 0.34];
// Each local stage precedes one final strike that frees the whole core.
export const awardHits = (kind: Award) => 1 + (kind === "cup" ? cupStrikes.length : compassFractions.length);

export function cupChips(available: Cell[], contact: Contact, hit: number) {
  const stage = cupStrikes[hit - 1];
  if (!stage) return available;
  const { point, cell } = contact;
  const handle = cell.part >= firstHandle;
  const reach = handle ? stage.handleRadius : stage.radius;
  const rank = (c: Cell) =>
    c === cell ? -1 : c.center.distanceToSquared(point) * (0.82 + 0.36 * rand(c.id));
  const local = available.filter(
    (c) => c.part === cell.part && (c === cell || c.center.distanceToSquared(point) <= reach ** 2),
  );
  local.sort((a, b) => rank(a) - rank(b));
  let budget = stage.area;
  const batch: Cell[] = [];
  for (const c of local) {
    batch.push(c);
    budget -= c.area.length();
    if (budget <= 0) break;
  }
  return batch;
}

// Follow the actual handle to its closest joint before crossing the bowl.
// The resulting polyline is projected in the pose at the instant of contact.
export function splitPath({ point, cell }: Contact, rotation: T.Quaternion) {
  const route = [point.clone()];
  const view = new V(0, 0, 1).applyQuaternion(rotation.clone().invert());
  const curve = handles[cell.part - firstHandle];
  if (curve) {
    const samples = curve.getSpacedPoints(72);
    let at = 0;
    for (let i = 1; i < samples.length; i++) {
      if (samples[i].distanceToSquared(point) < samples[at].distanceToSquared(point)) at = i;
    }
    // The lower joint is above the decorative curl, not at the endpoint.
    const joint = at <= 30 ? 0 : 61;
    for (let i = at; i !== joint; i += Math.sign(joint - at)) route.push(samples[i]);
    route.push(samples[joint]);
    if (joint) route.push(new V(Math.sign(point.x) * 191, 84, 20));
  } else if (point.y < -50) {
    // At the foot a straight line to the orb would run outside the stem.
    // Bend inwards through the neck, turning towards the visible meridian.
    const radial = point.clone().setY(0).normalize();
    const towards = view.clone().setY(0).normalize();
    for (const [r, y] of [
      [109, -375],
      [62, -340],
      [40, -301],
      [63, -245],
      [62, -207],
      [34, -155],
      [30, -112],
      [42, -75],
      [35, -50],
      [87, -15],
      [147, 45],
      [178, 105],
    ]) {
      if (y <= point.y + 7) continue;
      const front = T.MathUtils.smoothstep(y, point.y - 85, 100);
      route.push(radial.clone().lerp(towards, front).multiplyScalar(r).setY(y));
    }
  }
  route.push(view.multiplyScalar(200).add(cupOrb.center));
  return route.map((p) => p.applyQuaternion(rotation));
}

// The GPU turns the mesh in the vertex shader. Transform the ray into the
// same local space and test only triangles in the intersected cell bounds.
// Interior walls are pickable only after their neighbour has broken away.
export function makeCupPicker(
  ice: ReturnType<typeof createIce>,
  recession?: (p: T.Vector3, layer: number) => number,
) {
  const { position, cell, inset } = ice.geometry.attributes;
  const groups = ice.cells.map((c) => ({ sphere: new T.Sphere(c.center, 0), faces: [] as number[] }));
  const a = new V(),
    b = new V(),
    c = new V();
  for (let i = 0; i < position.count; i += 3) {
    const { faces, sphere } = groups[cell.getX(i)];
    faces.push(i);
    for (let j = i; j < i + 3; j++) {
      sphere.radius = Math.max(sphere.radius, a.fromBufferAttribute(position, j).distanceTo(sphere.center));
    }
  }
  const orb = new T.Sphere(cupOrb.center, cupOrb.radius);
  const ray = new T.Ray();
  const point = new V();
  const delta = new V(),
    weights = new V();
  function read(out: T.Vector3, i: number, layer: number) {
    out.fromBufferAttribute(position, i);
    if (recession && inset) out.addScaledVector(delta.fromBufferAttribute(inset, i), recession(out, layer));
  }
  return (rotation: T.Quaternion, x: number, y: number): Contact | null => {
    const inverse = rotation.clone().invert();
    ray.origin.set(x, y, 1000).applyQuaternion(inverse);
    ray.direction.set(0, 0, -1).applyQuaternion(inverse);
    const overBall = ray.intersectSphere(orb, point);
    let nearest = overBall ? point.distanceToSquared(ray.origin) : Infinity;
    let hole = nearest;
    let surface: Contact | null = null;
    let previous: Contact | null = null;
    for (const piece of ice.cells) {
      const { sphere, faces } = groups[piece.id];
      if ((piece.gone && !overBall) || !ray.intersectsSphere(sphere)) continue;
      const layer = Number(piece.part >= firstHandle);
      for (const i of faces) {
        const side = cell.getY(i);
        if (piece.gone ? side !== -1 : side >= 0 && !ice.cells[side].gone) continue;
        read(a, i, layer);
        read(b, i + 1, layer);
        read(c, i + 2, layer);
        if (!ray.intersectTriangle(a, b, c, false, point)) continue;
        const distance = point.distanceToSquared(ray.origin);
        if (!piece.gone && distance < nearest) {
          nearest = distance;
          // Intersect the shrunken wall, then map the contact back to the
          // original skin. Repeated strokes stay anchored as a handle narrows.
          const rest = point.clone();
          if (recession && inset && T.Triangle.getBarycoord(point, a, b, c, weights)) {
            rest.fromBufferAttribute(position, i).multiplyScalar(weights.x);
            rest.addScaledVector(delta.fromBufferAttribute(position, i + 1), weights.y);
            rest.addScaledVector(delta.fromBufferAttribute(position, i + 2), weights.z);
          }
          surface = { point: rest, cell: piece };
        } else if (piece.gone && distance < hole) {
          hole = distance;
          previous = { point: point.clone(), cell: piece };
        }
      }
    }
    // A repeat tap on the visible portrait expands the existing rim. It
    // must never hit the hidden rear wall or a distant patch of the bowl.
    return surface ?? previous;
  };
}

// Only the compass starts with loose pieces around the open dial.
function compassFragments(cells: Cell[], data: number[]) {
  const pieces: Profile[] = [
    [
      [646, 280],
      [660, 246],
      [674, 228],
      [696, 225],
      [691, 249],
      [672, 266],
    ],
    [
      [640, 201],
      [666, 197],
      [659, 214],
    ],
    [
      [734, 314],
      [750, 294],
      [760, 291],
      [771, 302],
    ],
    [
      [709, 263],
      [721, 252],
      [716, 266],
    ],
    [
      [737, 211],
      [750, 198],
      [759, 206],
    ],
  ];
  function fragment(path: Profile, z: number, depth: number, wall: number) {
    const ring = path.map(([x, y], i) => point(x, y, z + depth * (rand(i * 7 + z) - 0.5)));
    const center = ring.reduce((a, b) => a.add(b), new V()).divideScalar(ring.length);
    const c = { part: -1, center, area: new V(), id: cells.length, opening: false, gone: false, weight: 1 };
    cells.push(c);
    const high = center.clone().add(new V(-depth * 0.42, depth * 0.21, depth));
    const low = center.clone().add(new V(depth * 0.27, 0, -depth * 0.64));
    ring.forEach((v, i) => {
      const next = ring[(i + 1) % ring.length];
      for (const p of [v, next, high, next, v, low]) data.push(p.x, p.y, p.z, c.id, wall);
    });
  }
  pieces.forEach((path, i) => fragment(path, 108 + 23 * i, i === 0 ? 28 : i === 1 ? 17 : 6, -4));
  for (let i = 0; i < 42; i++) {
    const size = 1 + rand(8 + i) ** 3 * 4.8;
    const x = 705 + 174 * (rand(i * 17) - 0.5);
    const y = 176 + rand(i * 37) * 176;
    fragment(
      [
        [x - size, y],
        [x, y - size * 0.67],
        [x + 0.92 * size, y],
        [x + 0.34 * size, y + size],
      ],
      rand(i + 885) * 205,
      size,
      -5,
    );
  }
}

export type Waterway = { layer: number; points: { outer: T.Vector3; inset: T.Vector3 }[] };

// Trace the actual flutes of the bowl and the front of the curved handles.
// The two sides of each handle drain away from its crown in opposite directions.
function waterways(part: number, cols: number, rows: number, make: Parameters<Grid>[2]): Waterway[] {
  const layer = Number(part >= firstHandle);
  const paths: Waterway[] = [];
  const at = (u: number, v: number) => {
    const [outer, inner] = make(u, v);
    return { outer, inset: inner.sub(outer) };
  };
  if (part === 0) {
    for (let lane = -14; lane <= 14; lane++) {
      const points = [];
      for (let j = 0; j < rows; j++) {
        const v = j / rows;
        // A little lateral drift along the fluting. Stay on the near half.
        const u = lane / 65 + 0.0025 * Math.sin(32 * v + lane) + 0.0015 * Math.sin(71 * v - lane);
        const p = at(u, v);
        if (p.outer.y < -414) break;
        points.push(p);
      }
      paths.push({ layer, points });
    }
  } else if (layer) {
    // Estimate the front meridian from two perpendicular radii. Following
    // the largest z sample would jump between bumps on the handle.
    const facing = Array.from({ length: rows + 1 }, (_, j) => {
      const z = (u: number) => -at(u, j / rows).inset.normalize().z;
      return Math.atan2(z(0.25), z(0)) / tau;
    });
    function descend(points: Waterway["points"]) {
      // Bridge the small ridges inside the scroll. Once past the lip,
      // a bead falls off instead of travelling back up around the curl.
      const route = [points[0]];
      for (let i = 1; i < points.length; i++) {
        if (points[i].outer.y < route[route.length - 1].outer.y) route.push(points[i]);
      }
      paths.push({ layer, points: route });
    }
    for (const shift of [-2, 0, 2]) {
      const points = facing.map((u, j) => at(u + shift / cols, j / rows));
      const crown = points.reduce((top, p, j) => (p.outer.y > points[top].outer.y ? j : top), 0);
      descend(points.slice(0, crown + 1).reverse());
      descend(points.slice(crown));
    }
  }
  return paths;
}

export function createIce(kind: Award, melting = false) {
  const cells: Cell[] = [];
  const data: number[] = [];
  const paths: Waterway[] = [];
  const thin = kind === "cup" && melting;
  let section = 0;
  const grid: Grid = (cols, rows, make, cut) => {
    const part = section++;
    const insets = thin ? new Map<T.Vector3, T.Vector3>() : null;
    if (thin) paths.push(...waterways(part, cols, rows, make));
    const points: Array<[T.Vector3, T.Vector3]> = [];
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i < cols; i++) {
        const u = (i + 0.58 * (rand(i + j * 43) - 0.5)) / cols;
        const v = (j + (j === 0 || j === rows ? 0 : 0.58 * (rand(i * 59 + j) - 0.5))) / rows;
        const pair = make(u, v);
        // Stagger the fractured wall underneath the skin so the facets
        // catch highlights at different depths and avoid parallel cut edges.
        if (insets) insets.set(pair[0], pair[1].clone().sub(pair[0]));
        else
          pair[1].add(
            new V(rand(i + j * 73) - 0.5, rand(i * 7 + j) - 0.5, rand(i * 43 + j * 7) - 0.5).multiplyScalar(
              8,
            ),
          );
        points.push(pair);
      }
    const buckets = new Map<number, Cell>();
    // Jittered Voronoi in object space. Faces on either side of the
    // reference fracture share an edge but can launch at different times.
    const seeds = new Map<number, T.Vector3>();
    function cellFor(p: T.Vector3) {
      const spacing = kind === "cup" ? 30 : 36;
      const exposed = cut?.(p) ?? false;
      const x = Math.floor(p.x / spacing),
        y = Math.floor(p.y / spacing),
        z = Math.floor(p.z / spacing);
      let best = Infinity,
        key = 0;
      for (let i = x - 1; i <= x + 1; i++)
        for (let j = y - 1; j <= y + 1; j++)
          for (let k = z - 1; k <= z + 1; k++) {
            const id = (i + 26) * 3600 + (j + 26) * 60 + k + 26;
            let site = seeds.get(id);
            if (!site) {
              site = new V(i + rand(id), j + rand(id + 57), k + rand(id + 747)).multiplyScalar(spacing);
              seeds.set(id, site);
            }
            const distance = p.distanceToSquared(site);
            if (distance < best) {
              key = id;
              best = distance;
            }
          }
      if (exposed) key = -key;
      let cell = buckets.get(key);
      if (!cell) {
        cell = {
          part,
          center: new V(),
          area: new V(),
          opening: exposed,
          gone: false,
          weight: 0,
          id: cells.length,
        };
        cells.push(cell);
        buckets.set(key, cell);
      }
      cell.center.add(p);
      cell.weight++;
      return cell.id;
    }
    const edges = new Map<number, number>();
    function tri(id: number, neighbor: number, a: T.Vector3, b: T.Vector3, c: T.Vector3) {
      // The unbroken wet shell only needs its two skins and the closed rim.
      if (thin && neighbor >= 0) return;
      for (const p of [a, b, c]) {
        data.push(p.x, p.y, p.z, id, neighbor);
        if (insets) {
          const d = insets.get(p);
          data.push(d?.x ?? 0, d?.y ?? 0, d?.z ?? 0);
        }
      }
    }
    function wall(i: number, j: number, id: number, other: number) {
      const [a, b] = points[i],
        [c, d] = points[j];
      tri(id, other, a, b, c);
      tri(id, other, c, b, d);
    }
    function edge(i: number, j: number, id: number) {
      const key = i * points.length + j,
        back = j * points.length + i;
      const other = edges.get(back);
      if (other === undefined) edges.set(key, id);
      else {
        edges.delete(back);
        if (other !== id) {
          wall(i, j, id, other);
          wall(j, i, other, id);
        }
      }
    }
    const ab = new V(),
      ac = new V();
    function face(i: number, j: number, k: number) {
      const a = points[i][0],
        b = points[j][0],
        c = points[k][0];
      const id = cellFor(
        a
          .clone()
          .add(b)
          .add(c)
          .multiplyScalar(1 / 3),
      );
      // Integrate the surface area once for the local fracture budget.
      if (kind === "cup") cells[id].area.addScaledVector(ab.subVectors(b, a).cross(ac.subVectors(c, a)), 0.5);
      tri(id, -1, a, b, c);
      tri(id, -2, points[i][1], points[k][1], points[j][1]);
      edge(i, j, id);
      edge(j, k, id);
      edge(k, i, id);
    }
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const a = j * cols + i,
          b = j * cols + ((i + 1) % cols),
          c = a + cols,
          d = b + cols;
        if (rand(a) < 0.5) {
          face(a, b, d);
          face(a, d, c);
        } else {
          face(a, b, c);
          face(b, d, c);
        }
      }
    for (const [key, id] of edges) wall(Math.floor(key / points.length), key % points.length, id, -3);
  };
  (kind === "cup" ? cup : compass)(grid);
  const shellCells = cells.slice();
  if (kind === "compass") compassFragments(cells, data);
  const suspended = cells.slice(shellCells.length);
  const vertices = new T.InterleavedBuffer(new Float32Array(data), thin ? 8 : 5);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.InterleavedBufferAttribute(vertices, 3, 0));
  geometry.setAttribute("cell", new T.InterleavedBufferAttribute(vertices, 2, 3));
  if (thin) geometry.setAttribute("inset", new T.InterleavedBufferAttribute(vertices, 3, 5));
  // One row per piece stores center / time, quaternion and impulse. Only
  // the launch table changes on impact, never the geometry during flight.
  const table = new Float32Array(12 * cells.length);
  const launches = new T.DataTexture(table, 3, cells.length, T.RGBAFormat, T.FloatType);
  cells.forEach(({ center, id, weight }) => center.divideScalar(weight).toArray(table, id * 12));
  function reset() {
    for (const c of cells) {
      c.gone = false;
      table[12 * c.id + 3] = -1;
    }
    launches.needsUpdate = true;
  }
  reset();
  // The compass has a separate dial and keeps its nearest-cell interaction.
  function impactPoint(available: Cell[], rotation: T.Quaternion, x: number, y: number) {
    const projected = new V();
    let nearest = available[0];
    let score = Infinity;
    for (const cell of available) {
      projected.copy(cell.center).applyQuaternion(rotation);
      const cost = (projected.x - x) ** 2 + (projected.y - y) ** 2 - 20 * projected.z;
      if (cost < score) {
        score = cost;
        nearest = cell;
      }
    }
    return nearest.center;
  }
  function detach(batch: Cell[], q: T.Quaternion, now: number, origin: T.Vector3, instant: boolean) {
    for (const c of batch) {
      c.gone = true;
      const index = 12 * c.id;
      const delta = c.center.clone().sub(origin);
      const spread = delta.length();
      const v = delta
        .normalize()
        .multiplyScalar(460 + rand(index) * 530)
        .addScaledVector(c.center, 0.83)
        .applyQuaternion(q);
      v.x += 570 * (rand(index + 2) - 0.5);
      v.y += 75 + 530 * rand(index + 3);
      v.z += 60 + rand(index + 9) * 280;
      table[index + 3] = instant ? 0 : now + 0.00017 * spread + 0.056 * rand(index + 8);
      q.toArray(table, index + 4);
      v.toArray(table, index + 8);
      table[index + 11] = rand(index + 5);
    }
    launches.needsUpdate = true;
  }
  return { cells: shellCells, suspended, geometry, launches, paths, reset, impactPoint, detach };
}
