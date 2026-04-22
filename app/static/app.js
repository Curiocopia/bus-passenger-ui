const TAU = Math.PI * 2;
const SVG_NS = "http://www.w3.org/2000/svg";

const state = {
  resource: null,
  isDirty: false,
};

const elements = {
  form: document.getElementById("controlsForm"),
  busCountInput: document.getElementById("busCountInput"),
  stationCountInput: document.getElementById("stationCountInput"),
  epochDurationInput: document.getElementById("epochDurationInput"),
  arrivalRateInput: document.getElementById("arrivalRateInput"),
  boardingInput: document.getElementById("boardingInput"),
  speedInput: document.getElementById("speedInput"),
  toggleRunButton: document.getElementById("toggleRunButton"),
  applyButton: document.getElementById("applyButton"),
  resetButton: document.getElementById("resetButton"),
  formStatus: document.getElementById("formStatus"),
  epochCount: document.getElementById("epochCount"),
  convoyCount: document.getElementById("convoyCount"),
  independentCount: document.getElementById("independentCount"),
  waitingCount: document.getElementById("waitingCount"),
  stationLayer: document.getElementById("stationLayer"),
  convoyLayer: document.getElementById("convoyLayer"),
  busLayer: document.getElementById("busLayer"),
  crdStatus: document.getElementById("crdStatus"),
  stationCards: document.getElementById("stationCards"),
  convoyGroups: document.getElementById("convoyGroups"),
};

function normalize(position, trackLength = TAU) {
  return ((position % trackLength) + trackLength) % trackLength;
}

function polarToCartesian(center, radius, angle) {
  return {
    x: center + radius * Math.cos(angle - Math.PI / 2),
    y: center + radius * Math.sin(angle - Math.PI / 2),
  };
}

function describeBand(startAngle, endAngle, outerRadius, innerRadius) {
  const outerStart = polarToCartesian(300, outerRadius, startAngle);
  const outerEnd = polarToCartesian(300, outerRadius, endAngle);
  const innerEnd = polarToCartesian(300, innerRadius, endAngle);
  const innerStart = polarToCartesian(300, innerRadius, startAngle);
  const sweepAngle = normalize(endAngle - startAngle, TAU);
  const largeArcFlag = sweepAngle > Math.PI ? 1 : 0;
  return [
    `M ${outerStart.x} ${outerStart.y}`,
    `A ${outerRadius} ${outerRadius} 0 ${largeArcFlag} 1 ${outerEnd.x} ${outerEnd.y}`,
    `L ${innerEnd.x} ${innerEnd.y}`,
    `A ${innerRadius} ${innerRadius} 0 ${largeArcFlag} 0 ${innerStart.x} ${innerStart.y}`,
    "Z",
  ].join(" ");
}

function updateFormStatus(message) {
  elements.formStatus.textContent = message;
}

function setFormFromSpec(spec) {
  elements.busCountInput.value = spec.busCount;
  elements.stationCountInput.value = spec.stationCount;
  elements.epochDurationInput.value = spec.epochDurationMinutes;
  elements.arrivalRateInput.value = spec.arrivalRatePerMinute;
  elements.boardingInput.value = spec.boardingMinutesPerPassenger;
  elements.speedInput.value = spec.speedPerMinute;
}

function markDirty() {
  state.isDirty = true;
  updateFormStatus("Local edits pending. Apply to patch the BusSimulation, or Reset to restart.");
}

function renderRing(resource) {
  const stations = resource.status?.stations ?? [];
  const convoys = resource.status?.convoys ?? [];
  elements.stationLayer.innerHTML = "";
  elements.convoyLayer.innerHTML = "";
  elements.busLayer.innerHTML = "";

  for (const station of stations) {
    const point = polarToCartesian(300, 255, station.position);
    const dot = document.createElementNS(SVG_NS, "circle");
    dot.setAttribute("cx", point.x.toFixed(2));
    dot.setAttribute("cy", point.y.toFixed(2));
    dot.setAttribute("r", "13");
    dot.setAttribute("class", station.queue > 0 ? "station-dot active" : "station-dot");
    const text = document.createElementNS(SVG_NS, "text");
    text.setAttribute("x", point.x.toFixed(2));
    text.setAttribute("y", point.y.toFixed(2));
    text.setAttribute("class", "station-count");
    text.textContent = String(station.queue);
    elements.stationLayer.appendChild(dot);
    elements.stationLayer.appendChild(text);
  }

  for (const convoy of convoys) {
    if (convoy.busIds.length > 1) {
      const startAngle = normalize(convoy.frontPosition - convoy.length, TAU);
      const endAngle = convoy.frontPosition;
      const wraps = endAngle < startAngle;
      if (wraps) {
        const first = document.createElementNS(SVG_NS, "path");
        first.setAttribute("class", "convoy-arc");
        first.setAttribute("d", describeBand(startAngle, TAU, 234, 206));
        elements.convoyLayer.appendChild(first);
        const second = document.createElementNS(SVG_NS, "path");
        second.setAttribute("class", "convoy-arc");
        second.setAttribute("d", describeBand(0, endAngle, 234, 206));
        elements.convoyLayer.appendChild(second);
      } else {
        const band = document.createElementNS(SVG_NS, "path");
        band.setAttribute("class", "convoy-arc");
        band.setAttribute("d", describeBand(startAngle, endAngle, 234, 206));
        elements.convoyLayer.appendChild(band);
      }
    }
  }

  for (const convoy of convoys) {
    const point = polarToCartesian(300, 220, convoy.frontPosition);
    const dot = document.createElementNS(SVG_NS, "circle");
    dot.setAttribute("cx", point.x.toFixed(2));
    dot.setAttribute("cy", point.y.toFixed(2));
    if (convoy.busIds.length > 1) {
      dot.setAttribute("class", "convoy-dot");
      dot.setAttribute("r", "11");
      const text = document.createElementNS(SVG_NS, "text");
      text.setAttribute("x", point.x.toFixed(2));
      text.setAttribute("y", point.y.toFixed(2));
      text.setAttribute("class", "convoy-count");
      text.textContent = String(convoy.busIds.length);
      elements.busLayer.appendChild(dot);
      elements.busLayer.appendChild(text);
    } else {
      dot.setAttribute("class", "bus-dot");
      dot.setAttribute("r", "7");
      elements.busLayer.appendChild(dot);
    }
  }
}

