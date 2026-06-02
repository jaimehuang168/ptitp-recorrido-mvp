import * as THREE from "https://unpkg.com/three@0.128.0/build/three.module.js";
import { OrbitControls } from "https://unpkg.com/three@0.128.0/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "https://unpkg.com/three@0.128.0/examples/jsm/loaders/GLTFLoader.js";
import { CSS2DObject, CSS2DRenderer } from "https://unpkg.com/three@0.128.0/examples/jsm/renderers/CSS2DRenderer.js";

function makeLabel(text) {
    const div = document.createElement("div");
    div.className = "label-3d";
    div.textContent = text;
    return new CSS2DObject(div);
}

function addLights(scene) {
    const hemi = new THREE.HemisphereLight(0xdce7ff, 0x0f1422, 1.2);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff0d8, 1.25);
    sun.position.set(6, 10, 7);
    sun.castShadow = true;
    scene.add(sun);

    const fill = new THREE.PointLight(0x4d7ad3, 0.38);
    fill.position.set(-3, 3, 4);
    scene.add(fill);
}

function addStage(scene) {
    const grid = new THREE.GridHelper(14, 20, 0x88aaff, 0x335588);
    grid.position.y = -0.5;
    scene.add(grid);

    const plane = new THREE.Mesh(
        new THREE.PlaneGeometry(18, 18),
        new THREE.MeshStandardMaterial({ color: 0x1d4432, roughness: 0.92, metalness: 0.05 })
    );
    plane.rotation.x = -Math.PI / 2;
    plane.position.y = -0.52;
    plane.receiveShadow = true;
    scene.add(plane);
}

function addReferenceTrees(scene) {
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7b5b3f, roughness: 0.95 });
    const foliageMat = new THREE.MeshStandardMaterial({ color: 0x5c9e5e, roughness: 0.85 });

    [-2.8, 2.8].forEach((x) => {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.55, 10), trunkMat);
        trunk.position.set(x, -0.22, 2.2);
        scene.add(trunk);

        const foliage = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.52, 8), foliageMat);
        foliage.position.set(x, 0.28, 2.2);
        scene.add(foliage);
    });
}

function centerAndFrame(camera, controls, object) {
    const box = new THREE.Box3().setFromObject(object);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());

    object.position.sub(center);
    object.position.y += size.y * 0.5;

    const maxDim = Math.max(size.x, size.y, size.z, 1);
    camera.position.set(maxDim * 1.7, maxDim * 1.2, maxDim * 1.9);
    controls.target.set(0, size.y * 0.45, 0);
    controls.update();
}

function buildFallbackModel(poi, scene) {
    const group = new THREE.Group();

    if (poi.modelKey === "agua") {
        const base = new THREE.Mesh(
            new THREE.CylinderGeometry(1.55, 1.8, 1.2, 32),
            new THREE.MeshStandardMaterial({ color: 0x3a86ff, metalness: 0.35, roughness: 0.45 })
        );
        base.position.y = 0.15;
        group.add(base);

        const water = new THREE.Mesh(
            new THREE.CylinderGeometry(1.35, 1.35, 0.32, 32),
            new THREE.MeshStandardMaterial({ color: 0x1e90ff, emissive: 0x00334d, roughness: 0.3 })
        );
        water.position.y = 0.9;
        group.add(water);
    } else if (poi.modelKey === "dormitorio") {
        const body = new THREE.Mesh(
            new THREE.BoxGeometry(2.5, 1.6, 2.2),
            new THREE.MeshStandardMaterial({ color: 0xd8c09b, roughness: 0.9 })
        );
        body.position.y = 0.8;
        group.add(body);

        const roof = new THREE.Mesh(
            new THREE.ConeGeometry(1.75, 1.0, 4),
            new THREE.MeshStandardMaterial({ color: 0xb56a2e, roughness: 0.88 })
        );
        roof.rotation.y = Math.PI * 0.25;
        roof.position.y = 1.95;
        group.add(roof);
    } else if (poi.modelKey === "bus") {
        const warehouse = new THREE.Mesh(
            new THREE.BoxGeometry(3.6, 1.7, 2.2),
            new THREE.MeshStandardMaterial({ color: 0x4a7b91, roughness: 0.78 })
        );
        warehouse.position.y = 0.85;
        group.add(warehouse);

        const portal = new THREE.Mesh(
            new THREE.BoxGeometry(1.1, 1.2, 0.12),
            new THREE.MeshStandardMaterial({ color: 0x9db4c4, metalness: 0.2, roughness: 0.4 })
        );
        portal.position.set(0, 0.4, 1.11);
        group.add(portal);
    } else {
        const generic = new THREE.Mesh(
            new THREE.BoxGeometry(2.2, 2.2, 2.2),
            new THREE.MeshStandardMaterial({ color: 0x3a6ea5, roughness: 0.82 })
        );
        generic.position.y = 1;
        group.add(generic);
    }

    const label = makeLabel(poi.name);
    label.position.set(0, 2.35, 0);
    group.add(label);

    scene.add(group);
    return group;
}

