const input = document.getElementById("passphrase");
const form = document.getElementById("lockForm");
const button = document.getElementById("submitBtn");

const heading = document.getElementById("heading");
const description = document.getElementById("description");
const message = document.getElementById("message");

const duck = document.getElementById("duck");
const cadence = document.getElementById("cadence");

const mode = document.getElementById("mode");
const progress = document.getElementById("progress");
const dots = document.querySelectorAll(".dot");

const tolerance = document.getElementById("tolerance");
const toleranceValue = document.getElementById("toleranceValue");
const toleranceBox = document.getElementById("toleranceBox");

let keyTimes = [];
let attempts = [];

let firstPhrase = "";
let typingTimer;
let audioContext;
let checking = false;

// check if someone has already enrolled
let profile = JSON.parse(localStorage.getItem("cadenceProfile"));

if (profile) {
    showUnlock();
}

drawBars();

// keeping track of when each key is pressed

input.addEventListener("keydown", function (event) {

    if (event.repeat || checking) {
        event.preventDefault();
        return;
    }

    if (event.key === "Enter" || event.key === "Tab") {
        return;
    }

    if (event.ctrlKey || event.metaKey || event.altKey) {
        return;
    }

    if (event.key === "Backspace") {

        event.preventDefault();

        input.value = input.value.slice(0, -1);

        keyTimes.pop();

        resetDuck();
        drawBars();

        return;
    }

    // ignore shift, caps lock, arrows etc.
    if (event.key.length !== 1) {
        return;
    }

    event.preventDefault();

    let currentTime = performance.now();

    keyTimes.push(currentTime);

    input.value += event.key;

    message.textContent = "";

    typingDuck();
    drawBars();

});

// don't allow pasted text

input.addEventListener("paste", function (event) {

    event.preventDefault();

    showMessage("Please type it yourself!", false);

});

input.addEventListener("drop", function (event) {
    event.preventDefault();
});

// prevent edits that don't have a recorded key time

input.addEventListener("beforeinput", function (event) {
    event.preventDefault();
});

input.addEventListener("input", function () {

    clearInput();

    showMessage("Please use your keyboard.", false);

});

// calculate the time between consecutive keys

function getIntervals() {

    let intervals = [];

    for (let i = 1; i < keyTimes.length; i++) {

        let gap = keyTimes[i] - keyTimes[i - 1];

        intervals.push(gap);

    }

    return intervals;
}

// average timing across the attempts

function getAverage() {

    let average = [];

    if (attempts.length === 0) {
        return average;
    }

    for (let i = 0; i < attempts[0].length; i++) {

        let sum = 0;

        for (let j = 0; j < attempts.length; j++) {

            sum += attempts[j][i];

        }

        average.push(sum / attempts.length);

    }

    return average;
}

// draw the expected and actual timings

function drawBars() {

    cadence.innerHTML = "";

    let actual = getIntervals();

    let expected = profile
        ? profile.rhythm
        : getAverage();

    let total = Math.max(
        12,
        actual.length,
        expected.length
    );

    let maxTime = Math.max(
        400,
        ...actual,
        ...expected
    );

    for (let i = 0; i < total; i++) {

        let group = document.createElement("div");
        group.className = "bar-group";

        let expectedBar = document.createElement("div");
        expectedBar.className = "bar yellow";

        let actualBar = document.createElement("div");
        actualBar.className = "bar green";

        if (expected[i] !== undefined) {

            expectedBar.style.height =
                (expected[i] / maxTime) * 100 + "%";

            expectedBar.title =
                "Expected: " + Math.round(expected[i]) + " ms";

        } else {

            expectedBar.style.height = "4px";
            expectedBar.style.opacity = "0.25";

        }

        if (actual[i] !== undefined) {

            actualBar.style.height =
                (actual[i] / maxTime) * 100 + "%";

            actualBar.title =
                "Actual: " + Math.round(actual[i]) + " ms";

        } else {

            actualBar.style.height = "4px";
            actualBar.style.opacity = "0.25";

        }

        group.appendChild(expectedBar);
        group.appendChild(actualBar);

        cadence.appendChild(group);

    }

    // keep the newest timing visible for longer phrases

    if (actual.length > 0) {

        let latest = cadence.children[actual.length - 1];

        cadence.scrollLeft = Math.max(
            0,
            latest.offsetLeft - cadence.offsetLeft
            - cadence.clientWidth + latest.offsetWidth + 10
        );

    }

}

// store a hash instead of saving the actual phrase

async function hashPhrase(phrase) {

    let data = new TextEncoder().encode(phrase);

    let hash = await crypto.subtle.digest("SHA-256", data);

    return Array.from(new Uint8Array(hash)).join("-");

}

// handle both enrollment and unlocking

form.addEventListener("submit", async function (event) {

    event.preventDefault();

    if (checking) {
        return;
    }

    let phrase = input.value;

    if (phrase.trim() === "" || phrase.length < 2) {

        showMessage("Type at least two characters.", false);

        return;
    }

    if (phrase.length !== keyTimes.length) {

        clearInput();

        showMessage("Please type the phrase again.", false);

        return;
    }

    checking = true;

    // enable sound after a user interaction
    try {

        if (!audioContext) {
            audioContext = new AudioContext();
        }

        if (audioContext.state === "suspended") {
            audioContext.resume();
        }

    } catch {
        // the app still works without sound
    }

    try {

        let intervals = getIntervals();

        let phraseHash = await hashPhrase(phrase);

        if (profile) {

            verify(phraseHash, intervals);

        } else {

            enroll(phraseHash, intervals);

        }

    } catch {

        showMessage(
            "Please use Live Server and enable browser storage.",
            false
        );

    } finally {

        checking = false;

    }

});

