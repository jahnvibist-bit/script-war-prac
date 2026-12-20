const $ = id => document.getElementById(id);

const board = $("board");
const key = "gatecraft.v1";

// Component definitions

const types = {
    Toggle:[
        0,
        "Flip the lever to switch between 0 and 1.",
        "M4 30H14L45 10M43 30H57"
    ],

    AND:[
        2,
        "Both inputs must be ON.",
        "M2 12H15M2 32H15M15 4H32A18 18 0 0 1 32 40H15ZM50 22H60"
    ],

    OR:[
        2,
        "At least one input must be ON.",
        "M0 12H16M0 32H16M10 4Q25 22 10 40Q39 40 52 22Q39 4 10 4ZM52 22H61"
    ],

    NOT:[
        1,
        "Reverses the input. ON becomes OFF and OFF becomes ON.",
        "M0 22H12M12 4V40L44 22ZM44 22a5 5 0 1 0 10 0a5 5 0 1 0 -10 0M54 22H62"
    ],

    XOR:[
        2,
        "The output turns ON when the two inputs are different.",
        "M0 12H17M0 32H17M5 4Q20 22 5 40M12 4Q27 22 12 40Q39 40 52 22Q39 4 12 4ZM52 22H61"
    ],

    LED:[
        1,
        "Connect an output here. The LED glows when it receives 1.",
        "M0 22H60M14 7V37L39 22ZM39 7V37M39 10L48 1M48 15L57 6"
    ],

    Clock:[
        0,
        "Automatically alternates between ON and OFF every tick.",
        "M0 35H12V9H43V35H61"
    ],

    NOR:[
        2,
        "Outputs 1 only when both inputs are 0. Used in the SR latch.",
        "M0 12H15M0 32H15M9 5Q23 22 9 39Q35 39 46 22Q35 5 9 5ZM46 22a5 5 0 1 0 10 0a5 5 0 1 0 -10 0"
    ]
};

let state = null;
let selected = null;
let tool = null;
let source = null;
let drag = null;
let timer = null;
let focusPin = null;

let tour = 0;
let backup = null;

let past = [];
let future = [];

// Create the help dialog if it is missing from the HTML.

function prepareGuide(){
    let dialog = $("guide");

    if(!dialog){
        dialog = document.createElement("dialog");
        dialog.id = "guide";
        document.body.appendChild(dialog);
    }

    const fields = [
        ["heading","h2"],
        ["details","p"],
        ["options","div"]
    ];

    for(const [id,tag] of fields){
        if(!$(id)){
            const element = document.createElement(tag);
            element.id = id;
            dialog.appendChild(element);
        }
    }

    dialog.setAttribute("aria-labelledby","heading");

    if(!$("tip")){
        const tip = document.createElement("div");

        tip.id = "tip";
        tip.hidden = true;

        document.body.appendChild(tip);
    }
}

prepareGuide();

function hint(text){
    $("status").textContent = text;
}

function gate(id){
    return state.gates.find(g => g.id === id);
}

function input(id,pin){
    return state.wires.find(w =>
        w.to === id && w.pin === pin
    );
}

function nextId(){
    return Math.max(
        0,
        ...state.gates.map(g => g.id)
    ) + 1;
}

// Sample circuits

function preset(name){
    const gates = [];
    const wires = [];

    function add(type,x,y,label = type,value = 0){
        gates.push({
            id:gates.length + 1,
            type,
            x,
            y,
            label,
            value
        });
    }

    function link(from,to,pin = 0){
        wires.push({from,to,pin});
    }

    if(name === "AND lesson" || name === "Half adder"){
        add("Toggle",200,100,"A",1);
        add("Toggle",200,280,"B");

        if(name === "AND lesson"){
            add("AND",500,200);
            add("LED",800,200,"OUT");

            link(1,3);
            link(2,3,1);
            link(3,4);

        }else{
            add("XOR",460,80);
            add("AND",460,300);

            add("LED",780,80,"SUM");
            add("LED",780,300,"CARRY");

            for(const id of [3,4]){
                link(1,id);
                link(2,id,1);
                link(id,id + 2);
            }
        }

    }else if(name === "SR latch"){
        add("Toggle",60,60,"R");
        add("Toggle",60,340,"S");

        add("NOR",420,80,"NOR",0);
        add("NOR",420,320,"NOR",1);

        add("LED",780,80,"Q",0);
        add("LED",780,320,"Q′",1);

        link(1,3);
        link(4,3,1);
        link(3,4);
        link(2,4,1);

        link(3,5);
        link(4,6);

    }else if(name === "Clock + LED"){
        add("Clock",240,180);
        add("LED",640,180);

        link(1,2);
    }

    return {
        version:1,
        gates,
        wires,
        tick:0,
        hz:2
    };
}

