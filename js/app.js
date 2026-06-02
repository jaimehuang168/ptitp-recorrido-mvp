import { ROUTE_GRAPH, ROUTE_HOTSPOT_LAYOUT, ROUTE_VIEW_LAYOUT, ROUTE_WARNINGS, hasRouteImage } from "./route-graph.js";

const loaderStatus = document.getElementById("loaderStatus");
const toggleEditorBtn = document.getElementById("toggleEditorBtn");
const editorPanel = document.getElementById("editorPanel");
const editorNodeId = document.getElementById("editorNodeId");
const editorNeighborId = document.getElementById("editorNeighborId");
const editorYaw = document.getElementById("editorYaw");
const editorPitch = document.getElementById("editorPitch");
const editorViewYaw = document.getElementById("editorViewYaw");
const editorViewPitch = document.getElementById("editorViewPitch");
const editorNeighborButtons = document.getElementById("editorNeighborButtons");
const moveUpBtn = document.getElementById("moveUpBtn");
const moveLeftBtn = document.getElementById("moveLeftBtn");
const moveDownBtn = document.getElementById("moveDownBtn");
const moveRightBtn = document.getElementById("moveRightBtn");
const saveViewBtn = document.getElementById("saveViewBtn");
const resetViewBtn = document.getElementById("resetViewBtn");
const resetHotspotBtn = document.getElementById("resetHotspotBtn");
const copyLayoutBtn = document.getElementById("copyLayoutBtn");
const copyOverridesBtn = document.getElementById("copyOverridesBtn");

const HOTSPOT_STORAGE_KEY = "ptitp_hotspot_overrides_v1";
const VIEW_STORAGE_KEY = "ptitp_view_overrides_v1";

const state = {
    currentNodeId: "001",
    viewer: null,
    editMode: false,
    selectedNeighborId: null,
    hotspotOverrides: loadHotspotOverrides(),
    viewOverrides: loadViewOverrides(),
    fallback: null,
};

const IMAGE_ALIASES = {
    "205": "205_1",
};

function showLoaderError(message) {
    if (loaderStatus) {
        loaderStatus.textContent = message;
    }
}

function loadHotspotOverrides() {
    try {
        const raw = window.localStorage.getItem(HOTSPOT_STORAGE_KEY);
        return raw ? JSON.parse(raw) : {};
    } catch {
        return {};
    }
}

function saveHotspotOverrides() {
    window.localStorage.setItem(HOTSPOT_STORAGE_KEY, JSON.stringify(state.hotspotOverrides));
}

function loadViewOverrides() {
    try {
        const raw = window.localStorage.getItem(VIEW_STORAGE_KEY);
        return raw ? JSON.parse(raw) : {};
    } catch {
        return {};
    }
}

function saveViewOverrides() {
    window.localStorage.setItem(VIEW_STORAGE_KEY, JSON.stringify(state.viewOverrides));
}

function hideLoader() {
    const loader = document.getElementById("loader");
    if (!loader) {
        return;
    }

    setTimeout(() => {
        loader.style.opacity = "0";
        setTimeout(() => loader.remove(), 500);
    }, 400);
}

function getNodeImageId(nodeId) {
    return IMAGE_ALIASES[nodeId] || nodeId;
}

