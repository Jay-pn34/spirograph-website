(() => {
  const bgCanvas = document.getElementById("bgCanvas");
  const drawCanvas = document.getElementById("drawCanvas");
  const uiCanvas = document.getElementById("uiCanvas");
  const bgCtx = bgCanvas.getContext("2d");
  const drawCtx = drawCanvas.getContext("2d");
  const uiCtx = uiCanvas.getContext("2d");

  const controls = {
    R: document.getElementById("R"),
    r: document.getElementById("r"),
    w1: document.getElementById("w1"),
    d: document.getElementById("d"),
    speed: document.getElementById("speed"),
    strokeWidth: document.getElementById("strokeWidth"),
    stopOnClose: document.getElementById("stopOnClose"),
    armsContainer: document.getElementById("armsContainer"),
    addArmBtn: document.getElementById("addArmBtn"),
    removeArmBtn: document.getElementById("removeArmBtn"),
    bgMode: document.getElementById("bgMode"),
    bgColor: document.getElementById("bgColor"),
    bgColor1: document.getElementById("bgColor1"),
    bgColor2: document.getElementById("bgColor2"),
    bgImage: document.getElementById("bgImage"),
    playPauseBtn: document.getElementById("playPauseBtn"),
    clearBtn: document.getElementById("clearBtn"),
    randomizeBtn: document.getElementById("randomizeBtn"),
    downloadBtn: document.getElementById("downloadBtn"),
  };

  const valueInputs = {
    R: document.getElementById("RNumber"),
    r: document.getElementById("rNumber"),
    w1: document.getElementById("w1Number"),
    d: document.getElementById("dNumber"),
    speed: document.getElementById("speedNumber"),
    strokeWidth: document.getElementById("strokeWidthNumber"),
  };

  const bgGradientRows = document.querySelectorAll(".bg-gradient-row");
  const bgImageRows = document.querySelectorAll(".bg-image-row");
  const bgColorRow = document.getElementById("bgColorRow");
  const bgGradientAngle = document.getElementById("bgGradientAngle");

  let width = 0;
  let height = 0;
  let centerX = 0;
  let centerY = 0;
  let running = false;
  let t = 0;
  let startPoint = null;
  let imageForBackground = null;
  const extraArms = [];

  function resizeCanvases() {
    const rect = bgCanvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    width = rect.width * dpr;
    height = rect.height * dpr;
    centerX = width / 2;
    centerY = height / 2;

    [bgCanvas, drawCanvas, uiCanvas].forEach((canvas) => {
      canvas.width = width;
      canvas.height = height;
      canvas.style.width = rect.width + "px";
      canvas.style.height = rect.height + "px";
    });

    bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    uiCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    drawBackground();
    clearDrawing();
    clearUI();
  }

  function drawBackground() {
    const mode = controls.bgMode.value;
    bgCtx.save();
    bgCtx.setTransform(1, 0, 0, 1, 0, 0);
    bgCtx.clearRect(0, 0, bgCanvas.width, bgCanvas.height);
    bgCtx.restore();

    if (mode === "solid") {
      bgCtx.fillStyle = controls.bgColor.value;
      bgCtx.fillRect(0, 0, width, height);
    } else if (mode === "gradient") {
      const angleDeg = bgGradientAngle
        ? parseFloat(bgGradientAngle.value) || 45
        : 45;
      const rad = (angleDeg * Math.PI) / 180;
      const dx = Math.cos(rad);
      const dy = Math.sin(rad);
      const half = Math.max(width, height) / 2;
      const cx = centerX;
      const cy = centerY;
      const x0 = cx - dx * half;
      const y0 = cy - dy * half;
      const x1 = cx + dx * half;
      const y1 = cy + dy * half;
      const grad = bgCtx.createLinearGradient(x0, y0, x1, y1);
      grad.addColorStop(0, controls.bgColor1.value);
      grad.addColorStop(1, controls.bgColor2.value);
      bgCtx.fillStyle = grad;
      bgCtx.fillRect(0, 0, width, height);
    } else if (mode === "image" && imageForBackground) {
      const img = imageForBackground;
      const scale = Math.max(width / img.width, height / img.height);
      const imgWidth = img.width * scale;
      const imgHeight = img.height * scale;
      const x = (width - imgWidth) / 2;
      const y = (height - imgHeight) / 2;
      bgCtx.drawImage(img, x, y, imgWidth, imgHeight);
    } else {
      bgCtx.fillStyle = "#000000";
      bgCtx.fillRect(0, 0, width, height);
    }
  }

  function clearDrawing() {
    drawCtx.save();
    drawCtx.globalCompositeOperation = "source-over";
    drawCtx.setTransform(1, 0, 0, 1, 0, 0);
    // Start with a solid black layer; destination-out strokes will "cut holes"
    // in this black layer, revealing the background canvas beneath.
    drawCtx.fillStyle = "#000000";
    drawCtx.fillRect(0, 0, drawCanvas.width, drawCanvas.height);
    drawCtx.restore();
    t = 0;
  }

  function clearUI() {
    uiCtx.save();
    uiCtx.setTransform(1, 0, 0, 1, 0, 0);
    uiCtx.clearRect(0, 0, uiCanvas.width, uiCanvas.height);
    uiCtx.restore();
  }

  function updateValueLabels() {
    Object.entries(valueInputs).forEach(([key, el]) => {
      if (!el || !controls[key]) return;
      el.value = controls[key].value;
    });
  }

  function updateBgModeVisibility() {
    const mode = controls.bgMode.value;
    if (mode === "solid") {
      bgColorRow.style.display = "grid";
      bgGradientRows.forEach((el) => (el.style.display = "none"));
      bgImageRows.forEach((el) => (el.style.display = "none"));
    } else if (mode === "gradient") {
      bgColorRow.style.display = "none";
      bgGradientRows.forEach((el) => (el.style.display = "grid"));
      bgImageRows.forEach((el) => (el.style.display = "none"));
    } else {
      bgColorRow.style.display = "none";
      bgGradientRows.forEach((el) => (el.style.display = "none"));
      bgImageRows.forEach((el) => (el.style.display = "grid"));
    }
  }

  function computeTargetT() {
    // no-op now; closure is detected geometrically instead of using turns
  }

  // Use the Python epicycloid-style logic as a base and then append any extra
  // arms (each with its own length and speed).
  function epicycloidPoint(theta, phase = 0) {
    const w1Ctrl = parseFloat(controls.w1.value);
    const w2Ctrl = parseFloat(controls.d.value);
    const r1 = parseFloat(controls.R.value) || 4;
    const r2 = parseFloat(controls.r.value) || 2;
    const w1 = Number.isFinite(w1Ctrl) ? w1Ctrl : 1;
    const w2 = Number.isFinite(w2Ctrl) ? w2Ctrl : -2;

    const angle1 = theta * w1;
    const angle2 = theta * w2 + phase;

    const x1 = r1 * Math.cos(angle1);
    const y1 = r1 * Math.sin(angle1);

    let x = x1 + r2 * Math.cos(angle2);
    let y = y1 + r2 * Math.sin(angle2);

    let sumExtra = 0;
    extraArms.forEach((arm) => {
      const ang = theta * arm.speed;
      x += arm.length * Math.cos(ang);
      y += arm.length * Math.sin(ang);
      sumExtra += arm.length;
    });

    const maxRadius = Math.max(1, r1 + r2 + sumExtra);
    const scale = 0.4 * Math.min(width, height) / maxRadius;

    const sx = centerX + x * scale;
    const sy = centerY - y * scale;

    return { x: sx, y: sy };
  }

  function stepDrawing(deltaTime) {
    if (!running) return;

    const speed = parseFloat(controls.speed.value) || 5;
    const strokeWidth = parseFloat(controls.strokeWidth.value) || 2;

    const step = 0.01 * speed;
    const nextT = t + step;

    drawCtx.save();
    drawCtx.lineCap = "round";
    drawCtx.lineJoin = "round";
    drawCtx.globalCompositeOperation = "destination-out";

    let p1 = epicycloidPoint(t, 0);
    drawCtx.beginPath();
    drawCtx.moveTo(p1.x, p1.y);
    const segments = 60;
    const dt = (nextT - t) / segments;
    for (let i = 1; i <= segments; i++) {
      const tt = t + dt * i;
      const p = epicycloidPoint(tt, 0);
      drawCtx.lineTo(p.x, p.y);
    }
    drawCtx.lineWidth = strokeWidth;
    drawCtx.strokeStyle = "#ffffff";
    drawCtx.stroke();

    drawCtx.restore();

    t = nextT;

    // Stop when we come back near the starting point (pattern closed)
    if (controls.stopOnClose && controls.stopOnClose.checked && startPoint) {
      const cur = epicycloidPoint(t, 0);
      const dx = cur.x - startPoint.x;
      const dy = cur.y - startPoint.y;
      const dist2 = dx * dx + dy * dy;
      // allow some time before considering closure to avoid immediate stop
      if (t > Math.PI * 2 && dist2 < 4) {
        running = false;
        controls.playPauseBtn.textContent = "Play";
      }
    }
  }

  function drawArms(theta) {
    clearUI();

    const r1 = parseFloat(controls.R.value) || 4;
    const r2 = parseFloat(controls.r.value) || 2;
    const w1Ctrl = parseFloat(controls.w1.value);
    const w2Ctrl = parseFloat(controls.d.value);
    const w1 = Number.isFinite(w1Ctrl) ? w1Ctrl : 1;
    const w2 = Number.isFinite(w2Ctrl) ? w2Ctrl : -2;

    const angle1 = theta * w1;
    const angle2 = theta * w2;

    const joints = [];
    const palette = ["#ff4b5c", "#22c55e", "#0ea5e9", "#eab308", "#a855f7"];

    let x = 0;
    let y = 0;
    joints.push({ x, y }); // center

    // First arm
    x += r1 * Math.cos(angle1);
    y += r1 * Math.sin(angle1);
    joints.push({ x, y });

    // Second arm
    x += r2 * Math.cos(angle2);
    y += r2 * Math.sin(angle2);
    joints.push({ x, y });

    // Extra arms
    let sumExtra = 0;
    extraArms.forEach((arm) => {
      const ang = theta * arm.speed;
      x += arm.length * Math.cos(ang);
      y += arm.length * Math.sin(ang);
      joints.push({ x, y });
      sumExtra += arm.length;
    });

    const maxRadius = Math.max(1, r1 + r2 + sumExtra);
    const scale = 0.4 * Math.min(width, height) / maxRadius;

    const cX = centerX;
    const cY = centerY;

    uiCtx.save();
    uiCtx.lineCap = "round";
    uiCtx.lineJoin = "round";

    // Arms segments
    for (let i = 0; i < joints.length - 1; i++) {
      const a = joints[i];
      const b = joints[i + 1];
      const color = palette[i % palette.length];
      const ax = cX + a.x * scale;
      const ay = cY - a.y * scale;
      const bx = cX + b.x * scale;
      const by = cY - b.y * scale;
      uiCtx.strokeStyle = color;
      uiCtx.lineWidth = 2;
      uiCtx.beginPath();
      uiCtx.moveTo(ax, ay);
      uiCtx.lineTo(bx, by);
      uiCtx.stroke();
    }

    // Joints (circles)
    uiCtx.fillStyle = "#e5e7eb";
    joints.forEach((p, idx) => {
      const px = cX + p.x * scale;
      const py = cY - p.y * scale;
      const radius = idx === joints.length - 1 ? 3 : 4;
      uiCtx.beginPath();
      uiCtx.arc(px, py, radius, 0, Math.PI * 2);
      uiCtx.fill();
    });

    uiCtx.restore();
  }

  let lastFrameTime = null;
  function animate(ts) {
    if (lastFrameTime == null) lastFrameTime = ts;
    const delta = ts - lastFrameTime;
    lastFrameTime = ts;
    stepDrawing(delta);
    drawArms(t);
    requestAnimationFrame(animate);
  }

  function randomize() {
    controls.R.value = (1 + Math.random() * 9).toFixed(1);
    controls.r.value = (0.5 + Math.random() * 9.5).toFixed(1);
    controls.w1.value = (-3 + Math.random() * 6).toFixed(1);
    controls.d.value = (-5 + Math.random() * 10).toFixed(1);
    controls.speed.value = Math.round(2 + Math.random() * 8);
    controls.strokeWidth.value = 1 + Math.floor(Math.random() * 5);
    updateValueLabels();
    computeTargetT();
    clearDrawing();
    startPoint = epicycloidPoint(0, 0);
    running = true;
    controls.playPauseBtn.textContent = "Pause";
  }

  function togglePlayPause() {
    running = !running;
    controls.playPauseBtn.textContent = running ? "Pause" : "Play";
    if (running && !startPoint) {
      startPoint = epicycloidPoint(0, 0);
    }
  }

  function handleBgImageChange(ev) {
    const file = ev.target.files && ev.target.files[0];
    if (!file) return;
    const img = new Image();
    img.onload = () => {
      imageForBackground = img;
      drawBackground();
      clearDrawing();
      startPoint = epicycloidPoint(0, 0);
    };
    img.src = URL.createObjectURL(file);
  }

  function downloadImage() {
    const tempCanvas = document.createElement("canvas");
    tempCanvas.width = width;
    tempCanvas.height = height;
    const tmpCtx = tempCanvas.getContext("2d");

    tmpCtx.drawImage(bgCanvas, 0, 0);
    tmpCtx.drawImage(drawCanvas, 0, 0);
     // Watermark: simple logo + text in the corner
    const padding = 20;
    const logoRadius = 14;
    const wmX = width - padding - 160;
    const wmY = height - padding - 10;

    tmpCtx.save();
    tmpCtx.globalAlpha = 0.9;

    // Logo circle
    tmpCtx.beginPath();
    tmpCtx.arc(wmX, wmY, logoRadius, 0, Math.PI * 2);
    let logoGrad = null;
    if (typeof tmpCtx.createConicGradient === "function") {
      logoGrad = tmpCtx.createConicGradient(0, wmX, wmY);
      logoGrad.addColorStop(0, "#4f46e5");
      logoGrad.addColorStop(0.33, "#ec4899");
      logoGrad.addColorStop(0.66, "#10b981");
      logoGrad.addColorStop(1, "#4f46e5");
    }
    tmpCtx.fillStyle = logoGrad || "#4f46e5";
    tmpCtx.fill();

    // Logo mark
    tmpCtx.fillStyle = "#050608";
    tmpCtx.font = "bold 14px system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
    tmpCtx.textBaseline = "middle";
    tmpCtx.textAlign = "center";
    tmpCtx.fillText("◎", wmX, wmY);

    // Website name (white text)
    tmpCtx.fillStyle = "#ffffff";
    tmpCtx.font = "10px system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
    tmpCtx.textAlign = "left";
    tmpCtx.textBaseline = "middle";
    tmpCtx.fillText("Spirograph Studio • spirograph.local", wmX + logoRadius + 8, wmY);

    tmpCtx.restore();

    const link = document.createElement("a");
    link.download = "spirograph.png";
    link.href = tempCanvas.toDataURL("image/png");
    link.click();
  }

  // --- Video recording ---
  let mediaRecorder = null;
  let recordedChunks = [];

  function startVideoRecording() {
    if (mediaRecorder && mediaRecorder.state === "recording") return;

    const recordCanvas = document.createElement("canvas");
    recordCanvas.width = width;
    recordCanvas.height = height;
    const recordCtx = recordCanvas.getContext("2d");

    const stream = recordCanvas.captureStream(30);
    mediaRecorder = new MediaRecorder(stream, { mimeType: "video/webm" });
    recordedChunks = [];

    mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) recordedChunks.push(e.data);
    };

    mediaRecorder.onstop = () => {
      const blob = new Blob(recordedChunks, { type: "video/webm" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "spirograph.webm";
      a.click();
      URL.revokeObjectURL(url);
    };

    mediaRecorder.start();

    // Mirror our drawing into the recordCanvas
    const startTime = performance.now();
    function copyFrame() {
      if (!mediaRecorder || mediaRecorder.state !== "recording") return;
      recordCtx.clearRect(0, 0, recordCanvas.width, recordCanvas.height);
      recordCtx.drawImage(bgCanvas, 0, 0);
      recordCtx.drawImage(drawCanvas, 0, 0);
      requestAnimationFrame(copyFrame);
    }
    requestAnimationFrame(copyFrame);

    // Stop automatically a bit after pattern is likely closed
    const maxDurationMs = 20000;
    setTimeout(() => {
      if (mediaRecorder && mediaRecorder.state === "recording") {
        mediaRecorder.stop();
      }
    }, maxDurationMs);

    // Ensure drawing is running
    if (!running) {
      startPoint = epicycloidPoint(0, 0);
      running = true;
      controls.playPauseBtn.textContent = "Pause";
    }
  }

  window.addEventListener("resize", resizeCanvases);

  [
    controls.R,
    controls.r,
    controls.w1,
    controls.d,
    controls.strokeWidth,
  ].forEach((el) => {
    if (!el) return;
    el.addEventListener("input", () => {
      updateValueLabels();
      computeTargetT();
      clearDrawing();
      startPoint = epicycloidPoint(0, 0);
    });
  });

  // speed slider: live update without restarting drawing
  if (controls.speed) {
    controls.speed.addEventListener("input", () => {
      if (valueInputs.speed) {
        valueInputs.speed.value = controls.speed.value;
      }
      // do NOT clearDrawing or reset t here
    });
  }

  controls.bgMode.addEventListener("change", () => {
    updateBgModeVisibility();
    drawBackground();
    clearDrawing();
  });

  [controls.bgColor, controls.bgColor1, controls.bgColor2].forEach((el) => {
    el.addEventListener("input", () => {
      drawBackground();
      clearDrawing();
      startPoint = epicycloidPoint(0, 0);
    });
  });

  controls.bgImage.addEventListener("change", handleBgImageChange);
  controls.playPauseBtn.addEventListener("click", togglePlayPause);
  controls.clearBtn.addEventListener("click", () => {
    clearDrawing();
    running = false;
    controls.playPauseBtn.textContent = "Play";
  });
  controls.randomizeBtn.addEventListener("click", randomize);
  controls.downloadBtn.addEventListener("click", downloadImage);
  const downloadVideoBtn = document.getElementById("downloadVideoBtn");
  if (downloadVideoBtn) {
    downloadVideoBtn.addEventListener("click", startVideoRecording);
  }

  // Sync number inputs <-> range inputs
  Object.entries(valueInputs).forEach(([key, numberInput]) => {
    const rangeInput = controls[key];
    if (!rangeInput || !numberInput) return;

    rangeInput.addEventListener("input", () => {
      numberInput.value = rangeInput.value;
    });

    numberInput.addEventListener("input", () => {
      const val = numberInput.value;
      if (val === "" || isNaN(Number(val))) return;
      rangeInput.value = val;
      if (key === "speed") {
        // live change speed only
        return;
      }
      computeTargetT();
      clearDrawing();
      startPoint = epicycloidPoint(0, 0);
    });
  });

  // Extra arms UI helpers
  function addExtraArm(initialLength, initialSpeed) {
    const index = extraArms.length + 1;
    const length = initialLength != null ? initialLength : 1.5;
    const speed = initialSpeed != null ? initialSpeed : index + 1;

    const lengthRow = document.createElement("div");
    lengthRow.className = "field-row";
    lengthRow.innerHTML = `
      <label>Arm ${index} length</label>
      <input type="range" min="0.5" max="10" step="0.1" value="${length}" class="arm-length-range" />
      <input type="number" min="0.5" max="10" step="0.1" value="${length}" class="value-input arm-length-input" />
    `;

    const speedRow = document.createElement("div");
    speedRow.className = "field-row";
    speedRow.innerHTML = `
      <label>Arm ${index} speed</label>
      <input type="range" min="-5" max="5" step="0.1" value="${speed}" class="arm-speed-range" />
      <input type="number" min="-5" max="5" step="0.1" value="${speed}" class="value-input arm-speed-input" />
    `;

    controls.armsContainer.appendChild(lengthRow);
    controls.armsContainer.appendChild(speedRow);

    const lengthRange = lengthRow.querySelector(".arm-length-range");
    const lengthInput = lengthRow.querySelector(".arm-length-input");
    const speedRange = speedRow.querySelector(".arm-speed-range");
    const speedInput = speedRow.querySelector(".arm-speed-input");

    const arm = {
      length,
      speed,
      lengthRow,
      speedRow,
      lengthRange,
      lengthInput,
      speedRange,
      speedInput,
    };
    extraArms.push(arm);

    function syncLength(fromRange) {
      const val = parseFloat(fromRange ? lengthRange.value : lengthInput.value);
      if (Number.isNaN(val)) return;
      lengthRange.value = val;
      lengthInput.value = val;
      arm.length = val;
      clearDrawing();
      startPoint = epicycloidPoint(0, 0);
    }

    function syncSpeed(fromRange) {
      const val = parseFloat(fromRange ? speedRange.value : speedInput.value);
      if (Number.isNaN(val)) return;
      speedRange.value = val;
      speedInput.value = val;
      arm.speed = val;
      clearDrawing();
      startPoint = epicycloidPoint(0, 0);
    }

    lengthRange.addEventListener("input", () => syncLength(true));
    lengthInput.addEventListener("input", () => syncLength(false));
    speedRange.addEventListener("input", () => syncSpeed(true));
    speedInput.addEventListener("input", () => syncSpeed(false));
  }

  function removeLastArm() {
    const arm = extraArms.pop();
    if (!arm) return;
    controls.armsContainer.removeChild(arm.lengthRow);
    controls.armsContainer.removeChild(arm.speedRow);
    clearDrawing();
    startPoint = epicycloidPoint(0, 0);
  }

  controls.addArmBtn.addEventListener("click", () => {
    addExtraArm();
  });

  controls.removeArmBtn.addEventListener("click", () => {
    removeLastArm();
  });

  updateBgModeVisibility();
  updateValueLabels();
  computeTargetT();
  resizeCanvases();
  controls.playPauseBtn.textContent = "Play";
  requestAnimationFrame(animate);
})();


