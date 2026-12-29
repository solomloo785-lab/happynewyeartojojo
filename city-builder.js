(() => {
  "use strict";

  const section = document.querySelector("#city-builder-section");
  const canvas = document.querySelector("#city-builder-canvas");
  if (!section || !canvas) return;

  const ctx = canvas.getContext("2d");
  const columns = 12;
  const rows = 10;
  const storageKey = "jana-dream-city-v1";
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const tools = [...section.querySelectorAll("[data-city-tool]")];
  const status = document.querySelector("#city-builder-selection");
  const missionsElement = document.querySelector("#city-builder-mission-list");
  const certificate = document.querySelector("#city-builder-certificate");
  const fileInput = document.querySelector("#city-builder-file");
  const validTypes = new Set(["house", "tower", "university", "academy", "park", "road", "bridge", "lamp", "tree", "fountain", "center"]);
  const buildings = [];
  const messages = {
    house: "يا جنا، حلمك يستاهل كل خطوة بتاخديها ❤️",
    tower: "كل مبنى هنا بداية لحلم أكبر.",
    university: "كل ساعة مذاكرة بتقربك من حلمك يا مهندسة جنا 🎓",
    academy: "كل مهارة جديدة بتبني مستقبلك يا جنا ✨",
    park: "مدينتك جميلة زي أفكارك 🌳",
    road: "كل طريق جديد بيوصلك لحلمك.",
    bridge: "إنتِ تقدري توصلي بين أي فكرتين يا جنا 🌉",
    lamp: "خلي حلمك دايمًا منوّر طريقك ✨",
    tree: "شجرتك نورت المدينة! كل سنة وإنتِ طيبة يا جنا 🎄❤️",
    fountain: "النافورة بترش شوية سحر وفرحة في مدينتك ✨",
    center: "المهندسة جنا بتبني مستقبلها الجميل ✨"
  };
  const missionDefinitions = [
    { id: "house", label: "ابني أول بيت", test: city => city.some(item => item.type === "house") },
    { id: "road", label: "وصّلي مبنيين بطريق", test: city => roadConnectsBuildings(city) },
    { id: "park", label: "اعملي حديقة جميلة", test: city => city.some(item => item.type === "park") },
    { id: "five", label: "حطي خمس مباني", test: city => city.filter(item => ["house", "tower", "university", "academy", "center"].includes(item.type)).length >= 5 },
    { id: "bridge", label: "ابني كوبري", test: city => city.some(item => item.type === "bridge") },
    { id: "center", label: "ابني مركز جنا الهندسي", test: city => city.some(item => item.type === "center") }
  ];

  let selectedTool = "house";
  let rotation = 0;
  let nightMode = false;
  let zoom = 1.04;
  let panX = 0;
  let panY = 0;
  let cursorCell = { x: 5, y: 4 };
  let previewEnabled = false;
  let movingId = null;
  let nextId = 1;
  let cityVisible = false;
  let animationFrame = 0;
  let lastFrameTime = 0;
  let lastStatus = "";
  let hiddenHeartFound = false;
  let history = [[]];
  let historyIndex = 0;
  let particles = [];
  let snowfall = [];
  let pointerGesture = null;
  const litTrees = new Set();
  let toolbarMedia = matchMedia("(max-width: 700px)");

  if (toolbarMedia.matches) document.querySelector("#city-builder-toolbar").open = false;

  missionDefinitions.forEach(mission => {
    const item = document.createElement("div");
    item.className = "city-builder-mission";
    item.dataset.mission = mission.id;
    item.textContent = mission.label;
    missionsElement.append(item);
  });

  function setStatus(message) {
    if (message !== lastStatus) {
      status.textContent = message;
      lastStatus = message;
    }
  }

  function snapshot() {
    return buildings.map(({ type, x, y, rotation: angle }) => ({ type, x, y, rotation: angle }));
  }

  function writeSnapshot(data) {
    buildings.splice(0, buildings.length, ...data.map(item => ({
      id: nextId++,
      type: item.type,
      x: item.x,
      y: item.y,
      rotation: item.rotation,
      born: 0
    })));
  }

  function updateHistoryButtons() {
    document.querySelector("#city-builder-undo").disabled = historyIndex <= 0;
    document.querySelector("#city-builder-redo").disabled = historyIndex >= history.length - 1;
  }

  function persistCity() {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ version: 1, buildings: snapshot() }));
    } catch (error) {
      setStatus("ما قدرناش نحفظ المدينة في المتصفح. اتأكدي من مساحة التخزين المتاحة.");
    }
  }

  function recordChange(message) {
    history = history.slice(0, historyIndex + 1);
    history.push(snapshot());
    if (history.length > 80) history.shift();
    historyIndex = history.length - 1;
    updateHistoryButtons();
    persistCity();
    updateMissions();
    if (message) setStatus(message);
    renderNow();
  }

  function loadData(data) {
    writeSnapshot(data.buildings);
    history = [snapshot()];
    historyIndex = 0;
    updateHistoryButtons();
    persistCity();
    updateMissions();
    renderNow();
  }

  function validateCityData(data) {
    if (!data || data.version !== 1 || !Array.isArray(data.buildings) || data.buildings.length > columns * rows) {
      throw new Error("ملف المدينة مش مطابق للتنسيق المطلوب.");
    }
    const occupied = new Set();
    return data.buildings.map(item => {
      if (!item || !validTypes.has(item.type) ||
          !Number.isInteger(item.x) || item.x < 0 || item.x >= columns ||
          !Number.isInteger(item.y) || item.y < 0 || item.y >= rows ||
          !Number.isInteger(item.rotation) || item.rotation < 0 || item.rotation > 3) {
        throw new Error("في مبنى أو مكان غير صالح في ملف المدينة.");
      }
      const key = `${item.x},${item.y}`;
      if (occupied.has(key)) throw new Error("في مبنيين فوق بعض في ملف المدينة.");
      occupied.add(key);
      return { type: item.type, x: item.x, y: item.y, rotation: item.rotation };
    });
  }

  function cellKey(x, y) {
    return `${x},${y}`;
  }

  function roadConnectsBuildings(city) {
    const structures = city.filter(item => ["house", "tower", "university", "academy", "center"].includes(item.type));
    if (structures.length < 2) return false;
    const roads = new Set(city.filter(item => item.type === "road" || item.type === "bridge").map(item => cellKey(item.x, item.y)));
    if (!roads.size) return false;
    const adjacentRoads = structure => [
      [structure.x - 1, structure.y], [structure.x + 1, structure.y],
      [structure.x, structure.y - 1], [structure.x, structure.y + 1]
    ].filter(([x, y]) => roads.has(cellKey(x, y))).map(([x, y]) => cellKey(x, y));
    const firstRoads = structures.flatMap(adjacentRoads);
    const targets = new Set(structures.slice(1).flatMap(adjacentRoads));
    const queue = [...new Set(firstRoads)];
    const visited = new Set(queue);
    for (let index = 0; index < queue.length; index++) {
      const key = queue[index];
      if (targets.has(key)) return true;
      const [x, y] = key.split(",").map(Number);
      for (const neighbor of [cellKey(x - 1, y), cellKey(x + 1, y), cellKey(x, y - 1), cellKey(x, y + 1)]) {
        if (roads.has(neighbor) && !visited.has(neighbor)) {
          visited.add(neighbor);
          queue.push(neighbor);
        }
      }
    }
    return false;
  }

  function burstAt(x, y, count = 24) {
    if (reducedMotion) return;
    for (let index = 0; index < count; index++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 35 + Math.random() * 125;
      particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 28,
        life: .75 + Math.random() * .55,
        maxLife: 1.3,
        size: 1.5 + Math.random() * 3,
        color: Math.random() < .55 ? "#ff8fb1" : "#ebc98d"
      });
    }
  }

  function updateMissions() {
    let completed = 0;
    for (const mission of missionDefinitions) {
      const done = mission.test(buildings);
      const element = missionsElement.querySelector(`[data-mission="${mission.id}"]`);
      const wasDone = element.classList.contains("city-builder-mission-done");
      element.classList.toggle("city-builder-mission-done", done);
      if (done) completed++;
      if (done && !wasDone) setStatus(`مهمة جديدة اكتملت: ${mission.label} ✨`);
    }
    document.querySelector("#city-builder-mission-count").textContent = `${completed}/${missionDefinitions.length}`;
    document.querySelector("#city-builder-mission-fill").style.width = `${completed / missionDefinitions.length * 100}%`;
    const allComplete = completed === missionDefinitions.length;
    if (allComplete && certificate.hidden) {
      certificate.hidden = false;
      burstAt(canvas.clientWidth * .25, canvas.clientHeight * .32, 75);
      burstAt(canvas.clientWidth * .5, canvas.clientHeight * .22, 100);
      burstAt(canvas.clientWidth * .75, canvas.clientHeight * .32, 75);
      setStatus("يا مهندسة جنا، مدينتك اكتملت وشهادتك مستنياكي تحت! 🎆❤️");
      if (cityVisible) certificate.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
    } else if (!allComplete) {
      certificate.hidden = true;
    }
    renderNow();
  }

  function dimensions() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const diagonal = columns + rows - 2;
    const unit = Math.max(13, Math.min((width - 64) * 2 / diagonal, (height - 100) * 4 / diagonal));
    return { width, height, unit, halfW: unit / 2, halfH: unit / 4 };
  }

  function gridOrigin(size) {
    const gridHeight = (columns + rows - 2) * size.halfH;
    return { x: size.width / 2, y: Math.max(48, (size.height - gridHeight) / 2 + 14) };
  }

  function cellCenter(x, y, size, origin) {
    return {
      x: origin.x + (x - y) * size.halfW,
      y: origin.y + (x + y) * size.halfH
    };
  }

  function pickCell(screenX, screenY, size, origin) {
    const x = (screenX - origin.x) / size.halfW;
    const y = (screenY - origin.y) / size.halfH;
    const estimateX = Math.round((x + y) / 2);
    const estimateY = Math.round((y - x) / 2);
    let best = null;
    for (let cellX = estimateX - 1; cellX <= estimateX + 1; cellX++) {
      for (let cellY = estimateY - 1; cellY <= estimateY + 1; cellY++) {
        if (cellX < 0 || cellX >= columns || cellY < 0 || cellY >= rows) continue;
        const center = cellCenter(cellX, cellY, size, origin);
        const score = Math.abs(screenX - center.x) / size.halfW + Math.abs(screenY - center.y) / size.halfH;
        if (score <= 1.03 && (!best || score < best.score)) best = { x: cellX, y: cellY, score };
      }
    }
    return best;
  }

  function pathPolygon(context, points, fill, stroke = "rgba(255,255,255,.2)") {
    context.beginPath();
    points.forEach(([x, y], index) => index ? context.lineTo(x, y) : context.moveTo(x, y));
    context.closePath();
    context.fillStyle = fill;
    context.fill();
    if (stroke) {
      context.strokeStyle = stroke;
      context.lineWidth = 1;
      context.stroke();
    }
  }

  function drawDiamond(context, halfW, halfH, fill, stroke) {
    pathPolygon(context, [[0, -halfH], [halfW, 0], [0, halfH], [-halfW, 0]], fill, stroke);
  }

  function drawCuboid(context, unit, height, front, side, roof) {
    const hw = unit * .32;
    const hh = unit * .16;
    const base = 0;
    const top = -height;
    context.save();
    context.fillStyle = nightMode ? "rgba(5,12,24,.34)" : "rgba(57,62,54,.17)";
    context.shadowColor = nightMode ? "#090d18" : "#6c7468";
    context.shadowBlur = unit * .12;
    context.beginPath();
    context.ellipse(0, hh * .45, hw * 1.18, hh * .72, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
    pathPolygon(context, [[-hw - unit * .035, base], [0, base + hh + unit * .035], [hw + unit * .035, base], [0, base - hh - unit * .035]], nightMode ? "#5a5c5a" : "#b9b39f", "#efe4ca");
    pathPolygon(context, [[-hw, base], [0, base + hh], [0, top + hh], [-hw, top]], front);
    pathPolygon(context, [[0, base + hh], [hw, base], [hw, top], [0, top + hh]], side);
    pathPolygon(context, [[-hw, top], [0, top - hh], [hw, top], [0, top + hh]], roof);
    return { hw, hh, top };
  }

  function drawWindows(context, count, left, top, gapX, gapY, warm) {
    context.fillStyle = nightMode ? (warm ? "#ffe3a6" : "#ffcf8a") : "#ffd1a3";
    context.shadowColor = nightMode ? "#ffbf70" : "transparent";
    context.shadowBlur = nightMode ? gapX * .16 : 0;
    const rowsOfWindows = Math.max(1, count);
    for (let row = 0; row < rowsOfWindows; row++) {
      const flicker = nightMode && !reducedMotion ? .76 + Math.sin(performance.now() / 500 + row) * .12 : 1;
      context.globalAlpha = flicker;
      for (let column = 0; column < 2; column++) {
        context.fillRect(left + column * gapX, top + row * gapY, Math.max(2, gapX * .28), Math.max(2, gapY * .32));
      }
    }
    context.globalAlpha = 1;
    context.shadowBlur = 0;
  }

  function drawRoad(context, unit, type, angle) {
    context.save();
    context.rotate(angle * Math.PI / 2);
    drawDiamond(context, unit * .47, unit * .235, type === "bridge" ? "#aa8961" : "#b9b6a8", "#e5d7b9");
    drawDiamond(context, unit * .39, unit * .195, type === "bridge" ? "#79583f" : "#505665", "#394252");
    context.strokeStyle = "#f4da9d";
    context.lineWidth = Math.max(1.4, unit * .045);
    context.setLineDash([unit * .11, unit * .1]);
    context.beginPath();
    context.moveTo(-unit * .3, unit * .15);
    context.lineTo(unit * .3, -unit * .15);
    context.stroke();
    context.setLineDash([]);
    if (type === "bridge") {
      context.strokeStyle = "#ebc98d";
      context.lineWidth = Math.max(1.5, unit * .035);
      for (const side of [-1, 1]) {
        context.beginPath();
        context.moveTo(-unit * .32 + side * unit * .04, unit * .16 + side * unit * .04);
        context.lineTo(unit * .32 + side * unit * .04, -unit * .16 + side * unit * .04);
        context.stroke();
      }
      context.strokeStyle = "#d7b778";
      context.lineWidth = Math.max(1, unit * .018);
      for (const position of [-.2, 0, .2]) {
        context.beginPath();
        context.moveTo(position * unit, -position * unit * .5 - unit * .04);
        context.lineTo(position * unit, -position * unit * .5 + unit * .04);
        context.stroke();
      }
    }
    context.restore();
  }

  function drawRoadTraffic(context, size, origin, now) {
    const roads = buildings.filter(item => item.type === "road" || item.type === "bridge");
    const roadCells = new Set(roads.map(item => cellKey(item.x, item.y)));
    const edges = [];
    for (const road of roads) {
      if (roadCells.has(cellKey(road.x + 1, road.y))) edges.push([road, { x: road.x + 1, y: road.y }]);
      if (roadCells.has(cellKey(road.x, road.y + 1))) edges.push([road, { x: road.x, y: road.y + 1 }]);
    }
    if (!edges.length) return;
    const travel = reducedMotion ? .5 : now / 3600;
    const edgeIndex = Math.floor(travel) % edges.length;
    const progress = reducedMotion ? .5 : travel % 1;
    const [from, to] = edges[edgeIndex];
    const start = cellCenter(from.x, from.y, size, origin);
    const end = cellCenter(to.x, to.y, size, origin);
    const x = start.x - size.width / 2 + (end.x - start.x) * progress;
    const y = start.y + (end.y - start.y) * progress;
    context.save();
    context.translate(x, y);
    context.rotate(Math.atan2(end.y - start.y, end.x - start.x));
    const unit = size.unit;
    context.fillStyle = "#29313d";
    for (const wheelX of [-.1, .1]) {
      context.beginPath();
      context.ellipse(wheelX * unit, unit * .035, unit * .035, unit * .025, 0, 0, Math.PI * 2);
      context.fill();
    }
    pathPolygon(context, [[-unit * .14, 0], [-unit * .075, -unit * .052], [unit * .08, -unit * .052], [unit * .14, 0], [unit * .1, unit * .045], [-unit * .1, unit * .045]], "#b8445d", "#ffe0ad");
    pathPolygon(context, [[-unit * .055, -unit * .049], [-unit * .025, -unit * .09], [unit * .055, -unit * .09], [unit * .09, -unit * .049]], "#b9d9ea", "#f7e6c8");
    context.fillStyle = "#ffe6a4";
    context.fillRect(unit * .115, -unit * .012, unit * .022, unit * .018);
    context.restore();
  }

  function drawTree(context, unit, lit) {
    const size = unit * .52;
    for (let layer = 0; layer < 3; layer++) {
      const y = -size * (.68 - layer * .24);
      const width = size * (.28 + layer * .17);
      pathPolygon(context, [[0, y - size * .27], [width, y + size * .18], [-width, y + size * .18]], ["#37705a", "#285a49", "#1b4539"][layer], "#a6caa3");
      if (lit || layer === 1) {
        context.fillStyle = layer % 2 ? "#ff8fb1" : "#ebc98d";
        context.beginPath();
        context.arc(layer % 2 ? -width * .35 : width * .3, y + size * .06, Math.max(1.6, unit * .035), 0, Math.PI * 2);
        context.fill();
      }
    }
    context.fillStyle = "#8b5a3c";
    context.fillRect(-unit * .06, -unit * .02, unit * .12, unit * .16);
    if (lit) {
      context.fillStyle = "#ffe7a3";
      context.shadowColor = "#ffe7a3";
      context.shadowBlur = unit * .24;
      context.font = `${unit * .2}px serif`;
      context.textAlign = "center";
      context.fillText("★", 0, -size * .78);
      context.shadowBlur = 0;
    }
  }

  function drawPark(context, unit) {
    drawDiamond(context, unit * .44, unit * .22, "#426d4d", "#9fbf85");
    for (const [x, y, r] of [[-.22, -.06, .13], [.12, -.13, .16], [.23, .08, .12]]) {
      context.fillStyle = "#79533b";
      context.fillRect(x * unit - unit * .025, y * unit, unit * .05, unit * .17);
      context.fillStyle = r > .14 ? "#5e9a68" : "#78aa72";
      context.beginPath();
      context.arc(x * unit, y * unit - unit * .04, r * unit, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#ebc98d";
      context.beginPath();
      context.arc(x * unit - r * unit * .35, y * unit - unit * .08, unit * .025, 0, Math.PI * 2);
      context.fill();
    }
    context.strokeStyle = "#d7bf8c";
    context.lineWidth = unit * .045;
    context.beginPath();
    context.moveTo(-unit * .36, unit * .08);
    context.lineTo(unit * .12, -unit * .1);
    context.stroke();
  }

  function drawLamp(context, unit, flicker) {
    context.strokeStyle = "#786c64";
    context.lineWidth = Math.max(2, unit * .055);
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(0, -unit * .64);
    context.lineTo(unit * .13, -unit * .72);
    context.stroke();
    context.fillStyle = nightMode ? "#ffe4a1" : "#fff1dc";
    context.shadowColor = "#ffe4a1";
    context.shadowBlur = nightMode ? unit * (.3 + flicker * .18) : unit * .12;
    context.beginPath();
    context.arc(unit * .13, -unit * .72, unit * .075, 0, Math.PI * 2);
    context.fill();
    context.shadowBlur = 0;
  }

  function drawFountain(context, unit) {
    context.fillStyle = "#b18b72";
    context.beginPath();
    context.ellipse(0, 0, unit * .36, unit * .17, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#6faeb3";
    context.beginPath();
    context.ellipse(0, -unit * .035, unit * .27, unit * .115, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#ffd1df";
    context.font = `${unit * .28}px "Segoe UI Emoji",serif`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText("❤️", 0, -unit * .17);
    context.strokeStyle = "rgba(190,235,255,.8)";
    context.lineWidth = unit * .025;
    context.beginPath();
    context.moveTo(0, -unit * .12);
    context.quadraticCurveTo(unit * .08, -unit * .32, 0, -unit * .43);
    context.stroke();
  }

  function drawBuilding(context, building, unit, now) {
    const growth = reducedMotion || !building.born ? 1 : Math.min(1, (now - building.born) / 450);
    context.save();
    context.scale(1, Math.max(.04, growth));
    context.rotate(building.rotation * Math.PI / 2);
    if (building.type === "road" || building.type === "bridge") {
      drawRoad(context, unit, building.type, 0);
      context.restore();
      return;
    }
    if (building.type === "park") {
      drawPark(context, unit);
      context.restore();
      return;
    }
    if (building.type === "tree") {
      drawTree(context, unit, litTrees.has(building.id));
      context.restore();
      return;
    }
    if (building.type === "lamp") {
      drawLamp(context, unit, Math.sin(now / 260));
      context.restore();
      return;
    }
    if (building.type === "fountain") {
      drawFountain(context, unit);
      context.restore();
      return;
    }

    const config = {
      house: { height: .42, front: "#c56f70", side: "#8e4f5a", roof: "#743c50", windows: 1 },
      tower: { height: .94, front: "#8d8cc1", side: "#5e5b91", roof: "#c9c5e3", windows: 5 },
      university: { height: .52, front: "#d8b66c", side: "#a77d48", roof: "#f1dfa9", windows: 2 },
      academy: { height: .58, front: "#83a89a", side: "#577e72", roof: "#b6d1bf", windows: 2 },
      center: { height: .72, front: "#c87996", side: "#8d486b", roof: "#f0cf91", windows: 3 }
    }[building.type];
    const { hw, top } = drawCuboid(context, unit, unit * config.height, config.front, config.side, config.roof);
    drawWindows(context, config.windows, -hw * .72, top + unit * .13, hw * .74, unit * .13, true);
    if (building.type !== "house") {
      drawWindows(context, config.windows, hw * .12, top + unit * .13, hw * .62, unit * .13, true);
      context.strokeStyle = "rgba(255,241,220,.38)";
      context.lineWidth = Math.max(1, unit * .012);
      for (let floor = 1; floor <= config.windows; floor++) {
        const y = top + unit * (.09 + floor * .13);
        context.beginPath();
        context.moveTo(-hw * .92, y);
        context.lineTo(-unit * .025, y + unit * .08);
        context.lineTo(hw * .92, y);
        context.stroke();
      }
    }
    context.fillStyle = "#fff0ce";
    context.fillRect(hw * .25, top + unit * .11, unit * .055, unit * .1);

    if (building.type === "house") {
      context.fillStyle = "#925e50";
      context.fillRect(-unit * .23, top - unit * .19, unit * .075, unit * .22);
      context.fillStyle = "#d0b2a0";
      context.fillRect(-unit * .245, top - unit * .21, unit * .105, unit * .035);
      pathPolygon(context, [[-hw - unit * .04, top + unit * .035], [0, top - unit * .18], [hw + unit * .04, top + unit * .035]], "#7b354d", "#efc78c");
      pathPolygon(context, [[-hw - unit * .025, top + unit * .02], [0, top - unit * .2], [hw * .72, top - unit * .005], [0, top - unit * .15]], "#e8e6dc", "rgba(255,255,255,.6)");
      context.fillStyle = "#542a39";
      context.fillRect(-unit * .055, -unit * .19, unit * .11, unit * .19);
      context.fillStyle = "#ebc98d";
      context.beginPath();
      context.arc(unit * .025, -unit * .105, unit * .012, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#c3e6ef";
      context.fillRect(-unit * .22, top + unit * .13, unit * .08, unit * .075);
      context.fillRect(unit * .12, top + unit * .13, unit * .08, unit * .075);
      context.strokeStyle = "#fff1dc";
      context.lineWidth = Math.max(1, unit * .015);
      for (const windowX of [-unit * .18, unit * .16]) {
        context.beginPath();
        context.moveTo(windowX + unit * .04, top + unit * .13);
        context.lineTo(windowX + unit * .04, top + unit * .205);
        context.moveTo(windowX, top + unit * .167);
        context.lineTo(windowX + unit * .08, top + unit * .167);
        context.stroke();
      }
      pathPolygon(context, [[-unit * .11, 0], [0, unit * .055], [unit * .11, 0]], "#9c8971", "#e8d5b2");
    } else if (building.type === "tower") {
      context.fillStyle = "#f7dfa3";
      context.beginPath();
      context.arc(0, top - unit * .055, unit * .045, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = "#ebc98d";
      context.lineWidth = unit * .022;
      context.beginPath();
      context.moveTo(0, top - unit * .26);
      context.lineTo(0, top - unit * .06);
      context.stroke();
    } else if (building.type === "university" || building.type === "academy") {
      for (let index = -1; index <= 1; index++) {
        context.fillStyle = "#fff0cf";
        context.fillRect(index * unit * .14 - unit * .025, top + unit * .04, unit * .05, unit * .34);
      }
      context.fillStyle = "#fff1dc";
      context.font = `${unit * .18}px serif`;
      context.textAlign = "center";
      context.fillText(building.type === "university" ? "✦" : "⚙", 0, top - unit * .05);
    } else if (building.type === "center") {
      context.fillStyle = "#fff1dc";
      context.font = `bold ${unit * .22}px Georgia,serif`;
      context.textAlign = "center";
      context.fillText("J", 0, top + unit * .02);
      context.fillStyle = "#fff1dc";
      context.font = `bold ${unit * .075}px Arial,sans-serif`;
      context.fillText("Jana Engineering Center", 0, top + unit * .32);
      context.fillStyle = "#ffe3a6";
      context.shadowColor = "#ffe3a6";
      context.shadowBlur = nightMode ? unit * .23 : 0;
      context.font = `${unit * .17}px "Segoe UI Emoji",serif`;
      context.fillText("❤️", 0, top - unit * .2);
      context.shadowBlur = 0;
    }
    context.restore();
  }

  function drawSky(context, size, now) {
    const gradient = context.createLinearGradient(0, 0, 0, size.height);
    if (nightMode) {
      gradient.addColorStop(0, "#11182c");
      gradient.addColorStop(1, "#26334a");
    } else {
      gradient.addColorStop(0, "#b9d9ea");
      gradient.addColorStop(.68, "#e6e8dc");
      gradient.addColorStop(1, "#d5d7c7");
    }
    context.fillStyle = gradient;
    context.fillRect(0, 0, size.width, size.height);
    const seed = index => {
      const value = Math.sin(index * 127.1 + 31.7) * 43758.5453;
      return value - Math.floor(value);
    };
    for (let index = 0; index < 45; index++) {
      const x = seed(index + 1) * size.width;
      const y = seed(index + 84) * size.height * .45;
      context.globalAlpha = nightMode ? .35 + seed(index + 143) * .6 : .12;
      context.fillStyle = "#fff4d6";
      context.beginPath();
      context.arc(x, y, 1 + seed(index + 206) * 1.4, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    if (nightMode) {
      context.fillStyle = "#ffe9b6";
      context.shadowColor = "#ffe9b6";
      context.shadowBlur = 24;
      context.beginPath();
      context.arc(size.width - 58, 55, 22, 0, Math.PI * 2);
      context.fill();
      context.shadowBlur = 0;
    }
    const ridgeY = size.height * .45;
    const peaks = [
      { x: .08, width: .24, height: .19 },
      { x: .31, width: .3, height: .29 },
      { x: .62, width: .28, height: .23 },
      { x: .91, width: .25, height: .31 }
    ];
    peaks.forEach((peak, index) => {
      const x = size.width * peak.x;
      const halfWidth = size.width * peak.width / 2;
      const tipY = ridgeY - size.height * peak.height;
      context.fillStyle = nightMode ? ["#37445b", "#414d64", "#354258", "#414d64"][index] : ["#bfced0", "#b2c4c9", "#c5d2cf", "#b2c4c9"][index];
      pathPolygon(context, [[x - halfWidth, ridgeY], [x, tipY], [x + halfWidth, ridgeY]], context.fillStyle, null);
      context.fillStyle = nightMode ? "rgba(232,239,247,.78)" : "#f7f5ec";
      pathPolygon(context, [[x, tipY], [x - halfWidth * .24, tipY + size.height * peak.height * .42], [x - halfWidth * .04, tipY + size.height * peak.height * .34], [x + halfWidth * .19, tipY + size.height * peak.height * .55]], context.fillStyle, null);
    });
    context.fillStyle = nightMode ? "#344556" : "#f3f0df";
    context.globalAlpha = .86;
    for (let hill = 0; hill < 3; hill++) {
      context.beginPath();
      context.ellipse(size.width * (hill * .46 - .05), size.height * .39, size.width * .42, size.height * .09, 0, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    if (!reducedMotion) {
      for (const flake of snowfall) {
        context.globalAlpha = flake.alpha;
        context.fillStyle = "#fff";
        context.beginPath();
        context.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
        context.fill();
        flake.y += flake.speed * Math.min(.05, (now - lastFrameTime) / 1000);
        flake.x += Math.sin(now / 800 + flake.phase) * flake.speed * .08;
        if (flake.y > size.height) {
          flake.y = -4;
          flake.x = Math.random() * size.width;
        }
      }
      context.globalAlpha = 1;
    }
  }

  function drawGrid(context, size, origin) {
    const occupiedCells = new Set(buildings.map(item => cellKey(item.x, item.y)));
    const dayTiles = ["#edf0e5", "#e6eadf", "#e9ece1", "#e2e8df", "#f0efe5"];
    const nightTiles = ["#53616a", "#59676d", "#4f6068", "#5e6a6c", "#55636d"];
    const point = (x, y) => {
      const center = cellCenter(x, y, size, origin);
      return { x: center.x - size.width / 2, y: center.y };
    };
    const xy = ({ x, y }) => [x, y];
    const top = point(0, 0);
    top.y -= size.halfH;
    const right = point(columns - 1, 0);
    right.x += size.halfW;
    const bottom = point(columns - 1, rows - 1);
    bottom.y += size.halfH;
    const left = point(0, rows - 1);
    left.x -= size.halfW;
    const depth = size.unit * .18;
    context.save();
    context.shadowColor = "rgba(26,34,42,.38)";
    context.shadowBlur = size.unit * .2;
    context.shadowOffsetY = size.unit * .12;
    pathPolygon(context, [top, right, bottom, left].map(xy), nightMode ? "#626a6b" : "#c9c8b8", "rgba(255,255,255,.6)");
    context.restore();
    pathPolygon(context, [right, bottom, { x: bottom.x, y: bottom.y + depth }, { x: right.x, y: right.y + depth }].map(xy), nightMode ? "#35434b" : "#968873", "#ebc98d");
    pathPolygon(context, [bottom, left, { x: left.x, y: left.y + depth }, { x: bottom.x, y: bottom.y + depth }].map(xy), nightMode ? "#303b44" : "#857760", "#ebc98d");
    pathPolygon(context, [top, right, bottom, left].map(xy), nightMode ? "#626a6b" : "#c9c8b8", nightMode ? "#ebc98d" : "#fff1dc");
    for (let sum = 0; sum < columns + rows - 1; sum++) {
      for (let x = 0; x < columns; x++) {
        const y = sum - x;
        if (y < 0 || y >= rows) continue;
        const projectedCenter = cellCenter(x, y, size, origin);
        const center = { x: projectedCenter.x - size.width / 2, y: projectedCenter.y };
        const occupied = occupiedCells.has(cellKey(x, y));
        const tone = (x * 7 + y * 11) % dayTiles.length;
        const fill = nightMode ? (occupied ? "#4e5961" : nightTiles[tone]) : (occupied ? "#d4d2c3" : dayTiles[tone]);
        context.save();
        context.translate(center.x, center.y);
        drawDiamond(context, size.halfW, size.halfH, fill, nightMode ? "rgba(245,220,168,.55)" : "rgba(91,107,96,.64)");
        if (!occupied && (x * 5 + y * 3) % 3 === 0) {
          context.globalAlpha = nightMode ? .22 : .34;
          context.fillStyle = nightMode ? "#d8e8dc" : "#fff";
          context.beginPath();
          context.arc(-size.halfW * .23, size.halfH * .2, Math.max(1, size.unit * .018), 0, Math.PI * 2);
          context.arc(size.halfW * .2, -size.halfH * .18, Math.max(1, size.unit * .012), 0, Math.PI * 2);
          context.fill();
          context.globalAlpha = 1;
        }
        if (!occupied && x === columns - 2 && y === rows - 2 && !hiddenHeartFound) {
          context.globalAlpha = .35 + Math.sin(performance.now() / 410) * .2;
          context.fillStyle = "#ebc98d";
          context.font = `${Math.max(9, size.unit * .16)}px "Segoe UI Emoji",serif`;
          context.textAlign = "center";
          context.fillText("💛", 0, 0);
          context.globalAlpha = 1;
        }
        if (previewEnabled && cursorCell.x === x && cursorCell.y === y) {
          context.globalAlpha = selectedTool === "remove" ? .26 : .32;
          drawDiamond(context, size.halfW * .84, size.halfH * .84, selectedTool === "remove" ? "#ff8fb1" : "#ebc98d", null);
        }
        context.restore();
      }
    }
  }

  function drawParticles(context, dt, size) {
    particles = particles.filter(particle => particle.life > 0);
    for (const particle of particles) {
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 82 * dt;
      context.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      context.fillStyle = particle.color;
      context.beginPath();
      context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function draw(now) {
    const size = dimensions();
    if (!size.width || !size.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(size.width * dpr) || canvas.height !== Math.round(size.height * dpr)) {
      canvas.width = Math.round(size.width * dpr);
      canvas.height = Math.round(size.height * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const dt = lastFrameTime ? Math.min(.05, Math.max(0, (now - lastFrameTime) / 1000)) : 0;
    drawSky(ctx, size, now);
    ctx.save();
    ctx.translate(size.width / 2 + panX, panY);
    ctx.scale(zoom, zoom);
    const origin = gridOrigin(size);
    drawGrid(ctx, size, origin);
    const sortedBuildings = [...buildings].sort((a, b) => a.x + a.y - b.x - b.y);
    for (const building of sortedBuildings) {
      const center = cellCenter(building.x, building.y, size, origin);
      ctx.save();
      ctx.translate(center.x - size.width / 2, center.y);
      drawBuilding(ctx, building, size.unit, now);
      ctx.restore();
    }
    drawRoadTraffic(ctx, size, origin, now);
    if (previewEnabled && selectedTool !== "move" && selectedTool !== "remove" && cursorCell) {
      const occupied = buildings.some(item => item.x === cursorCell.x && item.y === cursorCell.y);
      if (!occupied && validTypes.has(selectedTool)) {
        const center = cellCenter(cursorCell.x, cursorCell.y, size, origin);
        ctx.save();
        ctx.translate(center.x - size.width / 2, center.y);
        ctx.globalAlpha = .48;
        drawBuilding(ctx, { type: selectedTool, rotation, born: 0 }, size.unit, now);
        ctx.restore();
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
    drawParticles(ctx, dt, size);
    lastFrameTime = now;
  }

  function renderNow() {
    if (!cityVisible || document.hidden) return;
    draw(performance.now());
  }

  function renderLoop(now) {
    animationFrame = 0;
    if (!cityVisible || document.hidden) return;
    draw(now);
    animationFrame = requestAnimationFrame(renderLoop);
  }

  function startRendering() {
    if (!cityVisible || document.hidden || animationFrame) return;
    lastFrameTime = 0;
    animationFrame = requestAnimationFrame(renderLoop);
  }

  function stopRendering() {
    if (animationFrame) cancelAnimationFrame(animationFrame);
    animationFrame = 0;
  }

  function resizeCanvas() {
    snowfall = Array.from({ length: reducedMotion ? 0 : 42 }, () => ({
      x: Math.random() * canvas.clientWidth,
      y: Math.random() * canvas.clientHeight,
      radius: 1 + Math.random() * 2,
      speed: 18 + Math.random() * 32,
      alpha: .3 + Math.random() * .55,
      phase: Math.random() * Math.PI * 2
    }));
    renderNow();
  }

  function canvasPoint(event) {
    const bounds = canvas.getBoundingClientRect();
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
  }

  function cellAtPointer(event) {
    const point = canvasPoint(event);
    const size = dimensions();
    const screenX = (point.x - size.width / 2 - panX) / zoom + size.width / 2;
    const screenY = (point.y - panY) / zoom;
    return pickCell(screenX, screenY, size, gridOrigin(size));
  }

  function buildingAt(x, y) {
    return buildings.find(item => item.x === x && item.y === y);
  }

  function placeBuilding(cell) {
    if (!cell) {
      setStatus("اختاري مربع جوه حدود المدينة عشان تحطي المبنى.");
      return;
    }
    if (buildingAt(cell.x, cell.y)) {
      setStatus("المربع ده مشغول؛ اختاري مربع فاضي عشان المباني ما تتداخلش.");
      return;
    }
    const building = { id: nextId++, type: selectedTool, x: cell.x, y: cell.y, rotation, born: performance.now() };
    buildings.push(building);
    cursorCell = { x: cell.x, y: cell.y };
    const rect = canvas.getBoundingClientRect();
    const size = dimensions();
    const center = cellCenter(cell.x, cell.y, size, gridOrigin(size));
    burstAt(center.x, center.y, 18);
    recordChange(`${messages[building.type]} — اتبنى ${getBuildingName(building.type)} بنجاح ✨`);
  }

  function getBuildingName(type) {
    const names = {
      house: "البيت", tower: "البرج", university: "الجامعة", academy: "أكاديمية الهندسة",
      park: "الحديقة", road: "الطريق", bridge: "الكوبري", lamp: "عمود النور",
      tree: "شجرة الكريسماس", fountain: "نافورة القلب", center: "مركز جنا الهندسي"
    };
    return names[type] || "المبنى";
  }

  function handleCell(cell) {
    if (!cell) {
      setStatus("المكان ده بره خريطة المدينة. اختاري مربع من الشبكة.");
      return;
    }
    cursorCell = { x: cell.x, y: cell.y };
    const building = buildingAt(cell.x, cell.y);
    if (selectedTool === "remove") {
      if (!building) {
        setStatus("المربع ده فاضي، اختاري مبنى عشان تشيليه.");
        return;
      }
      buildings.splice(buildings.indexOf(building), 1);
      litTrees.delete(building.id);
      movingId = null;
      recordChange(`اتشال ${getBuildingName(building.type)} من المدينة.`);
      return;
    }
    if (selectedTool === "move") {
      if (movingId === null) {
        if (!building) {
          setStatus("اختاري المبنى اللي عايزة تنقليه الأول.");
          return;
        }
        movingId = building.id;
        setStatus(`اختاري مربع فاضي عشان تنقلي ${getBuildingName(building.type)}.`);
        renderNow();
        return;
      }
      const movingBuilding = buildings.find(item => item.id === movingId);
      if (!movingBuilding) {
        movingId = null;
        setStatus("المبنى اللي اخترتيه مش موجود دلوقتي.");
        return;
      }
      if (building) {
        if (building.id === movingId) {
          movingId = null;
          setStatus("تم إلغاء نقل المبنى.");
        } else {
          setStatus("المربع ده مشغول؛ اختاري مربع فاضي للنقل.");
        }
        renderNow();
        return;
      }
      movingBuilding.x = cell.x;
      movingBuilding.y = cell.y;
      movingBuilding.born = performance.now();
      movingId = null;
      recordChange(`اتنقل ${getBuildingName(movingBuilding.type)} لمكانه الجديد.`);
      return;
    }
    if (building) {
      if (building.type === "tree") {
        if (litTrees.has(building.id)) litTrees.delete(building.id);
        else litTrees.add(building.id);
        setStatus(messages.tree);
        const size = dimensions();
        const center = cellCenter(cell.x, cell.y, size, gridOrigin(size));
        burstAt(center.x, center.y, 18);
        renderNow();
      } else if (building.type === "fountain") {
        const size = dimensions();
        const center = cellCenter(cell.x, cell.y, size, gridOrigin(size));
        burstAt(center.x, center.y, 24);
        setStatus(messages.fountain);
        renderNow();
      } else {
        setStatus(messages[building.type] || "كل مبنى هنا بداية لحلم أكبر.");
      }
      return;
    }
    if (!hiddenHeartFound && cell.x === columns - 2 && cell.y === rows - 2) {
      hiddenHeartFound = true;
      burstAt(canvas.clientWidth * .75, canvas.clientHeight * .72, 36);
      setStatus("لقيتي القلب الدهبي المخبي في مدينتك! إنتِ دايمًا مميزة يا جنا 💛");
      renderNow();
      return;
    }
    if (validTypes.has(selectedTool)) placeBuilding(cell);
  }

  tools.forEach(button => button.addEventListener("click", () => {
    selectedTool = button.dataset.cityTool;
    previewEnabled = true;
    movingId = null;
    tools.forEach(item => {
      const active = item === button;
      item.classList.toggle("city-builder-tool-active", active);
      item.setAttribute("aria-pressed", String(active));
    });
    const prompts = {
      move: "اضغطي على المبنى اللي عايزة تنقليه، وبعدها اختاري مربع فاضي.",
      remove: "اضغطي على المبنى اللي عايزة تشيليه من المدينة.",
      house: "اختاري مربع فاضي عشان تبني بيت دافي.",
      center: "اختاري مكان فاضي لمركز جنا الهندسي."
    };
    setStatus(prompts[selectedTool] || `اختاري مربع فاضي لبناء ${getBuildingName(selectedTool)}.`);
    renderNow();
  }));

  canvas.addEventListener("pointerdown", event => {
    canvas.focus({ preventScroll: true });
    pointerGesture = { id: event.pointerId, x: event.clientX, y: event.clientY, lastX: event.clientX, lastY: event.clientY, dragged: false };
    if (event.pointerType === "mouse" && event.button !== 0) pointerGesture.dragged = true;
    canvas.setPointerCapture(event.pointerId);
    if (pointerGesture.dragged) canvas.style.cursor = "grabbing";
  });
  canvas.addEventListener("pointermove", event => {
    if (!pointerGesture || pointerGesture.id !== event.pointerId) {
      const cell = cellAtPointer(event);
      if (cell) {
        cursorCell = { x: cell.x, y: cell.y };
        previewEnabled = true;
        renderNow();
      }
      return;
    }
    const dx = event.clientX - pointerGesture.lastX;
    const dy = event.clientY - pointerGesture.lastY;
    if (Math.hypot(event.clientX - pointerGesture.x, event.clientY - pointerGesture.y) > 7) pointerGesture.dragged = true;
    if (pointerGesture.dragged) {
      panX += dx;
      panY += dy;
      canvas.style.cursor = "grabbing";
      renderNow();
    }
    pointerGesture.lastX = event.clientX;
    pointerGesture.lastY = event.clientY;
  });
  canvas.addEventListener("pointerup", event => {
    if (!pointerGesture || pointerGesture.id !== event.pointerId) return;
    const wasDragged = pointerGesture.dragged;
    pointerGesture = null;
    canvas.style.cursor = "crosshair";
    if (!wasDragged) handleCell(cellAtPointer(event));
  });
  canvas.addEventListener("pointercancel", () => {
    pointerGesture = null;
    canvas.style.cursor = "crosshair";
  });
  canvas.addEventListener("wheel", event => {
    event.preventDefault();
    zoom = Math.max(.65, Math.min(1.8, zoom + (event.deltaY < 0 ? .08 : -.08)));
    renderNow();
  }, { passive: false });

  canvas.addEventListener("keydown", event => {
    const moves = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
    if (moves[event.key]) {
      event.preventDefault();
      previewEnabled = true;
      cursorCell.x = Math.max(0, Math.min(columns - 1, cursorCell.x + moves[event.key][0]));
      cursorCell.y = Math.max(0, Math.min(rows - 1, cursorCell.y + moves[event.key][1]));
      renderNow();
    } else if (event.key === "Enter") {
      event.preventDefault();
      handleCell(cursorCell);
    } else if (event.key.toLowerCase() === "r") {
      event.preventDefault();
      previewEnabled = true;
      rotation = (rotation + 1) % 4;
      setStatus(`زاوية المبنى بقت ${rotation * 90} درجة. اضغطي Enter للبناء.`);
      renderNow();
    } else if (event.key === "Escape") {
      movingId = null;
      setStatus("تم إلغاء الأداة الحالية.");
    } else if (event.key === "+" || event.key === "=") {
      zoom = Math.min(1.8, zoom + .1);
      renderNow();
    } else if (event.key === "-") {
      zoom = Math.max(.65, zoom - .1);
      renderNow();
    }
  });

  document.querySelector("#city-builder-rotate").addEventListener("click", () => {
    rotation = (rotation + 1) % 4;
    setStatus(`زاوية المبنى بقت ${rotation * 90} درجة. اختاري مكان للبناء.`);
    renderNow();
  });
  document.querySelector("#city-builder-zoom-in").addEventListener("click", () => {
    zoom = Math.min(1.8, zoom + .12);
    renderNow();
  });
  document.querySelector("#city-builder-zoom-out").addEventListener("click", () => {
    zoom = Math.max(.65, zoom - .12);
    renderNow();
  });
  document.querySelector("#city-builder-day-night").addEventListener("click", event => {
    nightMode = !nightMode;
    event.currentTarget.setAttribute("aria-pressed", String(nightMode));
    event.currentTarget.textContent = nightMode ? "نهار ☀️" : "ليل 🌙";
    renderNow();
  });
  document.querySelector("#city-builder-undo").addEventListener("click", () => {
    if (historyIndex <= 0) return;
    historyIndex--;
    writeSnapshot(history[historyIndex]);
    updateHistoryButtons();
    persistCity();
    updateMissions();
    setStatus("رجعنا خطوة لورا. تقدري تكملي بناء مدينتك.");
  });
  document.querySelector("#city-builder-redo").addEventListener("click", () => {
    if (historyIndex >= history.length - 1) return;
    historyIndex++;
    writeSnapshot(history[historyIndex]);
    updateHistoryButtons();
    persistCity();
    updateMissions();
    setStatus("رجعنا آخر تغيير في المدينة.");
  });
  document.querySelector("#city-builder-save").addEventListener("click", () => {
    persistCity();
    setStatus("مدينتك اتحفظت على الجهاز ده 💾");
  });
  document.querySelector("#city-builder-load").addEventListener("click", () => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (!saved) {
        setStatus("لسه مفيش مدينة محفوظة على الجهاز ده.");
        return;
      }
      const validated = validateCityData(JSON.parse(saved));
      loadData({ version: 1, buildings: validated });
      setStatus("مدينتك اتحملت بنجاح! كملي تصميمها يا جنا ✨");
    } catch (error) {
      setStatus(`ما قدرناش نحمّل المدينة: ${error.message}`);
    }
  });
  document.querySelector("#city-builder-export").addEventListener("click", () => {
    const file = new Blob([JSON.stringify({ version: 1, buildings: snapshot() }, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = "jana-dream-city.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    setStatus("ملف المدينة JSON اتحمّل بنجاح ⤓");
  });
  document.querySelector("#city-builder-import").addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    if (file.size > 200000) {
      setStatus("ملف المدينة كبير زيادة عن الحد المسموح.");
      fileInput.value = "";
      return;
    }
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      try {
        const validated = validateCityData(JSON.parse(String(reader.result)));
        loadData({ version: 1, buildings: validated });
        setStatus("مدينتك الجديدة اتحملت بنجاح ✨");
      } catch (error) {
        setStatus(`ما قدرناش نستورد الملف: ${error.message}`);
      } finally {
        fileInput.value = "";
      }
    });
    reader.addEventListener("error", () => {
      setStatus("حصلت مشكلة وإحنا بنقرا الملف. جربي ملف JSON تاني.");
      fileInput.value = "";
    });
    reader.readAsText(file);
  });
  document.querySelector("#city-builder-reset").addEventListener("click", () => {
    if (!window.confirm("متأكدة إنك عايزة تبدئي مدينة جديدة؟ هيتحذف التصميم المحفوظ.")) return;
    writeSnapshot([]);
    history = [[]];
    historyIndex = 0;
    movingId = null;
    hiddenHeartFound = false;
    litTrees.clear();
    certificate.hidden = true;
    updateHistoryButtons();
    persistCity();
    updateMissions();
    setStatus("بدأنا مدينة جديدة ونضيفة! اختاري أول مبنى 🏗️");
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopRendering();
    else startRendering();
  });
  new IntersectionObserver(entries => {
    cityVisible = entries[0].isIntersecting;
    if (cityVisible) startRendering();
    else stopRendering();
  }, { threshold: .01 }).observe(section);

  if ("ResizeObserver" in window) new ResizeObserver(resizeCanvas).observe(canvas);
  else window.addEventListener("resize", resizeCanvas);
  toolbarMedia.addEventListener("change", event => {
    if (event.matches) document.querySelector("#city-builder-toolbar").open = false;
  });

  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      const validated = validateCityData(JSON.parse(saved));
      writeSnapshot(validated);
      history = [snapshot()];
      setStatus("مدينتك المحفوظة رجعتلك. كملي تصميمها يا جنا ✨");
    }
  } catch (error) {
    setStatus(`ما قدرناش نقرأ المدينة المحفوظة: ${error.message}`);
  }
  updateHistoryButtons();
  updateMissions();
  resizeCanvas();
})();
