const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const windowId = document.getElementById("windowId");
const statusText = document.getElementById("status");
const resetBtn = document.getElementById("resetBtn");
const openBtn = document.getElementById("openBtn");
const portal = document.getElementById("portal");
const hint = document.getElementById("hint");
const dot = document.getElementById("dot");

const id = crypto.randomUUID();
const channel = new BroadcastChannel("portaltab-sync");
const startedAt = performance.timeOrigin;

windowId.textContent = "ID " + id.slice(0, 4).toUpperCase();

const radius = 21;
const grabArea = radius + 25;
const maxSpeed = 650;
const heartbeatDelay = 250;
const timeout = 1500;

let width = 0;
let height = 0;

let peer = null;
let lastSeen = 0;
let secondWindow = null;
let openingTimer = null;

let portalSide = null;
let portalTop = 0;
let portalBottom = 0;

let ball = null;
let trail = [];
let dragging = false;
let pointerId = null;
let samples = [];

let lastFrame = performance.now();
let animationId;
let heartbeatTimer;
let stopped = false;

let disconnected = false;
let popupBlocked = false;

// Only one window should own the ball.
let owner = id;
let version = 0;
let lastWriter = id;

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

// Open the same page in a second browser window.
function openWindow() {
    if (peer) return;

    if (secondWindow && !secondWindow.closed) {
        secondWindow.focus();
        return;
    }

    const availableWidth = screen.availWidth;
    const availableHeight = screen.availHeight;

    const newWidth = Math.floor(availableWidth / 2);
    const newHeight = Math.floor(availableHeight * 0.9);

    const left = (screen.availLeft || 0) + newWidth;
    const top = screen.availTop || 0;

    const features = [
        "popup=yes",
        "resizable=yes",
        "scrollbars=no",
        "width=" + newWidth,
        "height=" + newHeight,
        "left=" + left,
        "top=" + top
    ].join(",");

    secondWindow = window.open(
        window.location.href,
        "PortalTab-" + id,
        features
    );

    if (!secondWindow) {
        popupBlocked = true;
        updateHint();
        return;
    }

    popupBlocked = false;
    openBtn.disabled = true;
    openBtn.textContent = "Opening...";

    clearTimeout(openingTimer);

    openingTimer = setTimeout(function () {
        openBtn.disabled = false;
        openBtn.textContent = "+ Open Window";
    }, 2000);
}

openBtn.addEventListener("click", openWindow);

// Find the canvas position on the desktop.
function getBounds() {
    const rect = canvas.getBoundingClientRect();

    const border = Math.max(
        0,
        (window.outerWidth - window.innerWidth) / 2
    );

    const topBar = Math.max(
        0,
        window.outerHeight - window.innerHeight - border
    );

    return {
        x: window.screenX + border + rect.left,
        y: window.screenY + topBar + rect.top,
        width: rect.width,
        height: rect.height
    };
}

function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const scale = window.devicePixelRatio || 1;

    width = rect.width;
    height = rect.height;

    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);

    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    if (ball) {
        ball.x = clamp(ball.x, radius, Math.max(radius, width - radius));
        ball.y = clamp(ball.y, radius, Math.max(radius, height - radius));
    }

    trail = [];
    updatePortal();
    sendHeartbeat();
}

// Instructions change depending on what's happening.
function updateHint() {
    let text;

    if (popupBlocked && !peer) {
        text = "Allow pop-ups or open this URL in another window.";
    } else if (dragging) {
        text = "Release to launch!";
    } else if (!peer && disconnected) {
        text = "Window disconnected. Open another to reconnect.";
    } else if (!peer) {
        text = "Open a second window to connect";
    } else if (!portalSide) {
        text = "Place both windows side by side";
    } else if (ball && owner === id) {
        text = "Grab the ball and flick to launch";
    } else {
        text = "Ball is in the other window";
    }

    if (hint.textContent !== text) {
        hint.textContent = text;
    }
}

// Share the window's current position.
function sendHeartbeat(type = "heartbeat") {
    if (stopped) return;

    channel.postMessage({
        type,
        id,
        startedAt,
        bounds: getBounds(),
        owner,
        version,
        writer: lastWriter,
        timestamp: Date.now()
    });
}

