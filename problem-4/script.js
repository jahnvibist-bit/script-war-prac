const $ = id => document.getElementById(id);

const viewport = $("viewport");
const spacer = $("spacer");
const rows = $("rows");

const search = $("search");
const filters = $("filters");
const pauseBtn = $("pauseBtn");
const resetBtn = $("resetBtn");
const jumpBtn = $("jumpBtn");

const prevBtn = $("prevBtn");
const nextBtn = $("nextBtn");
const clearSearch = $("clearSearch");

const totalCount = $("totalCount");
const filteredCount = $("filteredCount");
const domCount = $("domCount");
const matchCount = $("matchCount");

const hintBar = $("hintBar");
const hintText = $("hintText");
const guide = $("guide");
const tooltip = $("tooltip");
const scrollStatus = $("scrollStatus");

const canvas = $("sparkline");
const ctx = canvas.getContext("2d");

const ROW_HEIGHT = parseInt(
    getComputedStyle(document.documentElement)
    .getPropertyValue("--row-height"),10
);

const MAX_ROWS = 60;
const OVERSCAN = 5;

let logs = [];
let filteredLogs = [];

let selectedLevel = "ALL";
let keyword = "";
let matches = [];
let currentMatch = -1;

let paused = false;
let following = true;

let frameId = 0;
let searchTimer = null;
let lastScrollTop = 0;
let expectedScrollTop = null;
let pendingJump = null;
let contentVersion = 0;
let pageInactive = false;

const pool = [];
const errorHistory = [];

let errorsThisSecond = 0;
let graphTimer = null;

const defaultHint =
    "Try ERROR to find failed requests, or search for a word like cache.";

const levelHints = {
    ALL:"Showing all log levels. Try a filter to narrow things down.",
    INFO:"INFO shows normal activity, like successful requests.",
    WARN:"WARN shows potential problems that may need attention.",
    ERROR:"ERROR shows failed requests and other problems.",
    DEBUG:"DEBUG shows extra details useful for troubleshooting."
};

function showHint(text){
    hintText.textContent = text;
}

function formatNumber(value){
    return value.toLocaleString("en-US");
}

function formatTime(timestamp){
    const date = new Date(timestamp);

    const h = String(date.getHours()).padStart(2,"0");
    const m = String(date.getMinutes()).padStart(2,"0");
    const s = String(date.getSeconds()).padStart(2,"0");
    const ms = String(date.getMilliseconds()).padStart(3,"0");

    return `${h}:${m}:${s}.${ms}`;
}

// Reuse the same rows as the user scrolls.

function createRow(){
    const row = document.createElement("div");
    row.className = "log-row";

    const time = document.createElement("span");
    const level = document.createElement("span");
    const service = document.createElement("span");
    const message = document.createElement("span");

    time.className = "time";
    level.className = "level";
    service.className = "service";
    message.className = "message";

    row.append(time,level,service,message);

    return {
        row,
        time,
        level,
        service,
        message,
        logId:null,
        version:-1
    };
}

function resizePool(count){
    const needed = Math.min(MAX_ROWS,count);

    while(pool.length > needed){
        pool.pop().row.remove();
    }

    if(pool.length === needed) return;

    const fragment = document.createDocumentFragment();

    while(pool.length < needed){
        const item = createRow();

        pool.push(item);
        fragment.appendChild(item.row);
    }

    rows.appendChild(fragment);
}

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

// Build highlights safely without using innerHTML.

function highlightText(element,text){
    if(!keyword){
        element.textContent = text;
        return;
    }

    const lower = text.toLowerCase();

    let position = 0;
    let found = lower.indexOf(keyword);

    if(found === -1){
        element.textContent = text;
        return;
    }

    const fragment = document.createDocumentFragment();

    while(found !== -1){
        fragment.append(
            document.createTextNode(text.slice(position,found))
        );

        const mark = document.createElement("mark");

        mark.textContent = text.slice(
            found,found + keyword.length
        );

        fragment.appendChild(mark);

        position = found + keyword.length;
        found = lower.indexOf(keyword,position);
    }

    fragment.append(
        document.createTextNode(text.slice(position))
    );

    element.replaceChildren(fragment);
}