function getInitialNodeId() {
    const fromHash = window.location.hash.replace(/^#/, "").trim();
    if (fromHash && (hasRouteImage(fromHash) || IMAGE_ALIASES[fromHash])) {
        return fromHash;
    }

    return "001";
}

function getNodeImageUrl(nodeId) {
    const imageId = getNodeImageId(nodeId);
    return new URL(`../assets/panoramas/PTITP_360_punto_${imageId}.jpg`, import.meta.url).href;
}

function getAvailableNeighbors(nodeId) {
    const manualLayout = ROUTE_HOTSPOT_LAYOUT[nodeId];
    const sourceNeighbors = manualLayout && Object.keys(manualLayout).length
        ? Object.keys(manualLayout)
        : (ROUTE_GRAPH[nodeId] || []);

    return sourceNeighbors.filter((neighborId) => hasRouteImage(neighborId) || IMAGE_ALIASES[neighborId]);
}

function getUnavailableNeighbors(nodeId) {
    return (ROUTE_GRAPH[nodeId] || []).filter((neighborId) => !(hasRouteImage(neighborId) || IMAGE_ALIASES[neighborId]));
}

function destroyViewer() {
    if (state.viewer && typeof state.viewer.destroy === "function") {
        state.viewer.destroy();
    }
    state.viewer = null;
    state.fallback = null;
}

function supportsWebGL() {
    try {
        const canvas = document.createElement("canvas");
        return Boolean(
            canvas.getContext("webgl")
            || canvas.getContext("experimental-webgl")
            || canvas.getContext("webgl2"),
        );
    } catch {
        return false;
    }
}

function createHotspotElement(hotSpotDiv, args) {
    hotSpotDiv.classList.add("nav-hotspot");
    hotSpotDiv.dataset.nodeId = args.nodeId;
    hotSpotDiv.dataset.neighborId = args.neighborId;
    if (state.selectedNeighborId === args.neighborId && state.currentNodeId === args.nodeId) {
        hotSpotDiv.classList.add("is-selected");
    }
    hotSpotDiv.innerHTML = `
        <div class="nav-hotspot-core">
            <span class="nav-hotspot-arrow">^</span>
            <span class="nav-hotspot-label">${args.label}</span>
        </div>
    `;
}

function getSpreadYaws(count) {
    if (count <= 1) {
        return [0];
    }

    if (count === 2) {
        return [-18, 18];
    }

    if (count === 3) {
        return [-30, 0, 30];
    }

    if (count === 4) {
        return [-42, -14, 14, 42];
    }

    if (count === 5) {
        return [-52, -26, 0, 26, 52];
    }

    return Array.from({ length: count }, (_, index) => -56 + (112 / Math.max(count - 1, 1)) * index);
}

function getStoredHotspotPlacement(nodeId, neighborId) {
    const nodeOverrides = state.hotspotOverrides[nodeId];
    return nodeOverrides ? nodeOverrides[neighborId] || null : null;
}

function getHotspotPlacement(nodeId, neighborId, index, count) {
    const storedPlacement = getStoredHotspotPlacement(nodeId, neighborId);
    if (storedPlacement) {
        return storedPlacement;
    }

    const manualNodeLayout = ROUTE_HOTSPOT_LAYOUT[nodeId];
    if (manualNodeLayout && manualNodeLayout[neighborId]) {
        return manualNodeLayout[neighborId];
    }

    return {
        yaw: getSpreadYaws(count)[index] ?? 0,
        pitch: -24,
        label: neighborId,
    };
}

function getNodeViewPlacement(nodeId) {
    const storedView = state.viewOverrides[nodeId];
    if (storedView) {
        return {
            yaw: storedView.yaw ?? 0,
            pitch: storedView.pitch ?? 0,
        };
    }

    const manualView = ROUTE_VIEW_LAYOUT[nodeId];
    if (manualView) {
        return {
            yaw: manualView.yaw ?? 0,
            pitch: manualView.pitch ?? 0,
        };
    }

    return { yaw: 0, pitch: 0 };
}

function getCurrentViewerOrientation() {
    if (state.fallback) {
        return {
            yaw: Math.round((state.fallback.yaw ?? 0) * 10) / 10,
            pitch: Math.round((state.fallback.pitch ?? 0) * 10) / 10,
        };
    }

    if (state.viewer) {
        return {
            yaw: Math.round(((typeof state.viewer.getYaw === "function" ? state.viewer.getYaw() : 0) || 0) * 10) / 10,
            pitch: Math.round(((typeof state.viewer.getPitch === "function" ? state.viewer.getPitch() : 0) || 0) * 10) / 10,
        };
    }

    return getNodeViewPlacement(state.currentNodeId);
}

function setSelectedHotspot(nodeId, neighborId) {
    state.currentNodeId = nodeId;
    state.selectedNeighborId = neighborId;
    updateEditorPanel();
    if (!refreshHotspotsInPlace()) {
        renderCurrent();
    }
}

function ensureHotspotOverride(nodeId, neighborId, fallbackPlacement) {
    if (!state.hotspotOverrides[nodeId]) {
        state.hotspotOverrides[nodeId] = {};
    }

    if (!state.hotspotOverrides[nodeId][neighborId]) {
        state.hotspotOverrides[nodeId][neighborId] = {
            yaw: fallbackPlacement.yaw ?? 0,
            pitch: fallbackPlacement.pitch ?? -24,
            label: fallbackPlacement.label ?? neighborId,
        };
    }

    return state.hotspotOverrides[nodeId][neighborId];
}

function updateEditorPanel() {
    if (editorNodeId) {
        editorNodeId.textContent = state.currentNodeId || "-";
    }
    renderEditorNeighborButtons();
    const currentView = getCurrentViewerOrientation();
    if (editorViewYaw) {
        editorViewYaw.textContent = String(currentView.yaw ?? 0);
    }
    if (editorViewPitch) {
        editorViewPitch.textContent = String(currentView.pitch ?? 0);
    }

    if (!state.selectedNeighborId) {
        if (editorNeighborId) {
            editorNeighborId.textContent = "Selecciona uno";
        }
        if (editorYaw) {
            editorYaw.textContent = "-";
        }
        if (editorPitch) {
            editorPitch.textContent = "-";
        }
        return;
    }

    const neighbors = getAvailableNeighbors(state.currentNodeId);
    const index = neighbors.indexOf(state.selectedNeighborId);
    const placement = getHotspotPlacement(
        state.currentNodeId,
        state.selectedNeighborId,
        Math.max(index, 0),
        Math.max(neighbors.length, 1),
    );

    if (editorNeighborId) {
        editorNeighborId.textContent = state.selectedNeighborId;
    }
    if (editorYaw) {
        editorYaw.textContent = String(placement.yaw ?? 0);
    }
    if (editorPitch) {
        editorPitch.textContent = String(placement.pitch ?? -24);
    }
}

function refreshHotspotsInPlace() {
    if (state.fallback && typeof state.fallback.update === "function") {
        state.fallback.update();
        updateLoaderCaption(state.currentNodeId);
        return true;
    }

    if (!state.viewer) {
        return false;
    }

    const preservedYaw = typeof state.viewer.getYaw === "function" ? state.viewer.getYaw() : 0;
    const preservedPitch = typeof state.viewer.getPitch === "function" ? state.viewer.getPitch() : 0;

    renderPanorama(state.currentNodeId);

    if (state.viewer) {
        if (typeof state.viewer.setYaw === "function") {
            state.viewer.setYaw(preservedYaw);
        }
        if (typeof state.viewer.setPitch === "function") {
            state.viewer.setPitch(preservedPitch);
        }
    }

    updateLoaderCaption(state.currentNodeId);
    return true;
}

function renderEditorNeighborButtons() {
    if (!editorNeighborButtons) {
        return;
    }

    editorNeighborButtons.innerHTML = "";
    const neighbors = getAvailableNeighbors(state.currentNodeId);

    neighbors.forEach((neighborId) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "editor-neighbor-btn";
        if (neighborId === state.selectedNeighborId) {
            button.classList.add("is-active");
        }
        button.textContent = neighborId;
        button.addEventListener("click", () => {
            state.selectedNeighborId = neighborId;
            updateEditorPanel();
            if (!refreshHotspotsInPlace()) {
                renderCurrent();
            }
        });
        editorNeighborButtons.appendChild(button);
    });
}

