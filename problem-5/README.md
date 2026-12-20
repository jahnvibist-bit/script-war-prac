# GateCraft — Midnight Workbench ⚡

**Script Wars 2026 | Problem 5 | Difficult (400 Points)**

GateCraft is an interactive digital logic simulator built using Vanilla JavaScript. It lets users place logic gates, connect wires, experiment with different inputs and observe how signals move through a circuit.

I wanted the workspace to feel like a small electronics workbench where someone could sit down and experiment. That's where the wooden desk, green circuit mat and warm lighting came from.

I also added a guided tutorial because someone using a logic simulator for the first time might not immediately know where to start.

## Live Demo

[Open GateCraft](https://jahnvibist-bit.github.io/script-war-prac/problem-5/)

## Demo Video

[Watch the demonstration](https://jahnvibist-bit.github.io/script-war-prac/problem-5/asset/demo.mp4)

## Features

### Checkpoint 1 — Workspace & Wiring

- Fixed-grid circuit workspace.
- Interactive SVG components.
- Drag and drop with grid snapping.
- Output-to-input wire connections.
- Individual wire deletion.
- Automatic removal of connected wires when deleting a component.
- Visual HIGH and LOW signal indicators.
- Component descriptions on hover.

### Checkpoint 2 — Feedback-Safe Tick Engine

- Double-buffered simulation.
- Play, Pause and Single-Step controls.
- Adjustable simulation speed.
- Live tick counter.
- Feedback circuit support.
- Working SR-Latch preset.

### Checkpoint 3 — Save, Load & Presets

- Export circuits as JSON files.
- Import previously saved circuits.
- Automatic workspace saving using localStorage.
- JSON validation before loading a circuit.
- Unique component ID generation.
- Ready-made sample circuits.

## Optional Features

### Clock Pulse

The Clock component automatically switches between HIGH and LOW on every simulation tick.

Connecting it to an LED creates a blinking circuit. Two ticks make up one complete clock cycle.

### Undo and Redo

Circuit edits can be undone and restored using the toolbar or keyboard shortcuts.

I store snapshots of the circuit before editing it. The history is limited to 60 snapshots, and making a new edit clears the redo history.

Simulation ticks are not stored as individual undo actions.

## Beginner-Friendly Features

### Guided Tutorial

The interactive tutorial walks users through building their first circuit.

Instead of asking users to read a long set of instructions, the tutorial highlights the next action directly on the workspace.

Users learn how to:

- Place a Toggle Input.
- Place an LED.
- Connect two components.
- Start the simulation.
- Change a signal.
- Pause the simulation.
- Advance the circuit by one tick.

The tutorial runs on a separate practice board so users can explore it without losing their existing circuit.

### Need Help?

The help menu includes a tool manual, a guided tutorial and a circuit checker.

The circuit checker examines the current workspace and provides suggestions for situations such as:

- An unconnected input.
- A missing LED.
- A paused simulation.
- An incomplete wire connection.
- An AND gate receiving a LOW input.

Where applicable, the relevant pin is highlighted on the board.

## Tech Stack

- HTML5
- CSS3
- Vanilla JavaScript (ES6+)
- SVG
- Pointer Events
- JSON
- localStorage

No external frameworks, graph libraries or simulation engines were used.

## How to Run

1. Clone the repository or download the project.
2. Open the `problem-5` folder.
3. Open `index.html` in a modern browser or use VS Code Live Server.
4. Start the guided tutorial or explore the workspace.

No installation or additional dependencies are required.

## Building a Circuit

1. Select a component from the left toolbar.
2. Click an empty position on the grid to place it.
3. Drag the component body to reposition it.
4. Click the output pin on the right side of a component.
5. Click an input pin on the left side of another component.
6. Press Play and experiment with the toggle switches.

Click an existing wire to remove it. To delete a component, select its body and use the Delete button.

## Understanding the Components

| Component | Purpose |
|---|---|
| Toggle | Manually switches between 0 and 1 |
| AND | Outputs 1 when both inputs are 1 |
| OR | Outputs 1 when at least one input is 1 |
| NOT | Inverts the input |
| XOR | Outputs 1 when the inputs are different |
| LED | Displays the incoming signal |
| Clock | Alternates between 0 and 1 every tick |
| NOR | Outputs 1 when both inputs are 0 and is used internally in the SR-Latch preset |

## Simulation Controls

| Control | Function |
|---|---|
| Play | Runs the simulation continuously |
| Pause | Freezes simulation updates |
| Step +1 | Advances the simulation by exactly one tick |
| Speed | Changes the number of ticks per second |
| Tick Counter | Displays completed simulation ticks |
| Undo | Reverses the previous edit |
| Redo | Restores an undone edit |
| Import JSON | Opens a saved circuit |
| Export JSON | Downloads the current circuit |
| Delete | Removes the selected component |

Available simulation speeds are 1 Hz, 2 Hz, 5 Hz and 10 Hz.

## Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| Ctrl + Z | Undo |
| Ctrl + Y | Redo |
| Ctrl + Shift + Z | Redo |
| Delete | Remove selected component |
| Escape | Cancel selection or pending wiring |

## Signal Indicators

| Signal | Appearance |
|---|---|
| HIGH (1) | Mint green wire and active pin |
| LOW (0) | Grey wire and inactive pin |
| Active LED | Glowing green |
| Inactive LED | Dim grey |
| Highlighted pin | Golden outline |

## Sample Circuits

### 1. AND Circuit

A simple circuit with two Toggle Inputs, an AND gate and an LED.

The LED turns on only when both switches are on.

### 2. Half Adder

The Half Adder uses an XOR gate for SUM and an AND gate for CARRY.

| A | B | SUM | CARRY |
|---|---|---|---|
| 0 | 0 | 0 | 0 |
| 0 | 1 | 1 | 0 |
| 1 | 0 | 1 | 0 |
| 1 | 1 | 0 | 1 |

Allow the signals a few ticks to propagate after changing the inputs.

### 3. SR-Latch

The SR-Latch uses two cross-connected NOR gates to store one bit of information.

This was particularly useful for testing whether the simulation could handle feedback loops safely.

| S | R | Result |
|---|---|---|
| 0 | 0 | Hold the previous stable state |
| 1 | 0 | Set Q to 1 |
| 0 | 1 | Reset Q to 0 |
| 1 | 1 | Invalid input combination |

To try it:

1. Load the SR-Latch preset.
2. Turn S on for at least three ticks.
3. Turn S off.
4. Notice that Q remains on.
5. Turn R on for at least three ticks.
6. Turn R off.
7. Notice that Q remains off.

Both inputs should not be activated together during normal operation.

### 4. Clock + LED

A Clock component connected to an LED.

This preset demonstrates automatic signal changes, simulation speed and single-step execution.

## How the Simulation Works

The circuit is stored as a collection of gates and wires.

Each gate has an ID, a component type, a position, a label and its current output value.

Each wire stores the ID of its source gate, destination gate and destination input pin.

When a simulation tick runs, the application:

1. Takes a snapshot of the current gate outputs.
2. Collects the input values for every connected gate.
3. Calculates the next output of every gate.
4. Applies all calculated outputs together.
5. Updates the circuit display.

This allows signals to travel through the circuit one stage at a time.

## Mandatory README Questions

### Question 1

**Open your stepSimulation function and walk me through two ticks of an SR-Latch using your actual variables. What would break in your code if you updated the wire values directly instead of using a second buffer?**

The first thing I wanted to avoid was evaluating a gate by recursively asking another gate for its output.

That approach becomes a problem in an SR-Latch because the two NOR gates depend on each other.

I used a double-buffered approach inside `stepSimulation()`.

First, I store a snapshot of all current gate outputs in a Map called `old`.

```javascript
const old = new Map(
    state.gates.map(g => [g.id,g.value])
);
```

I then create an `inputs` Map and collect the input values using the wires.

```javascript
const inputs = new Map(
    state.gates.map(g => [g.id,[0,0]])
);

for(const wire of state.wires){
    const values = inputs.get(wire.to);

    if(values){
        values[wire.pin] = old.get(wire.from) ?? 0;
    }
}
```

The wires store connection information. Their signal values are obtained from their source gates.

The next output values are stored separately in another Map called `next`.

The NOR operation used in the simulation is:

```javascript
NOR:1 - (a | b)
```

Once all the outputs have been calculated, I update the actual gate values.

```javascript
for(const g of state.gates){
    g.value = next.get(g.id);
}

state.tick++;
```

#### Walking through two ticks

The SR-Latch preset created in `preset()` uses the following component IDs.

| ID | Component | Initial value |
|---|---|---|
| 1 | R Toggle | 0 |
| 2 | S Toggle | 0 |
| 3 | NOR gate producing Q | 0 |
| 4 | NOR gate producing Q′ | 1 |
| 5 | Q LED | 0 |
| 6 | Q′ LED | 1 |

The two NOR gates are cross-connected using:

```javascript
link(1,3);
link(4,3,1);

link(3,4);
link(2,4,1);
```

Suppose I turn S on while keeping R off.

Before the first tick, the relevant values in `old` are:

```javascript
old.get(1) // R = 0
old.get(2) // S = 1
old.get(3) // Q = 0
old.get(4) // Q' = 1
```

#### Tick 1

Gate 3 reads R and the previous output of Gate 4.

```javascript
inputs.get(3) // [0,1]
```

Its next output becomes:

```javascript
1 - (0 | 1) // 0
```

Gate 4 reads the previous output of Gate 3 and S.

```javascript
inputs.get(4) // [0,1]
```

Its next output becomes:

```javascript
1 - (0 | 1) // 0
```

After applying the `next` buffer:

```javascript
gate(3).value // 0
gate(4).value // 0
```

Both NOR outputs are temporarily LOW while the signal propagates.

#### Tick 2

A fresh snapshot is created from the updated circuit.

Gate 3 now reads:

```javascript
inputs.get(3) // [0,0]
```

Its next output becomes:

```javascript
1 - (0 | 0) // 1
```

Gate 4 reads:

```javascript
inputs.get(4) // [0,1]
```

Its next output becomes:

```javascript
1 - (0 | 1) // 0
```

After the second tick:

```javascript
gate(3).value // Q = 1
gate(4).value // Q' = 0
```

The latch has reached its Set state.

| Stage | S | R | Q | Q′ |
|---|---|---|---|---|
| Initial | 0 | 0 | 0 | 1 |
| S switched on | 1 | 0 | 0 | 1 |
| Tick 1 | 1 | 0 | 0 | 0 |
| Tick 2 | 1 | 0 | 1 | 0 |
| Stable hold | 0 | 0 | 1 | 0 |

The LEDs also read the previous tick, so they need one additional tick to display the updated gate outputs.

When S returns to 0, the feedback connections preserve the stable state.

#### What would break without the second buffer?

If I updated the source values immediately and allowed later gates to read those changes during the same tick, the result could depend on the order of gates in the array.

One gate might read a value from the previous tick while another reads a value calculated during the current tick.

This would make signal propagation inconsistent and feedback behaviour harder to predict.

Recursive evaluation would introduce another problem. Gate 3 would request Gate 4's output, which would request Gate 3's output again, potentially causing a stack overflow.

Using `old` and `next` keeps each simulation round independent of the gate evaluation order.

Feedback circuits may still oscillate depending on their wiring and inputs, but each tick completes without recursively evaluating the circuit.

---

### Question 2

**When I delete a gate that has 3 wires attached, show me everything you clean up in your state and on the screen. Also, after I import a saved JSON file and place a new gate, how do you stop its ID from clashing with the imported ones?**

#### Deleting a gate

The `deleteSelected()` function handles component deletion.

Before changing the circuit, I call `remember()` so that the action can be undone.

Suppose an AND gate has two incoming wires and one outgoing wire.

If its ID is 3, the connections could look like this:

```javascript
[
    {from:1,to:3,pin:0},
    {from:2,to:3,pin:1},
    {from:3,to:4,pin:0}
]
```

The selected gate's ID is stored in `selected`.

I remove every wire where the selected gate is either the source or the destination.

```javascript
state.wires = state.wires.filter(w =>
    w.from !== selected && w.to !== selected
);
```

This removes all three connections.

The component itself is then removed from the gates array.

```javascript
state.gates = state.gates.filter(g =>
    g.id !== selected
);
```

Finally, I call:

```javascript
finish("Component and attached wires removed");
```

The `finish()` function handles the remaining cleanup.

```javascript
function finish(text){
    resetSelection();

    hint(text);
    render();
    persist();
}
```

`resetSelection()` clears the following temporary state:

```javascript
selected = null;
tool = null;
source = null;
focusPin = null;
drag = null;
```

It also hides the notebook message.

During rendering, the old SVG wires and component elements are removed.

```javascript
$("lines").replaceChildren();
$("nodes").replaceChildren();
```

The remaining circuit is then drawn using the updated `state.gates` and `state.wires` arrays.

This removes the deleted gate, its pins and its attached wires from the screen.

Disconnected inputs default to 0 during the next simulation tick.

The updated circuit is saved to localStorage through `persist()`.

#### Preventing ID collisions after importing JSON

I use the `nextId()` function whenever a new component is placed.

```javascript
function nextId(){
    return Math.max(
        0,
        ...state.gates.map(g => g.id)
    ) + 1;
}
```

Instead of using the number of components as the next ID, I look for the highest existing ID.

For example, an imported circuit might contain these IDs:

```javascript
[1,2,5,8,12]
```

The next component receives ID 13.

This also works when some earlier components have been deleted.

Before accepting an imported circuit, `validate()` checks for duplicate IDs, unsupported gate types, invalid pin connections and references to missing components.

The existing workspace is replaced only after successful validation.

## JSON Schema

The circuit is exported as a JSON object containing the gate list, wire list and simulation settings.

### Circuit Object

| Property | Type | Description |
|---|---|---|
| version | Number | Circuit format version, currently 1 |
| gates | Array | Components placed on the board |
| wires | Array | Connections between components |
| tick | Number | Number of completed simulation ticks |
| hz | Number | Simulation speed in ticks per second |

### Gate Object

| Property | Type | Description |
|---|---|---|
| id | Integer | Unique positive component identifier |
| type | String | Component type |
| x | Integer | Horizontal grid position |
| y | Integer | Vertical grid position |
| label | String | Component display label |
| value | Integer | Current signal value, either 0 or 1 |

Supported types:

```text
Toggle
AND
OR
NOT
XOR
LED
Clock
NOR
```

### Wire Object

| Property | Type | Description |
|---|---|---|
| from | Integer | Source component ID |
| to | Integer | Destination component ID |
| pin | Integer | Destination input pin index |

Input pins use zero-based indexing.

For a two-input gate:

- `pin: 0` represents the first input.
- `pin: 1` represents the second input.

Each input pin accepts one incoming connection. A single output can connect to multiple components.

### Example JSON File

The following example represents a Toggle Input connected to an LED.

```json
{
  "version": 1,
  "gates": [
    {
      "id": 1,
      "type": "Toggle",
      "x": 220,
      "y": 180,
      "label": "Toggle",
      "value": 1
    },
    {
      "id": 2,
      "type": "LED",
      "x": 660,
      "y": 180,
      "label": "LED",
      "value": 1
    }
  ],
  "wires": [
    {
      "from": 1,
      "to": 2,
      "pin": 0
    }
  ],
  "tick": 12,
  "hz": 2
}
```

This JSON can be saved as a `.json` file and imported into GateCraft.

## Import Validation

The `validate()` function checks that:

- The file uses the supported circuit version.
- Gates and wires are valid arrays.
- Component IDs are unique.
- Gate types are supported.
- Signal values are either 0 or 1.
- Coordinates are within the board boundaries and aligned to the grid.
- Every wire references existing components.
- Input pin indices are valid.
- An input pin does not receive multiple incoming wires.
- LEDs are not used as signal sources.
- The simulation speed is supported.

Invalid files are rejected without replacing the existing workspace.

## Data Persistence

The current circuit is stored in localStorage using the key:

```javascript
gatecraft.v1
```

The application saves the circuit after edits, periodically during simulation and when leaving the page.

When the application is reopened, it attempts to restore the saved circuit.

Tutorial progress is kept separate from the user's original workspace.

Users can also export their circuits as JSON files to move them between browsers or devices.

## Implementation Limits

- The SVG workspace uses a fixed 1000 × 500 coordinate system.
- Components snap to a 20-unit grid.
- Undo history stores up to 60 snapshots.
- Imported circuits support up to 40 components and 80 wires.
- JSON imports are limited to 500,000 bytes.
- Simulation speeds are limited to 1, 2, 5 and 10 Hz.

## Project Structure

```text
problem-5/
├── index.html
├── style.css
├── script.js
├── README.md
└── asset/
    └── demo.mp4
```

## What I Learned

The most interesting part of this project was getting the SR-Latch to work.

A normal logic gate is fairly straightforward to calculate, but things become more interesting when two gates depend on each other's outputs.

Working through the circuit one tick at a time helped me understand signal propagation, feedback and how a circuit can remember its previous state.

I also learned that building an interactive workspace involves a lot of small details, such as keeping wires attached while moving components, removing old connections and restoring a saved circuit without creating duplicate IDs.

The guided tutorial was my way of making the simulator a little easier to explore for someone who is just getting started with digital electronics.

---

Built for Script Wars 2026.

GitHub: [jahnvibist-bit](https://github.com/jahnvibist-bit)