function updateRow(item,log,index){
    const isCurrent = currentMatch !== -1 &&
        matches[currentMatch] === index;

    item.row.classList.toggle("current-match",isCurrent);

    if(item.logId === log.id &&
        item.version === contentVersion){
        return;
    }

    item.time.textContent = formatTime(log.timestamp);

    item.level.textContent = log.level;
    item.level.className = `level ${log.level}`;

    highlightText(item.service,log.service);
    highlightText(item.message,log.message);

    item.message.title = log.message;
    item.service.title = log.service;

    item.logId = log.id;
    item.version = contentVersion;
}

function updateStats(){
    totalCount.textContent = formatNumber(logs.length);

    filteredCount.textContent = formatNumber(
        filteredLogs.length
    );

    domCount.textContent = rows.childElementCount;
}

function updateMatchCount(){
    const count = matches.length;

    clearSearch.hidden = search.value.length === 0;
    matchCount.hidden = !keyword;

    prevBtn.disabled = count === 0;
    nextBtn.disabled = count === 0;

    matchCount.classList.toggle(
        "no-results",
        Boolean(keyword) && count === 0
    );

    if(!keyword){
        matchCount.textContent = "";
    }else if(count === 0){
        matchCount.textContent = "No matches";
    }else if(currentMatch === -1){
        matchCount.textContent = `${formatNumber(count)} matches`;
    }else{
        matchCount.textContent =
            `${currentMatch + 1} of ${formatNumber(count)}`;
    }
}

// The footer reflects what the user is currently doing.

function updateFooter(){
    let text = "Following latest logs";
    let state = "";

    if(paused){
        text = "Stream paused";
        state = "paused";
    }else if(keyword && currentMatch !== -1 && !following){
        text = "Viewing search results";
        state = "searching";
    }else if(!following){
        text = "Reading older logs";
        state = "reading";
    }

    if(scrollStatus.textContent !== text){
        scrollStatus.textContent = text;
    }

    scrollStatus.className = state;
}

function setFollowing(value){
    following = value;
    jumpBtn.hidden = value;
    updateFooter();
}

function moveTo(top,maxScroll){
    const target = Math.max(
        0,Math.min(top,maxScroll)
    );

    expectedScrollTop = target;

    viewport.scrollTop = target;
    lastScrollTop = target;
}

function render(){
    frameId = 0;

    const total = filteredLogs.length;
    const height = viewport.clientHeight;

    let top = viewport.scrollTop;

    const fullHeight = total * ROW_HEIGHT;
    const maxScroll = Math.max(0,fullHeight - height);

    const newHeight = `${fullHeight}px`;

    if(spacer.style.height !== newHeight){
        spacer.style.height = newHeight;
    }

    if(pendingJump !== null){
        top = Math.max(
            0,Math.min(pendingJump,maxScroll)
        );

        moveTo(top,maxScroll);
        pendingJump = null;
    }else if(following){
        top = maxScroll;

        if(Math.abs(viewport.scrollTop - top) > 0.5){
            moveTo(top,maxScroll);
        }
    }else if(top > maxScroll){
        top = maxScroll;
        moveTo(top,maxScroll);
    }

    const range = getVisibleRange(top,height,total);
    const count = range.end - range.start;

    resizePool(count);

    rows.style.transform =
        `translateY(${range.offsetY}px)`;

    for(let i = 0; i < pool.length; i++){
        const index = range.start + i;

        updateRow(pool[i],filteredLogs[index],index);
    }

    $("emptyState").hidden = total !== 0;

    updateStats();
    updateMatchCount();
    updateFooter();
}

function scheduleRender(){
    if(!frameId && !pageInactive){
        frameId = requestAnimationFrame(render);
    }
}