function moveSelectedHotspot(deltaYaw, deltaPitch) {
    if (!state.editMode || !state.selectedNeighborId) {
        return false;
    }

    const neighbors = getAvailableNeighbors(state.currentNodeId);
    const index = neighbors.indexOf(state.selectedNeighborId);
    if (index === -1) {
        return false;
    }

    const basePlacement = getHotspotPlacement(state.currentNodeId, state.selectedNeighborId, index, neighbors.length);
    const override = ensureHotspotOverride(state.currentNodeId, state.selectedNeighborId, basePlacement);

    override.yaw = Math.round(((override.yaw ?? 0) + deltaYaw) * 10) / 10;
    override.pitch = Math.round(((override.pitch ?? -24) + deltaPitch) * 10) / 10;

    saveHotspotOverrides();
    updateEditorPanel();
    if (!refreshHotspotsInPlace()) {
        renderCurrent();
    }
    return true;
}

function resetSelectedHotspot() {
    if (!state.selectedNeighborId) {
        return;
    }

    const nodeOverrides = state.hotspotOverrides[state.currentNodeId];
    if (nodeOverrides && nodeOverrides[state.selectedNeighborId]) {
        delete nodeOverrides[state.selectedNeighborId];
        if (!Object.keys(nodeOverrides).length) {
            delete state.hotspotOverrides[state.currentNodeId];
        }
        saveHotspotOverrides();
    }

    updateEditorPanel();
    if (!refreshHotspotsInPlace()) {
        renderCurrent();
    }
}

