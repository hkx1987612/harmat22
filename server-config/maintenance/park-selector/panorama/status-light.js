// Joined to the selector's lighting at build time, not the park tour.
// The same 1-based addresses drive ray picking and the fragment shader.
// Zero and the shared core (254) never represent homes.
const closedHomes = {value:new Float32Array(32)};
const showClosed = {value:0};
function refreshClosed(atlas, building) {
    const mask = closedHomes.value;
    mask.fill(0);
    showClosed.value = 0;
    if (!atlas) return;
    for (const unit of window.tour.units) {
        if (unit.b !== building || !isClosed(unit)) continue;
        const id = atlas.index(unit);
        if (id > 0 && id < mask.length) {
            mask[id] = 1;
            showClosed.value = 1;
        }
    }
}
