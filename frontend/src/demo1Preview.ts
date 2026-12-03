import type { SandboxPayload } from "./types";

export const DEMO_1_SANDBOX: SandboxPayload = {
  title: "Bubble Sort Interactive Simulator",
  concept_summary:
    "Bubble Sort repeatedly steps through the array [5, 2, 9, 1, 5, 6], compares adjacent elements, and swaps them when they are in the wrong order until the list is sorted.",
  controls_included: [
    "Play / Pause",
    "Step Pass",
    "Reset Array",
    "Speed Slider",
  ],
  html_code: `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<style>
  * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
  body { margin: 0; padding: 20px; background: #fffdf5; color: #000; display: flex; flex-direction: column; gap: 16px; min-height: 100vh; }
  .header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; border-bottom: 3px solid #000; padding-bottom: 12px; }
  .title { font-size: 20px; font-weight: 800; margin: 0; }
  .badge { border: 2px solid #000; background: #22C55E; padding: 3px 10px; font-size: 12px; font-weight: 800; text-transform: uppercase; }
  .stage { background: #fff; border: 3px solid #000; box-shadow: 5px 5px 0 #000; padding: 24px 16px 16px; display: flex; align-items: flex-end; justify-content: center; gap: 14px; height: 240px; }
  .bar-wrap { display: flex; flex-direction: column; align-items: center; gap: 6px; width: 54px; }
  .bar { width: 100%; border: 3px solid #000; background: #4ECDC4; transition: height 220ms ease, background-color 180ms ease, transform 180ms ease; display: flex; align-items: flex-start; justify-content: center; padding-top: 6px; font-weight: 800; font-size: 15px; }
  .bar.comparing { background: #FFC53D; transform: translateY(-4px); }
  .bar.swapping { background: #FF6B6B; transform: translateY(-6px); }
  .bar.sorted { background: #22C55E; }
  .idx { font-family: ui-monospace, monospace; font-size: 11px; font-weight: 700; color: #525252; }
  .controls { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
  button { border: 3px solid #000; background: #fff; padding: 8px 14px; font-weight: 800; font-size: 13px; cursor: pointer; box-shadow: 3px 3px 0 #000; }
  button.primary { background: #FFC53D; }
  button:active { transform: translate(2px, 2px); box-shadow: 1px 1px 0 #000; }
  .speed { display: flex; align-items: center; gap: 8px; margin-left: auto; font-size: 13px; font-weight: 700; }
  .status { border: 3px solid #000; background: #fff; padding: 10px 14px; font-family: ui-monospace, monospace; font-size: 13px; font-weight: 700; }
</style>
</head>
<body>
  <div class="header">
    <h1 class="title">Bubble Sort: [5, 2, 9, 1, 5, 6]</h1>
    <span class="badge" id="passLabel">Pass 0 · Ready</span>
  </div>
  <div class="stage" id="stage"></div>
  <div class="controls">
    <button class="primary" id="playBtn">Play</button>
    <button id="stepBtn">Step</button>
    <button id="resetBtn">Reset</button>
    <label class="speed">Speed <input type="range" id="speedRange" min="150" max="900" value="450" /></label>
  </div>
  <div class="status" id="status">Click Play or Step to compare adjacent elements.</div>
<script>
  const INITIAL = [5, 2, 9, 1, 5, 6];
  let arr = [...INITIAL], i = 0, j = 0, sortedCount = 0, timer = null, isSwapping = false;
  const stage = document.getElementById("stage");
  const statusEl = document.getElementById("status");
  const passEl = document.getElementById("passLabel");
  const playBtn = document.getElementById("playBtn");
  const speedRange = document.getElementById("speedRange");

  function render(comparing = [], swapping = []) {
    stage.innerHTML = "";
    arr.forEach((val, idx) => {
      const wrap = document.createElement("div");
      wrap.className = "bar-wrap";
      const bar = document.createElement("div");
      bar.className = "bar";
      if (idx >= arr.length - sortedCount) bar.classList.add("sorted");
      if (swapping.includes(idx)) bar.classList.add("swapping");
      else if (comparing.includes(idx)) bar.classList.add("comparing");
      bar.style.height = (val * 17 + 30) + "px";
      bar.textContent = val;
      const label = document.createElement("span");
      label.className = "idx";
      label.textContent = "[" + idx + "]";
      wrap.append(bar, label);
      stage.appendChild(wrap);
    });
  }

  function step() {
    if (sortedCount >= arr.length - 1) {
      sortedCount = arr.length;
      render();
      passEl.textContent = "Sorted!";
      statusEl.textContent = "Array is fully sorted: [" + arr.join(", ") + "]";
      stop();
      return;
    }
    if (j < arr.length - 1 - sortedCount) {
      const a = arr[j], b = arr[j + 1];
      if (!isSwapping && a > b) {
        isSwapping = true;
        render([], [j, j + 1]);
        statusEl.textContent = "Compare " + a + " > " + b + " → Swapping indices " + j + " and " + (j + 1);
        [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
        return;
      }
      isSwapping = false;
      render([j, j + 1]);
      if (a <= b) statusEl.textContent = "Compare " + a + " <= " + b + " → No swap needed";
      j++;
      passEl.textContent = "Pass " + (i + 1) + " · Step " + j;
    } else {
      sortedCount++;
      i++;
      j = 0;
      isSwapping = false;
      render();
      passEl.textContent = "Pass " + i + " Complete";
      statusEl.textContent = "Element " + arr[arr.length - sortedCount] + " bubbled to its final position.";
    }
  }

  function stop() {
    if (timer) { clearInterval(timer); timer = null; }
    playBtn.textContent = "Play";
  }

  playBtn.onclick = () => {
    if (timer) { stop(); return; }
    playBtn.textContent = "Pause";
    const delay = 1050 - Number(speedRange.value);
    timer = setInterval(step, delay);
  };
  document.getElementById("stepBtn").onclick = () => { stop(); step(); };
  document.getElementById("resetBtn").onclick = () => {
    stop(); arr = [...INITIAL]; i = 0; j = 0; sortedCount = 0; isSwapping = false;
    passEl.textContent = "Pass 0 · Ready";
    statusEl.textContent = "Click Play or Step to compare adjacent elements.";
    render();
  };
  render();
</script>
</body>
</html>`,
};
