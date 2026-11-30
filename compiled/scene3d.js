// 3D scene (Three.js). Draws shape A and B as convex hulls, the origin, the
// support points discovered so far, the current simplex, the search direction,
// and (optionally) the hull of the Minkowski difference A - B.
// Drag empty space to orbit, scroll to zoom, right-drag to pan; drag a shape to move it.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { ConvexGeometry } from "three/addons/geometries/ConvexGeometry.js";
const COLOR = {
    bg: 0x14171c,
    a: 0x4c9be8,
    b: 0xff9f43,
    diff: 0xe05555,
    simplex: 0x4cd964,
    hit: 0xff4d4d,
    newPoint: 0xffe14d,
    direction: 0xff7bd5,
    origin: 0xffffff,
};
const v3 = (p) => new THREE.Vector3(p[0], p[1], p[2]);
export class Scene3D {
    dim = 3;
    container;
    renderer;
    camera;
    controls;
    scene = new THREE.Scene();
    statics = new THREE.Group(); // shapes, origin, Minkowski hull
    dynamics = new THREE.Group(); // rebuilt on every render()
    minkowskiHull = null;
    viewRadius = 2;
    unit = 0.05; // marker size, scaled to the shapes
    pickables = [null, null]; // hull meshes of A and B
    drag = null;
    onShapeDrag = null;
    lastStep = null;
    lastOpts = { showMinkowski: false, discovered: [] };
    constructor(container) {
        this.container = container;
        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setPixelRatio(window.devicePixelRatio);
        this.renderer.setClearColor(COLOR.bg);
        container.appendChild(this.renderer.domElement);
        this.renderer.domElement.style.display = "block";
        this.camera = new THREE.PerspectiveCamera(50, 1, 0.01, 1000);
        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = false;
        this.controls.addEventListener("change", () => this.draw());
        this.scene.add(this.statics, this.dynamics);
        this.setupDragging();
        new ResizeObserver(() => this.resize()).observe(container);
        this.resize();
    }
    // ---- Scene interface ----------------------------------------------------
    setShapes(a, b, reframe = true) {
        disposeChildren(this.statics);
        this.minkowskiHull = null;
        const diff = [];
        for (const pa of a)
            for (const pb of b)
                diff.push([pa[0] - pb[0], pa[1] - pb[1], pa[2] - pb[2]]);
        // Size markers and (optionally) frame the camera on A, B, the difference and the origin.
        const box = new THREE.Box3().setFromPoints([...a, ...b, ...diff, [0, 0, 0]].map(v3));
        const center = box.getCenter(new THREE.Vector3());
        const radius = Math.max(box.getSize(new THREE.Vector3()).length() / 2, 1);
        this.unit = (reframe ? radius : this.viewRadius) * 0.025;
        if (reframe) {
            this.viewRadius = radius;
            this.controls.target.copy(center);
            this.camera.position.copy(center).add(new THREE.Vector3(0.9, 0.7, 1.3).normalize().multiplyScalar(radius * 2.6));
            this.camera.near = radius / 100;
            this.camera.far = radius * 100;
            this.camera.updateProjectionMatrix();
            this.controls.update();
        }
        this.statics.add(new THREE.AxesHelper(radius));
        this.statics.add(this.marker(new THREE.Vector3(), COLOR.origin, 1.4));
        const hullA = hullObject(a, COLOR.a, 0.22);
        const hullB = hullObject(b, COLOR.b, 0.22);
        this.statics.add(hullA, pointCloud(a, COLOR.a, this.unit), hullB, pointCloud(b, COLOR.b, this.unit));
        this.pickables = [hullA, hullB].map((h) => h.children.find((c) => c.isMesh) ?? null);
        this.minkowskiHull = hullObject(diff, COLOR.diff, 0.1);
        this.statics.add(this.minkowskiHull);
        this.lastStep = null;
        this.render(null, this.lastOpts);
    }
    render(step, opts) {
        this.lastStep = step;
        this.lastOpts = opts;
        if (this.minkowskiHull)
            this.minkowskiHull.visible = opts.showMinkowski;
        disposeChildren(this.dynamics);
        const u = this.unit;
        // Support points of A - B found so far (small, red).
        for (const p of opts.discovered)
            this.dynamics.add(this.marker(v3(p.point), COLOR.diff, 0.8));
        if (step) {
            const hit = step.collision === true;
            const simplexColor = hit ? COLOR.hit : COLOR.simplex;
            this.addSimplex(step.simplex, simplexColor);
            if (step.newPoint)
                this.addNewPoint(step.newPoint);
            if (step.direction) {
                const d = v3(step.direction).normalize();
                const len = u * 30;
                this.dynamics.add(new THREE.ArrowHelper(d, new THREE.Vector3(), len, COLOR.direction, u * 5, u * 2.5));
            }
        }
        this.draw();
    }
    resize() {
        const w = this.container.clientWidth;
        const h = this.container.clientHeight;
        if (w === 0 || h === 0)
            return;
        this.renderer.setSize(w, h, false);
        this.renderer.domElement.style.width = "100%";
        this.renderer.domElement.style.height = "100%";
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this.draw();
    }
    // ---- dragging shapes ------------------------------------------------------
    setupDragging() {
        const el = this.renderer.domElement;
        const ray = new THREE.Raycaster();
        const ndc = new THREE.Vector2();
        const aim = (e) => {
            const r = el.getBoundingClientRect();
            ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
            ray.setFromCamera(ndc, this.camera);
        };
        el.addEventListener("pointerdown", (e) => {
            if (e.button !== 0 || !this.onShapeDrag)
                return;
            aim(e);
            const meshes = this.pickables.filter((m) => m !== null);
            const hit = ray.intersectObjects(meshes, false)[0];
            if (!hit)
                return;
            const which = this.pickables[0] === hit.object ? 0 : 1;
            const normal = this.camera.getWorldDirection(new THREE.Vector3());
            this.drag = { which, plane: new THREE.Plane().setFromNormalAndCoplanarPoint(normal, hit.point), last: hit.point.clone() };
            this.controls.enabled = false;
            el.setPointerCapture(e.pointerId);
            el.style.cursor = "grabbing";
        });
        el.addEventListener("pointermove", (e) => {
            aim(e);
            if (!this.drag) {
                const over = ray.intersectObjects(this.pickables.filter((m) => m !== null), false).length > 0;
                el.style.cursor = over && this.onShapeDrag ? "grab" : "";
                return;
            }
            const p = ray.ray.intersectPlane(this.drag.plane, new THREE.Vector3());
            if (!p)
                return;
            const d = p.clone().sub(this.drag.last);
            this.drag.last.copy(p);
            this.onShapeDrag?.(this.drag.which, [d.x, d.y, d.z]);
        });
        const end = (e) => {
            if (!this.drag)
                return;
            this.drag = null;
            this.controls.enabled = true;
            el.releasePointerCapture(e.pointerId);
            el.style.cursor = "";
        };
        el.addEventListener("pointerup", end);
        el.addEventListener("pointercancel", end);
    }
    // ---- drawing helpers ----------------------------------------------------
    draw() {
        this.renderer.render(this.scene, this.camera);
    }
    marker(pos, color, scale = 1) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(this.unit * scale, 16, 12), new THREE.MeshBasicMaterial({ color }));
        m.position.copy(pos);
        return m;
    }
    addSimplex(simplex, color) {
        const pts = simplex.map((s) => v3(s.point));
        for (const p of pts)
            this.dynamics.add(this.marker(p, color, 1.3));
        const lineMat = new THREE.LineBasicMaterial({ color });
        const faceMat = new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: 0.3,
            side: THREE.DoubleSide,
            depthWrite: false,
        });
        if (pts.length === 2) {
            this.dynamics.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat));
        }
        else if (pts.length >= 3) {
            const faces = pts.length === 3 ? [[0, 1, 2]] : [[0, 1, 2], [0, 1, 3], [0, 2, 3], [1, 2, 3]];
            const tri = faces.flatMap((f) => f.map((i) => pts[i]));
            this.dynamics.add(new THREE.Mesh(new THREE.BufferGeometry().setFromPoints(tri), faceMat));
            const edges = [];
            for (let i = 0; i < pts.length; i++)
                for (let j = i + 1; j < pts.length; j++)
                    edges.push(pts[i], pts[j]);
            this.dynamics.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(edges), lineMat));
        }
    }
    /** Highlight the newest support point and the points on A and B that produced it. */
    addNewPoint(p) {
        this.dynamics.add(this.marker(v3(p.point), COLOR.newPoint, 1.8));
        this.dynamics.add(this.marker(v3(p.a), COLOR.newPoint, 1.4));
        this.dynamics.add(this.marker(v3(p.b), COLOR.newPoint, 1.4));
        // dashed link a -> b: the difference point is a - b
        const link = new THREE.Line(new THREE.BufferGeometry().setFromPoints([v3(p.a), v3(p.b)]), new THREE.LineDashedMaterial({ color: COLOR.newPoint, dashSize: this.unit * 2, gapSize: this.unit * 1.5 }));
        link.computeLineDistances();
        this.dynamics.add(link);
    }
}
// ---- module helpers -------------------------------------------------------
/** Translucent faces + outline of the convex hull of `points` (falls back to points if degenerate). */
function hullObject(points, color, opacity) {
    const group = new THREE.Group();
    try {
        const geo = new ConvexGeometry(points.map(v3));
        if (geo.getAttribute("position").count === 0)
            throw new Error("degenerate hull");
        group.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false })), new THREE.LineSegments(new THREE.EdgesGeometry(geo, 1), new THREE.LineBasicMaterial({ color })));
    }
    catch {
        // flat or collinear input: no volume to draw
    }
    return group;
}
function pointCloud(points, color, unit) {
    const geo = new THREE.BufferGeometry().setFromPoints(points.map(v3));
    return new THREE.Points(geo, new THREE.PointsMaterial({ color, size: unit * 3, sizeAttenuation: true }));
}
function disposeChildren(group) {
    for (const child of [...group.children]) {
        child.traverse((o) => {
            const m = o;
            m.geometry?.dispose();
            const mat = m.material;
            if (Array.isArray(mat))
                mat.forEach((x) => x.dispose());
            else
                mat?.dispose();
        });
        group.remove(child);
    }
}
