import LeafletMapView from "../../../components/LeafletMapView";
import { statusTone } from "../../../theme/status";

/**
 * The small map on the "Live staff" card: one dot per person on a shift whose
 * phone has sent a position, coloured by live status (theme/status.js "live").
 * Reuses the app's one OpenStreetMap view. Loaded lazily, so Leaflet is only
 * downloaded when there is something to plot.
 */
function LiveStaffMapPreview({ people, height = 200 }) {
  const markers = people.map((person) => ({
    lat: person.coords.lat,
    lng: person.coords.lng,
    label: person.name,
    color: statusTone("live", person.status).solid,
    shape: "current",
  }));

  return <LeafletMapView markers={markers} height={height} scrollWheelZoom={false} />;
}

export default LiveStaffMapPreview;
