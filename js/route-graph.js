const RAW_CONNECTIONS = [
    ["001", "002"],
    ["002", "003"],
    ["003", "004"],
    ["004", "005"],
    ["005", "200"],
    ["200", "110"],
    ["200", "201"],
    ["200", "301"],
    ["005", "301"],
    ["301", "302"],
    ["302", "303"],
    ["303", "304"],
    ["304", "305"],
    ["305", "306"],
    ["306", "307"],
    ["307", "308"],
    ["308", "309"],
    ["309", "310"],
    ["310", "311"],
    ["311", "311_1"],
    ["311", "312"],
    ["312", "313"],
    ["313", "314"],
    ["314", "315"],
    ["315", "316"],

    ["005", "210"],
    ["210", "211"],
    ["211", "212"],
    ["212", "213"],
    ["213", "213_1"],
    ["213_1", "213_2"],
    ["213_2", "108"],
    ["213", "214"],
    ["214", "215"],
    ["215", "216"],
    ["216", "217"],
    ["217", "218"],
    ["218", "219"],
    ["219", "220"],
    ["220", "220_1"],
    ["220_1", "311_1"],
    ["220_1", "221"],
    ["221", "222"],
    ["222", "223"],
    ["223", "224"],
    ["224", "225"],
    ["225", "226"],
    ["226", "227"],
    ["227", "227_1"],
    ["227_1", "316"],

    ["005", "110"],
    ["005", "201"],
    ["201", "202"],
    ["202", "203"],
    ["203", "204"],
    ["204", "205"],
    ["205", "205"],
    ["204", "210"],
    ["110", "110_1"],
    ["110", "111"],
    ["111", "112"],
    ["112", "101"],
    ["101", "102"],
    ["102", "103"],
    ["103", "104"],
    ["104", "105"],
    ["105", "106"],
    ["106", "107"],
    ["108", "109"],
    ["109", "113"],
    ["113", "114"],
    ["114", "115"],
    ["115", "116"],
    ["116", "117"],
    ["117", "118"],
    ["119", "120"],
    ["120", "121"],
    ["121", "122"],
    ["122", "123"],
    ["123", "124"],
    ["124", "125"],
    ["125", "126"],
    ["126", "127"],
    ["127", "128"],
    ["128", "227"],
];

const AVAILABLE_IMAGE_IDS = new Set([
    "001",
    "002",
    "003",
    "004",
    "005",
    "101",
    "102",
    "103",
    "104",
    "105",
    "106",
    "107",
    "108",
    "109",
    "110",
    "110_1",
    "111",
    "112",
    "113",
    "114",
    "115",
    "116",
    "117",
    "118",
    "119",
    "120",
    "121",
    "122",
    "123",
    "124",
    "125",
    "126",
    "127",
    "128",
    "200",
    "201",
    "202",
    "203",
    "204",
    "205_1",
    "210",
    "211",
    "213",
    "213_1",
    "213_2",
    "214",
    "215",
    "216",
    "217",
    "218",
    "219",
    "220",
    "220_1",
    "221",
    "222",
    "223",
    "224",
    "225",
    "226",
    "227",
    "227_1",
    "301",
    "302",
    "303",
    "304",
    "305",
    "306",
    "307",
    "308",
    "309",
    "310",
    "311",
    "311_1",
    "312",
    "313",
    "314",
    "315",
    "316",
]);

function buildBidirectionalGraph(connections) {
    const graph = new Map();

    function ensureNode(nodeId) {
        if (!graph.has(nodeId)) {
            graph.set(nodeId, new Set());
        }
        return graph.get(nodeId);
    }

    connections.forEach(([from, to]) => {
        ensureNode(from).add(to);
        ensureNode(to).add(from);
    });

    return Object.fromEntries(
        [...graph.entries()]
            .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
            .map(([nodeId, neighbors]) => [
                nodeId,
                [...neighbors].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
            ]),
    );
}

function collectMissingImageIds(connections, availableIds) {
    const routeIds = new Set(connections.flat());
    return [...routeIds]
        .filter((nodeId) => !availableIds.has(nodeId))
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

export const ROUTE_CONNECTIONS = RAW_CONNECTIONS;
export const ROUTE_GRAPH = buildBidirectionalGraph(RAW_CONNECTIONS);
export const ROUTE_AVAILABLE_IMAGE_IDS = [...AVAILABLE_IMAGE_IDS].sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true }),
);
export const ROUTE_MISSING_IMAGE_IDS = collectMissingImageIds(RAW_CONNECTIONS, AVAILABLE_IMAGE_IDS);

export const ROUTE_WARNINGS = [
    {
        kind: "missing_image",
        nodeId: "205",
        note: "En la carpeta aparece 205_1, pero no aparece 205.",
    },
    {
        kind: "missing_image",
        nodeId: "212",
        note: "La conexion usa 212, pero no se encontro la imagen 212 en Imagenes Finales.",
    },
    {
        kind: "missing_link",
        nodeId: "107",
        note: "Probablemente falta validar el enlace 107 -> 108 para cerrar ese tramo.",
    },
    {
        kind: "missing_link",
        nodeId: "118",
        note: "Probablemente falta validar el enlace 118 -> 119 para continuar el recorrido.",
    },
    {
        kind: "self_loop",
        nodeId: "205",
        note: "La regla 205 -> 205 fue conservada tal como se recibio y deberia revisarse.",
    },
];

// Ajuste manual de posicion de hotspots por nodo y destino.
// yaw mueve izquierda/derecha dentro del panorama.
// pitch mueve arriba/abajo. Valores negativos bajan hacia el suelo.
// Puedes ir agregando nodos asi:
// "001": {
//   "002": { yaw: 10, pitch: -24, label: "Avanzar" }
// }
export const ROUTE_HOTSPOT_LAYOUT = {
    "001": {
        "002": { yaw: 0, pitch: -24, label: "Siguiente" },
    },
    "002": {
        "001": { yaw: -28, pitch: -24, label: "Volver" },
        "003": { yaw: 18, pitch: -24, label: "Siguiente" },
    },
    "003": {
        "002": { yaw: -28, pitch: -24, label: "Volver" },
        "004": { yaw: 18, pitch: -24, label: "Siguiente" },
    },
    "004": {
        "003": { yaw: -28, pitch: -24, label: "Volver" },
        "005": { yaw: 18, pitch: -24, label: "Siguiente" },
    },
    "005": {
        "004": { yaw: -42, pitch: -24, label: "004" },
        "200": { yaw: 18, pitch: -24, label: "200" },
    },
    "200": {
        "005": { yaw: -18, pitch: -24, label: "Volver" },
        "110": { yaw: -42, pitch: -24, label: "110" },
        "201": { yaw: 12, pitch: -24, label: "201" },
        "301": { yaw: 42, pitch: -24, label: "301" },
    },
};

// Ajuste manual de la orientacion inicial por nodo.
// Cuando entres al panorama, cargara con este yaw/pitch.
export const ROUTE_VIEW_LAYOUT = {
    "001": { yaw: 0, pitch: 0 },
};

export function getRouteNeighbors(nodeId) {
    return ROUTE_GRAPH[nodeId] || [];
}

export function hasRouteImage(nodeId) {
    return AVAILABLE_IMAGE_IDS.has(nodeId);
}