// Every gate reads the previous tick.
// Results are applied together after all calculations.

function stepSimulation(){
    const old = new Map(
        state.gates.map(g => [g.id,g.value])
    );

    const inputs = new Map(
        state.gates.map(g => [g.id,[0,0]])
    );

    for(const wire of state.wires){
        const values = inputs.get(wire.to);

        if(values){
            values[wire.pin] = old.get(wire.from) ?? 0;
        }
    }

    const next = new Map();

    for(const g of state.gates){
        const [a,b] = inputs.get(g.id);

        const values = {
            Toggle:g.value,
            Clock:1 - g.value,
            LED:a,
            NOT:1 - a,
            AND:a & b,
            OR:a | b,
            XOR:a ^ b,
            NOR:1 - (a | b)
        };

        next.set(g.id,values[g.type]);
    }

    for(const g of state.gates){
        g.value = next.get(g.id);
    }

    state.tick++;

    if(tour === 8 && gate(2)?.value === 1){
        lesson(9);
    }

    render();

    if(state.tick % 5 === 0){
        persist();
    }
}

// Play and pause

function run(on){
    clearInterval(timer);

    timer = on
        ? setInterval(stepSimulation,1000 / state.hz)
        : null;

    $("play").classList.toggle("active",on);
    $("pause").classList.toggle("active",!on);

    if(!on){
        persist();
    }
}

// Save the current workspace

function persist(){
    if(!state || tour || drag) return;

    try{
        localStorage.setItem(key,JSON.stringify(state));

        $("saved").textContent = "Saved";
    }catch{
        $("saved").textContent = "Save failed · Export";
    }
}

function resetSelection(){
    selected = null;
    tool = null;
    source = null;
    focusPin = null;
    drag = null;

    $("note").hidden = true;
}

// Undo and redo history

function remember(snapshot = JSON.stringify(state)){
    past.push(snapshot);

    if(past.length > 60){
        past.shift();
    }

    future = [];
}

function finish(text){
    resetSelection();

    hint(text);
    render();
    persist();
}

function historyMove(from,to){
    if(tour || drag || !from.length) return;

    run(false);

    to.push(JSON.stringify(state));

    state = JSON.parse(from.pop());

    finish("Edit restored · Press Play to resume");
}

// Create SVG elements

function svg(parent,tag,attrs,text){
    const element = document.createElementNS(
        "http://www.w3.org/2000/svg",
        tag
    );

    for(const [name,value] of Object.entries(attrs)){
        element.setAttribute(name,value);
    }

    if(text !== undefined){
        element.textContent = text;
    }

    parent.appendChild(element);

    return element;
}

// Fixed grid

const grid = svg(board,"g",{
    "pointer-events":"none"
});

board.prepend(grid);

for(let x = 0; x <= 1000; x += 20){
    svg(grid,"path",{
        d:`M${x} 0v500`,
        stroke:"#afdabe22"
    });
}

for(let y = 0; y <= 500; y += 20){
    svg(grid,"path",{
        d:`M0 ${y}h1000`,
        stroke:"#afdabe22"
    });
}

function pinY(g,p){
    return types[g.type][0] === 2
        ? 24 + 32 * p
        : 40;
}

// Draw a component