async function copyCurrentNodeLayout() {
    const nodeId = state.currentNodeId;
    const neighbors = getAvailableNeighbors(nodeId);
    const nodeLayout = {};

    neighbors.forEach((neighborId, index) => {
        nodeLayout[neighborId] = getHotspotPlacement(nodeId, neighborId, index, neighbors.length);
    });

    const snippet = `"${nodeId}": ${JSON.stringify(nodeLayout, null, 2)}`;
    try {
        await navigator.clipboard.writeText(snippet);
        loaderStatus.textContent = `Layout de ${nodeId} copiado al portapapeles.`;
    } catch {
        loaderStatus.textContent = `No se pudo copiar el layout de ${nodeId}.`;
    }
}

async function copyAllOverrides() {
    const hotspotOverrides = Object.keys(state.hotspotOverrides || {}).length
        ? state.hotspotOverrides
        : {};
    const viewOverrides = Object.keys(state.viewOverrides || {}).length
        ? state.viewOverrides
        : {};

    const snippet = [
        "ROUTE_HOTSPOT_LAYOUT overrides:",
        JSON.stringify(hotspotOverrides, null, 2),
        "",
        "ROUTE_VIEW_LAYOUT overrides:",
        JSON.stringify(viewOverrides, null, 2),
    ].join("\n");

    try {
        await navigator.clipboard.writeText(snippet);
        loaderStatus.textContent = "Todos los cambios fueron copiados al portapapeles.";
    } catch {
        loaderStatus.textContent = "No se pudieron copiar los cambios.";
    }
}

function saveCurrentViewOrientation() {
    const currentView = getCurrentViewerOrientation();
    state.viewOverrides[state.currentNodeId] = {
        yaw: currentView.yaw ?? 0,
        pitch: currentView.pitch ?? 0,
    };
    saveViewOverrides();
    updateEditorPanel();
    loaderStatus.textContent = `Vista inicial de ${state.currentNodeId} guardada.`;
}

function resetCurrentViewOrientation() {
    if (state.viewOverrides[state.currentNodeId]) {
        delete state.viewOverrides[state.currentNodeId];
        saveViewOverrides();
    }

    renderCurrent();
    loaderStatus.textContent = `Vista inicial de ${state.currentNodeId} reiniciada.`;
}

function toggleEditor() {
    state.editMode = !state.editMode;
    if (toggleEditorBtn) {
        toggleEditorBtn.classList.toggle("is-active", state.editMode);
        toggleEditorBtn.setAttribute("aria-expanded", String(state.editMode));
    }
    if (editorPanel) {
        editorPanel.classList.toggle("is-open", state.editMode);
        editorPanel.setAttribute("aria-hidden", String(!state.editMode));
    }
    if (!state.editMode) {
        state.selectedNeighborId = null;
    }
    updateEditorPanel();
    if (!refreshHotspotsInPlace()) {
        renderCurrent();
    }
}

function buildPanoramaHotspots(nodeId) {
    const neighbors = getAvailableNeighbors(nodeId);

    return neighbors.map((neighborId, index) => ({
        pitch: getHotspotPlacement(nodeId, neighborId, index, neighbors.length).pitch ?? -24,
        yaw: getHotspotPlacement(nodeId, neighborId, index, neighbors.length).yaw ?? 0,
        type: "info",
        createTooltipFunc: createHotspotElement,
        createTooltipArgs: {
            nodeId,
            neighborId,
            label: getHotspotPlacement(nodeId, neighborId, index, neighbors.length).label ?? neighborId,
        },
        clickHandlerFunc: () => {
            if (state.editMode) {
                state.selectedNeighborId = neighborId;
                updateEditorPanel();
                if (!refreshHotspotsInPlace()) {
                    renderCurrent();
                }
                return;
            }
            state.currentNodeId = neighborId;
            state.selectedNeighborId = null;
            renderCurrent();
        },
    }));
}

function normalizeDeltaYaw(value) {
    let delta = value;
    while (delta > 180) delta -= 360;
    while (delta < -180) delta += 360;
    return delta;
}