// Keep automatic scrolling separate from manual scrolling.

function stopFollowing(){
    if(following){
        showHint(
            "Auto-scroll paused. Read at your own pace or jump back to the latest logs."
        );
    }

    expectedScrollTop = null;
    pendingJump = null;

    setFollowing(false);
}

function onScroll(){
    const top = viewport.scrollTop;

    if(expectedScrollTop !== null &&
        Math.abs(top - expectedScrollTop) < 1.5){

        expectedScrollTop = null;
        lastScrollTop = top;

        scheduleRender();
        return;
    }

    expectedScrollTop = null;

    const maxScroll = Math.max(
        0,
        viewport.scrollHeight - viewport.clientHeight
    );

    const atBottom = maxScroll - top <= 2;

    if(top < lastScrollTop && !atBottom){
        stopFollowing();
    }else if(atBottom && pendingJump === null){
        setFollowing(true);
    }

    lastScrollTop = top;

    scheduleRender();
}

viewport.addEventListener("scroll",onScroll,{
    passive:true
});

viewport.addEventListener("wheel",event => {
    if(event.deltaY < 0 &&
        !event.ctrlKey &&
        viewport.scrollTop > 0){

        stopFollowing();
    }
},{passive:true});

viewport.addEventListener("keydown",event => {
    if(["ArrowUp","PageUp","Home"].includes(event.key)){
        stopFollowing();
    }
});

jumpBtn.addEventListener("click",() => {
    pendingJump = null;
    currentMatch = -1;

    setFollowing(true);

    showHint(
        paused
            ? "You're viewing the latest available logs. Resume to receive more."
            : "You're back at the latest logs."
    );

    scheduleRender();
});

// Filters and search

function matchesSearch(log){
    return log.message.toLowerCase().includes(keyword) ||
        log.service.toLowerCase().includes(keyword);
}

function findMatches(){
    matches = [];
    currentMatch = -1;

    if(!keyword) return;

    for(let i = 0; i < filteredLogs.length; i++){
        if(matchesSearch(filteredLogs[i])){
            matches.push(i);
        }
    }
}

function applyFilter(){
    filteredLogs = selectedLevel === "ALL"
        ? logs
        : logs.filter(log => log.level === selectedLevel);

    contentVersion++;
    pendingJump = null;

    findMatches();

    if(keyword && matches.length){
        goToMatch(0);
    }else{
        setFollowing(true);

        if(keyword){
            showHint(
                "No matches found. Try another keyword or select All."
            );
        }
    }

    scheduleRender();
}

function selectLevel(level){
    selectedLevel = level;

    filters.querySelectorAll(".filter").forEach(button => {
        const selected = button.dataset.level === level;

        button.classList.toggle("active",selected);

        button.setAttribute(
            "aria-pressed",String(selected)
        );
    });

    showHint(levelHints[level]);

    applyFilter();
}

filters.addEventListener("click",event => {
    const button = event.target.closest("[data-level]");

    if(button){
        selectLevel(button.dataset.level);
    }
});

function applySearch(){
    keyword = search.value.trim().toLowerCase();

    contentVersion++;
    pendingJump = null;

    findMatches();

    if(!keyword){
        showHint(defaultHint);
    }else if(matches.length){
        goToMatch(0);

        showHint(
            "Use Next and Previous to move between matching logs."
        );
    }else{
        showHint(
            "No matches found. Try another keyword or change the level."
        );
    }

    scheduleRender();
}

search.addEventListener("input",() => {
    clearTimeout(searchTimer);

    clearSearch.hidden = search.value.length === 0;

    searchTimer = setTimeout(applySearch,120);
});

function goToMatch(position){
    if(!matches.length) return;

    currentMatch = (
        position + matches.length
    ) % matches.length;

    const index = matches[currentMatch];

    const centre = Math.floor(
        viewport.clientHeight / 2
    );

    pendingJump = index * ROW_HEIGHT -
        centre + ROW_HEIGHT / 2;

    setFollowing(false);

    scheduleRender();
}

