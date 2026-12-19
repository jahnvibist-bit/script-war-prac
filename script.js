
let count = 0;

const counter = document.getElementById("counter");

function updateCounter() {
    counter.textContent = count;
}

document.getElementById("increase").addEventListener("click", () => {
    count++;
    updateCounter();
});

document.getElementById("decrease").addEventListener("click", () => {
    count--;
    updateCounter();
});

document.getElementById("reset").addEventListener("click", () => {
    count = 0;
    updateCounter();
});