function drawGate(g){
    const box = svg($("nodes"),"g",{
        class:"part",
        transform:`translate(${g.x} ${g.y})`,
        "data-id":g.id
    });

    const lit = g.id === selected || g.id === source;

    svg(box,"rect",{
        width:120,
        height:80,
        rx:8,
        fill:"#302f2b",
        stroke:lit ? "#ffc261" : "#998e7b",
        "stroke-width":lit ? 3 : 1.5
    });

    // Four small screws on each component.

    for(const x of [8,112]){
        for(const y of [8,72]){
            svg(box,"circle",{
                cx:x,
                cy:y,
                r:3,
                fill:"#b7a681",
                stroke:"#141515"
            });

            svg(box,"path",{
                d:`M${x - 2} ${y}h4`,
                stroke:"#252321"
            });
        }
    }

    function label(text,y){
        svg(box,"text",{
            x:60,
            y
        },text);
    }

    if(g.type === "Toggle"){
        label(g.label + " " + g.value,21);

        const lever = svg(box,"g",{
            "data-flip":g.id
        });

        svg(lever,"circle",{
            cx:60,
            cy:49,
            r:19,
            fill:"#151412",
            stroke:"#cab98f",
            "stroke-width":4
        });

        svg(lever,"line",{
            x1:60,
            y1:49,
            x2:73,
            y2:g.value ? 31 : 67,
            stroke:"#ffb231",
            "stroke-width":11,
            "stroke-linecap":"round"
        });

        svg(lever,"title",{},"Click to turn the switch on or off");

    }else if(g.type === "LED"){
        svg(box,"circle",{
            cx:60,
            cy:28,
            r:17,
            stroke:"#efdfb4",
            fill:g.value ? "#97ffae" : "#485351",
            style:g.value
                ? "filter:drop-shadow(0 0 9px #74ff89)"
                : ""
        });

        svg(box,"circle",{
            cx:54,
            cy:22,
            r:4,
            fill:"#ffffff88"
        });

        label(g.label + " " + g.value,67);

    }else{
        svg(box,"path",{
            d:types[g.type][2],
            transform:"translate(30 5)",
            fill:"none",
            stroke:"#fff4db",
            "stroke-width":3
        });

        label(g.type + " " + g.value,68);
    }

    function pin(p,x,y,high){
        const target = focusPin === g.id + ":" + p;

        const dot = svg(box,"circle",{
            cx:x,
            cy:y,
            r:8,
            class:"pin" +
                (high ? " high" : "") +
                (target ? " target" : ""),
            "data-pin":p
        });

        const name = p < 0
            ? "Output"
            : "Input " + (p + 1);

        svg(dot,"title",{},name + " · " + high);
    }

    if(g.type !== "LED"){
        pin(-1,120,40,g.value);
    }

    for(let p = 0; p < types[g.type][0]; p++){
        const wire = input(g.id,p);

        const value = gate(wire?.from)?.value ?? 0;

        pin(p,0,pinY(g,p),value);
    }
}

// Render wires and components

function render(){
    $("lines").replaceChildren();
    $("nodes").replaceChildren();

    state.wires.forEach((wire,index) => {
        const a = gate(wire.from);
        const b = gate(wire.to);

        if(!a || !b) return;

        const x = a.x + 120;
        const y = a.y + 40;

        const u = b.x;
        const v = b.y + pinY(b,wire.pin);

        const mid = (y + v) / 2 +
            (y === v
                ? (y > 390 ? -65 : 65)
                : y > v ? 10 : -10);

        const route = u > x + 35
            ? `C${(x + u) / 2} ${y} ${(x + u) / 2} ${v} ${u} ${v}`
            : `h24 V${mid} H${u - 24} V${v} H${u}`;

        const path = svg($("lines"),"path",{
            d:`M${x} ${y}${route}`,
            class:"wire" + (a.value ? " high" : ""),
            "data-wire":index
        });

        svg(path,"title",{},"Click to remove wire");
    });

    state.gates.forEach(drawGate);

    guideMarks();

    $("ticks").textContent =
        "Tick " + String(state.tick).padStart(3,"0");

    $("speed").value = state.hz;

    $("undo").disabled = Boolean(tour) || !past.length;
    $("redo").disabled = Boolean(tour) || !future.length;

    for(const button of $("tools").children){
        button.classList.toggle(
            "active",
            button.dataset.type === tool
        );
    }
}