// Check which side of the window is connected.
function updatePortal() {
    portalSide = null;
    portal.className = "";
    dot.className = "";

    openBtn.hidden = Boolean(peer);

    if (!peer) {
        statusText.textContent = "Waiting";
        updateHint();
        return;
    }

    const mine = getBounds();
    const other = peer.bounds;

    const rightGap = other.x - (mine.x + mine.width);
    const leftGap = mine.x - (other.x + other.width);

    const overlapTop = Math.max(mine.y, other.y);

    const overlapBottom = Math.min(
        mine.y + mine.height,
        other.y + other.height
    );

    const overlap = overlapBottom - overlapTop;
    const allowedGap = 55;

    if (overlap > radius * 2) {
        if (Math.abs(rightGap) <= allowedGap) {
            portalSide = "right";
        } else if (Math.abs(leftGap) <= allowedGap) {
            portalSide = "left";
        }
    }

    if (!portalSide) {
        statusText.textContent = "Separated";
        dot.className = "separated";
        updateHint();
        return;
    }

    portalTop = overlapTop - mine.y;
    portalBottom = overlapBottom - mine.y;

    portal.className = portalSide;
    portal.style.top = portalTop + "px";
    portal.style.height = overlap + "px";

    statusText.textContent = "Linked";
    dot.className = "connected";

    updateHint();
}

// Start with a slower ball so it's easier to grab.
function createBall() {
    ball = {
        x: width / 2,
        y: height / 2,
        vx: 175,
        vy: -105
    };

    trail = [];
    updateHint();
}

function stopDragging() {
    dragging = false;
    samples = [];

    canvas.classList.remove("dragging");
    canvas.classList.remove("catchable");

    if (pointerId !== null && canvas.hasPointerCapture(pointerId)) {
        canvas.releasePointerCapture(pointerId);
    }

    pointerId = null;
    updateHint();
}

function removeBall() {
    stopDragging();
    ball = null;
    trail = [];
    updateHint();
}

// Ignore old or duplicate ownership messages.
function isNewer(message) {
    return message.version > version ||
        (message.version === version && message.writer > lastWriter);
}

function acceptOwner(message) {
    version = message.version;
    lastWriter = message.writer;
    owner = message.owner;

    if (owner !== id) {
        removeBall();
    }
}

function discoverPeer(message) {
    const newPeer = !peer || peer.id !== message.id;

    peer = {
        id: message.id,
        bounds: message.bounds,
        startedAt: message.startedAt
    };

    lastSeen = performance.now();
    disconnected = false;
    popupBlocked = false;

    clearTimeout(openingTimer);
    openBtn.disabled = false;
    openBtn.textContent = "+ Open Window";

    // When both windows are new, the older one keeps its ball.
    if (newPeer && version === 0 && message.version === 0) {
        const peerFirst = message.startedAt < startedAt ||
            (message.startedAt === startedAt && message.id < id);

        owner = peerFirst ? message.id : id;
        lastWriter = owner;

        if (owner !== id) {
            removeBall();
        } else if (!ball) {
            createBall();
        }
    } else if (message.version > 0 && isNewer(message)) {
        acceptOwner(message);
    }

    updatePortal();

    if (newPeer) {
        sendHeartbeat();
    }
}

// Send the ball to the other window.
function handoff(side) {
    if (!ball || !peer || owner !== id) return;

    const bounds = getBounds();

    const message = {
        type: "handoff",
        id,
        target: peer.id,
        owner: peer.id,
        writer: id,
        version: version + 1,
        side,
        screenY: bounds.y + ball.y,
        vx: ball.vx,
        vy: ball.vy,
        radius,
        timestamp: Date.now()
    };

    // Give up ownership before sending the message.
    version = message.version;
    lastWriter = id;
    owner = peer.id;

    removeBall();
    channel.postMessage(message);
}

