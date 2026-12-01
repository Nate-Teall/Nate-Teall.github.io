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
    onShapeDrag;

    constructor(container) {
        this.container = container;

        this.board = JXG.JSXGraph.initBoard(this.container, {
            boundingbox: [-5, 5, 5, -5],
            axis: true
        });
    }

    resetBoard() {
        JXG.JSXGraph.freeBoard(this.board)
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
                color: "blue",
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
                color: "orange",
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

        this.b.on("up", () => {
            let pos = getPolyCenter(this.b.vertices.slice(0, -1));
            this.onShapeDrag(1, pos);
        });
    }

    // This is called whenever a new step of the algorithm is reached,
    // drawing all the related information such as simplex, search direction, etc...
    render(step, opts) {
        
    }
}

// Helpers
function getPolyCenter(points) {
    let avg = [0, 0];
    for (const p of points) {
        avg[0] += p.X();
        avg[1] += p.Y();
    }
    avg[0] /= (this.a.vertices.length - 1);
    avg[1] /= (this.a.vertices.length - 1);
    return avg;
}
        