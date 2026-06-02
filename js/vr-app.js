import { POINTS_OF_INTEREST, SITE_CONFIG } from "./pois.js";

const VR_POINTS = POINTS_OF_INTEREST.filter((poi) => poi.type === "360");

const state = {
    index: 0,
};

const sky = document.getElementById("vrSky");
const sceneList = document.getElementById("vrSceneList");
const currentBadge = document.getElementById("vrCurrentBadge");
const currentTitle = document.getElementById("vrCurrentTitle");
const currentDescription = document.getElementById("vrCurrentDescription");
const status = document.getElementById("vrStatus");
const panel = document.getElementById("vrPanel");
const toggleButton = document.getElementById("toggleVrPanel");

function currentPoi() {
    return VR_POINTS[state.index];
}

function renderList() {
    sceneList.innerHTML = "";

    VR_POINTS.forEach((poi, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "vr-scene-btn";
        button.dataset.index = String(index);
        button.innerHTML = `
            <div class="vr-scene-name">${poi.mapNumber ? `#${poi.mapNumber} ` : ""}${poi.name}</div>
            <div class="vr-scene-meta">${poi.description}</div>
        `;
        button.addEventListener("click", () => loadByIndex(index));
        sceneList.appendChild(button);
    });
}

function updateCopy(poi) {
    currentBadge.textContent = poi.statusLabel || "360 real";
    currentTitle.textContent = poi.name;
    currentDescription.textContent = poi.detailNote || poi.description;
    status.textContent = `${SITE_CONFIG.title} · ${poi.name} · Usa Enter VR en un visor compatible con WebXR.`;
}

function highlightList() {
    document.querySelectorAll(".vr-scene-btn").forEach((button) => {
        button.classList.toggle("is-active", Number(button.dataset.index) === state.index);
    });
}

function loadByIndex(index) {
    if (!VR_POINTS.length) {
        return;
    }

    state.index = (index + VR_POINTS.length) % VR_POINTS.length;
    const poi = currentPoi();
    sky.setAttribute("src", poi.image360);
    updateCopy(poi);
    highlightList();
}

function nextScene() {
    loadByIndex(state.index + 1);
}

function prevScene() {
    loadByIndex(state.index - 1);
}

function togglePanel() {
    panel.classList.toggle("is-collapsed");
}

function bindEvents() {
    document.getElementById("nextSceneBtn").addEventListener("click", nextScene);
    document.getElementById("prevSceneBtn").addEventListener("click", prevScene);
    toggleButton.addEventListener("click", togglePanel);

    window.addEventListener("keydown", (event) => {
        const key = event.key.toLowerCase();
        if (key === "arrowright" || key === "e") {
            event.preventDefault();
            nextScene();
        }
        if (key === "arrowleft" || key === "q") {
            event.preventDefault();
            prevScene();
        }
    });
}

function init() {
    if (!VR_POINTS.length) {
        currentTitle.textContent = "No hay panoramas 360 cargados";
        currentDescription.textContent = "Agrega puntos 360 en js/pois.js para usar la version VR.";
        return;
    }

    renderList();
    bindEvents();
    loadByIndex(0);
}

init();
