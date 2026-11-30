// Page shell. Tabs: Description (static HTML), 2D Demo (placeholder text only
// for now), 3D Demo (this file drives it: presets, shape editor, Step / Back /
// Run / Reset).
//
// Shapes are kept as ShapeSpecs. Any edit (preset, input field, or dragging in
// the scene) rebuilds the points and starts a fresh run, because changing a
// shape mid-run would invalidate the simplex.
import { Session } from "./session.js";
import { Scene3D } from "./scene3d.js";
import { KINDS, PRESETS, cloneSpec, shapePoints } from "./shapes.js";
// shorthand for document.getElementById() with type assertion
const $ = (id) => document.getElementById(id);
const DIM = 3;
const RUN_DELAY_MS = 600;
const SIDES = ["a", "b"];
const AXES = ["x", "y", "z"];
const TABS = ["description", "2d", "3d"];
const scene = new Scene3D($("scene3d"));
let specs = pair(0);
let session;
let timer = null;
function pair(i) {
    return [cloneSpec(PRESETS[i].a), cloneSpec(PRESETS[i].b)];
}
function stopRun() {
    if (timer !== null)
        clearInterval(timer);
    timer = null;
    $("run").textContent = "Run";
}
function update() {
    const step = session.current;
    scene.render(step, {
        showMinkowski: $("minkowski").checked,
        discovered: session.discovered,
    });
    $("status").textContent = step ? `Step ${session.stepNumber}: ${step.message}` : "Press Step or Run to begin.";
    const result = $("result");
    if (step && step.collision !== null) {
        result.textContent = step.collision ? "Collision" : "No collision";
        result.className = step.collision ? "hit" : "miss";
    }
    else {
        result.textContent = "";
        result.className = "";
    }
    $("back").disabled = !session.canBack;
    $("step").disabled = session.finished;
    $("run").disabled = session.finished;
}
/** Rebuild the points from the specs and start a fresh run. */
function apply(reframe) {
    stopRun();
    const [a, b] = specs.map(shapePoints);
    scene.setShapes(a, b, reframe);
    session = new Session(a, b);
    update();
}
// ---- shape editor ---------------------------------------------------------
const round = (x) => Math.round(x * 100) / 100;
function input(side, field) {
    return $(`${side}-${field}`);
}
/** Copy the specs into the input fields. */
function syncInputs() {
    SIDES.forEach((side, i) => {
        const s = specs[i];
        const kind = $(`${side}-kind`);
        if (kind.options.length === 0)
            for (const k of KINDS)
                kind.add(new Option(k));
        kind.value = s.kind;
        AXES.forEach((ax, j) => (input(side, ax).value = String(round(s.pos[j]))));
        input(side, "size").value = String(round(s.size));
        input(side, "rot").value = String(round(s.rotation));
    });
}
/** Read the input fields back into the specs (user edit). */
function readInputs() {
    SIDES.forEach((side, i) => {
        const s = specs[i];
        s.kind = $(`${side}-kind`).value;
        for (let j = 0; j < DIM; j++)
            s.pos[j] = Number(input(side, AXES[j]).value) || 0;
        s.size = Math.max(0.1, Number(input(side, "size").value) || 1);
        s.rotation = Number(input(side, "rot").value) || 0;
    });
    markCustom();
    apply(false);
}
function markCustom() {
    const sel = $("preset");
    if (sel.options[sel.options.length - 1]?.value !== "custom")
        sel.add(new Option("Custom", "custom"));
    sel.value = "custom";
}
function loadPreset() {
    const sel = $("preset");
    if (sel.value === "custom")
        return;
    specs = pair(sel.selectedIndex);
    syncInputs();
    apply(true);
}
scene.onShapeDrag = (which, delta) => {
    const s = specs[which];
    for (let j = 0; j < DIM; j++)
        s.pos[j] += delta[j];
    syncInputs();
    markCustom();
    apply(false);
};
for (const side of SIDES)
    for (const f of ["kind", ...AXES, "size", "rot"])
        $(`${side}-${f}`).addEventListener("input", readInputs);
PRESETS.forEach((p, i) => $("preset").add(new Option(p.name, String(i))));
$("preset").onchange = loadPreset;
$("minkowski").onchange = update;
$("reset").onclick = () => apply(false);
$("step").onclick = () => {
    stopRun();
    session.next();
    update();
};
$("back").onclick = () => {
    stopRun();
    session.back();
    update();
};
$("run").onclick = () => {
    if (timer !== null)
        return stopRun();
    $("run").textContent = "Pause";
    timer = window.setInterval(() => {
        session.next();
        update();
        if (session.finished)
            stopRun();
    }, RUN_DELAY_MS);
};
// ---- tabs (linkable: index.html#2d, index.html#3d) --------------------------
function showTab(tab) {
    for (const t of TABS) {
        $(`panel-${t}`).hidden = t !== tab;
        $(`tab-${t}`).setAttribute("aria-selected", String(t === tab));
    }
    if (tab !== "3d")
        stopRun();
    else
        scene.resize();
}
function tabFromHash() {
    const h = location.hash.slice(1);
    return TABS.includes(h) ? h : "description";
}
for (const t of TABS)
    $(`tab-${t}`).onclick = () => {
        location.hash = t === "description" ? "" : t;
        showTab(t);
    };
window.addEventListener("hashchange", () => showTab(tabFromHash()));
syncInputs();
apply(true);
showTab(tabFromHash());
