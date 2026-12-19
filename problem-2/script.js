const grid = document.getElementById("grid");
const palette = document.getElementById("palette");

const colourPicker = document.getElementById("colourPicker");
const colourPreview = document.getElementById("colourPreview");
const colourCode = document.getElementById("colourCode");

const undoBtn = document.getElementById("undoBtn");
const redoBtn = document.getElementById("redoBtn");
const clearBtn = document.getElementById("clearBtn");
const replayBtn = document.getElementById("replayBtn");

const statusText = document.getElementById("status");
const strokeCount = document.getElementById("strokeCount");
const saveStatus = document.getElementById("saveStatus");

const replayTrack = document.getElementById("replayTrack");
const replayProgress = document.getElementById("replayProgress");

const tools = document.querySelectorAll(".tool");
const speedButtons = document.querySelectorAll(".speed");

const size = 16;
const totalPixels = size * size;
const emptyColour = "#ffffff";

const storageKey = "pixelReplayStudio";

const colours = [

    "#ff87a8",
    "#ef476f",
    "#ff9d66",
    "#ffd966",

    "#a8de8c",
    "#4cb69b",
    "#8cd7f7",
    "#6495ed",

    "#b99af5",
    "#8354ac",
    "#f5c4dc",
    "#a66b52",

    "#50343f",
    "#85818d",
    "#222222",
    "#ffffff"

];

let board = Array(totalPixels).fill(emptyColour);

let pixels = [];

let selectedColour = colours[0];
let currentTool = "pencil";

let undoStack = [];
let redoStack = [];

let currentStroke = new Map();

let isDrawing = false;
let activePointer = null;
let lastPixel = null;

let isReplaying = false;
let replaySpeed = 1;
let replayTimer = null;

let replayActions = [];
let replayIndex = 0;


// create the 16 x 16 board

function createGrid() {

    let fragment = document.createDocumentFragment();

    for (let i = 0; i < totalPixels; i++) {

        let pixel = document.createElement("div");

        pixel.className = "pixel";

        pixel.dataset.index = i;

        pixel.style.backgroundColor = board[i];

        pixels.push(pixel);

        fragment.appendChild(pixel);

    }

    grid.appendChild(fragment);

}


// create the colour buttons

function createPalette() {

    colours.forEach(function (colour) {

        let swatch = document.createElement("button");

        swatch.type = "button";

        swatch.className = "swatch";

        swatch.dataset.colour = colour;

        swatch.style.backgroundColor = colour;

        swatch.title = colour.toUpperCase();

        swatch.setAttribute(
            "aria-label",
            "Select colour " + colour
        );

        swatch.setAttribute("aria-pressed", "false");

        palette.appendChild(swatch);

    });

}


// update the whole board

function renderBoard() {

    for (let i = 0; i < totalPixels; i++) {

        pixels[i].style.backgroundColor = board[i];

    }

}


// update just one pixel

function setPixel(index, colour) {

    board[index] = colour;

    pixels[index].style.backgroundColor = colour;

}


// select a colour

function selectColour(colour) {

    if (isReplaying || isDrawing) {
        return;
    }

    selectedColour = colour.toLowerCase();

    colourPreview.style.backgroundColor = selectedColour;

    colourCode.textContent = selectedColour.toUpperCase();

    colourPicker.value = selectedColour;

    let swatches = palette.querySelectorAll(".swatch");

    swatches.forEach(function (swatch) {

        let selected =
            swatch.dataset.colour === selectedColour;

        swatch.classList.toggle("selected", selected);

        swatch.setAttribute(
            "aria-pressed",
            String(selected)
        );

    });

    // selecting a colour switches the eraser back to pencil

    if (currentTool === "eraser") {

        selectTool("pencil");

    }

}


// one listener for the entire colour palette

palette.addEventListener("click", function (event) {

    let swatch = event.target.closest(".swatch");

    if (!swatch) {
        return;
    }

    selectColour(swatch.dataset.colour);

});


colourPicker.addEventListener("input", function () {

    selectColour(colourPicker.value);

});


// select a drawing tool