// Notebook instructions

function note(text,actions){
    $("message").textContent = text;

    $("actions").replaceChildren();

    for(const [name,action] of Object.entries(actions)){
        const button = document.createElement("button");

        button.textContent = name;
        button.onclick = action;

        $("actions").appendChild(button);
    }

    $("note").hidden = false;
}

// Guided tutorial

const steps = [
    "",
    "Select Toggle on the left. This is your power switch.",
    "Click the outlined space to place your switch.",
    "Select LED. It lights when it receives a 1.",
    "Place the LED in the outlined space.",
    "Start a wire at the switch's right pin.",
    "Finish the wire at the LED's left pin.",
    "Press Play. At 2 Hz the circuit updates twice a second.",
    "Flip the gold lever ON. Watch the wire and LED.",
    "The LED is on! Press Pause to freeze updates.",
    "Flip the switch OFF. The wire changes, but the LED waits.",
    "Press Step +1. One tick sends 0 to the LED.",
    "You built your first circuit! Keep it or return to your workspace."
];

function lesson(n){
    tour = n;

    tool = n === 2
        ? "Toggle"
        : n === 4 ? "LED" : null;

    source = n === 6 ? 1 : null;

    focusPin = n === 5
        ? "1:-1"
        : n === 6 ? "2:0" : null;

    const buttons = n === 12
        ? {
            "Keep circuit":() => {
                const result = state;

                endTour();
                replaceBoard(result);
            },

            "Return":endTour,
            "Replay":startTour
        }
        : {
            "Skip tour":endTour,
            "Restart":startTour
        };

    const progress = n === 12
        ? "Complete"
        : n + " / 11";

    note(progress + " · " + steps[n],buttons);

    hint("Practice · your workspace is safe");

    render();
}

function guideMarks(){
    const goal = {
        1:"Toggle",
        3:"LED",
        7:"play",
        9:"pause",
        11:"step"
    }[tour];

    const controls = document.querySelectorAll(
        "#tools button,#play,#pause,#step"
    );

    for(const el of controls){
        const correct = (el.dataset.type || el.id) === goal;

        el.classList.toggle("next",correct);

        el.disabled = Boolean(tour) && !correct;
    }

    for(const id of [
        "speed",
        "presets",
        "importBtn",
        "exportBtn",
        "del"
    ]){
        $(id).disabled = Boolean(tour);
    }

    if(tour === 2 || tour === 4){
        const x = tour === 2 ? 220 : 660;

        svg($("nodes"),"rect",{
            x,
            y:180,
            width:120,
            height:80,
            rx:10,
            class:"spot",
            fill:"#ffc85124",
            stroke:"#ffce61",
            "stroke-width":3,
            "stroke-dasharray":"9 4"
        });

        svg($("nodes"),"text",{
            x:x + 60,
            y:226,
            fill:"#ffd370",
            "text-anchor":"middle",
            "pointer-events":"none",
            "font-size":16
        },tool);
    }

    if(tour === 8 || tour === 10){
        document.querySelector("[data-flip]")
            ?.classList.add("next");
    }
}

function practiceClick(el,pos){
    const part = Number(
        el.closest(".part")?.dataset.id
    );

    if(tour === 2 || tour === 4){
        const x = tour === 2 ? 220 : 660;

        if(
            pos.x >= x &&
            pos.x <= x + 120 &&
            pos.y >= 180 &&
            pos.y <= 260
        ){
            state.gates.push({
                id:state.gates.length + 1,
                type:tool,
                label:tool,
                value:0,
                x,
                y:180
            });

            lesson(tour + 1);
            return;
        }
    }

    if(
        tour === 5 &&
        part === 1 &&
        el.dataset.pin === "-1"
    ){
        lesson(6);
        return;
    }

    if(
        tour === 6 &&
        part === 2 &&
        el.dataset.pin === "0"
    ){
        state.wires.push({
            from:1,
            to:2,
            pin:0
        });

        lesson(7);
        return;
    }

    if(
        (tour === 8 || tour === 10) &&
        el.closest("[data-flip]")
    ){
        gate(1).value = tour === 8 ? 1 : 0;

        if(tour === 10){
            lesson(11);
            return;
        }

        render();
        return;
    }

    hint("Follow the gold highlight · Need help for details");
}

