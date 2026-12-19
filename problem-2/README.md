# PixelReplay 🍓

**Script Wars | Problem 2 — 16×16 Pixel Art Studio with Time-Lapse Replay**

PixelReplay is a browser-based pixel art editor where you can draw, erase, fill colours, undo mistakes and replay the entire drawing process.

I wanted to recreate the experience of using a simple desktop painting application with a slightly different visual style. That's how the Strawberry Milk Studio theme came together, with a retro toolbar, pastel colours, pixel hearts and a little strawberry mascot.

The entire editor is built using Vanilla HTML, CSS and JavaScript.

## Live Demo

[Open PixelReplay](https://jahnvibist-bit.github.io/script-war-prac/problem-2/)

## Video Demonstration

[Watch the demo video](https://jahnvibist-bit.github.io/script-war-prac/problem-2/asset/demo.mp4)

## Features

- Interactive 16×16 pixel drawing board
- Single-click and continuous drag painting
- Colour palette with 16 preset colours
- Custom colour picker
- Pencil and Eraser tools
- Paint Bucket using Flood Fill
- Undo and Redo with keyboard shortcuts
- Branching history management
- Animated time-lapse replay
- Adjustable replay speeds of 1x, 2x and 4x
- Clear Board with undo support
- Automatic saving of artwork and history
- Responsive interface

## Tech Stack

- HTML5
- CSS3
- Vanilla JavaScript (ES6+)
- CSS Grid
- Pointer Events
- Local Storage
- Google Fonts for typography

The drawing board is built entirely using DOM elements. No HTML Canvas, external drawing libraries or JavaScript frameworks were used.

## How It Works

### 1. Creating the Drawing Board

The board consists of 256 individual div elements arranged in a 16×16 CSS Grid.

Each pixel has a unique index ranging from 0 to 255.

```javascript
const size = 16;
const totalPixels = size * size;

let board = Array(totalPixels).fill("#ffffff");
```

The `createGrid()` function dynamically creates each pixel and assigns its index using a data attribute.

```javascript
let pixel = document.createElement("div");

pixel.className = "pixel";

pixel.dataset.index = i;
```

The grid layout is handled using CSS.

```css
#grid {
    display: grid;
    grid-template-columns: repeat(16, 1fr);
    grid-template-rows: repeat(16, 1fr);
}
```

The `board` array stores the actual colour of every pixel, while the DOM displays those colours.

### 2. Drawing and Event Delegation

Instead of attaching separate event listeners to all 256 pixels, I attached the pointer event listeners to the parent grid.

The main events are:

| Event | Purpose |
|-------|---------|
| pointerdown | Starts a drawing stroke |
| pointermove | Continues drawing while dragging |
| pointerup | Finishes and records the stroke |
| pointercancel | Handles interrupted pointer interactions |
| lostpointercapture | Prevents the drawing state from getting stuck |

The `getPixelIndex()` function uses the pointer coordinates to find the pixel currently underneath the pointer.

```javascript
let element = document.elementFromPoint(
    event.clientX,
    event.clientY
);
```

I also used pointer capture when drawing begins.

```javascript
grid.setPointerCapture(event.pointerId);
```

This allows the grid to continue receiving pointer events even when the pointer moves outside the drawing area.

The `paintBetween()` function fills in intermediate pixels when the pointer moves quickly, reducing gaps in continuous strokes.

### 3. Undo and Redo

I used two arrays to manage the drawing history.

```javascript
let undoStack = [];
let redoStack = [];
```

Each completed action stores the affected pixel indexes, their previous colours and their new colours.

For example:

```javascript
[
    {
        index: 25,
        before: "#ffffff",
        after: "#ff87a8"
    },
    {
        index: 26,
        before: "#ffffff",
        after: "#ff87a8"
    }
]
```

Both pixels belong to the same stroke, so they are stored together as one action.

When Undo is clicked, the most recent action is removed from `undoStack`. Each affected pixel is restored to its previous colour, and the action is moved to `redoStack`.

Redo performs the opposite operation using the stored `after` colours.

### 4. Branching History

One important part of the Undo and Redo implementation is handling new edits after an Undo.

Suppose I draw three strokes:

```text
A → B → C
```

After undoing C, the current drawing contains A and B.

If I now draw a new stroke D, the history becomes:

```text
A → B → D
```

Stroke C should no longer be available through Redo.

This is handled inside `recordAction()`.

```javascript
function recordAction(action) {

    if (action.length === 0) {
        return;
    }

    undoStack.push(action);

    redoStack = [];

    saveArtwork();

    updateControls();

}
```

Whenever a new action changes the artwork, the previous redo branch is cleared.

### 5. Time-Lapse Replay

The replay feature redraws the artwork from a blank grid, one recorded action at a time.

When replay starts, the application creates a snapshot of the current undo history.

```javascript
replayActions = undoStack.slice();
```

The visible grid is cleared without changing the original `board` array.

```javascript
pixels.forEach(function (pixel) {

    pixel.style.backgroundColor = emptyColour;

});
```

The `replayNext()` function then applies each recorded action in chronological order using `setTimeout()`.

The delay between actions depends on the selected playback speed.

| Replay Speed | Delay Between Actions |
|--------------|-----------------------|
| 1x | 350 ms |
| 2x | 175 ms |
| 4x | 87.5 ms |

```javascript
replayTimer = setTimeout(
    replayNext,
    350 / replaySpeed
);
```

Drawing tools, the colour palette, Undo and Redo are disabled during replay to prevent changes to the artwork.

The speed controls remain available, and Clear Board can safely cancel playback.

### 6. Saving and Restoring Artwork

The `saveArtwork()` function saves the current board and both history stacks to `localStorage`.

```javascript
let artwork = {

    board: board,

    undoStack: undoStack,

    redoStack: redoStack

};

localStorage.setItem(
    storageKey,
    JSON.stringify(artwork)
);
```

The storage key used is:

```javascript
const storageKey = "pixelReplayStudio";
```

When the page is refreshed, `loadArtwork()` retrieves and validates the saved data before restoring it.

This allows the user to continue drawing, undo previous actions, redo available actions and replay the artwork even after refreshing the page.

## Required Questions

### Question 01

**When I drag across 5 cells in one go, what exact data are you pushing to undoStack? And if my mouse moves over the same cell twice during that drag, how do you make sure you don't overwrite its original color?**

I treat one continuous drag as a single action, regardless of how many pixels it covers.

When the pointer goes down, a new Map is created to keep track of the pixels changed during that stroke.

```javascript
currentStroke = new Map();
```

Inside `paintPixel()`, I check whether the pixel has already been recorded in the current stroke.

```javascript
function paintPixel(index) {

    if (index === null || isReplaying) {
        return;
    }

    let colour = currentTool === "eraser"
        ? emptyColour
        : selectedColour;

    if (board[index] === colour) {
        return;
    }

    if (!currentStroke.has(index)) {

        currentStroke.set(index, {

            index: index,

            before: board[index],

            after: colour

        });

    }

    setPixel(index, colour);

}
```

For example, suppose I drag across five white pixels using a pink pencil.

The following array is pushed as one entry into `undoStack`.

```javascript
[
    {
        index: 32,
        before: "#ffffff",
        after: "#ff87a8"
    },
    {
        index: 33,
        before: "#ffffff",
        after: "#ff87a8"
    },
    {
        index: 34,
        before: "#ffffff",
        after: "#ff87a8"
    },
    {
        index: 35,
        before: "#ffffff",
        after: "#ff87a8"
    },
    {
        index: 36,
        before: "#ffffff",
        after: "#ff87a8"
    }
]
```

When the pointer is released, `finishStroke()` converts the Map into an array.

```javascript
let action = Array.from(currentStroke.values());

currentStroke.clear();

if (action.length > 0) {

    recordAction(action);

}
```

The reason I used a Map is that every pixel index acts as a unique key.

If the pointer moves over pixel 34 more than once during the same drag, the application checks whether that pixel has already been recorded.

```javascript
if (!currentStroke.has(index))
```

Since the pixel already exists in the Map, its original colour is preserved. The check for pixels that already have the selected colour also prevents unnecessary edits.

This means that even if I move back and forth over the same five pixels several times, the stroke still contains only the unique pixels that actually changed.

Pressing Undo once restores all five pixels to their original colours.

### Question 02

**For the replay feature, are you reading from undoStack or a separate log? Show me what happens in your code if I change the speed or hit Clear Board while a replay is running.**

I use a snapshot of the current `undoStack` for replay.

There is no separate permanent replay log.

Inside `startReplay()`, I create a shallow copy of the undo history.

```javascript
isReplaying = true;

replayIndex = 0;

replayActions = undoStack.slice();
```

This allows the application to read the actions in chronological order without removing anything from the original undo history.

It also ensures that actions which have been undone or discarded through branching are excluded from the replay.

The actual animation is handled by `replayNext()`.

```javascript
function replayNext() {

    if (!isReplaying) {
        return;
    }

    if (replayIndex >= replayActions.length) {

        stopReplay();

        statusText.textContent = "Replay complete!";

        return;

    }

    let action = replayActions[replayIndex];

    action.forEach(function (change) {

        pixels[change.index].style.backgroundColor =
            change.after;

    });

    replayIndex++;

    let percentage =
        (replayIndex / replayActions.length) * 100;

    replayProgress.style.width = percentage + "%";

    statusText.textContent =
        "Replaying " +
        replayIndex +
        " of " +
        replayActions.length;

    replayTimer = setTimeout(
        replayNext,
        350 / replaySpeed
    );

}
```

#### What happens when the replay speed changes?

The selected speed is stored in `replaySpeed`.

```javascript
replaySpeed = Number(button.dataset.speed);
```

If replay is already running, the existing timer is cancelled and a new timer is scheduled using the updated speed.

```javascript
if (isReplaying) {

    clearTimeout(replayTimer);

    replayTimer = setTimeout(
        replayNext,
        350 / replaySpeed
    );

}
```

For example, changing from 1x to 2x reduces the delay between actions from 350 ms to 175 ms.

The `replayIndex` remains unchanged, so playback continues from the current position instead of starting over.

Cancelling the previous timer also prevents multiple replay timers from running simultaneously.

#### What happens when Clear Board is clicked during replay?

The `clearBoard()` function first checks whether replay is active.

```javascript
if (isReplaying) {

    stopReplay();

}
```

The `stopReplay()` function cancels the pending timer, resets the replay state and restores the actual artwork.

```javascript
function stopReplay() {

    clearTimeout(replayTimer);

    replayTimer = null;

    isReplaying = false;

    replayActions = [];

    replayIndex = 0;

    grid.classList.remove("replaying");

    grid.setAttribute("aria-busy", "false");

    replayTrack.hidden = true;

    replayProgress.style.width = "0%";

    replayBtn.textContent = "▶ Replay";

    renderBoard();

    updateControls();

}
```

Once replay has stopped, the application clears the actual board.

Each affected pixel is recorded with its original colour before being changed to white.

```javascript
action.push({

    index: i,

    before: board[i],

    after: emptyColour

});

setPixel(i, emptyColour);
```

The entire clear operation is saved as one action.

This prevents old replay timers from painting over the cleared board and allows the user to undo the clear operation if it was accidental.

## Optional Feature — Paint Bucket

I implemented a Paint Bucket tool using the Flood Fill algorithm with Breadth-First Search (BFS).

The idea is to start from the selected pixel and find all connected pixels that share its original colour.

The `floodFill()` function uses a queue and a Set.

```javascript
let queue = [startIndex];

let visited = new Set([startIndex]);

let action = [];
```

For each pixel, the algorithm checks its four neighbouring positions:

- Above
- Below
- Left
- Right

```javascript
if (row > 0) {
    neighbours.push(index - size);
}

if (row < size - 1) {
    neighbours.push(index + size);
}

if (column > 0) {
    neighbours.push(index - 1);
}

if (column < size - 1) {
    neighbours.push(index + 1);
}
```

Only neighbouring pixels with the same original colour are added to the queue.

The `visited` Set prevents the same pixel from being processed multiple times.

All affected pixels are grouped into a single history action, so an entire fill can be undone or redone with one click.

## Handling Edge Cases

| Situation | Behaviour |
|-----------|-----------|
| Clicking a single pixel | Records one action if the colour changes |
| Dragging across multiple pixels | Groups the changes into one action |
| Visiting a pixel twice | Preserves its original colour |
| Painting with the same colour | Avoids unnecessary history entries |
| Moving the pointer quickly | Draws intermediate pixels |
| Releasing outside the board | Ends the stroke using pointer capture |
| Browser loses focus | Finishes the active stroke |
| Undo with empty history | Undo button stays disabled |
| Drawing after Undo | Clears the previous redo branch |
| Drawing during replay | Editing is blocked |
| Changing replay speed | Reschedules the next action |
| Clearing during replay | Cancels playback and clears the board |
| Refreshing the page | Restores the artwork and history |
| Storage unavailable | Displays a save error in the interface |

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| Ctrl + Z | Undo |
| Ctrl + Y | Redo |
| Ctrl + Shift + Z | Redo |

## Design

The interface was inspired by classic desktop painting applications.

I kept the drawing tools, history controls, colour palette and replay controls together in a horizontal toolbar so that the drawing board could remain the main focus.

The strawberry milk theme uses pastel pinks, a cream workspace, a gingham background and small pixel decorations.

Active tools and selected colours are highlighted to make it easier to see what is currently being used.

## Project Structure

```text
problem-2/
├── asset/
│   └── demo.mp4
├── index.html
├── style.css
├── script.js
└── README.md
```

## Running Locally

Clone the repository.

```bash
git clone https://github.com/jahnvibist-bit/script-war-prac.git
```

Navigate to the project folder.

```bash
cd script-war-prac/problem-2
```

Open the folder in VS Code and launch `index.html` using Live Server.

Alternatively, if Python is installed, run:

```bash
python -m http.server 5500
```

Open `http://localhost:5500` in your browser.

No additional packages are required.

## How to Test

1. Select a colour and draw a continuous stroke across multiple pixels.
2. Press Undo once and check whether the entire stroke disappears.
3. Press Redo to restore it.
4. Undo again and draw something new to check whether Redo becomes unavailable.
5. Use the Paint Bucket inside a closed shape.
6. Start replay and change the playback speed.
7. Try drawing while replay is active.
8. Click Clear Board during replay.
9. Undo the clear operation.
10. Refresh the page and check whether the artwork and history are restored.

To completely reset the saved artwork and history during testing, run the following in the browser console:

```javascript
localStorage.removeItem("pixelReplayStudio");
location.reload();
```

## Limitations

The editor uses a fixed 16×16 grid as specified in the challenge.

Artwork and history are stored locally in the browser, so they are not automatically shared across devices or browsers. A very long editing history may eventually reach the browser's storage limit.

## What I Learned

- Using event delegation to handle interactions with a dynamically generated grid.
- Tracking pointer movement and handling interrupted drawing actions.
- Using a Map to preserve the original state of edited pixels.
- Managing Undo and Redo history using array stacks.
- Handling branching history when new edits are made.
- Scheduling animations and safely cancelling timers.
- Implementing Flood Fill using Breadth-First Search.
- Saving and restoring application state using localStorage.