// Convert desktop coordinates into local canvas coordinates.
function receiveBall(message) {
    if (message.target !== id || !isNewer(message)) return;

    const bounds = getBounds();
    const localY = message.screenY - bounds.y;

    acceptOwner(message);

    ball = {
        x: message.side === "right"
            ? radius
            : width - radius,

        y: clamp(localY, radius, height - radius),

        vx: message.vx,
        vy: message.vy
    };

    trail = [];
    lastFrame = performance.now();

    updateHint();
}

// Reset ownership and spawn the ball here.
function resetBall() {
    version++;
    lastWriter = id;
    owner = id;

    stopDragging();
    createBall();

    channel.postMessage({
        type: "reset",
        id,
        owner,
        writer: id,
        version
    });
}

resetBtn.addEventListener("click", resetBall);

// Turn the portal back into a wall.
function disconnectPeer() {
    if (!peer) return;

    const oldPeer = peer.id;

    peer = null;
    lastSeen = 0;
    disconnected = true;
    secondWindow = null;

    if (owner === oldPeer || !ball) {
        version++;
        lastWriter = id;
        owner = id;

        createBall();
    }

    updatePortal();
}

// Listen for messages from the second window.
channel.addEventListener("message", function (event) {
    const message = event.data;

    if (!message || message.id === id || stopped) return;

    if (peer && message.id !== peer.id) return;

    if (message.type === "hello" || message.type === "heartbeat") {
        discoverPeer(message);

        if (message.type === "hello") {
            sendHeartbeat();
        }

        return;
    }

    if (message.type === "handoff") {
        receiveBall(message);
        return;
    }

    if (message.type === "reset" && isNewer(message)) {
        acceptOwner(message);
        updateHint();
        return;
    }

    if (message.type === "leave" && peer?.id === message.id) {
        disconnectPeer();
    }
});

function checkConnection() {
    if (peer && performance.now() - lastSeen > timeout) {
        disconnectPeer();
    }

    updatePortal();
    sendHeartbeat();
}

// Ball velocity is measured in pixels per second.
function updateBall(dt) {
    if (!ball || dragging || owner !== id) return;

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    // Top and bottom walls
    if (ball.y < radius) {
        ball.y = radius;
        ball.vy = Math.abs(ball.vy);
    }

    if (ball.y > height - radius) {
        ball.y = height - radius;
        ball.vy = -Math.abs(ball.vy);
    }

    const insidePortal =
        peer &&
        ball.y - radius >= portalTop &&
        ball.y + radius <= portalBottom;

    // Right wall
    if (ball.x + radius >= width && ball.vx > 0) {
        if (portalSide === "right" && insidePortal) {
            handoff("right");
            return;
        }

        ball.x = width - radius;
        ball.vx = -Math.abs(ball.vx);
    }

    // Left wall
    if (ball.x - radius <= 0 && ball.vx < 0) {
        if (portalSide === "left" && insidePortal) {
            handoff("left");
            return;
        }

        ball.x = radius;
        ball.vx = Math.abs(ball.vx);
    }
}

// Short fading trail behind the ball.
function drawTrail(now) {
    if (!ball || dragging) return;

    const speed = Math.hypot(ball.vx, ball.vy);

    if (speed > 10) {
        trail.push({
            x: ball.x,
            y: ball.y,
            time: now
        });
    }

    trail = trail.filter(point => now - point.time < 160);

    trail.forEach(function (point) {
        const age = (now - point.time) / 160;
        const size = radius * (1 - age) * 0.8;

        ctx.globalAlpha = (1 - age) * 0.4;
        ctx.fillStyle = "#ff943c";

        ctx.beginPath();
        ctx.arc(point.x, point.y, size, 0, Math.PI * 2);
        ctx.fill();
    });

    ctx.globalAlpha = 1;
}