function startTour(){
    if(!tour){
        backup = {
            state,
            on:Boolean(timer)
        };
    }

    resetSelection();

    run(false);

    state = preset("Blank board");

    $("saved").textContent = "Practice";

    lesson(1);
}

function endTour(){
    if(!tour) return;

    tour = 0;
    state = backup.state;

    run(backup.on);

    finish("Choose a component or open sample circuits");
}

// Dialog helper

function menu(title,body,buttons){
    const dialog = $("guide");

    $("tip").hidden = true;

    $("heading").textContent = title;
    $("details").textContent = body;

    $("options").replaceChildren();

    for(const [label,fn] of Object.entries(buttons)){
        const button = document.createElement("button");

        button.textContent = label;

        button.onclick = () => {
            dialog.close();
            fn();
        };

        $("options").appendChild(button);
    }

    if(!dialog.open){
        dialog.showModal();
    }
}

// Instructions for all controls

function manual(){
    const information = [
        "BUILD A CIRCUIT",

        "Choose a component and click the grid. Drag its body to move it. Click the gold lever to flip a switch.",

        "CONNECT WIRES",

        "Click a right output pin, then a left input pin. Click a wire to delete it. Escape cancels wiring.",

        "PLAY",

        "Runs the circuit continuously.",

        "PAUSE",

        "Freezes signal updates so you can inspect the circuit.",

        "STEP +1",

        "Advances the simulation by exactly one tick.",

        "SPEED",

        "At 2 Hz, two simulation ticks happen every second.",

        "WHAT IS A TICK?",

        "One tick is one calculation round. Each gate reads the previous tick's values.",

        "EXPORT JSON",

        "Downloads your circuit as a file that you can save or share.",

        "IMPORT JSON",

        "Opens a previously exported circuit file.",

        "UNDO AND REDO",

        "Reverse or restore your most recent circuit edit.",

        "COMPONENTS",

        ...Object.entries(types).map(
            ([name,info]) => name + " · " + info[1]
        )
    ];

    menu(
        "Workbench manual",
        information.join("\n\n"),
        {
            "Back":help,
            "Close":() => {}
        }
    );
}

function help(){
    if(tour){
        let extra;

        if(tour < 5){
            extra =
                "Use the highlighted tool on the left and the outlined grid positions.";

        }else if(tour < 7){
            extra =
                "The small circles are connection pins. Start on the right of the switch and finish on the left of the LED.";

        }else{
            extra =
                "Use the highlighted controls. When paused, the switch can change before the LED receives its next value.";
        }

        menu(
            tour === 12
                ? "Complete"
                : "Practice · " + tour + " / 11",

            steps[tour] + "\n\n" + extra,

            {
                "Continue":() => {},
                "Restart":startTour,
                "Exit practice":endTour
            }
        );

        return;
    }

    menu(
        "Need help?",

        "Check your current circuit or practise on a separate board.",

        {
            "Check my circuit":checkCircuit,
            "Guide me":startTour,
            "Tool manual":manual,
            "Close":() => {}
        }
    );
}

function welcome(){
    const options = {
        "Start guided tutorial":startTour
    };

    options[restored ? "Continue building" : "Explore on my own"] = () => {
        finish(
            restored
                ? "Welcome back! Your circuit has been restored."
                : "Choose a component from the left panel to begin."
        );
    };

    options["Try a sample circuit"] = () => {
        replaceBoard(preset("AND lesson"));
    };

    menu(
        "Welcome to GateCraft",

        "Build, connect and experiment with digital circuits.\n\nNew here? Start with a guided tutorial and build your first working circuit.",

        options
    );
}

// Inspect the current circuit and suggest a next step.

