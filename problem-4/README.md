# LogStream 50K — Night Shift 🐈‍⬛

**Script Wars 2026 | Problem 4 | Moderate (200 Points)**

LogStream is a browser-based log viewer that handles 50,000 initial logs and receives 25 new logs every second.

The main challenge was keeping the interface responsive without adding thousands of elements to the DOM. I used virtual scrolling and reusable rows to keep the number of rendered log rows within 60.

I went with a midnight terminal theme, with a little cat representing the stream status and an owl that helps users understand the controls.

## Live Demo

[Open LogStream 50K](https://jahnvibist-bit.github.io/script-war-prac/problem-4/)

## Demo Video

[Watch the demo](https://jahnvibist-bit.github.io/script-war-prac/problem-4/asset/demo.mp4)

The recording demonstrates live streaming, virtual scrolling, filtering, search navigation, auto-scroll behaviour and the live error-rate graph.

## Features

### Checkpoint 1 — Virtualized List & Hard DOM Cap

- Loads 50,000 initial logs.
- Streams 25 new logs per second.
- Maintains a maximum of 60 `.log-row` elements.
- Reuses existing DOM elements while scrolling.
- Supports pausing and resuming the stream.
- Displays total logs, filtered logs and active DOM rows.
- Uses requestAnimationFrame to batch rendering updates.

### Checkpoint 2 — Sticky Auto-Scroll, Filtering & Search

- Automatically follows the latest incoming logs.
- Stops auto-scrolling when the user scrolls upwards.
- Provides a Jump to Latest button.
- Supports INFO, WARN, ERROR and DEBUG filters.
- Highlights matching keywords.
- Displays the number of matching log entries.
- Supports Next and Previous match navigation.
- Supports searching within a selected severity level.

### Optional Feature

**Live Error-Rate Sparkline**

I added a small Canvas graph that displays the number of errors received per second over the last 60 seconds.

The graph updates every second and maintains a rolling history of 60 values.

### Small UI Details

- A pixel cat that falls asleep when the stream is paused.
- An owl with a quick guide for first-time users.
- Contextual tips and information tooltips.
- A Reset View button to clear filters and search.
- A footer that reflects the current viewing state.

## Tech Stack

- HTML5
- CSS3
- Vanilla JavaScript (ES6+)
- Canvas API
- requestAnimationFrame
- ResizeObserver

No external frameworks, UI libraries or virtualization libraries were used.

## How to Run

1. Clone the repository or download the project.
2. Open the `problem-4` folder.
3. Open `index.html` in a modern browser or use VS Code Live Server.
4. The initial logs will load automatically and streaming will begin.

No dependencies or installation steps are required.

## Using the Dashboard

| Control | What it does |
|---|---|
| Pause stream | Stops incoming logs |
| Resume stream | Restarts incoming logs |
| All | Displays every log level |
| INFO | Shows normal application activity |
| WARN | Shows potential issues |
| ERROR | Shows failed operations |
| DEBUG | Shows technical details |
| Search | Finds matching messages and services |
| Next / Previous | Moves between matching logs |
| Jump to Latest | Returns to the newest logs |
| Reset View | Clears search and filters |
| Owl | Opens the beginner's guide |

### Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| Enter | Next match |
| Shift + Enter | Previous match |
| Escape | Clear search when the search field is focused |

Try searching for `cache`, `timeout`, `failed`, `login` or `database`.

## About generator.js

The problem statement mentioned a provided starter `generator.js` file. I couldn't locate a downloadable copy on the challenge page, so I implemented a separate custom generator following the given specifications.

The generator creates simulated server activity with:

- 50,000 initial log entries.
- A new log every 40 milliseconds, targeting 25 logs per second.
- INFO, WARN, ERROR and DEBUG severity levels.
- Timestamps, service names, request IDs and response times.

The generator is kept separate from the dashboard logic so the data source can be replaced without rewriting the interface.

Each generated log follows this structure:

```javascript
{
    id: 1,
    timestamp: 1797739200000,
    level: "ERROR",
    service: "database",
    message: "Database connection timeout | req=ab1234 | 245ms"
}
```

The data is simulated locally and does not require a backend.

## How Virtualization Works

Instead of inserting all 50,000 logs into the page, I store them in a JavaScript array.

The scrollable area contains a spacer that represents the height of the entire filtered list.

```javascript
const fullHeight = filteredLogs.length * ROW_HEIGHT;
```

Only the rows around the current scroll position are rendered.

The visible rows are positioned using a CSS transform, and their contents are updated as the user scrolls.

This gives the scrollbar the correct height while keeping the number of DOM elements small.

## Mandatory README Questions

### Question 1

**Show me how you update `.log-row` elements on scroll. Are you reusing a fixed pool of nodes or re-rendering the visible slice, and how do you guarantee it never goes above 60 nodes even if I zoom out?**

I used a reusable pool of DOM nodes. The pool adjusts to the viewport size, with a hard limit of 60 rows.

Each row has a fixed height of 26px, which makes it possible to calculate which logs should be visible using the current scroll position.

The following constants are used in `script.js`:

```javascript
const MAX_ROWS = 60;
const OVERSCAN = 5;
```

The `getVisibleRange()` function calculates the range of rows that need to be displayed.

```javascript
function getVisibleRange(scrollTop,height,total){
    const firstVisible = Math.floor(scrollTop / ROW_HEIGHT);
    const visible = Math.ceil(height / ROW_HEIGHT);

    const count = Math.min(
        MAX_ROWS,
        visible + OVERSCAN * 2
    );

    const start = Math.max(
        0,
        Math.min(firstVisible - OVERSCAN,total - count)
    );

    const end = Math.min(total,start + count);

    return {
        start,
        end,
        offsetY:start * ROW_HEIGHT
    };
}
```

I added five overscan rows on either side so nearby logs are available while scrolling.

The `resizePool()` function makes sure that the pool never grows beyond the allowed limit.

```javascript
const needed = Math.min(MAX_ROWS,count);
```

If more rows are needed, `createRow()` creates them. If fewer rows are needed, the extra nodes are removed.

During normal scrolling, `updateRow()` changes the contents of existing elements instead of creating a new set of rows every time.

The entire group is positioned using:

```javascript
rows.style.transform =
    `translateY(${range.offsetY}px)`;
```

I also limited the viewport height in CSS.

```css
.viewport-wrap{
    max-height:calc(var(--row-height) * 50);
}
```

This leaves room for up to 50 visible rows and 10 overscan rows. Even when the browser is zoomed out, the JavaScript limit prevents the pool from exceeding 60 elements.

The DOM count can be checked directly in the dashboard or through the browser console.

```javascript
document.querySelectorAll('.log-row').length
```

The result should always be 60 or less.

### Question 2

**While 25 new logs are coming in every second, how does your code know the difference between me scrolling up and your own auto-scroll? Also, how does Next Match figure out the exact scrollTop when a level filter is turned on?**

#### Distinguishing manual scrolling from auto-scroll

I use three variables to track scrolling.

```javascript
let following = true;
let lastScrollTop = 0;
let expectedScrollTop = null;
```

`following` decides whether the dashboard should automatically move to the newest logs.

Whenever the application changes the scroll position through `moveTo()`, it saves the expected position first.

```javascript
function moveTo(top,maxScroll){
    const target = Math.max(
        0,Math.min(top,maxScroll)
    );

    expectedScrollTop = target;

    viewport.scrollTop = target;
    lastScrollTop = target;
}
```

Inside `onScroll()`, I compare the actual scroll position with the expected position.

```javascript
if(expectedScrollTop !== null &&
    Math.abs(top - expectedScrollTop) < 1.5){

    expectedScrollTop = null;
    lastScrollTop = top;

    scheduleRender();
    return;
}
```

The small tolerance accounts for fractional pixel differences.

If the positions match, the scroll event is treated as an application-generated scroll.

When the user scrolls upwards, `stopFollowing()` disables automatic scrolling and displays the Jump to Latest button.

I also listen for upward mouse wheel movements and keyboard navigation so the user can start reading older logs without waiting for the next incoming log.

New logs continue arriving in the background, but the viewport stays at the user's reading position.

Clicking Jump to Latest enables automatic scrolling again.

#### Calculating the correct position for Next Match

The important part was to calculate search positions using the filtered list.

When a user selects a severity level, `applyFilter()` updates the `filteredLogs` array.

```javascript
filteredLogs = selectedLevel === "ALL"
    ? logs
    : logs.filter(log => log.level === selectedLevel);
```

The `findMatches()` function then stores the matching indices from this filtered array.

```javascript
for(let i = 0; i < filteredLogs.length; i++){
    if(matchesSearch(filteredLogs[i])){
        matches.push(i);
    }
}
```

When Next or Previous is clicked, `goToMatch()` gets the corresponding filtered index and calculates its scroll position.

```javascript
const index = matches[currentMatch];

const centre = Math.floor(
    viewport.clientHeight / 2
);

pendingJump = index * ROW_HEIGHT -
    centre + ROW_HEIGHT / 2;
```

For example, if a matching ERROR log is at index 100 in the filtered list and the row height is 26px, its starting position is 2,600px.

The calculation then adjusts the position to bring the match towards the centre of the viewport.

The final position is clamped within the available scroll range.

This keeps navigation accurate even when the original log was located much further down the unfiltered list.

## Performance and Safety

- DOM rows are reused instead of rebuilding the entire table.
- Visible rows are calculated using fixed-height scroll math.
- Rendering updates are grouped using requestAnimationFrame.
- Incoming logs are checked individually against the active filter.
- Search input is debounced by 120 milliseconds.
- Search highlights use text nodes and safe DOM elements.
- Log messages are never inserted using innerHTML.
- The error graph stores only the latest 60 samples.
- Timers and observers are cleaned up when the page is unloaded.

Log history is stored in memory for the current session. The rendered DOM is capped, while the stored log array grows as new logs arrive.

## Project Structure

```text
problem-4/
├── index.html
├── style.css
├── script.js
├── generator.js
├── README.md
└── asset/
    └── demo.mp4
```

## What I Learned

The most interesting part of this challenge was figuring out how to make a list of thousands of logs feel like a normal scrollable page without rendering all of them.

I also had to handle the difference between automatic scrolling and someone manually reading older logs. Searching became more interesting once level filters were involved, because the position of a log changes depending on which list is currently visible.

This project helped me understand DOM virtualization, scroll calculations and how small rendering decisions can affect browser performance.

---

Built for Script Wars 2026.

GitHub: [jahnvibist-bit](https://github.com/jahnvibist-bit)