// enrollment

function enroll(phraseHash, intervals) {

    if (attempts.length === 0) {
        firstPhrase = phraseHash;
    }

    if (phraseHash !== firstPhrase) {

        showMessage("Oops! Use the same passphrase.", false);

        clearInput();

        return;
    }

    attempts.push(intervals);

    if (attempts.length === 3) {

        let averageRhythm = getAverage();

        let newProfile = {
            phrase: firstPhrase,
            rhythm: averageRhythm
        };

        try {

            localStorage.setItem(
                "cadenceProfile",
                JSON.stringify(newProfile)
            );

        } catch (error) {

            attempts.pop();

            throw error;

        }

        profile = newProfile;

        showUnlock();

        happyDuck();

        showMessage("Got it! Your rhythm is saved.", true);

    } else {

        dots[attempts.length - 1].className = "dot done";

        dots[attempts.length].className = "dot active";

        button.textContent =
            "Save attempt " + (attempts.length + 1) + " of 3";

        showMessage("Nice! Type it once again.", true);

    }

    clearInput();
}

// switch to verification mode

function showUnlock() {

    heading.textContent = "Welcome back!";

    description.textContent =
        "Let's see if I remember your rhythm.";

    mode.textContent = "Unlock";

    progress.style.display = "none";

    toleranceBox.hidden = false;

    button.textContent = "Unlock";

}

// compare the current rhythm with the saved one

function verify(phraseHash, intervals) {

    let savedRhythm = profile.rhythm;

    let allowedDifference = Number(tolerance.value);

    // check the phrase first

    if (
        phraseHash !== profile.phrase ||
        intervals.length !== savedRhythm.length
    ) {

        accessDenied();

        return;
    }

    let difference = 0;

    for (let i = 0; i < intervals.length; i++) {

        difference += Math.abs(
            intervals[i] - savedRhythm[i]
        );

    }

    let averageDifference = difference / intervals.length;

    if (averageDifference <= allowedDifference) {

        accessGranted();

    } else {

        accessDenied();

    }

}

function accessGranted() {

    heading.textContent = "Access granted!";

    description.textContent = "That rhythm sounds familiar.";

    showMessage("Your typing rhythm matched!", true);

    happyDuck();

    playQuack(true);

    clearInput(false);

}

function accessDenied() {

    heading.textContent = "Access denied!";

    description.textContent = "Hmm... let's try that again.";

    showMessage("Passphrase or rhythm didn't match.", false);

    sadDuck();

    playQuack(false);

    clearInput(false);

}

// update the slider value

tolerance.addEventListener("input", function () {

    toleranceValue.textContent = tolerance.value + " ms";

});

function clearInput(clearGraph = true) {

    input.value = "";

    keyTimes = [];

    if (clearGraph) {
        drawBars();
    }

    input.focus();

}

function showMessage(text, success) {

    message.textContent = text;

    if (success) {
        message.className = "success";
    } else {
        message.className = "error";
    }

}

// duck reactions

function resetDuck() {

    clearTimeout(typingTimer);

    duck.className = "duck";

    if (profile) {

        heading.textContent = "Welcome back!";

        description.textContent =
            "Let's see if I remember your rhythm.";

    }

}

function typingDuck() {

    resetDuck();

    // restart the movement on every keypress
    void duck.offsetWidth;

    duck.classList.add("typing");

    typingTimer = setTimeout(function () {

        duck.classList.remove("typing");

    }, 180);

}

function happyDuck() {

    clearTimeout(typingTimer);

    duck.className = "duck";

    void duck.offsetWidth;

    duck.classList.add("happy");

}

function sadDuck() {

    clearTimeout(typingTimer);

    duck.className = "duck";

    void duck.offsetWidth;

    duck.classList.add("sad");

}

// making a little quack using Web Audio

function playQuack(happy) {

    if (!audioContext) {
        return;
    }

    let now = audioContext.currentTime;

    if (happy) {

        quack(now, 300, 450, 250, 0.18);

        quack(now + 0.23, 340, 510, 290, 0.2);

    } else {

        quack(now, 240, 290, 100, 0.38);

    }

}

function quack(time, start, peak, end, duration) {

    let sound = audioContext.createOscillator();

    let volume = audioContext.createGain();

    let filter = audioContext.createBiquadFilter();

    sound.type = "sawtooth";

    sound.frequency.setValueAtTime(start, time);

    sound.frequency.linearRampToValueAtTime(
        peak,
        time + 0.05
    );

    sound.frequency.exponentialRampToValueAtTime(
        end,
        time + duration
    );

    // gives it a slightly nasal sound

    filter.type = "bandpass";

    filter.frequency.setValueAtTime(1500, time);

    filter.frequency.linearRampToValueAtTime(
        700,
        time + duration
    );

    filter.Q.value = 4;

    volume.gain.setValueAtTime(0, time);

    volume.gain.linearRampToValueAtTime(
        0.45,
        time + 0.02
    );

    volume.gain.exponentialRampToValueAtTime(
        0.001,
        time + duration
    );

    sound.connect(filter);
    filter.connect(volume);
    volume.connect(audioContext.destination);

    sound.start(time);
    sound.stop(time + duration);

}