function checkCircuit(){
    let text =
        "Select a Toggle from the left panel and click the grid to place it.";

    focusPin = null;

    const ordered = state.gates.slice().sort((a,b) =>
        Number(b.id === selected) - Number(a.id === selected)
    );

    if(source){
        text =
            "Click an available left input pin to finish your wire. Escape cancels.";

    }else if(tool){
        text =
            types[tool][1] + " Click an empty grid position.";

    }else if(ordered.length){
        const missing = ordered.find(g =>
            Array.from(
                {length:types[g.type][0]},
                (_,p) => p
            ).some(p => {
                if(input(g.id,p)) return false;

                focusPin = g.id + ":" + p;

                return true;
            })
        );

        const low = ordered.find(g =>
            g.type === "AND" && !g.value
        );

        if(missing){
            text = missing.label +
                " needs an input. Connect a right output pin to the highlighted socket.";

        }else if(!timer){
            text =
                "Your simulation is paused. Press Play or Step +1 to update the circuit.";

        }else if(low){
            const p = [0,1].find(p =>
                !gate(input(low.id,p).from).value
            );

            if(p !== undefined){
                focusPin = low.id + ":" + p;
            }

            text =
                "AND needs two HIGH inputs. Check the highlighted input.";

        }else if(ordered.some(g => g.type === "NOR")){
            text =
                "Turn S on for 3 ticks to set Q, then turn S off. Use R to reset. Avoid turning both on together.";

        }else if(!ordered.some(g => g.type === "LED")){
            text =
                "Add an LED to see the output of your circuit.";

        }else{
            text =
                types[ordered[0].type][1] +
                " Right pins send signals. Left pins receive them.";
        }
    }

    note(text,{
        "Close":() => {
            focusPin = null;
            $("note").hidden = true;
            render();
        },

        "Replay tour":startTour
    });

    render();
}

// Generate the left component toolbar.

$("tools").replaceChildren();

for(const [type,[,description,path]] of Object.entries(types)){
    if(type === "NOR") continue;

    const button = document.createElement("button");

    button.dataset.type = type;

    const icon = svg(button,"svg",{
        viewBox:"0 0 62 44"
    });

    svg(icon,"path",{d:path});

    button.append(type);

    button.onmouseenter = button.onfocus = () => {
        const tip = $("tip");

        const rect = button.getBoundingClientRect();

        tip.textContent = type + " · " + description;

        tip.style.left = rect.right + 8 + "px";
        tip.style.top = rect.top + "px";

        tip.hidden = false;
    };

    button.onmouseleave = button.onblur = () => {
        $("tip").hidden = true;
    };

    button.onclick = () => {
        $("tip").hidden = true;

        if(tour){
            lesson(tour + 1);
            return;
        }

        resetSelection();

        tool = type;

        hint("Click an empty spot for " + type + " · Esc cancels");

        render();
    };

    $("tools").appendChild(button);
}

// Convert mouse coordinates into board coordinates.

function coords(event){
    return new DOMPoint(
        event.clientX,
        event.clientY
    ).matrixTransform(
        board.getScreenCTM().inverse()
    );
}

function snap(value,max){
    return Math.min(
        max,
        Math.max(20,Math.round(value / 20) * 20)
    );
}

// Keep components apart.

function free(x,y,ignore){
    return !state.gates.some(g =>
        g.id !== ignore &&
        Math.abs(g.x - x) < 140 &&
        Math.abs(g.y - y) < 100
    );
}

// Wire connection

function connect(id,p){
    if(p === -1){
        source = id;
        tool = null;
        focusPin = null;

        hint("Choose a left input pin · Esc cancels");

    }else if(!source){
        hint("Click a right output pin first");

    }else if(input(id,p)){
        hint("Input occupied. Click the existing wire to remove it.");

    }else{
        remember();

        state.wires.push({
            from:source,
            to:id,
            pin:p
        });

        finish("Wire connected");
        return;
    }

    render();
}

// Place, select and move components.

