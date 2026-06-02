export function createPanoramaViewer(container, imageUrl) {
    const viewer = new Marzipano.Viewer(container, {
        controls: { mouseViewMode: "drag", touchViewMode: "drag" },
    });

    const source = Marzipano.ImageUrlSource.fromString(imageUrl);
    const geometry = new Marzipano.EquirectGeometry([{ width: 4000 }]);
    const limiter = Marzipano.RectilinearView.limit.traditional(1024, 100);
    const view = new Marzipano.RectilinearView(null, limiter);
    const scene = viewer.createScene({ source, geometry, view });

    scene.switchTo();
    return viewer;
}

export function destroyPanoramaViewer(viewer) {
    if (viewer && typeof viewer.destroy === "function") {
        viewer.destroy();
    }
}
