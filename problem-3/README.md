# PortalTab 🎮

**Script Wars | Problem 3 — Cross-Window Physics Handoff**

PortalTab is a small physics playground where a ball can travel between two separate browser windows.

The idea was to make two independent windows feel like one continuous playing area. When the windows are placed side by side, their shared edges turn into portals. A ball leaving one window enters the other while maintaining its direction, speed and vertical position.

The project is built entirely using Vanilla HTML, CSS and JavaScript.

## Live Demo
For best results, keep browser zoom at 100% (Ctrl + 0)
and place both windows side by side using Windows + Left
and Windows + Right arrow keys.

[Open PortalTab](https://jahnvibist-bit.github.io/script-war-prac/problem-3/)

## Video Demonstration

[Watch the demo video](https://jahnvibist-bit.github.io/script-war-prac/problem-3/asset/demo.mp4)

## How to Use

1. Open the live website in a desktop browser.
2. Click the **Open Window** button to open a second instance of the application.
3. Allow pop-ups if the browser asks for permission.
4. Arrange both windows side by side.
5. Wait for the connection status to change to **Linked**.
6. Grab the ball and flick it towards the glowing portal.
7. Watch it travel between the two windows.

On Windows, the following shortcuts make positioning the windows easier:

| Shortcut | Action |
|----------|--------|
| Windows + Left Arrow | Snap the first window to the left |
| Windows + Right Arrow | Snap the second window to the right |

Alternatively, the same URL can be opened manually in two separate browser windows.

Both windows should use the same browser profile and origin so they can communicate through BroadcastChannel.

## Features

### Checkpoint 1 — Physics and Peer Discovery

- Smooth ball animation using HTML5 Canvas
- Frame-rate-independent movement using delta time
- Wall collision and bouncing
- Click-and-flick launching
- Adjustable launch direction and speed through pointer movement
- Automatic window discovery using BroadcastChannel
- Unique window IDs
- Live connection status

### Checkpoint 2 — Horizontal Portal Handoff and Heartbeat

- Detection of neighbouring browser windows
- Horizontal ball transfer in both directions
- Desktop-to-viewport coordinate conversion
- Preservation of horizontal and vertical velocity
- Glowing portal edges
- Ball ownership tracking
- Heartbeat-based disconnection detection
- Automatic restoration of solid walls
- Reset Ball functionality
- Cleanup of timers and communication channels

## Tech Stack

- HTML5 Canvas
- CSS3
- Vanilla JavaScript (ES6+)
- BroadcastChannel API
- Pointer Events API
- requestAnimationFrame
- Window Geometry APIs
- crypto.randomUUID()

No external physics engines, JavaScript libraries or frontend frameworks were used.

## How It Works

### 1. Creating the Ball

The ball is represented by a JavaScript object containing its position and velocity.

```javascript
ball = {
    x: width / 2,
    y: height / 2,
    vx: 175,
    vy: -105
};
```

Here, `x` and `y` represent the centre of the ball inside the canvas.

`vx` represents horizontal velocity and `vy` represents vertical velocity. Both are measured in pixels per second.

### 2. Frame-Rate-Independent Movement

I used `requestAnimationFrame()` to update and redraw the ball.

Instead of moving the ball by a fixed number of pixels every frame, I calculate how much time has passed since the previous frame.

```javascript
const dt = Math.min((now - lastFrame) / 1000, 0.05);

lastFrame = now;

updateBall(Math.max(0, dt));
```

The ball's position is updated using:

```javascript
ball.x += ball.vx * dt;
ball.y += ball.vy * dt;
```

For example, if the horizontal velocity is 175 pixels per second and 0.016 seconds have passed, the horizontal movement is approximately 2.8 pixels.

I capped delta time at 0.05 seconds to prevent large jumps when a browser window becomes inactive or temporarily stops rendering frames.

### 3. Wall Collisions

When the ball reaches a solid wall, the corresponding velocity component is reversed.

For example, the top and bottom walls are handled as follows:

```javascript
if (ball.y < radius) {
    ball.y = radius;
    ball.vy = Math.abs(ball.vy);
}

if (ball.y > height - radius) {
    ball.y = height - radius;
    ball.vy = -Math.abs(ball.vy);
}
```

The left and right walls follow the same principle unless an active portal is available at the ball's current height.

### 4. Click-and-Flick Launching

I used Pointer Events to allow the user to grab, drag and release the ball.

| Event | Purpose |
|-------|---------|
| pointerdown | Grabs the ball |
| pointermove | Updates its position |
| pointerup | Calculates and applies launch velocity |
| pointercancel | Ends an interrupted drag |
| lostpointercapture | Prevents the ball from getting stuck in a dragging state |

The application records recent pointer positions and timestamps.

```javascript
samples = samples.filter(
    item => point.time - item.time <= 120
);
```

When the user releases the ball, its velocity is calculated using the most recent movement.

```javascript
let vx = (last.x - first.x) / seconds;
let vy = (last.y - first.y) / seconds;
```

The maximum launch speed is limited to 650 pixels per second to keep the ball manageable.

```javascript
const speed = Math.hypot(vx, vy);

if (speed > maxSpeed) {
    vx = vx / speed * maxSpeed;
    vy = vy / speed * maxSpeed;
}
```

Both velocity components are scaled by the same factor, which preserves the launch direction.

I also made the clickable area slightly larger than the visible ball because catching a moving ball was difficult during testing.

### 5. Automatic Window Discovery

Each window generates a unique ID when the application loads.

```javascript
const id = crypto.randomUUID();
```

Both windows join the same BroadcastChannel.

```javascript
const channel = new BroadcastChannel("portaltab-sync");
```

The windows exchange messages to discover one another, share their positions and transfer ball ownership.

| Message | Purpose |
|---------|---------|
| hello | Announces that a new window has opened |
| heartbeat | Shares window geometry and connection state |
| handoff | Transfers the ball to the neighbouring window |
| reset | Resets the ball and updates ownership |
| leave | Notifies the peer that a window is closing |

When two new windows discover each other, the window that started first keeps its ball. The other removes its initial ball.

This establishes a single active ball across the connected windows.

### 6. Detecting Neighbouring Windows

The `getBounds()` function calculates the approximate position of the drawing canvas in desktop coordinates.

```javascript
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
```

The browser's outer dimensions include elements such as its title bar, address bar and window borders.

Since the ball is drawn inside the canvas, I account for these offsets as well as the position of the application's header.

The `updatePortal()` function compares the boundaries of both windows.

```javascript
const rightGap = other.x - (mine.x + mine.width);
const leftGap = mine.x - (other.x + other.width);
```

A horizontal tolerance of 55 pixels is used to accommodate small gaps and window borders.

The application also calculates the vertical region shared by both windows.

```javascript
const overlapTop = Math.max(mine.y, other.y);

const overlapBottom = Math.min(
    mine.y + mine.height,
    other.y + other.height
);
```

Only the overlapping portion of the neighbouring edges becomes an active portal.

If the ball reaches a section outside that region, it bounces back normally.

### 7. Heartbeat and Disconnection

Each window broadcasts a heartbeat every 250 milliseconds.

```javascript
const heartbeatDelay = 250;
const timeout = 1500;
```

Whenever a heartbeat is received, the application updates `lastSeen`.

```javascript
lastSeen = performance.now();
```

The connection is checked periodically.

```javascript
function checkConnection() {
    if (peer && performance.now() - lastSeen > timeout) {
        disconnectPeer();
    }

    updatePortal();
    sendHeartbeat();
}
```

If the other window stops responding for more than 1.5 seconds, the next connection check triggers `disconnectPeer()`.

Under normal timer scheduling, this detects a missing peer in approximately 1.5 to 1.75 seconds.

When a window disconnects:

- The glowing portal disappears.
- The shared edge becomes a solid wall.
- The connection status returns to Waiting.
- The Open Window button becomes available again.
- A ball is created in the remaining window if necessary.

A `leave` message is also sent during normal window closure so the application can respond immediately when possible.

## Required Questions

### Question 01

**What exact values are you sending over BroadcastChannel when the ball crosses over? If Window B is placed slightly lower than Window A on my screen, show me where you adjust the ball's y position so it lines up.**

When the ball reaches an active portal, the `handoff()` function creates the following message.

```javascript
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
```

Each property has a specific purpose.

| Property | Purpose |
|----------|---------|
| type | Identifies the message as a ball transfer |
| id | ID of the sending window |
| target | ID of the receiving window |
| owner | Window that should now own the ball |
| writer | Window that created the ownership update |
| version | Sequence number used to reject old transfers |
| side | Edge through which the ball exited |
| screenY | Ball's vertical position in desktop coordinates |
| vx | Horizontal velocity |
| vy | Vertical velocity |
| radius | Radius of the ball |
| timestamp | Time at which the message was created |

The main issue I had to account for was that each window has its own local coordinate system.

If I simply sent `ball.y`, the receiving window would draw the ball at the same local height, even if the two windows were positioned at different heights on the desktop.

To solve this, I first convert the ball's local y-coordinate into a shared desktop coordinate.

Inside `handoff()`:

```javascript
screenY: bounds.y + ball.y
```

The receiving window then converts that desktop coordinate into its own local canvas coordinate.

Inside `receiveBall()`:

```javascript
const bounds = getBounds();
const localY = message.screenY - bounds.y;
```

The ball is created using this adjusted position.

```javascript
ball = {
    x: message.side === "right"
        ? radius
        : width - radius,

    y: clamp(localY, radius, height - radius),

    vx: message.vx,
    vy: message.vy
};
```

For example, suppose Window B is positioned 50 pixels lower than Window A.

| Value | Position |
|-------|----------|
| Window A canvas starts at | 100 px |
| Ball's local y-coordinate in A | 250 px |
| Window B canvas starts at | 150 px |

The calculation in Window A is:

```text
Desktop Y = 100 + 250
          = 350 px
```

The calculation in Window B is:

```text
Local Y = 350 - 150
        = 200 px
```

The ball therefore appears at a local height of 200 pixels in Window B while maintaining the same desktop height of 350 pixels.

The `clamp()` function keeps the ball inside the receiving canvas.

I also transfer both velocity components without reversing or recalculating them. This preserves the ball's direction and speed during the handoff.

### Question 02

**Walk me through the exact frame where the ball hits the portal edge. How do you stop the first window from sending multiple handoff messages and spawning duplicate balls?**

The main idea behind my implementation is ball ownership.

Both windows run their own animation loops, but only the window that currently owns the ball should update and draw it.

The following variables keep track of ownership:

```javascript
let owner = id;
let version = 0;
let lastWriter = id;
```

#### Step 1 — Check ownership

At the beginning of `updateBall()`, I check whether the current window has a ball and owns it.

```javascript
if (!ball || dragging || owner !== id) return;
```

If the ball has already been transferred, the function exits immediately.

#### Step 2 — Update the position

The position is updated using delta time.

```javascript
ball.x += ball.vx * dt;
ball.y += ball.vy * dt;
```

#### Step 3 — Check whether the ball is inside the portal

```javascript
const insidePortal =
    peer &&
    ball.y - radius >= portalTop &&
    ball.y + radius <= portalBottom;
```

This ensures that the entire ball fits inside the vertically overlapping region of the two windows.

#### Step 4 — Detect the edge collision

For a ball travelling towards the right:

```javascript
if (ball.x + radius >= width && ball.vx > 0) {
    if (portalSide === "right" && insidePortal) {
        handoff("right");
        return;
    }

    ball.x = width - radius;
    ball.vx = -Math.abs(ball.vx);
}
```

If the portal is active, `handoff()` is called and the current physics update ends immediately.

Otherwise, the ball bounces off the wall.

The same logic is used for the left edge.

#### Step 5 — Transfer ownership before sending

Inside `handoff()`, I update ownership and remove the local ball before broadcasting the transfer.

```javascript
version = message.version;
lastWriter = id;
owner = peer.id;

removeBall();

channel.postMessage(message);
```

The `removeBall()` function clears the current ball and its visual trail.

```javascript
function removeBall() {
    stopDragging();
    ball = null;
    trail = [];
    updateHint();
}
```

This order is important because the next animation frame will find that `ball` is null and the current window no longer owns it.

As a result, the same edge collision cannot repeatedly trigger another handoff.

#### Step 6 — Reject duplicate messages

The receiving window checks whether the message is intended for it and whether the ownership update is newer than its current state.

```javascript
if (message.target !== id || !isNewer(message)) return;
```

The `isNewer()` function compares the message version and writer ID.

```javascript
function isNewer(message) {
    return message.version > version ||
        (message.version === version &&
            message.writer > lastWriter);
}
```

Each transfer increases the version number.

For example, if Window B has already accepted version 5 from Window A and receives the same version 5 message again from the same sender, the repeated message is ignored.

The writer ID also provides a consistent way to resolve ownership updates with equal version numbers.

Once a valid transfer is accepted, the receiving window creates the ball using the transferred velocity and adjusted vertical position.

This combination of ownership checks, immediate removal and version tracking prevents repeated handoffs during normal two-window operation.

## Connection States

| Status | Meaning |
|--------|---------|
| Waiting | No other window has been detected |
| Separated | Another window is available but the edges are not aligned |
| Linked | Both windows share an active horizontal portal |

## Additional Usability Improvements

While testing the project, I noticed that manually opening another window and catching a fast-moving ball made the experience slightly difficult.

To make it easier to use, I added:

- An Open Window button that opens another instance of the application.
- A larger invisible grab area around the ball.
- A maximum launch speed to keep the ball controllable.
- Contextual instructions based on the current connection state.
- A short fading trail to make the ball's direction easier to follow.

These additions keep the interface simple while helping first-time users understand how to interact with the playground.

## Design

I went with a simple retro arcade-inspired playground.

The background uses a blue sky, CSS pixel clouds and a small grass strip at the bottom.

The orange ball is drawn using Canvas, and the active portal is highlighted with a cyan glow.

I kept the scenery fairly minimal so the ball and the connection between the two windows remain easy to follow.

## Cleanup

The application removes active timers and closes the communication channel when a window is closed.

```javascript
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
```

The cleanup function is registered using `beforeunload` and `pagehide`.

The heartbeat mechanism provides a fallback when a window closes unexpectedly without sending a leave message.

## Project Structure

```text
problem-3/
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

Navigate to the project directory.

```bash
cd script-war-prac/problem-3
```

Open the folder in VS Code and launch `index.html` using Live Server.

Alternatively, if Python is installed, run:

```bash
python -m http.server 5500
```

Open `http://localhost:5500` in your browser and click the Open Window button.

No additional packages are required.

## How to Test

1. Open the application in a single browser window.
2. Observe the ball bouncing off the walls.
3. Grab and flick the ball in different directions.
4. Open a second window using the Open Window button.
5. Arrange both windows side by side.
6. Check whether the connection status changes to Linked.
7. Observe the ball travelling between both windows.
8. Move one window slightly lower and check the vertical alignment.
9. Separate the windows and check whether the portals disappear.
10. Use Reset Ball to spawn the ball in the selected window.
11. Close one window and observe the remaining window return to normal wall collisions.

## Configuration

| Property | Value |
|----------|-------|
| Ball radius | 21 px |
| Grab radius | 46 px |
| Initial horizontal velocity | 175 px/s |
| Initial vertical velocity | -105 px/s |
| Maximum launch speed | 650 px/s |
| Heartbeat interval | 250 ms |
| Peer timeout | 1500 ms |
| Horizontal alignment tolerance | 55 px |

## Limitations

- This implementation is designed for two browser windows and horizontal transfers.
- Both windows need to share the same origin and browser storage partition.
- Browser pop-up permissions may affect automatic window opening.
- Browser window borders, zoom levels and display scaling can affect coordinate accuracy.
- Inactive browser windows may experience timer throttling, which can affect animation and heartbeat timing.

For the best experience, use two visible desktop browser windows with the same zoom level.

## What I Learned

- Communicating between independent browser windows using BroadcastChannel.
- Understanding the difference between viewport coordinates and desktop coordinates.
- Implementing frame-rate-independent movement using delta time.
- Calculating launch velocity from pointer movement.
- Managing ownership of an object shared across browser windows.
- Preventing duplicate transfers using version tracking.
- Detecting disconnected windows using periodic heartbeats.
- Cleaning up animation frames, timers and communication channels.# PortalTab 🎮

**Script Wars | Problem 3 — Cross-Window Physics Handoff**

PortalTab is a small physics playground where a ball can travel between two separate browser windows.

The idea was to make two independent windows feel like one continuous playing area. When the windows are placed side by side, their shared edges turn into portals. A ball leaving one window enters the other while maintaining its direction, speed and vertical position.

The project is built entirely using Vanilla HTML, CSS and JavaScript.

## Live Demo

[Open PortalTab](https://jahnvibist-bit.github.io/script-war-prac/problem-3/)

## Video Demonstration

[Watch the demo video](https://jahnvibist-bit.github.io/script-war-prac/problem-3/asset/demo.mp4)

## How to Use

1. Open the live website in a desktop browser.
2. Click the **Open Window** button to open a second instance of the application.
3. Allow pop-ups if the browser asks for permission.
4. Arrange both windows side by side.
5. Wait for the connection status to change to **Linked**.
6. Grab the ball and flick it towards the glowing portal.
7. Watch it travel between the two windows.

On Windows, the following shortcuts make positioning the windows easier:

| Shortcut | Action |
|----------|--------|
| Windows + Left Arrow | Snap the first window to the left |
| Windows + Right Arrow | Snap the second window to the right |

Alternatively, the same URL can be opened manually in two separate browser windows.

Both windows should use the same browser profile and origin so they can communicate through BroadcastChannel.

## Features

### Checkpoint 1 — Physics and Peer Discovery

- Smooth ball animation using HTML5 Canvas
- Frame-rate-independent movement using delta time
- Wall collision and bouncing
- Click-and-flick launching
- Adjustable launch direction and speed through pointer movement
- Automatic window discovery using BroadcastChannel
- Unique window IDs
- Live connection status

### Checkpoint 2 — Horizontal Portal Handoff and Heartbeat

- Detection of neighbouring browser windows
- Horizontal ball transfer in both directions
- Desktop-to-viewport coordinate conversion
- Preservation of horizontal and vertical velocity
- Glowing portal edges
- Ball ownership tracking
- Heartbeat-based disconnection detection
- Automatic restoration of solid walls
- Reset Ball functionality
- Cleanup of timers and communication channels

## Tech Stack

- HTML5 Canvas
- CSS3
- Vanilla JavaScript (ES6+)
- BroadcastChannel API
- Pointer Events API
- requestAnimationFrame
- Window Geometry APIs
- crypto.randomUUID()

No external physics engines, JavaScript libraries or frontend frameworks were used.

## How It Works

### 1. Creating the Ball

The ball is represented by a JavaScript object containing its position and velocity.

```javascript
ball = {
    x: width / 2,
    y: height / 2,
    vx: 175,
    vy: -105
};
```

Here, `x` and `y` represent the centre of the ball inside the canvas.

`vx` represents horizontal velocity and `vy` represents vertical velocity. Both are measured in pixels per second.

### 2. Frame-Rate-Independent Movement

I used `requestAnimationFrame()` to update and redraw the ball.

Instead of moving the ball by a fixed number of pixels every frame, I calculate how much time has passed since the previous frame.

```javascript
const dt = Math.min((now - lastFrame) / 1000, 0.05);

lastFrame = now;

updateBall(Math.max(0, dt));
```

The ball's position is updated using:

```javascript
ball.x += ball.vx * dt;
ball.y += ball.vy * dt;
```

For example, if the horizontal velocity is 175 pixels per second and 0.016 seconds have passed, the horizontal movement is approximately 2.8 pixels.

I capped delta time at 0.05 seconds to prevent large jumps when a browser window becomes inactive or temporarily stops rendering frames.

### 3. Wall Collisions

When the ball reaches a solid wall, the corresponding velocity component is reversed.

For example, the top and bottom walls are handled as follows:

```javascript
if (ball.y < radius) {
    ball.y = radius;
    ball.vy = Math.abs(ball.vy);
}

if (ball.y > height - radius) {
    ball.y = height - radius;
    ball.vy = -Math.abs(ball.vy);
}
```

The left and right walls follow the same principle unless an active portal is available at the ball's current height.

### 4. Click-and-Flick Launching

I used Pointer Events to allow the user to grab, drag and release the ball.

| Event | Purpose |
|-------|---------|
| pointerdown | Grabs the ball |
| pointermove | Updates its position |
| pointerup | Calculates and applies launch velocity |
| pointercancel | Ends an interrupted drag |
| lostpointercapture | Prevents the ball from getting stuck in a dragging state |

The application records recent pointer positions and timestamps.

```javascript
samples = samples.filter(
    item => point.time - item.time <= 120
);
```

When the user releases the ball, its velocity is calculated using the most recent movement.

```javascript
let vx = (last.x - first.x) / seconds;
let vy = (last.y - first.y) / seconds;
```

The maximum launch speed is limited to 650 pixels per second to keep the ball manageable.

```javascript
const speed = Math.hypot(vx, vy);

if (speed > maxSpeed) {
    vx = vx / speed * maxSpeed;
    vy = vy / speed * maxSpeed;
}
```

Both velocity components are scaled by the same factor, which preserves the launch direction.

I also made the clickable area slightly larger than the visible ball because catching a moving ball was difficult during testing.

### 5. Automatic Window Discovery

Each window generates a unique ID when the application loads.

```javascript
const id = crypto.randomUUID();
```

Both windows join the same BroadcastChannel.

```javascript
const channel = new BroadcastChannel("portaltab-sync");
```

The windows exchange messages to discover one another, share their positions and transfer ball ownership.

| Message | Purpose |
|---------|---------|
| hello | Announces that a new window has opened |
| heartbeat | Shares window geometry and connection state |
| handoff | Transfers the ball to the neighbouring window |
| reset | Resets the ball and updates ownership |
| leave | Notifies the peer that a window is closing |

When two new windows discover each other, the window that started first keeps its ball. The other removes its initial ball.

This establishes a single active ball across the connected windows.

### 6. Detecting Neighbouring Windows

The `getBounds()` function calculates the approximate position of the drawing canvas in desktop coordinates.

```javascript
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
```

The browser's outer dimensions include elements such as its title bar, address bar and window borders.

Since the ball is drawn inside the canvas, I account for these offsets as well as the position of the application's header.

The `updatePortal()` function compares the boundaries of both windows.

```javascript
const rightGap = other.x - (mine.x + mine.width);
const leftGap = mine.x - (other.x + other.width);
```

A horizontal tolerance of 55 pixels is used to accommodate small gaps and window borders.

The application also calculates the vertical region shared by both windows.

```javascript
const overlapTop = Math.max(mine.y, other.y);

const overlapBottom = Math.min(
    mine.y + mine.height,
    other.y + other.height
);
```

Only the overlapping portion of the neighbouring edges becomes an active portal.

If the ball reaches a section outside that region, it bounces back normally.

### 7. Heartbeat and Disconnection

Each window broadcasts a heartbeat every 250 milliseconds.

```javascript
const heartbeatDelay = 250;
const timeout = 1500;
```

Whenever a heartbeat is received, the application updates `lastSeen`.

```javascript
lastSeen = performance.now();
```

The connection is checked periodically.

```javascript
function checkConnection() {
    if (peer && performance.now() - lastSeen > timeout) {
        disconnectPeer();
    }

    updatePortal();
    sendHeartbeat();
}
```

If the other window stops responding for more than 1.5 seconds, the next connection check triggers `disconnectPeer()`.

Under normal timer scheduling, this detects a missing peer in approximately 1.5 to 1.75 seconds.

When a window disconnects:

- The glowing portal disappears.
- The shared edge becomes a solid wall.
- The connection status returns to Waiting.
- The Open Window button becomes available again.
- A ball is created in the remaining window if necessary.

A `leave` message is also sent during normal window closure so the application can respond immediately when possible.

## Required Questions

### Question 01

**What exact values are you sending over BroadcastChannel when the ball crosses over? If Window B is placed slightly lower than Window A on my screen, show me where you adjust the ball's y position so it lines up.**

When the ball reaches an active portal, the `handoff()` function creates the following message.

```javascript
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
```

Each property has a specific purpose.

| Property | Purpose |
|----------|---------|
| type | Identifies the message as a ball transfer |
| id | ID of the sending window |
| target | ID of the receiving window |
| owner | Window that should now own the ball |
| writer | Window that created the ownership update |
| version | Sequence number used to reject old transfers |
| side | Edge through which the ball exited |
| screenY | Ball's vertical position in desktop coordinates |
| vx | Horizontal velocity |
| vy | Vertical velocity |
| radius | Radius of the ball |
| timestamp | Time at which the message was created |

The main issue I had to account for was that each window has its own local coordinate system.

If I simply sent `ball.y`, the receiving window would draw the ball at the same local height, even if the two windows were positioned at different heights on the desktop.

To solve this, I first convert the ball's local y-coordinate into a shared desktop coordinate.

Inside `handoff()`:

```javascript
screenY: bounds.y + ball.y
```

The receiving window then converts that desktop coordinate into its own local canvas coordinate.

Inside `receiveBall()`:

```javascript
const bounds = getBounds();
const localY = message.screenY - bounds.y;
```

The ball is created using this adjusted position.

```javascript
ball = {
    x: message.side === "right"
        ? radius
        : width - radius,

    y: clamp(localY, radius, height - radius),

    vx: message.vx,
    vy: message.vy
};
```

For example, suppose Window B is positioned 50 pixels lower than Window A.

| Value | Position |
|-------|----------|
| Window A canvas starts at | 100 px |
| Ball's local y-coordinate in A | 250 px |
| Window B canvas starts at | 150 px |

The calculation in Window A is:

```text
Desktop Y = 100 + 250
          = 350 px
```

The calculation in Window B is:

```text
Local Y = 350 - 150
        = 200 px
```

The ball therefore appears at a local height of 200 pixels in Window B while maintaining the same desktop height of 350 pixels.

The `clamp()` function keeps the ball inside the receiving canvas.

I also transfer both velocity components without reversing or recalculating them. This preserves the ball's direction and speed during the handoff.

### Question 02

**Walk me through the exact frame where the ball hits the portal edge. How do you stop the first window from sending multiple handoff messages and spawning duplicate balls?**

The main idea behind my implementation is ball ownership.

Both windows run their own animation loops, but only the window that currently owns the ball should update and draw it.

The following variables keep track of ownership:

```javascript
let owner = id;
let version = 0;
let lastWriter = id;
```

#### Step 1 — Check ownership

At the beginning of `updateBall()`, I check whether the current window has a ball and owns it.

```javascript
if (!ball || dragging || owner !== id) return;
```

If the ball has already been transferred, the function exits immediately.

#### Step 2 — Update the position

The position is updated using delta time.

```javascript
ball.x += ball.vx * dt;
ball.y += ball.vy * dt;
```

#### Step 3 — Check whether the ball is inside the portal

```javascript
const insidePortal =
    peer &&
    ball.y - radius >= portalTop &&
    ball.y + radius <= portalBottom;
```

This ensures that the entire ball fits inside the vertically overlapping region of the two windows.

#### Step 4 — Detect the edge collision

For a ball travelling towards the right:

```javascript
if (ball.x + radius >= width && ball.vx > 0) {
    if (portalSide === "right" && insidePortal) {
        handoff("right");
        return;
    }

    ball.x = width - radius;
    ball.vx = -Math.abs(ball.vx);
}
```

If the portal is active, `handoff()` is called and the current physics update ends immediately.

Otherwise, the ball bounces off the wall.

The same logic is used for the left edge.

#### Step 5 — Transfer ownership before sending

Inside `handoff()`, I update ownership and remove the local ball before broadcasting the transfer.

```javascript
version = message.version;
lastWriter = id;
owner = peer.id;

removeBall();

channel.postMessage(message);
```

The `removeBall()` function clears the current ball and its visual trail.

```javascript
function removeBall() {
    stopDragging();
    ball = null;
    trail = [];
    updateHint();
}
```

This order is important because the next animation frame will find that `ball` is null and the current window no longer owns it.

As a result, the same edge collision cannot repeatedly trigger another handoff.

#### Step 6 — Reject duplicate messages

The receiving window checks whether the message is intended for it and whether the ownership update is newer than its current state.

```javascript
if (message.target !== id || !isNewer(message)) return;
```

The `isNewer()` function compares the message version and writer ID.

```javascript
function isNewer(message) {
    return message.version > version ||
        (message.version === version &&
            message.writer > lastWriter);
}
```

Each transfer increases the version number.

For example, if Window B has already accepted version 5 from Window A and receives the same version 5 message again from the same sender, the repeated message is ignored.

The writer ID also provides a consistent way to resolve ownership updates with equal version numbers.

Once a valid transfer is accepted, the receiving window creates the ball using the transferred velocity and adjusted vertical position.

This combination of ownership checks, immediate removal and version tracking prevents repeated handoffs during normal two-window operation.

## Connection States

| Status | Meaning |
|--------|---------|
| Waiting | No other window has been detected |
| Separated | Another window is available but the edges are not aligned |
| Linked | Both windows share an active horizontal portal |

## Additional Usability Improvements

While testing the project, I noticed that manually opening another window and catching a fast-moving ball made the experience slightly difficult.

To make it easier to use, I added:

- An Open Window button that opens another instance of the application.
- A larger invisible grab area around the ball.
- A maximum launch speed to keep the ball controllable.
- Contextual instructions based on the current connection state.
- A short fading trail to make the ball's direction easier to follow.

These additions keep the interface simple while helping first-time users understand how to interact with the playground.

## Design

I went with a simple retro arcade-inspired playground.

The background uses a blue sky, CSS pixel clouds and a small grass strip at the bottom.

The orange ball is drawn using Canvas, and the active portal is highlighted with a cyan glow.

I kept the scenery fairly minimal so the ball and the connection between the two windows remain easy to follow.

## Cleanup

The application removes active timers and closes the communication channel when a window is closed.

```javascript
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
```

The cleanup function is registered using `beforeunload` and `pagehide`.

The heartbeat mechanism provides a fallback when a window closes unexpectedly without sending a leave message.

## Project Structure

```text
problem-3/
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

Navigate to the project directory.

```bash
cd script-war-prac/problem-3
```

Open the folder in VS Code and launch `index.html` using Live Server.

Alternatively, if Python is installed, run:

```bash
python -m http.server 5500
```

Open `http://localhost:5500` in your browser and click the Open Window button.

No additional packages are required.

## How to Test

1. Open the application in a single browser window.
2. Observe the ball bouncing off the walls.
3. Grab and flick the ball in different directions.
4. Open a second window using the Open Window button.
5. Arrange both windows side by side.
6. Check whether the connection status changes to Linked.
7. Observe the ball travelling between both windows.
8. Move one window slightly lower and check the vertical alignment.
9. Separate the windows and check whether the portals disappear.
10. Use Reset Ball to spawn the ball in the selected window.
11. Close one window and observe the remaining window return to normal wall collisions.

## Configuration

| Property | Value |
|----------|-------|
| Ball radius | 21 px |
| Grab radius | 46 px |
| Initial horizontal velocity | 175 px/s |
| Initial vertical velocity | -105 px/s |
| Maximum launch speed | 650 px/s |
| Heartbeat interval | 250 ms |
| Peer timeout | 1500 ms |
| Horizontal alignment tolerance | 55 px |

## Limitations

- This implementation is designed for two browser windows and horizontal transfers.
- Both windows need to share the same origin and browser storage partition.
- Browser pop-up permissions may affect automatic window opening.
- Browser window borders, zoom levels and display scaling can affect coordinate accuracy.
- Inactive browser windows may experience timer throttling, which can affect animation and heartbeat timing.

For the best experience, use two visible desktop browser windows with the same zoom level.

## What I Learned

- Communicating between independent browser windows using BroadcastChannel.
- Understanding the difference between viewport coordinates and desktop coordinates.
- Implementing frame-rate-independent movement using delta time.
- Calculating launch velocity from pointer movement.
- Managing ownership of an object shared across browser windows.
- Preventing duplicate transfers using version tracking.
- Detecting disconnected windows using periodic heartbeats.
- Cleaning up animation frames, timers and communication channels.