function disposeScene(scene) {
    scene.traverse((object) => {
        if (object.geometry) {
            object.geometry.dispose();
        }

        if (Array.isArray(object.material)) {
            object.material.forEach((material) => material.dispose());
        } else if (object.material) {
            object.material.dispose();
        }
    });
}

export function createModelViewer(container, poi) {
    const width = container.clientWidth;
    const height = container.clientHeight;
    const loader = new GLTFLoader();
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x071a3b);
    scene.fog = new THREE.FogExp2(0x071a3b, 0.012);

    const camera = new THREE.PerspectiveCamera(45, width / Math.max(height, 1), 0.1, 1000);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    container.appendChild(renderer.domElement);

    const cssRenderer = new CSS2DRenderer();
    cssRenderer.setSize(width, height);
    cssRenderer.domElement.style.position = "absolute";
    cssRenderer.domElement.style.top = "0";
    cssRenderer.domElement.style.left = "0";
    cssRenderer.domElement.style.pointerEvents = "none";
    container.appendChild(cssRenderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.enableZoom = true;
    controls.target.set(0, 1.2, 0);

    addLights(scene);
    addStage(scene);
    addReferenceTrees(scene);

    let active = true;
    let framedObject = null;

    const fallback = () => {
        if (!framedObject) {
            framedObject = buildFallbackModel(poi, scene);
            centerAndFrame(camera, controls, framedObject);
        }
    };

    if (poi.modelPath) {
        loader.load(
            poi.modelPath,
            (gltf) => {
                if (!active) {
                    return;
                }

                const root = gltf.scene || gltf.scenes?.[0];
                if (!root) {
                    fallback();
                    return;
                }

                root.scale.setScalar(poi.modelScale || 1);
                scene.add(root);

                const label = makeLabel(poi.name);
                label.position.set(0, 2.4, 0);
                root.add(label);

                framedObject = root;
                centerAndFrame(camera, controls, root);
            },
            undefined,
            () => {
                fallback();
            }
        );
    } else {
        fallback();
    }

    function animate() {
        if (!active) {
            return;
        }

        requestAnimationFrame(animate);
        controls.update();
        renderer.render(scene, camera);
        cssRenderer.render(scene, camera);
    }

    animate();

    return {
        resize() {
            const nextWidth = container.clientWidth;
            const nextHeight = container.clientHeight;
            renderer.setSize(nextWidth, nextHeight);
            cssRenderer.setSize(nextWidth, nextHeight);
            camera.aspect = nextWidth / Math.max(nextHeight, 1);
            camera.updateProjectionMatrix();
        },
        destroy() {
            active = false;
            controls.dispose();
            disposeScene(scene);
            renderer.dispose();

            if (renderer.domElement.parentNode === container) {
                container.removeChild(renderer.domElement);
            }

            if (cssRenderer.domElement.parentNode === container) {
                container.removeChild(cssRenderer.domElement);
            }
        },
    };
}
