// Page shell. Tabs: Description (static HTML), 2D Demo (placeholder text only
// for now), 3D Demo (this file drives it: presets, shape editor, Step / Back /
// Run / Reset).
//
// Shapes are kept as ShapeSpecs. Any edit (preset, input field, or dragging in
// the scene) rebuilds the points and starts a fresh run, because changing a
// shape mid-run would invalidate the simplex.
import { Session } from "./session.js";
import { Scene3D } from "./scene3d.js";
import { Scene2D } from "./scene2d.js"
import { KINDS, KINDS_2D, PRESETS, PRESETS_2D, cloneSpec, shapePoints } from "./shapes.js";
// shorthand for document.getElementById() with type assertion
const $ = (id) => document.getElementById(id);
const RUN_DELAY_MS = 600;
const SIDES = ["a", "b"];
const AXES_3D = ["x", "y", "z"];
const AXES_2D = ["x", "y"]
const TABS = ["description", "2d", "3d"];
const scene3D = new Scene3D($("scene3d"));
const scene2D = new Scene2D($("scene2d"));
let DIM = 3;
let specs = pair(0);
let elem2D = "";
let AXES = AXES_3D;
let kinds = KINDS;
let session;
let timer = null;
let scene = scene3D;
function pair(i) {
    if (DIM === 3) {
        return [cloneSpec(PRESETS[i].a), cloneSpec(PRESETS[i].b)];
    } else {
        return [cloneSpec(PRESETS_2D[i].a), cloneSpec(PRESETS_2D[i].b)];
    }
    
}
function stopRun() {
    if (timer !== null)
        clearInterval(timer);
    timer = null;
    $(`run${elem2D}`).textContent = "Run";
}
function update() {
    const step = session.current;
    scene.render(step, {
        showMinkowski: $(`minkowski${elem2D}`).checked,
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
    $(`back${elem2D}`).disabled = !session.canBack;
    $(`step${elem2D}`).disabled = session.finished;
    $(`run${elem2D}`).disabled = session.finished;
}
/** Rebuild the points from the specs and start a fresh run. */
function apply(reframe) {
    stopRun();
    const [a, b] = specs.map(shapePoints); // TODO: make sure shapePoints works with 2D as well
    if (DIM === 3) 
        scene3D.setShapes(a, b, reframe);
    else {
        scene2D.setShapes(a, b, reframe);
    }
        
    session = new Session(a, b);
    update();
}
// ---- shape editor ---------------------------------------------------------
const round = (x) => Math.round(x * 100) / 100;
function input(side, field) {
    return $(`${side}-${field}${elem2D}`);
}
/** Copy the specs into the input fields. */
function syncInputs() {
    SIDES.forEach((side, i) => {
        const s = specs[i];
        const kind = $(`${side}-kind${elem2D}`);
        if (kind.options.length === 0)
            for (const k of kinds)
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
        s.kind = $(`${side}-kind${elem2D}`).value;
        for (let j = 0; j < DIM; j++)
            s.pos[j] = Number(input(side, AXES[j]).value) || 0;
        s.size = Math.max(0.1, Number(input(side, "size").value) || 1);
        s.rotation = Number(input(side, "rot").value) || 0;
    });
    markCustom();
    apply(false);
}
function markCustom() {
    const sel = $(`preset${elem2D}`);
    if (sel.options[sel.options.length - 1]?.value !== "custom")
        sel.add(new Option("Custom", "custom"));
    sel.value = "custom";
}
function loadPreset() {
    const sel = $(`preset${elem2D}`);
    if (sel.value === "custom")
        return;
    specs = pair(sel.selectedIndex);
    syncInputs();
    apply(true);
}
scene3D.onShapeDrag = (which, delta) => {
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

// ---- 2D inputs -----
for (const side of SIDES)
    for (const f of ["kind", ...AXES_2D, "size", "rot"])
        $(`${side}-${f}-2d`).addEventListener("input", readInputs);
PRESETS_2D.forEach((p, i) => $("preset-2d").add(new Option(p.name, String(i))));
$("preset-2d").onchange = loadPreset;
scene2D.onShapeDrag = (which, pos) => {
    const s = specs[which];
    s.pos = pos;
    syncInputs();
    markCustom();
    apply(false);
}
$("minkowski-2d").onchange = update;
$("preset-2d").onchange = loadPreset;
$("reset-2d").onclick = () => apply(false);
$("step-2d").onclick = () => {
    stopRun();
    session.next();
    update();
};
$("back-2d").onclick = () => {
    stopRun();
    session.back();
    update();
};
$("run-2d").onclick = () => {
    if (timer !== null)
        return stopRun();
    $("run-2d").textContent = "Pause";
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
    if (tab !== "3d") {
        stopRun();

        DIM = 2;
        specs = pair(0);
        elem2D = "-2d";
        kinds = KINDS_2D;
        AXES = AXES_2D;
        scene = scene2D;
        apply(false);
    }
        
    else {
        scene3D.resize();

        DIM = 3;
        specs = pair(0);
        elem2D = "";
        kinds = KINDS;
        AXES = AXES_3D;
        scene = scene3D;
        apply(false);
    }
    
    syncInputs();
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