board.onpointerdown = event => {
    if(event.button !== 0 || drag) return;

    const el = event.target;

    const g = gate(
        Number(el.closest(".part")?.dataset.id)
    );

    const pos = coords(event);

    if(tour){
        practiceClick(el,pos);
        return;
    }

    if(el.hasAttribute("data-pin")){
        connect(g.id,Number(el.dataset.pin));
        return;
    }

    if(el.closest("[data-flip]")){
        remember();

        g.value ^= 1;

        finish(
            timer
                ? "Switch changed"
                : "Switch changed · Step to propagate"
        );

        return;
    }

    if(el.hasAttribute("data-wire")){
        remember();

        state.wires.splice(
            Number(el.dataset.wire),1
        );

        finish("Wire removed");

        return;
    }

    if(g){
        resetSelection();

        selected = g.id;

        drag = {
            id:event.pointerId,
            g,
            x:pos.x - g.x,
            y:pos.y - g.y,
            before:JSON.stringify(state),
            ox:g.x,
            oy:g.y
        };

        board.setPointerCapture(event.pointerId);

        hint(types[g.type][1]);

        render();

    }else if(tool){
        const x = snap(pos.x - 60,860);
        const y = snap(pos.y - 40,400);

        if(!free(x,y)){
            hint("Leave some space between components");
            return;
        }

        remember();

        state.gates.push({
            id:nextId(),
            type:tool,
            x,
            y,
            label:tool,
            value:0
        });

        finish("Component placed · click an output pin to start wiring");

    }else{
        finish("Select a component or click a wire");
    }
};

board.onpointermove = event => {
    if(!drag || drag.id !== event.pointerId) return;

    const point = coords(event);

    const x = snap(point.x - drag.x,860);
    const y = snap(point.y - drag.y,400);

    if(free(x,y,drag.g.id)){
        Object.assign(drag.g,{x,y});

        render();
    }
};

function stopDrag(event){
    if(!drag || drag.id !== event.pointerId) return;

    if(drag.g.x !== drag.ox || drag.g.y !== drag.oy){
        remember(drag.before);
    }

    drag = null;

    render();
    persist();
}

board.onpointerup = stopDrag;
board.onpointercancel = stopDrag;
board.onlostpointercapture = stopDrag;

// Remove a component along with all connected wires.

function deleteSelected(){
    if(!selected || tour || drag){
        hint("Select a component by clicking its body");

        return;
    }

    remember();

    state.wires = state.wires.filter(w =>
        w.from !== selected && w.to !== selected
    );

    state.gates = state.gates.filter(g =>
        g.id !== selected
    );

    finish("Component and attached wires removed");
}

// Validate JSON before opening it.

function validate(s){
    function check(ok){
        if(!ok){
            throw new Error("Invalid circuit");
        }
    }

    const integer = (n,max) =>
        Number.isSafeInteger(n) && n >= 0 && n <= max;

    check(
        s &&
        s.version === 1 &&
        Array.isArray(s.gates) &&
        Array.isArray(s.wires)
    );

    check(
        s.gates.length <= 40 &&
        s.wires.length <= 80 &&
        integer(s.tick,1e12) &&
        [1,2,5,10].includes(s.hz)
    );

    const ids = new Map();
    const pins = new Set();

    for(const g of s.gates){
        check(
            g &&
            integer(g.id,1e9) &&
            g.id > 0 &&
            !ids.has(g.id) &&
            typeof g.type === "string" &&
            Object.hasOwn(types,g.type)
        );

        check(
            typeof g.label === "string" &&
            g.label.length <= 10 &&
            integer(g.value,1)
        );

        check(
            integer(g.x,860) &&
            integer(g.y,400) &&
            g.x >= 20 &&
            g.y >= 20 &&
            g.x % 20 === 0 &&
            g.y % 20 === 0
        );

        ids.set(g.id,g);
    }

    for(const w of s.wires){
        check(
            w &&
            ids.has(w.from) &&
            ids.has(w.to) &&
            ids.get(w.from).type !== "LED"
        );

        check(
            integer(
                w.pin,
                types[ids.get(w.to).type][0] - 1
            )
        );

        const pin = w.to + ":" + w.pin;

        check(!pins.has(pin));

        pins.add(pin);
    }

    return s;
}

