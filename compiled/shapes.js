// Simple placeable shapes. A shape is (kind, position, size, rotation); the
// point cloud GJK sees is derived from it. Presets use the same description,
// so picking a preset just fills in the shape controls.
// Unit templates centered on the origin, spanning roughly [-0.5, 0.5].
const PHI = (1 + Math.sqrt(5)) / 2;
const ico = [
    [0, 1, PHI], [0, 1, -PHI], [0, -1, PHI], [0, -1, -PHI],
    [1, PHI, 0], [1, -PHI, 0], [-1, PHI, 0], [-1, -PHI, 0],
    [PHI, 0, 1], [PHI, 0, -1], [-PHI, 0, 1], [-PHI, 0, -1],
].map((p) => {
    const n = Math.hypot(p[0], p[1], p[2]);
    return p.map((c) => (c / n) * 0.5);
});
const HEX_RAD = Math.sqrt(3) / 2;
const TEMPLATES = {
    cube: [-0.5, 0.5].flatMap((x) => [-0.5, 0.5].flatMap((y) => [-0.5, 0.5].map((z) => [x, y, z]))),
    tetrahedron: [[0.5, 0.5, 0.5], [0.5, -0.5, -0.5], [-0.5, 0.5, -0.5], [-0.5, -0.5, 0.5]],
    octahedron: [[0.5, 0, 0], [-0.5, 0, 0], [0, 0.5, 0], [0, -0.5, 0], [0, 0, 0.5], [0, 0, -0.5]],
    pyramid: [[-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, -0.5, 0.5], [-0.5, -0.5, 0.5], [0, 0.5, 0]],
    prism: [-0.5, 0.5].flatMap((y) => [[-0.5, y, -0.4], [0.5, y, -0.4], [0, y, 0.4]]),
    sphere: ico,
};
const TEMPLATES_2D = {
    square: [[-1, -1], [1, -1], [1, 1], [-1, 1]],
    triangle: [[-1, -0.5], [1, -0.5], [0, 1]],
    hexagon: [[1, 0], [0.5, HEX_RAD], [-0.5, HEX_RAD], [-1, 0], [-0.5, -HEX_RAD], [0.5, -HEX_RAD]]
}
export const KINDS = Object.keys(TEMPLATES);
export const KINDS_2D = Object.keys(TEMPLATES_2D);
export function shapePoints(spec) {
    return spec.pos.length === 3 ? shapePoints3D(spec) : shapePoints2D(spec);
}
export function shapePoints3D(spec) {
    const tpl = TEMPLATES[spec.kind];
    if (!tpl)
        throw new Error(`unknown shape: ${spec.kind}`);
    const t = (spec.rotation * Math.PI) / 180;
    const c = Math.cos(t);
    const s = Math.sin(t);
    return tpl.map((p) => {
        let q = p.map((x) => x * spec.size);
        if (spec.rotation !== 0)
            q = [q[0] * c + q[2] * s, q[1], -q[0] * s + q[2] * c];
        return q.map((x, i) => x + spec.pos[i]);
    });
}
export function shapePoints2D(spec) {
    const tpl = TEMPLATES_2D[spec.kind];
    if (!tpl)
        throw new Error(`unknown shape: ${spec.kind}`);
    const t = (spec.rotation * Math.PI) / 180;
    const c = Math.cos(t);
    const s = Math.sin(t);
    return tpl.map((p) => {
        let q = p.map((x) => x * spec.size);
        if (spec.rotation !== 0)
            q = [q[0] * c - q[1] * s, q[0] * s + q[1] * c];
        return q.map((x, i) => x + spec.pos[i]);
    });
}
const cube = (x, y, z, size = 1) => ({ kind: "cube", pos: [x, y, z], size, rotation: 0 });
export const PRESETS = [
    { name: "Overlapping cubes", a: cube(0.5, 0.5, 0.5), b: cube(1, 1, 1) },
    { name: "Separated cubes", a: cube(0.5, 0.5, 0.5), b: cube(2, 2, 2) },
    { name: "Cube touching cube (face)", a: cube(0.5, 0.5, 0.5), b: cube(1.5, 0.5, 0.5) },
    {
        name: "Tetrahedron in cube",
        a: cube(1, 1, 1, 2),
        b: { kind: "tetrahedron", pos: [1, 1, 1], size: 1, rotation: 0 },
    },
    {
        name: "Sphere and pyramid (separated)",
        a: { kind: "sphere", pos: [0, 0, 0], size: 2, rotation: 0 },
        b: { kind: "pyramid", pos: [2.2, 0, 0], size: 1.5, rotation: 0 },
    },
];
const square = (x, y, size = 1) => ({ kind: "square", pos: [x, y], size, rotation: 0 });
const triangle = (x, y, size = 1) => ({ kind: "triangle", pos: [x, y], size, rotation: 0 });
export const PRESETS_2D = [
    {name: "Overlapping shapes", a: square(1, 1), b: triangle(2, 1.75)},
    {name: "Separated shapes", a: square(0.5, 0.5), b: triangle(3, 2)},
    {name: "Square touching square (edge)", a: square(1, 1), b: square(2.5, 0.5, 0.5)},
    {name: "Square touching triangle (point)", a: square(1, 1), b: triangle(3, 2.5)},
    {name: "Square in hexagon", a: {kind: "hexagon", pos: [-2.5, 3], size: 2, rotation: 0}, b: square(-2.5, 2.5)}
]
export const cloneSpec = (s) => ({ ...s, pos: [...s.pos] });