function renderFallbackHotspots(container, nodeId) {
    const fallback = state.fallback;
    if (!fallback) {
        return;
    }

    const neighbors = getAvailableNeighbors(nodeId);
    const width = fallback.width || container.clientWidth || 1;
    const height = fallback.height || container.clientHeight || 1;

    const hotspotLayer = document.createElement("div");
    hotspotLayer.className = "fallback-hotspot-layer";

    neighbors.forEach((neighborId, index) => {
        const placement = getHotspotPlacement(nodeId, neighborId, index, neighbors.length);
        const deltaYaw = normalizeDeltaYaw((placement.yaw ?? 0) - fallback.yaw);
        const x = width / 2 + (deltaYaw / 360) * width;
        const y = height * 0.72 - (placement.pitch ?? -24) * 3;

        const hotspot = document.createElement("button");
        hotspot.type = "button";
        hotspot.className = "nav-hotspot fallback-hotspot";
        if (state.selectedNeighborId === neighborId) {
            hotspot.classList.add("is-selected");
        }
        hotspot.style.left = `${x}px`;
        hotspot.style.top = `${y}px`;
        hotspot.innerHTML = `
            <div class="nav-hotspot-core">
                <span class="nav-hotspot-arrow">^</span>
                <span class="nav-hotspot-label">${placement.label ?? neighborId}</span>
            </div>
        `;

        hotspot.addEventListener("click", () => {
            if (state.editMode) {
                state.selectedNeighborId = neighborId;
                updateEditorPanel();
                if (!refreshHotspotsInPlace()) {
                    renderCurrent();
                }
                return;
            }

            state.currentNodeId = neighborId;
            state.selectedNeighborId = null;
            renderCurrent();
        });

        hotspotLayer.appendChild(hotspot);
    });

    container.appendChild(hotspotLayer);
}

function renderFallbackPanorama(nodeId) {
    destroyViewer();

    const mainViewer = document.getElementById("mainViewer");
    mainViewer.innerHTML = "";

    const frame = document.createElement("div");
    frame.className = "viewer-frame is-panorama";

    const track = document.createElement("div");
    track.className = "panorama-track";

    const imageUrl = getNodeImageUrl(nodeId);
    for (let index = 0; index < 3; index += 1) {
        const image = document.createElement("img");
        image.className = "panorama-image";
        image.src = imageUrl;
        image.alt = `Panorama ${nodeId}`;
        image.draggable = false;
        track.appendChild(image);
    }

    frame.appendChild(track);
    mainViewer.appendChild(frame);

    const initialView = getNodeViewPlacement(nodeId);
    const fallback = {
        yaw: initialView.yaw ?? 0,
        pitch: initialView.pitch ?? 0,
        dragging: false,
        startX: 0,
        startYaw: initialView.yaw ?? 0,
        frame,
        track,
        width: mainViewer.clientWidth || window.innerWidth,
        height: mainViewer.clientHeight || window.innerHeight,
        update: null,
    };

    function updateFallbackView() {
        fallback.width = mainViewer.clientWidth || window.innerWidth;
        fallback.height = mainViewer.clientHeight || window.innerHeight;
        const offsetX = -fallback.width + (fallback.yaw / 360) * fallback.width;
        track.style.transform = `translate3d(${offsetX}px, 0, 0)`;
        const layer = frame.querySelector(".fallback-hotspot-layer");
        if (layer) {
            layer.remove();
        }
        renderFallbackHotspots(frame, nodeId);
    }

    frame.addEventListener("pointerdown", (event) => {
        fallback.dragging = true;
        fallback.startX = event.clientX;
        fallback.startYaw = fallback.yaw;
        frame.setPointerCapture(event.pointerId);
    });

    frame.addEventListener("pointermove", (event) => {
        if (!fallback.dragging) {
            return;
        }
        const deltaX = event.clientX - fallback.startX;
        fallback.yaw = fallback.startYaw - (deltaX / Math.max(fallback.width, 1)) * 360;
        updateFallbackView();
    });

    frame.addEventListener("pointerup", (event) => {
        fallback.dragging = false;
        try {
            frame.releasePointerCapture(event.pointerId);
        } catch {}
    });

    frame.addEventListener("pointercancel", () => {
        fallback.dragging = false;
    });

    fallback.update = updateFallbackView;
    state.fallback = fallback;
    updateFallbackView();
}

function renderPanorama(nodeId) {
    destroyViewer();

    const mainViewer = document.getElementById("mainViewer");
    mainViewer.innerHTML = "";

    if (!supportsWebGL()) {
        renderFallbackPanorama(nodeId);
        return;
    }

    state.viewer = window.pannellum.viewer("mainViewer", {
        type: "equirectangular",
        panorama: getNodeImageUrl(nodeId),
        autoLoad: true,
        compass: false,
        mouseZoom: true,
        draggable: true,
        keyboardZoom: false,
        showControls: false,
        showFullscreenCtrl: false,
        hfov: 105,
        minHfov: 45,
        maxHfov: 120,
        pitch: getNodeViewPlacement(nodeId).pitch ?? 0,
        yaw: getNodeViewPlacement(nodeId).yaw ?? 0,
        hotSpots: buildPanoramaHotspots(nodeId),
    });
}

