# CadenceLock 🐥

**Script Wars | Problem 1 — Keystroke Rhythm Authenticator**

CadenceLock is a small authentication project built using Vanilla JavaScript that checks both the passphrase and the way a person types it.

Two people might know the same passphrase but have different typing habits. Someone might pause between certain letters, while someone else might type the entire phrase at a steady pace.

I used these small timing differences to build a typing rhythm profile and compare it with future attempts.

## Live Demo

[Try CadenceLock](https://jahnvibist-bit.github.io/script-war-prac/problem-1/)

## Video Demonstration

## Video Demonstration

[Watch the demo video](https://jahnvibist-bit.github.io/script-war-prac/problem-1/asset/demo.mp4)

The recording walks through enrollment, live cadence comparison, tolerance adjustment and successful and unsuccessful authentication attempts.

## Features

- Three-attempt passphrase enrollment
- High-resolution keystroke timing using `performance.now()`
- Average inter-key latency calculation
- Persistent rhythm profile using `localStorage`
- Live comparison of expected and actual typing intervals
- Adjustable tolerance slider
- Numeric rhythm similarity score
- Average timing difference in milliseconds
- Backspace and Delete handling
- Repeated key detection
- Clipboard paste prevention
- Animated visual feedback and sound effects

## Tech Stack

- HTML5
- CSS3
- Vanilla JavaScript
- Web Audio API
- Web Crypto API
- Local Storage

No external JavaScript frameworks or mathematical libraries were used.

## How It Works

### 1. Recording keystrokes

Whenever a printable key is pressed, its timestamp is recorded using `performance.now()`.

```javascript
let currentTime = performance.now();

keyTimes.push(currentTime);
```

I used `performance.now()` because the calculations depend on small differences between consecutive key presses.

### 2. Calculating inter-key latency

Instead of comparing the original timestamps, I calculate the time difference between consecutive keys.

```javascript
function getIntervals() {

    let intervals = [];

    for (let i = 1; i < keyTimes.length; i++) {

        let gap = keyTimes[i] - keyTimes[i - 1];

        intervals.push(gap);

    }

    return intervals;

}
```

For example, if the user types four characters:

| Key | Timestamp |
|-----|-----------|
| D | 100 ms |
| U | 250 ms |
| C | 450 ms |
| K | 570 ms |

The resulting intervals are:

```text
[150, 200, 120]
```

Four characters produce three timing intervals.

### 3. Enrollment

The user enters the same passphrase three times.

Each successful attempt produces an array of timing intervals. The application then calculates the average at each position.

| Interval | Attempt 1 | Attempt 2 | Attempt 3 | Average |
|----------|-----------|-----------|-----------|---------|
| 1 | 150 ms | 160 ms | 140 ms | 150 ms |
| 2 | 200 ms | 190 ms | 210 ms | 200 ms |
| 3 | 120 ms | 130 ms | 110 ms | 120 ms |

The final rhythm profile is:

```javascript
[150, 200, 120]
```

The average rhythm and a SHA-256 hash of the passphrase are stored in `localStorage`.

```javascript
let newProfile = {

    phrase: firstPhrase,

    rhythm: averageRhythm

};

localStorage.setItem(
    "cadenceProfile",
    JSON.stringify(newProfile)
);
```

This allows the user to refresh the page without repeating enrollment.

### 4. Rhythm Matching

During verification, the application first checks whether the entered passphrase matches the enrolled passphrase.

If it matches, the current timing intervals are compared with the saved intervals.

I used Mean Absolute Error (MAE) to calculate the average timing difference.

```text
MAE = Sum of absolute timing differences / Number of intervals
```

For example:

| Interval | Expected | Actual | Absolute Difference |
|----------|----------|--------|---------------------|
| 1 | 150 ms | 160 ms | 10 ms |
| 2 | 200 ms | 230 ms | 30 ms |
| 3 | 120 ms | 140 ms | 20 ms |

```text
Average difference = (10 + 30 + 20) / 3

                   = 20 ms
```

### 5. Similarity Score

To make the result easier to understand, I convert the average timing difference into a percentage relative to the average expected interval.

```text
Similarity = 100 - (Average Difference / Average Expected Time) × 100
```

The result is limited to a range of 0% to 100%.

For the example above:

```text
Average expected time = (150 + 200 + 120) / 3
                      = 156.67 ms

Average difference    = 20 ms

Similarity            = 100 - (20 / 156.67) × 100
                      = 87.2%
```

A similarity of 100% means the recorded intervals matched the saved intervals exactly.

### 6. Tolerance

The tolerance slider determines the maximum average timing difference allowed during verification.

The slider ranges from 20 ms to 300 ms, with a default value of 100 ms.

```javascript
let matched =
    result.difference <= allowedDifference;
```

A lower tolerance requires more consistent typing, while a higher tolerance allows more variation.

Changing the tolerance affects the acceptance threshold. The similarity score for a given attempt remains the same.

## Live Cadence Visualization

The cadence graph updates as the user types.

- Yellow bars represent the expected typing intervals.
- Green bars represent the current typing intervals.

Each pair of bars represents the gap between two consecutive keystrokes.

During enrollment, the expected rhythm is calculated from the completed attempts. During verification, it comes from the saved profile.

## Required Questions

### Q1. If I type 5 letters, hit Backspace twice, and then hold Shift for a capital letter, how does your keydown handler keep the timestamps synced with the actual text? Show me where you handle that in your code.

I maintain an array called `keyTimes`, where each recorded timestamp corresponds to a character in the input.

When a character is removed using Backspace or Delete, its corresponding timestamp is removed from the array as well.

The following logic is inside the `keydown` event listener in `script.js`.

```javascript
if (
    event.key === "Backspace" ||
    event.key === "Delete"
) {

    event.preventDefault();

    let start = input.selectionStart;
    let end = input.selectionEnd;

    if (start === end) {

        if (event.key === "Backspace" && start > 0) {

            start--;

        } else if (
            event.key === "Delete" &&
            end < input.value.length
        ) {

            end++;

        }

    }

    input.value =
        input.value.slice(0, start) +
        input.value.slice(end);

    keyTimes.splice(start, end - start);

    input.setSelectionRange(start, start);

    resetDuck();
    drawBars();

    return;

}
```

The `splice()` method removes the timestamps corresponding to the deleted characters.

Shift and other non-printable keys are ignored using this condition:

```javascript
if (event.key.length !== 1) {
    return;
}
```

Holding a key also does not create repeated entries because of this check:

```javascript
if (checking || event.repeat) {

    event.preventDefault();
    return;

}
```

Here is what happens in the given example:

| Action | Input | Timestamps | Intervals |
|--------|-------|------------|-----------|
| Type 5 letters | abcde | 5 | 4 |
| Press Backspace | abcd | 4 | 3 |
| Press Backspace again | abc | 3 | 2 |
| Hold Shift | abc | 3 | 2 |
| Type capital D | abcD | 4 | 3 |

Shift itself does not add a timestamp. Only the capital letter adds a new one.

This keeps the number of timestamps equal to the number of recorded characters and prevents off-by-one errors in the interval calculations.

### Q2. Open your scoring function. If the saved gap between two keys is 200ms and I type it in 300ms, what exact score does your code give me, and what changes when I drag the tolerance slider?

The scoring function is `calculateSimilarity()` in `script.js`.

```javascript
function calculateSimilarity(saved, current) {

    let totalDifference = 0;

    let totalExpectedTime = 0;

    for (let i = 0; i < saved.length; i++) {

        let gapDifference = Math.abs(
            saved[i] - current[i]
        );

        totalDifference += gapDifference;

        totalExpectedTime += saved[i];

    }

    let averageDifference =
        totalDifference / saved.length;

    let averageExpected =
        totalExpectedTime / saved.length;

    let similarity;

    if (averageExpected === 0) {

        similarity = averageDifference === 0 ? 100 : 0;

    } else {

        similarity =
            100 - (averageDifference / averageExpected) * 100;

    }

    similarity = Math.max(
        0,
        Math.min(100, similarity)
    );

    return {

        score: similarity,

        difference: averageDifference

    };

}
```

For a single saved interval of 200 ms and an actual interval of 300 ms:

```text
Expected gap = 200 ms

Actual gap = 300 ms

Absolute difference = |300 - 200|
                    = 100 ms

Similarity = 100 - (100 / 200) × 100
           = 50%
```

The function returns:

```javascript
{
    score: 50,
    difference: 100
}
```

The tolerance slider determines whether this difference is acceptable.

| Tolerance | Difference | Similarity | Result |
|-----------|------------|------------|--------|
| 20 ms | 100 ms | 50% | Access denied |
| 50 ms | 100 ms | 50% | Access denied |
| 100 ms | 100 ms | 50% | Access granted |
| 150 ms | 100 ms | 50% | Access granted |

At exactly 100 ms tolerance, access is granted because the comparison uses `<=`.

The similarity percentage stays at 50% in all four cases. Only the decision changes when the attempt is evaluated with a different tolerance.

For longer passphrases, the final score is calculated using all the recorded intervals.

## Handling Edge Cases

| Situation | Behaviour |
|-----------|-----------|
| Holding down a key | Repeated keydown events are ignored |
| Pressing Backspace | Removes the character and its timestamp |
| Holding Shift | Does not record an additional timestamp |
| Clearing selected text | Removes the corresponding timestamps |
| Pasting text | Paste is prevented |
| Dragging text into the input | Drop is prevented |
| Incorrect enrollment phrase | The attempt is rejected |
| Incorrect verification phrase | Access is denied before rhythm comparison |
| Empty or single-character input | Submission is prevented |
| Refreshing after enrollment | The saved profile is loaded |
| Similarity below zero | The score is limited to 0% |

## Design

I wanted the authentication process to feel a little more interactive, so I designed the interface around a small yellow duckling.

The duckling reacts to keystrokes and changes its expression depending on the authentication result.

- A happy jump and two short quacks indicate successful authentication.
- A sad expression and a lower-pitched quack indicate unsuccessful authentication.

The duckling is created using CSS, and the sounds are generated using the Web Audio API.

I also added small information tooltips to explain cadence and tolerance to users who may be unfamiliar with these terms.

## Project Structure

```text
problem-1/
├── assets/
│   └── demo.mp4
├── index.html
├── style.css
├── script.js
└── README.md
```

## Running Locally

Clone the repository:

```bash
git clone https://github.com/jahnvibist-bit/script-war-prac.git
```

Navigate to the project folder:

```bash
cd script-war-prac/problem-1
```

Open the folder in VS Code and launch `index.html` using Live Server.

Alternatively, if Python is installed, run:

```bash
python -m http.server 5500
```

Then open `http://localhost:5500` in your browser.

No additional packages are required.

## How to Test

1. Enter a sample passphrase such as `script wars 2026`.
2. Repeat it three times at your natural typing pace.
3. Refresh the page to check whether the profile is retained.
4. Enter the same passphrase with a similar typing rhythm.
5. Observe the similarity percentage and average timing difference.
6. Lower the tolerance and deliberately type more slowly.
7. Try entering an incorrect passphrase.
8. Test Backspace, held keys and clipboard paste prevention.

To remove the saved profile and start enrollment again, run the following in the browser console:

```javascript
localStorage.removeItem("cadenceProfile");
location.reload();
```

## Limitations

Typing rhythm can vary depending on the keyboard, typing posture and familiarity with the passphrase.

The application uses a simple average-based comparison and is designed for physical keyboard input. The saved profile is specific to the browser and site where enrollment took place.

Since the authentication logic and profile are stored on the client side, this project is intended as a demonstration of keystroke dynamics rather than a production authentication system.

## What I Learned

- Measuring short time intervals using `performance.now()`.
- Keeping keyboard input and recorded timestamps synchronized.
- Using arrays to calculate and compare timing patterns.
- Converting timing differences into a similarity percentage.
- Generating sound effects using JavaScript.
- Providing real-time visual feedback during user interaction.
