import JXG from "jsxgraph";

// The 2D scene, rendered using JSXGraph. Draws shape A and B on the coordinate plane,
// the support points, the simplex, the search direction, 
// and the hull of the Minkowski Difference.
// The shapes can be dragged around.
export class Scene2D {
    board;
    container;
    a;
    b;
    difference;
    supportPoints = [];
    simplex;
    direction;
    newPoint;
    newPointLine;
    options = { showMinkowski: false, discovered: [] };
    onShapeDrag;

    constructor(container) {
        this.container = container;

        this.board = JXG.JSXGraph.initBoard(this.container, {
            boundingbox: [-5, 5, 5, -5],
            axis: true
        });
    }

    // Whenever the positions, size, rotation, types, etc.. of the shapes change,
    // this function is called to rerender the shapes with the new settings
    setShapes(a, b, _) {
        this.board.removeObject(this.a);
        this.board.removeObject(this.b);

        this.a = this.board.create(
            'polygon', 
            a,
            {
                name:"A",
                fillColor: "blue",
                highlightFillColor: "blue",
                withLabel:true,
                hasInnerPoints:true, 
                fixed: false,
                withLines:false, 
                vertices:{visible:false},
            } 
        );

        this.b = this.board.create(
            'polygon', 
            b,
            {
                name:"B",
                fillColor: "orange",
                highlightFillColor: "orange",
                withLabel:true,
                hasInnerPoints:true, 
                fixed: false,
                withLines:false, 
                vertices:{visible:false},
            } 
        );

        // dragging events
        this.a.on("up", () => {
            let pos = getPolyCenter(this.a.vertices.slice(0, -1));
            this.onShapeDrag(0, pos);
        });
        this.a.on("drag", () => {
            this.drawDifference();
        });

        this.b.on("up", () => {
            let pos = getPolyCenter(this.b.vertices.slice(0, -1));
            this.onShapeDrag(1, pos);
        });
        this.b.on("drag", () => {
            this.drawDifference();
        });

        this.render(null, this.options);
    }

    // This is called whenever a new step of the algorithm is reached,
    // drawing all the related information such as simplex, search direction, etc...
    render(step, opts) {
        this.options = opts;

        this.drawDifference();

        // Draw all support points discovered thus far
        this.supportPoints.forEach((p) => this.board.removeObject(p));
        this.supportPoints = opts.discovered.map((p) => 
            this.board.create(
                "point",
                p.point,
                {
                    color: "green",
                    fixed: true,
                    withLabel: false
                }
            )
        );

        this.board.removeObject(this.simplex);
        this.board.removeObject(this.direction);
        this.board.removeObject(this.newPoint);
        if (this.newPointLine) {
            this.board.removeObject(this.newPointLine.point1);
            this.board.removeObject(this.newPointLine.point2);
        }
        
        this.board.removeObject(this.newPointLine);
        if (step) {
            // Highlight the area covered by just the current simplex
            this.drawSimplex(step.simplex.map((p) => p.point));

            // Draw the search direction
            if (step.direction) {
                this.direction = this.board.create(
                    'segment',
                    [[0,0], normalize(step.direction)],
                    {
                        strokeColor: "purple",
                        lastArrow: true,
                        fixed: true
                    }
                );
            }

            // Highlight the most recent support point and the points on A and B it came from
            if (step.newPoint) {
                this.newPoint = this.board.create(
                    'point',
                    step.newPoint.point,
                    {
                        color: "yellow",
                        size: 2,
                        withLabel: false,
                        fixed: true
                    }
                );

                this.newPointLine = this.board.create(
                    'segment',
                    [step.newPoint.a, step.newPoint.b],
                    {
                        color: "black",
                        dash: 2,
                        strokeWidth: 3,
                        fixed:true,
                        point1: {visible:true, color: "black", size: 1, fixed: true},
                        point2: {visible:true, color: "black", size: 1, fixed: true}
                    }
                );
            }
            
        }

        
        
    }

    // Class helpers
    drawDifference() {
        this.board.removeObject(this.difference);

        const diff = [];
        for (const pa of this.a.vertices.slice(0,-1))
            for (const pb of this.b.vertices.slice(0,-1))
                diff.push([pa.X() - pb.X(), pa.Y() - pb.Y()]);

        this.difference = this.board.create(
            'polygon',
            JXG.Math.Geometry.GrahamScan(diff).map((p) => p.c),
            {
                name: "Difference",
                color: "red",
                highlightFillColor: "red",
                visible: this.options.showMinkowski,
                withLabel: true,
                hasInnerPoints: true,
                withLines: false,
                vertices:{visible:false, fixed:true}
            }
        );
    }

    drawSimplex(pts) {
        if (pts.length === 2) {
            // Draw a line
            this.simplex = this.board.create(
                'segment',
                pts,
                {
                    fixed: true,
                    strokeColor: "green",
                    dash: 1
                }
            );
        } else if (pts.length === 3) {
            // Draw a triangle 
            this.simplex = this.board.create(
                'polygon',
                pts,
                {
                    color: "green",
                    highlightFillColor: "green",
                    fixed: true,
                    vertices: {color: "green", fixed: true},
                    borders: {strokeColor: "green", dash: 1}
                }
            );
        }
    }
}

// Helpers
function getPolyCenter(points) {
    let avg = [0, 0];
    for (const p of points) {
        avg[0] += p.X();
        avg[1] += p.Y();
    }
    avg[0] = avg[0] / (points.length);
    avg[1] = avg[1] / (points.length);
    return avg;
}

function normalize(v) {
    let len = Math.sqrt(v[0] ** 2 + v[1] ** 2);
    return [v[0] / len, v[1] / len];
}
        