function selectTool(tool) {

    if (isDrawing || isReplaying) {
        return;
    }

    currentTool = tool;

    tools.forEach(function (button) {

        let selected = button.dataset.tool === tool;

        button.classList.toggle("active", selected);

        button.setAttribute(
            "aria-pressed",
            String(selected)
        );

    });

    grid.classList.toggle(
        "erasing",
        tool === "eraser"
    );

    grid.classList.toggle(
        "filling",
        tool === "bucket"
    );

    if (tool === "pencil") {

        statusText.textContent = "Pencil selected";

    } else if (tool === "eraser") {

        statusText.textContent = "Eraser selected";

    } else {

        statusText.textContent = "Fill selected";

    }

}


tools.forEach(function (button) {

    button.addEventListener("click", function () {

        selectTool(button.dataset.tool);

    });

});


// find the pixel under the pointer

function getPixelIndex(event) {

    let element = document.elementFromPoint(
        event.clientX,
        event.clientY
    );

    if (
        !element ||
        !element.classList.contains("pixel") ||
        !grid.contains(element)
    ) {

        return null;

    }

    return Number(element.dataset.index);

}


// paint a single pixel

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

    // remember the original colour only once

    if (!currentStroke.has(index)) {

        currentStroke.set(index, {

            index: index,

            before: board[index],

            after: colour

        });

    }

    setPixel(index, colour);

}


// fill the gaps when the pointer moves quickly

function paintBetween(start, end) {

    let startX = start % size;
    let startY = Math.floor(start / size);

    let endX = end % size;
    let endY = Math.floor(end / size);

    let distanceX = endX - startX;
    let distanceY = endY - startY;

    let steps = Math.max(
        Math.abs(distanceX),
        Math.abs(distanceY)
    );

    if (steps === 0) {

        paintPixel(end);

        return;

    }

    for (let i = 1; i <= steps; i++) {

        let x = Math.round(
            startX + distanceX * i / steps
        );

        let y = Math.round(
            startY + distanceY * i / steps
        );

        let index = y * size + x;

        paintPixel(index);

    }

}


// start drawing

grid.addEventListener("pointerdown", function (event) {

    if (
        isReplaying ||
        isDrawing ||
        event.button !== 0 ||
        !event.isPrimary
    ) {

        return;

    }

    let index = getPixelIndex(event);

    if (index === null) {
        return;
    }

    event.preventDefault();

    if (currentTool === "bucket") {

        floodFill(index);

        return;

    }

    isDrawing = true;

    activePointer = event.pointerId;

    lastPixel = index;

    currentStroke = new Map();

    grid.setPointerCapture(event.pointerId);

    paintPixel(index);

    statusText.textContent =
        currentTool === "eraser"
            ? "Erasing..."
            : "Drawing...";

    updateControls();

});


// continue drawing while dragging

grid.addEventListener("pointermove", function (event) {

    if (
        !isDrawing ||
        isReplaying ||
        event.pointerId !== activePointer
    ) {

        return;

    }

    if (event.buttons === 0) {

        finishStroke();

        return;

    }

    let index = getPixelIndex(event);

    // don't draw outside the board

    if (index === null) {

        lastPixel = null;

        return;

    }

    if (lastPixel === null) {

        paintPixel(index);

    } else {

        paintBetween(lastPixel, index);

    }

    lastPixel = index;

});


// finish the complete drag as one action

function finishStroke() {

    if (!isDrawing) {
        return;
    }

    isDrawing = false;

    let pointer = activePointer;

    activePointer = null;

    lastPixel = null;

    if (
        pointer !== null &&
        grid.hasPointerCapture(pointer)
    ) {

        grid.releasePointerCapture(pointer);

    }

    let action = Array.from(currentStroke.values());

    currentStroke.clear();

    if (action.length > 0) {

        recordAction(action);

        statusText.textContent =
            currentTool === "eraser"
                ? "Pixels erased"
                : "Stroke added";

    } else {

        statusText.textContent = "Ready to draw!";

    }

    updateControls();

}


// pointer capture also handles release outside the board