function replaceBoard(next){
    if(tour){
        endTour();
    }

    remember();

    state = next;

    run(true);

    finish("Circuit loaded · Undo restores your previous board");
}

// Presets

$("presets").onchange = event => {
    const name = event.target.value;

    event.target.value = "";

    if(name === "Tutorial"){
        startTour();
        return;
    }

    if(!name) return;

    replaceBoard(preset(name));

    if(name === "SR latch"){
        checkCircuit();
    }

    if(name === "Half adder"){
        hint("Try switching A and B to calculate SUM and CARRY");
    }

    if(name === "Clock + LED"){
        hint("Watch the clock alternate between HIGH and LOW");
    }

    if(name === "AND lesson"){
        hint("Turn switch B on to light the LED");
    }
};

// Export

$("exportBtn").onclick = () => {
    const link = document.createElement("a");

    const file = new Blob(
        [JSON.stringify(state,null,2)],
        {type:"application/json"}
    );

    link.href = URL.createObjectURL(file);
    link.download = "gatecraft.json";

    document.body.appendChild(link);

    link.click();
    link.remove();

    setTimeout(() => {
        URL.revokeObjectURL(link.href);
    },2000);

    hint("Circuit exported as gatecraft.json");
};

// Import

$("importBtn").onclick = () => {
    $("file").click();
};

$("file").onchange = async event => {
    const file = event.target.files[0];

    event.target.value = "";

    if(!file) return;

    try{
        if(file.size > 500000){
            throw new Error("File too large");
        }

        const data = JSON.parse(await file.text());

        replaceBoard(validate(data));

        hint("Circuit imported successfully");

    }catch{
        hint("Invalid GateCraft JSON · current board preserved");
    }
};

// Simulation controls

$("help").onclick = help;

$("play").onclick = () => {
    run(true);

    if(tour === 7){
        lesson(8);
    }else{
        hint("Simulation running");
    }
};

$("pause").onclick = () => {
    run(false);

    if(tour === 9){
        lesson(10);
    }else{
        hint("Simulation paused · press Step to advance one tick");
    }
};

$("step").onclick = () => {
    run(false);

    stepSimulation();

    if(tour === 11){
        lesson(12);
    }else{
        hint("Advanced one simulation tick");
    }

    persist();
};

$("speed").onchange = event => {
    state.hz = Number(event.target.value);

    run(Boolean(timer));

    hint("Speed set to " + state.hz + " ticks per second");

    persist();
};

$("undo").onclick = () => {
    historyMove(past,future);
};

$("redo").onclick = () => {
    historyMove(future,past);
};

$("del").onclick = deleteSelected;

// Keyboard shortcuts

window.onkeydown = event => {
    if(
        tour ||
        $("guide").open ||
        drag ||
        event.target.tagName === "SELECT"
    ){
        return;
    }

    if(event.key === "Escape"){
        finish("Selection cleared");
    }

    if(event.key === "Delete"){
        deleteSelected();
    }

    if(event.ctrlKey || event.metaKey){
        const k = event.key.toLowerCase();

        if(k === "z" || k === "y"){
            event.preventDefault();

            const action =
                k === "y" || event.shiftKey
                    ? "redo"
                    : "undo";

            $(action).click();
        }
    }
};

// Clean up and preserve the workspace.

window.onpagehide = () => {
    if(tour && backup){
        try{
            localStorage.setItem(
                key,
                JSON.stringify(backup.state)
            );
        }catch{
            // Storage may be unavailable.
        }
    }else{
        persist();
    }

    clearInterval(timer);
};

window.onpageshow = event => {
    if(event.persisted){
        run(Boolean(timer));
    }
};

// Restore saved circuits.

let restored = null;

try{
    const data = JSON.parse(
        localStorage.getItem(key)
    );

    // Older versions used a half-grid offset.

    for(const g of data?.gates || []){
        if(g.y === 190){
            g.y = 200;
        }
    }

    restored = validate(data);

}catch{
    restored = null;
}

// Start GateCraft

state = restored || preset("Blank board");

run(true);
render();
welcome();