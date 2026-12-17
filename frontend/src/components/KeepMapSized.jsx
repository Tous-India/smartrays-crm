import { useEffect } from "react";
import { useMap } from "react-leaflet";

/**
 * Keeps Leaflet's cached container size in step with the real element.
 *
 * Leaflet measures its container ONCE at init and never re-measures on its
 * own. Inside an AntD `Modal` the map is created while the dialog is still
 * animating open, so that measurement can land on a box far smaller than the
 * final one — and the map then builds a tile grid for the wrong size. The
 * visible symptom is a single tile in the corner and grey everywhere else,
 * with the markers and polyline still drawing correctly because those are
 * positioned from coordinates rather than from the tile grid.
 *
 * `invalidateSize()` on mount handles the modal-animation case; the
 * `ResizeObserver` handles every later one — a tab becoming visible, the
 * window resizing, the modal being reflowed — without needing each caller to
 * know it must ask.
 */
function KeepMapSized() {
  const map = useMap();

  useEffect(() => {
    const container = map.getContainer();

    map.invalidateSize();

    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(container);

    return () => observer.disconnect();
  }, [map]);

  return null;
}

export default KeepMapSized;