grid.addEventListener("pointerup", function (event) {

    if (
        !isDrawing ||
        event.pointerId !== activePointer
    ) {
        return;
    }

    // include the final pixel

    let index = getPixelIndex(event);

    if (index !== null) {

        if (lastPixel !== null) {

            paintBetween(lastPixel, index);

        } else {

            paintPixel(index);

        }

    }

    finishStroke();

});


grid.addEventListener("pointercancel", function (event) {

    if (event.pointerId === activePointer) {

        finishStroke();

    }

});


grid.addEventListener(
    "lostpointercapture",
    function (event) {

        if (event.pointerId === activePointer) {

            finishStroke();

        }

    }
);


// stop drawing if the browser loses focus

window.addEventListener("blur", finishStroke);


// save a completed action

function recordAction(action) {

    if (action.length === 0) {
        return;
    }

    undoStack.push(action);

    // a new edit creates a new history branch

    redoStack = [];

    saveArtwork();

    updateControls();

}


// undo the most recent action

function undo() {

    if (
        isReplaying ||
        isDrawing ||
        undoStack.length === 0
    ) {

        return;

    }

    let action = undoStack.pop();

    action.forEach(function (change) {

        setPixel(
            change.index,
            change.before
        );

    });

    redoStack.push(action);

    statusText.textContent = "Undone";

    saveArtwork();

    updateControls();

}


// redo an action

function redo() {

    if (
        isReplaying ||
        isDrawing ||
        redoStack.length === 0
    ) {

        return;

    }

    let action = redoStack.pop();

    action.forEach(function (change) {

        setPixel(
            change.index,
            change.after
        );

    });

    undoStack.push(action);

    statusText.textContent = "Redone";

    saveArtwork();

    updateControls();

}


undoBtn.addEventListener("click", undo);

redoBtn.addEventListener("click", redo);


// keyboard shortcuts

document.addEventListener("keydown", function (event) {

    if (!event.ctrlKey && !event.metaKey) {
        return;
    }

    let key = event.key.toLowerCase();

    if (key !== "z" && key !== "y") {
        return;
    }

    event.preventDefault();

    if (isReplaying || isDrawing) {
        return;
    }

    if (key === "z" && !event.shiftKey) {

        undo();

    } else if (
        key === "y" ||
        (key === "z" && event.shiftKey)
    ) {

        redo();

    }

});


// optional paint bucket

function floodFill(startIndex) {

    if (isReplaying || isDrawing) {
        return;
    }

    let originalColour = board[startIndex];

    if (originalColour === selectedColour) {
        return;
    }

    let queue = [startIndex];

    let visited = new Set([startIndex]);

    let action = [];

    let position = 0;

    while (position < queue.length) {

        let index = queue[position];

        position++;

        let row = Math.floor(index / size);

        let column = index % size;

        if (board[index] !== originalColour) {
            continue;
        }

        action.push({

            index: index,

            before: originalColour,

            after: selectedColour

        });

        setPixel(index, selectedColour);

        let neighbours = [];

        // check the four neighbouring pixels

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

        neighbours.forEach(function (next) {

            if (
                !visited.has(next) &&
                board[next] === originalColour
            ) {

                visited.add(next);

                queue.push(next);

            }

        });

    }

    recordAction(action);

    statusText.textContent = "Area filled";

}


// clear the board

function clearBoard() {

    if (isDrawing) {
        return;
    }

    // cancel the timer before changing the artwork

    if (isReplaying) {

        stopReplay();

    }

    let action = [];

    for (let i = 0; i < totalPixels; i++) {

        if (board[i] !== emptyColour) {

            action.push({

                index: i,

                before: board[i],

                after: emptyColour

            });

            setPixel(i, emptyColour);

        }

    }

    // clearing the board can also be undone

    if (action.length > 0) {

        recordAction(action);

    }

    statusText.textContent = "Board cleared";

    updateControls();

}


clearBtn.addEventListener("click", clearBoard);


// change replay speed

speedButtons.forEach(function (button) {

    button.addEventListener("click", function () {

        replaySpeed = Number(button.dataset.speed);

        speedButtons.forEach(function (item) {

            let selected = item === button;

            item.classList.toggle("active", selected);

            item.setAttribute(
                "aria-pressed",
                String(selected)
            );

        });

        // reschedule the next stroke at the new speed

        if (isReplaying) {

            clearTimeout(replayTimer);

            replayTimer = setTimeout(
                replayNext,
                350 / replaySpeed
            );

        }

    });

});