// Draw the ball.
function drawBall() {
    if (!ball || owner !== id) return;

    const x = ball.x;
    const y = ball.y;

    ctx.save();

    ctx.shadowColor = "#ff792e";
    ctx.shadowBlur = 13;

    const colour = ctx.createRadialGradient(
        x - 7, y - 8, 2,
        x, y, radius
    );

    colour.addColorStop(0, "#fff5a0");
    colour.addColorStop(0.45, "#ffbf29");
    colour.addColorStop(1, "#ff582b");

    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);

    ctx.fillStyle = colour;
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#af3928";
    ctx.stroke();

    ctx.fillStyle = "white";

    ctx.beginPath();
    ctx.arc(x - 6, y - 7, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

// Main animation loop
function animate(now) {
    if (stopped) return;

    const dt = Math.min((now - lastFrame) / 1000, 0.05);

    lastFrame = now;

    ctx.clearRect(0, 0, width, height);

    updateBall(Math.max(0, dt));

    drawTrail(now);
    drawBall();

    animationId = requestAnimationFrame(animate);
}

// Get the pointer position inside the canvas.
function getPointer(event) {
    const rect = canvas.getBoundingClientRect();

    return {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
        time: performance.now()
    };
}

function moveBall(event) {
    if (!dragging || !ball) return;

    const point = getPointer(event);

    ball.x = clamp(point.x, radius, width - radius);
    ball.y = clamp(point.y, radius, height - radius);

    samples.push(point);

    // Only recent movement is needed for the flick.
    samples = samples.filter(item => point.time - item.time <= 120);
}

// Grab the ball.
canvas.addEventListener("pointerdown", function (event) {
    if (!ball || dragging || event.button !== 0 || owner !== id) return;

    const point = getPointer(event);

    const distance = Math.hypot(
        point.x - ball.x,
        point.y - ball.y
    );

    // Slightly larger than the visible ball.
    if (distance > grabArea) return;

    event.preventDefault();

    dragging = true;
    pointerId = event.pointerId;

    canvas.setPointerCapture(pointerId);

    canvas.classList.add("dragging");

    ball.vx = 0;
    ball.vy = 0;

    samples = [point];
    trail = [];

    updateHint();
});

canvas.addEventListener("pointermove", function (event) {
    if (!ball || owner !== id) return;

    if (!dragging) {
        const point = getPointer(event);

        const distance = Math.hypot(
            point.x - ball.x,
            point.y - ball.y
        );

        canvas.classList.toggle(
            "catchable",
            distance <= grabArea
        );

        return;
    }

    if (event.pointerId !== pointerId) return;

    moveBall(event);
});

// Release the ball with the pointer's velocity.
canvas.addEventListener("pointerup", function (event) {
    if (!dragging || !ball || event.pointerId !== pointerId) return;

    moveBall(event);

    if (samples.length >= 2) {
        const first = samples[0];
        const last = samples[samples.length - 1];

        const seconds = Math.max(
            (last.time - first.time) / 1000,
            0.016
        );

        let vx = (last.x - first.x) / seconds;
        let vy = (last.y - first.y) / seconds;

        const speed = Math.hypot(vx, vy);

        // Limit speed without changing the angle.
        if (speed > maxSpeed) {
            vx = vx / speed * maxSpeed;
            vy = vy / speed * maxSpeed;
        }

        ball.vx = vx;
        ball.vy = vy;
    }

    stopDragging();
});

canvas.addEventListener("pointercancel", function (event) {
    if (event.pointerId === pointerId) {
        stopDragging();
    }
});

canvas.addEventListener("lostpointercapture", function (event) {
    if (event.pointerId === pointerId) {
        stopDragging();
    }
});

window.addEventListener("blur", function () {
    if (dragging) stopDragging();
});

// Stop timers and close the communication channel.
function cleanup() {
    if (stopped) return;

    channel.postMessage({
        type: "leave",
        id
    });

    stopped = true;

    clearInterval(heartbeatTimer);
    clearTimeout(openingTimer);
    cancelAnimationFrame(animationId);

    stopDragging();
    channel.close();
}

window.addEventListener("resize", resizeCanvas);
window.addEventListener("beforeunload", cleanup);

window.addEventListener("pagehide", function (event) {
    if (!event.persisted) cleanup();
});

window.addEventListener("pageshow", function (event) {
    if (event.persisted && stopped) {
        location.reload();
    }
});

// Start the playground.
resizeCanvas();
createBall();

sendHeartbeat("hello");

heartbeatTimer = setInterval(checkConnection, heartbeatDelay);

animationId = requestAnimationFrame(animate);