function renderResource(resource) {
  const spec = resource.spec ?? {};
  const status = resource.status ?? {};
  elements.epochCount.textContent = String(status.epoch ?? 0);
  elements.convoyCount.textContent = String(status.activeConvoys ?? 0);
  elements.independentCount.textContent = String(status.independentBuses ?? 0);
  elements.waitingCount.textContent = String(status.totalWaitingPassengers ?? 0);
  elements.toggleRunButton.textContent = spec.paused ? "Resume" : "Pause";
  elements.crdStatus.textContent = JSON.stringify(resource, null, 2);

  elements.stationCards.innerHTML = "";
  for (const station of status.stations ?? []) {
    const card = document.createElement("div");
    card.className = "queue-card";
    card.innerHTML = `<strong>${station.stationId}</strong><div>Position: ${(station.position / Math.PI).toFixed(3)}π</div><div>Waiting passengers: ${station.queue}</div>`;
    elements.stationCards.appendChild(card);
  }

  elements.convoyGroups.innerHTML = "";
  for (const convoy of (status.convoys ?? []).slice().sort((a, b) => b.busIds.length - a.busIds.length)) {
    const group = document.createElement("div");
    group.className = "group-pill";
    const modeLabel = convoy.mode === "loading" ? `Loading at station-${convoy.stationIndex}` : "Moving";
    group.innerHTML = `<strong>${convoy.convoyId}</strong><div>${convoy.busIds.length} bus${convoy.busIds.length > 1 ? "es" : ""}</div><div>Speed: ${Number(convoy.speedPerMinute).toFixed(3)} track units / minute</div><div>Front position: ${Number(convoy.frontPosition).toFixed(4)}</div><div>Status: ${modeLabel}</div>`;
    elements.convoyGroups.appendChild(group);
  }

  renderRing(resource);
}

async function fetchSimulation(options = {}) {
  const force = options.force ?? false;
  const response = await fetch("/api/simulation");
  if (!response.ok) throw new Error(`Failed to load simulation: ${response.status}`);
  const resource = await response.json();
  state.resource = resource;
  if (force || !state.isDirty) {
    setFormFromSpec(resource.spec);
    state.isDirty = false;
    updateFormStatus("Live state loaded from the cluster.");
  }
  renderResource(resource);
}

async function patchSimulation(body) {
  const response = await fetch("/api/simulation", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`Failed to patch simulation: ${response.status}`);
  await fetchSimulation({ force: true });
}

elements.form.addEventListener("submit", async (event) => {
  event.preventDefault();
  await patchSimulation({
    busCount: Number(elements.busCountInput.value),
    stationCount: Number(elements.stationCountInput.value),
    epochDurationMinutes: Number(elements.epochDurationInput.value),
    arrivalRatePerMinute: Number(elements.arrivalRateInput.value),
    boardingMinutesPerPassenger: Number(elements.boardingInput.value),
    speedPerMinute: Number(elements.speedInput.value),
    paused: state.resource?.spec?.paused ?? false,
  });
  updateFormStatus("Changes applied to the BusSimulation.");
});

elements.toggleRunButton.addEventListener("click", async () => {
  if (!state.resource) return;
  await patchSimulation({
    busCount: Number(state.resource.spec.busCount),
    stationCount: Number(state.resource.spec.stationCount),
    epochDurationMinutes: Number(state.resource.spec.epochDurationMinutes),
    arrivalRatePerMinute: Number(state.resource.spec.arrivalRatePerMinute),
    boardingMinutesPerPassenger: Number(state.resource.spec.boardingMinutesPerPassenger),
    speedPerMinute: Number(state.resource.spec.speedPerMinute),
    paused: !(state.resource.spec.paused ?? false),
  });
});

elements.resetButton.addEventListener("click", async () => {
  const response = await fetch("/api/reset", { method: "POST" });
  if (!response.ok) throw new Error(`Failed to reset simulation: ${response.status}`);
  state.isDirty = false;
  await fetchSimulation({ force: true });
  updateFormStatus("Simulation reset and reloaded from the cluster.");
});

[
  elements.busCountInput,
  elements.stationCountInput,
  elements.epochDurationInput,
  elements.arrivalRateInput,
  elements.boardingInput,
  elements.speedInput,
].forEach((input) => input.addEventListener("input", markDirty));

window.setInterval(() => {
  fetchSimulation({ force: false }).catch(() => {});
}, 1500);

fetchSimulation({ force: true }).catch((error) => {
  elements.crdStatus.textContent = error.message;
});