function navigate(direction){
    if(search.value.trim().toLowerCase() !== keyword){
        clearTimeout(searchTimer);
        applySearch();
        return;
    }

    if(!matches.length) return;

    if(currentMatch === -1){
        goToMatch(
            direction > 0 ? 0 : matches.length - 1
        );

        return;
    }

    goToMatch(currentMatch + direction);
}

nextBtn.addEventListener("click",() => navigate(1));
prevBtn.addEventListener("click",() => navigate(-1));

search.addEventListener("keydown",event => {
    if(event.key === "Enter"){
        event.preventDefault();
        navigate(event.shiftKey ? -1 : 1);
    }

    if(event.key === "Escape"){
        clearSearch.click();
    }
});

clearSearch.addEventListener("click",() => {
    clearTimeout(searchTimer);

    search.value = "";
    applySearch();

    search.focus();
});

resetBtn.addEventListener("click",() => {
    clearTimeout(searchTimer);

    search.value = "";
    keyword = "";

    matches = [];
    currentMatch = -1;
    pendingJump = null;

    selectLevel("ALL");
    setFollowing(true);

    showHint(
        "View reset. All logs are visible and your existing data is safe."
    );

    scheduleRender();
});

// Check only incoming logs instead of rebuilding the full list.

function receiveLog(log){
    logs.push(log);

    if(log.level === "ERROR"){
        errorsThisSecond++;
    }

    const visible = selectedLevel === "ALL" ||
        log.level === selectedLevel;

    if(visible){
        if(selectedLevel !== "ALL"){
            filteredLogs.push(log);
        }

        if(keyword && matchesSearch(log)){
            matches.push(filteredLogs.length - 1);

            if(matches.length === 1){
                showHint(
                    "A matching log just arrived. Click Next to see it."
                );
            }
        }
    }

    scheduleRender();
}

// Stream controls and cat expressions

function updateStreamUI(){
    pauseBtn.textContent = paused
        ? "Resume stream"
        : "Pause stream";

    $("streamStatus").classList.toggle("paused",paused);

    $("statusText").textContent = paused
        ? "PAUSED"
        : "LIVE";

    $("rate").textContent = paused
        ? "0 logs/s"
        : "25 logs/s";

    $("cat").classList.toggle("asleep",paused);

    $("zzz").hidden = !paused;

    $("catBox").dataset.tip = paused
        ? "Taking a little nap. The stream is paused."
        : "I'm awake! Monitoring live logs.";

    pauseBtn.setAttribute(
        "aria-pressed",String(paused)
    );

    updateFooter();
}

pauseBtn.addEventListener("click",() => {
    paused = !paused;

    if(paused){
        LogGenerator.stop();

        showHint(
            "The stream is paused. You can still search and read existing logs."
        );
    }else{
        LogGenerator.start(receiveLog);

        showHint(
            "The stream is running again at 25 logs per second."
        );
    }

    updateStreamUI();

    scheduleRender();
});

// Error rate over the last minute

function drawGraph(){
    const width = canvas.width;
    const height = canvas.height;

    ctx.clearRect(0,0,width,height);

    ctx.beginPath();
    ctx.strokeStyle = "#413651";
    ctx.lineWidth = 1;
    ctx.moveTo(0,height - 3);
    ctx.lineTo(width,height - 3);
    ctx.stroke();

    const max = Math.max(5,...errorHistory);

    ctx.beginPath();
    ctx.strokeStyle = "#ff858f";
    ctx.lineWidth = 2;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    errorHistory.forEach((value,index) => {
        const x = index * (width - 2) / 59 + 1;

        const y = height - 3 -
            value / max * (height - 7);

        if(index === 0){
            ctx.moveTo(x,y);
        }else{
            ctx.lineTo(x,y);
        }
    });

    ctx.stroke();
}