// start the time-lapse

function startReplay() {

    if (
        isDrawing ||
        isReplaying ||
        undoStack.length === 0
    ) {

        return;

    }

    isReplaying = true;

    replayIndex = 0;

    // copy the current history without changing it

    replayActions = undoStack.slice();

    // clear only the visible grid

    pixels.forEach(function (pixel) {

        pixel.style.backgroundColor = emptyColour;

    });

    grid.classList.add("replaying");

    grid.setAttribute("aria-busy", "true");

    replayTrack.hidden = false;

    replayProgress.style.width = "0%";

    replayBtn.textContent = "Replaying...";

    statusText.textContent = "Starting replay...";

    updateControls();

    replayTimer = setTimeout(
        replayNext,
        350 / replaySpeed
    );

}


// replay one complete stroke at a time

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


// stop replay and restore the actual artwork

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


replayBtn.addEventListener("click", startReplay);


// save artwork and both history stacks

function saveArtwork() {

    let artwork = {

        board: board,

        undoStack: undoStack,

        redoStack: redoStack

    };

    try {

        localStorage.setItem(
            storageKey,
            JSON.stringify(artwork)
        );

        saveStatus.textContent = "Saved locally";

        saveStatus.classList.remove("failed");

    } catch {

        saveStatus.textContent = "Couldn't save locally";

        saveStatus.classList.add("failed");

    }

}


// check saved colours and actions before loading them

function validColour(colour) {

    return (
        typeof colour === "string" &&
        /^#[0-9a-f]{6}$/i.test(colour)
    );

}


function validHistory(history) {

    if (!Array.isArray(history)) {
        return false;
    }

    return history.every(function (action) {

        return (
            Array.isArray(action) &&
            action.length > 0 &&
            action.every(function (change) {

                return (
                    change !== null &&
                    typeof change === "object" &&
                    Number.isInteger(change.index) &&
                    change.index >= 0 &&
                    change.index < totalPixels &&
                    validColour(change.before) &&
                    validColour(change.after)
                );

            })
        );

    });

}


// restore the artwork after refreshing

function loadArtwork() {

    try {

        let saved = localStorage.getItem(storageKey);

        if (!saved) {

            saveStatus.textContent = "Ready to save";

            return;

        }

        let artwork = JSON.parse(saved);

        if (
            !artwork ||
            !Array.isArray(artwork.board) ||
            artwork.board.length !== totalPixels ||
            !artwork.board.every(validColour) ||
            !validHistory(artwork.undoStack) ||
            !validHistory(artwork.redoStack)
        ) {

            throw new Error("Invalid artwork");

        }

        board = artwork.board;

        undoStack = artwork.undoStack;

        redoStack = artwork.redoStack;

        statusText.textContent = "Artwork restored";

        saveStatus.textContent = "Saved locally";

    } catch {

        saveStatus.textContent = "Couldn't load artwork";

        saveStatus.classList.add("failed");

    }

}


// enable and disable controls when needed

function updateControls() {

    let locked = isDrawing || isReplaying;

    undoBtn.disabled =
        locked || undoStack.length === 0;

    redoBtn.disabled =
        locked || redoStack.length === 0;

    replayBtn.disabled =
        locked || undoStack.length === 0;

    // clear is allowed to cancel an ongoing replay

    clearBtn.disabled =
        isDrawing ||
        (!isReplaying &&
            board.every(colour => colour === emptyColour));

    colourPicker.disabled = locked;

    tools.forEach(function (button) {

        button.disabled = locked;

    });

    palette.querySelectorAll(".swatch").forEach(
        function (swatch) {

            swatch.disabled = locked;

        }
    );

    let count = undoStack.length;

    strokeCount.textContent =
        count + (count === 1 ? " stroke" : " strokes");

}


// set everything up

loadArtwork();

createGrid();

createPalette();

selectColour(selectedColour);

updateControls();