import { useEffect } from "react";
import { Circle, CircleMarker, MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { MAP_TILES } from "../../../constants/mapTiles.constants";
import KeepMapSized from "../../../components/KeepMapSized";
import { buildPinIcon } from "../../../components/LeafletMapView";
import MapGestures from "../../../components/MapGestures";
import { VISIT_MAP_COLORS as COLORS } from "../constants/visit.constants";

/**
 * A site visit on the map (2026-10-22): the site and its geofence circle,
 * that day's actual route (location pings), and where Arrived, Done and each
 * photo happened. With `onPick`, a click or dragging the pin places the site
 * (assigning a visit), and `focus` ({ lat, lng, zoom }) moves the view to a
 * place that was searched for. Free OpenStreetMap tiles, the same provider as the Live Map (§11.11).
 */

function FitTo({ points }) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 1) map.setView(points[0], 16);
    else if (points.length > 1) map.fitBounds(points, { padding: [24, 24], maxZoom: 16 });
  }, [map, JSON.stringify(points)]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** Each new `focus` object moves the view once; picking by hand never does. */
function FocusOn({ focus }) {
  const map = useMap();
  useEffect(() => {
    if (focus) map.setView([focus.lat, focus.lng], focus.zoom);
  }, [map, focus]);
  return null;
}

function DraggablePin({ site, onPick }) {
  const eventHandlers = {
    dragend: (event) => {
      const { lat, lng } = event.target.getLatLng();
      onPick({ lat, lng });
    },
  };
  return <Marker position={[site.lat, site.lng]} icon={buildPinIcon("default")} draggable autoPan eventHandlers={eventHandlers} title="Drag to the exact spot" alt="Site pin" />;
}

function ClickToPick({ onPick }) {
  useMapEvents({ click: (event) => onPick({ lat: event.latlng.lat, lng: event.latlng.lng }) });
  return null;
}

function VisitMap({ site, radiusMeters = 200, route = [], arrival, completion, photos = [], onPick, focus, height = 320 }) {
  const routePoints = route.map((point) => [point.lat, point.lng]);
  const fitPoints = [...(site ? [[site.lat, site.lng]] : []), ...routePoints];
  const center = site ? [site.lat, site.lng] : [28.55, 77.2]; // Delhi NCR

  return (
    <div style={{ height }} className="overflow-hidden rounded-lg border border-gray-200" data-testid="visit-map">
      <MapContainer center={center} zoom={site ? 15 : 10} style={{ height: "100%", width: "100%" }} scrollWheelZoom={false}>
        <TileLayer attribution={MAP_TILES.attribution} url={MAP_TILES.url} maxZoom={MAP_TILES.maxZoom} />
        <KeepMapSized />
        <MapGestures />
        {onPick && <FocusOn focus={focus} />}
        {onPick && <ClickToPick onPick={onPick} />}
        {!onPick && <FitTo points={fitPoints} />}
        {routePoints.length > 1 && <Polyline positions={routePoints} pathOptions={{ color: COLORS.route, weight: 3, opacity: 0.8 }} />}
        {site && (
          <>
            <Circle center={[site.lat, site.lng]} radius={radiusMeters} pathOptions={{ color: COLORS.site, fillOpacity: 0.12 }} />
            {onPick ? (
              <DraggablePin site={site} onPick={onPick} />
            ) : (
              <CircleMarker center={[site.lat, site.lng]} radius={6} pathOptions={{ color: COLORS.site, fillColor: COLORS.site, fillOpacity: 1 }}>
                <Tooltip>Site</Tooltip>
              </CircleMarker>
            )}
          </>
        )}
        {arrival?.coords && (
          <CircleMarker center={[arrival.coords.lat, arrival.coords.lng]} radius={7} pathOptions={{ color: "#fff", weight: 2, fillColor: COLORS.arrived, fillOpacity: 1 }}>
            <Tooltip>Arrived</Tooltip>
          </CircleMarker>
        )}
        {completion?.coords && (
          <CircleMarker center={[completion.coords.lat, completion.coords.lng]} radius={7} pathOptions={{ color: "#fff", weight: 2, fillColor: COLORS.done, fillOpacity: 1 }}>
            <Tooltip>Done</Tooltip>
          </CircleMarker>
        )}
        {photos.filter((photo) => photo.coords).map((photo, index) => (
          <CircleMarker key={photo._id || index} center={[photo.coords.lat, photo.coords.lng]} radius={5} pathOptions={{ color: "#fff", weight: 1, fillColor: COLORS.photo, fillOpacity: 1 }}>
            <Tooltip>Photo {index + 1}</Tooltip>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  );
}

export default VisitMap;