function updateLoaderCaption(nodeId) {
    const missingNeighbors = getUnavailableNeighbors(nodeId);
    const warning = ROUTE_WARNINGS.find((item) => item.nodeId === nodeId);

    if (missingNeighbors.length) {
        loaderStatus.textContent = `Punto ${nodeId} cargado. Faltan imagenes para: ${missingNeighbors.join(", ")}.`;
        return;
    }

    if (warning) {
        loaderStatus.textContent = `Punto ${nodeId} cargado. Revisar: ${warning.note}`;
        return;
    }

    loaderStatus.textContent = `Punto ${nodeId} cargado.`;
}

function renderCurrent() {
    if (!(hasRouteImage(state.currentNodeId) || IMAGE_ALIASES[state.currentNodeId])) {
        throw new Error(`No se encontro imagen para el punto ${state.currentNodeId}.`);
    }

    if (window.location.hash !== `#${state.currentNodeId}`) {
        history.replaceState(null, "", `#${state.currentNodeId}`);
    }

    renderPanorama(state.currentNodeId);
    updateLoaderCaption(state.currentNodeId);
    updateEditorPanel();
}

function handleKeyNavigation(event) {
    const key = event.key.toLowerCase();
    const neighbors = getAvailableNeighbors(state.currentNodeId);

    if (state.editMode) {
        if (key === "arrowleft") {
            event.preventDefault();
            if (moveSelectedHotspot(-2, 0)) return;
        }
        if (key === "arrowright") {
            event.preventDefault();
            if (moveSelectedHotspot(2, 0)) return;
        }
        if (key === "arrowup") {
            event.preventDefault();
            if (moveSelectedHotspot(0, 2)) return;
        }
        if (key === "arrowdown") {
            event.preventDefault();
            if (moveSelectedHotspot(0, -2)) return;
        }
        if (key === "r") {
            event.preventDefault();
            resetSelectedHotspot();
            return;
        }
        if (key === "c") {
            event.preventDefault();
            copyCurrentNodeLayout();
            return;
        }
    }

    if (!neighbors.length) {
        return;
    }

    if (key === "arrowright" || key === "e") {
        event.preventDefault();
        state.currentNodeId = neighbors[Math.min(1, neighbors.length - 1)];
        renderCurrent();
    }

    if (key === "arrowleft" || key === "q") {
        event.preventDefault();
        state.currentNodeId = neighbors[0];
        renderCurrent();
    }
}

function init() {
    if (!window.pannellum) {
        throw new Error("Pannellum no esta disponible.");
    }

    state.currentNodeId = getInitialNodeId();
    renderCurrent();
    window.addEventListener("keydown", handleKeyNavigation);
    if (toggleEditorBtn) {
        toggleEditorBtn.addEventListener("click", toggleEditor);
    }
    if (moveUpBtn) {
        moveUpBtn.addEventListener("click", () => moveSelectedHotspot(0, 2));
    }
    if (moveLeftBtn) {
        moveLeftBtn.addEventListener("click", () => moveSelectedHotspot(-2, 0));
    }
    if (moveDownBtn) {
        moveDownBtn.addEventListener("click", () => moveSelectedHotspot(0, -2));
    }
    if (moveRightBtn) {
        moveRightBtn.addEventListener("click", () => moveSelectedHotspot(2, 0));
    }
    if (resetHotspotBtn) {
        resetHotspotBtn.addEventListener("click", resetSelectedHotspot);
    }
    if (copyLayoutBtn) {
        copyLayoutBtn.addEventListener("click", copyCurrentNodeLayout);
    }
    if (copyOverridesBtn) {
        copyOverridesBtn.addEventListener("click", copyAllOverrides);
    }
    if (saveViewBtn) {
        saveViewBtn.addEventListener("click", saveCurrentViewOrientation);
    }
    if (resetViewBtn) {
        resetViewBtn.addEventListener("click", resetCurrentViewOrientation);
    }
    hideLoader();
}

window.addEventListener("error", (event) => {
    console.error("Error al cargar la app:", event.error || event.message);
    showLoaderError("No se pudo cargar el recorrido.");
});

try {
    init();
} catch (error) {
    console.error("Fallo de inicializacion:", error);
    showLoaderError("No se pudo iniciar el recorrido.");
}
