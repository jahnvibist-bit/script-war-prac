# CadenceLock 🐥

**Problem 1 | Script Wars**

CadenceLock is a simple keystroke rhythm authenticator built using Vanilla JavaScript. It checks both what you type and how you type it.

The idea is that even if two people know the same passphrase, they might type it at different speeds and with different pauses between characters.

[Live Demo](https://jahnvibist-bit.github.io/script-war-prac/problem-1/)

## How it works

### 1. Enrollment

The user enters the same passphrase three times. Each time a key is pressed, the application records its timestamp using `performance.now()`.

The time gaps between consecutive keystrokes are calculated and averaged across all three attempts. This becomes the user's typing rhythm profile, which is saved in `localStorage` along with a hash of the passphrase.

### 2. Verification

Once enrolled, the user can try unlocking the application.

The entered passphrase is checked first. If it matches, the current typing rhythm is compared with the saved rhythm.

I used the Mean Absolute Error (MAE) to calculate how different the two rhythms are.

For example, consider these timings:

| Key interval | Expected | Actual | Difference |
|-------------|----------|--------|------------|
| 1 | 120 ms | 130 ms | 10 ms |
| 2 | 180 ms | 160 ms | 20 ms |
| 3 | 150 ms | 180 ms | 30 ms |

The average difference would be:

```
(10 + 20 + 30) / 3 = 20 ms
```

If this difference is within the selected tolerance, access is granted. Otherwise, access is denied.

### 3. Live Cadence

The graph updates as the user types, making it easier to see how their current rhythm compares with the learned rhythm.

- Yellow bars represent the expected timing.
- Green bars represent the actual timing.

### 4. Tolerance

The tolerance slider controls how much variation is allowed between the saved and current typing rhythms.

A lower value makes verification stricter, while a higher value allows more variation.

## Features

- Three-attempt enrollment
- High-resolution timing using `performance.now()`
- Average inter-key latency calculation
- Passphrase and rhythm verification
- Adjustable tolerance slider
- Real-time cadence visualization
- Profile persistence using `localStorage`
- Backspace correction handling
- Repeated key detection using `event.repeat`
- Clipboard paste prevention
- Visual and audio feedback for authentication results

## Design

I wanted to make the authentication process feel a little more interactive, so I went with a butter-yellow theme and a small animated duckling.

The duck reacts to keystrokes, changes its expressions depending on the authentication result and makes different quacking sounds when access is granted or denied.

The duckling is made entirely using CSS, and the sounds are generated using the Web Audio API.

## Tech Stack

- HTML5
- CSS3
- Vanilla JavaScript
- Web Audio API
- Web Crypto API
- Local Storage

No external JavaScript libraries or frameworks were used.

## Project Structure

```
problem-1/
├── index.html
├── style.css
├── script.js
└── README.md
```

## Running Locally

1. Clone the repository.

```bash
git clone https://github.com/jahnvibist-bit/script-war-prac.git
```

2. Navigate to the project folder.

```bash
cd script-war-prac/problem-1
```

3. Open the folder in VS Code.

4. Open `index.html` using the Live Server extension.

There are no packages to install.

## How to Test

1. Enter a sample passphrase such as `script wars 2026`.
2. Repeat it three times at your natural typing pace.
3. Try unlocking it using the same passphrase and rhythm.
4. Try entering the correct passphrase deliberately slower.
5. Change the tolerance and observe how it affects verification.
6. Try entering an incorrect passphrase.

To reset the saved profile and start enrollment again, run the following in the browser console:

```javascript
localStorage.removeItem("cadenceProfile");
location.reload();
```

## Limitations

Typing rhythm can change depending on the keyboard, typing posture and other factors. The current implementation uses a simple average-based comparison and stores the profile locally in the browser.

This project is a demonstration of keystroke dynamics and is not intended to replace production-level authentication systems.

## What I Learned

- Measuring short time intervals using the Performance API.
- Handling keyboard events and input corrections.
- Working with arrays to compare timing patterns.
- Generating sounds using JavaScript.
- Giving users real-time feedback through small UI interactions.