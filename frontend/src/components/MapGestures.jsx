import { useEffect, useState } from "react";
import { useMap } from "react-leaflet";

const HINT_MS = 1500;
const TAP_PX = 10; // less than this is a tap, not a move
const NOT_THE_MAP = ".leaflet-marker-draggable, .leaflet-popup, .leaflet-control";

/**
 * Keeps a map from trapping the page (2026-12-15). Put it inside every
 * MapContainer, which must start with `scrollWheelZoom={false}`:
 *
 * - mouse wheel: the page scrolls; Ctrl (or ⌘) + wheel zooms the map. A
 *   trackpad pinch arrives as Ctrl + wheel, so it zooms too.
 * - fingers: one scrolls the page, two move and zoom the map. Dragging a pin
 *   and tapping the map still take one finger.
 *
 * Whoever tries the old way sees a short hint over the map.
 */
function MapGestures() {
  const map = useMap();
  const [hint, setHint] = useState(null);

  useEffect(() => {
    const container = map.getContainer();
    let timer;
    let start = null;

    const show = (text) => {
      clearTimeout(timer);
      setHint(text);
      if (text) timer = setTimeout(() => setHint(null), HINT_MS);
    };
    const isMap = (event) => !event.target.closest?.(NOT_THE_MAP);

    // Capture phase: Leaflet's own zoom handler is switched on or off before
    // this same wheel event reaches it.
    const onWheel = (event) => {
      if (event.ctrlKey || event.metaKey) {
        map.scrollWheelZoom.enable();
        show(null);
      } else {
        map.scrollWheelZoom.disable();
        if (isMap(event)) show("Use Ctrl + scroll to zoom");
      }
    };

    // A laptop can have both: fingers must not drag the map, the mouse may.
    const onPointerDown = (event) => {
      if (event.pointerType === "touch") map.dragging.disable();
      else map.dragging.enable();
    };
    const onTouchStart = (event) => {
      start = event.touches.length === 1 && isMap(event) ? event.touches[0] : null;
      if (event.touches.length > 1) show(null);
    };
    const onTouchMove = (event) => {
      if (!start || event.touches.length !== 1) return;
      const { clientX, clientY } = event.touches[0];
      if (Math.hypot(clientX - start.clientX, clientY - start.clientY) > TAP_PX) show("Use two fingers to move the map");
    };

    const listeners = [["wheel", onWheel], ["pointerdown", onPointerDown], ["touchstart", onTouchStart], ["touchmove", onTouchMove]];
    const options = { capture: true, passive: true };
    listeners.forEach(([name, listener]) => container.addEventListener(name, listener, options));

    // From the start, or the browser would give the first one-finger move to the map.
    if (navigator.maxTouchPoints > 0) map.dragging?.disable();

    return () => {
      clearTimeout(timer);
      listeners.forEach(([name, listener]) => container.removeEventListener(name, listener, options));
    };
  }, [map]);

  if (!hint) return null;
  return (
    <div role="status" className="pointer-events-none absolute inset-0 z-[1000] flex items-center justify-center bg-ink-900/45 px-4 text-center text-base font-semibold text-white">
      {hint}
    </div>
  );
}

export default MapGestures;