function updateGraph(){
    errorHistory.push(errorsThisSecond);

    if(errorHistory.length > 60){
        errorHistory.shift();
    }

    $("errorCount").textContent = errorsThisSecond;

    errorsThisSecond = 0;

    drawGraph();
}

function loadGraphHistory(){
    const now = Date.now();

    for(let i = 0; i < 60; i++){
        errorHistory.push(0);
    }

    for(let i = logs.length - 1; i >= 0; i--){
        const age = Math.floor(
            (now - logs[i].timestamp) / 1000
        );

        if(age >= 60) break;

        if(age >= 0 && logs[i].level === "ERROR"){
            errorHistory[59 - age]++;
        }
    }

    $("errorCount").textContent = errorHistory[59];

    drawGraph();
}

// Small custom tooltips

let tooltipOwner = null;

function showTooltip(element){
    if(guide.open || !element.dataset.tip) return;

    tooltipOwner = element;

    tooltip.textContent = element.dataset.tip;
    tooltip.hidden = false;

    const rect = element.getBoundingClientRect();

    const width = tooltip.offsetWidth;
    const height = tooltip.offsetHeight;

    let left = rect.left + rect.width / 2 - width / 2;
    let top = rect.bottom + 9;

    left = Math.max(
        8,
        Math.min(left,window.innerWidth - width - 8)
    );

    if(top + height > window.innerHeight - 8){
        top = rect.top - height - 9;
    }

    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${Math.max(8,top)}px`;
}

function hideTooltip(){
    tooltip.hidden = true;
    tooltipOwner = null;
}

document.querySelectorAll("[data-tip]").forEach(element => {
    element.addEventListener("mouseenter",() => {
        showTooltip(element);
    });

    element.addEventListener("mouseleave",hideTooltip);

    element.addEventListener("focus",() => {
        showTooltip(element);
    });

    element.addEventListener("blur",hideTooltip);
});

window.addEventListener("resize",hideTooltip);

document.addEventListener("keydown",event => {
    if(event.key === "Escape" && tooltipOwner){
        hideTooltip();
    }
});

// Owl guide and contextual tips

function toggleHints(show){
    hintBar.hidden = !show;
    scheduleRender();
}

$("closeHint").addEventListener("click",() => {
    toggleHints(false);
});

$("owlButton").addEventListener("click",() => {
    hideTooltip();

    if(!guide.open){
        guide.showModal();
    }
});

$("closeGuide").addEventListener("click",() => {
    guide.close();
});

$("gotIt").addEventListener("click",() => {
    guide.close();
});

$("showTips").addEventListener("click",() => {
    toggleHints(true);

    showHint(
        paused
            ? "The stream is paused. Resume whenever you're ready."
            : defaultHint
    );

    guide.close();
});

guide.addEventListener("click",event => {
    if(event.target !== guide) return;

    const rect = guide.getBoundingClientRect();

    const outside =
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom;

    if(outside){
        guide.close();
    }
});

// Handle resizing, zoom changes and page cleanup.

const resizeObserver = new ResizeObserver(() => {
    scheduleRender();
});

resizeObserver.observe(viewport);

function startTimers(){
    if(!paused){
        LogGenerator.start(receiveLog);
    }

    if(graphTimer === null){
        graphTimer = setInterval(updateGraph,1000);
    }
}

function cleanup(){
    pageInactive = true;

    LogGenerator.stop();

    clearInterval(graphTimer);
    clearTimeout(searchTimer);

    graphTimer = null;

    cancelAnimationFrame(frameId);
    frameId = 0;

    resizeObserver.disconnect();
}

window.addEventListener("pagehide",cleanup);

window.addEventListener("pageshow",event => {
    if(!event.persisted) return;

    pageInactive = false;

    resizeObserver.observe(viewport);

    startTimers();
    applySearch();
    scheduleRender();
});

function init(){
    logs = LogGenerator.initialLogs(50000);

    filteredLogs = logs;

    loadGraphHistory();
    updateStreamUI();

    render();
    startTimers();
}

init();