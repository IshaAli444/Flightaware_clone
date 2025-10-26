import React, { useEffect, useState } from "react";
import { MapContainer, TileLayer, Polyline, Marker, Popup, useMap, ZoomControl } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Auto-pan map to plane
function MapAutoPan({ position }) {
  const map = useMap();
  useEffect(() => {
    if (position) map.flyTo(position, map.getZoom(), { animate: true, duration: 1.5 });
  }, [position]);
  return null;
}

export default function App() {
  const defaultPos = [24.8615, 67.0099]; // Karachi default
  const [flightId, setFlightId] = useState(""); // user input
  const [flight, setFlight] = useState(null);
  const [path, setPath] = useState([]);
  const [planePos, setPlanePos] = useState(defaultPos);

  const fetchFlight = async (id) => {
    if (!id) return;
    try {
      // Try live tracks first
      let res = await fetch(`http://localhost:5004/api/tracks/${id}`);
      let data = null;
      if (res.ok) {
        data = await res.json();
      } else {
        // If live tracks not found, fetch archived flight log
        res = await fetch(`http://localhost:5004/api/flightlogs/${id}`);
        if (!res.ok) throw new Error("Flight not found");
        data = await res.json();
      }

      // Determine features array
      const features = data.track?.features
        ? data.track.features
        : data.track?.map(pt => ({
            type: "Feature",
            properties: {
              timestamp: pt.timestamp,
              altitude: pt.altitude,
              groundSpeed: pt.groundSpeed,
              heading: pt.heading
            },
            geometry: { type: "Point", coordinates: pt.position.coordinates }
          })) || [];

      if (features.length > 0) {
        const last = features[features.length - 1];
        const [lng, lat] = last.geometry.coordinates;

        setFlight({
          flight: data.flightId,
          from: data.origin || data.flightMeta?.origin || "Unknown",
          to: data.destination || data.flightMeta?.destination || "Unknown",
          lat,
          lng,
          altitude: last.properties.altitude || 0,
          speed: last.properties.groundSpeed || 0,
          heading: last.properties.heading || 0,
        });

        setPlanePos([lat, lng]);
        setPath(features.map(f => [f.geometry.coordinates[1], f.geometry.coordinates[0]]));
      } else {
        setFlight(null);
        setPath([]);
      }
    } catch (err) {
      console.error(err);
      setFlight(null);
      setPath([]);
    }
  };

  // Auto-refresh every 2s
  useEffect(() => {
    if (!flightId) return;
    fetchFlight(flightId);
    const interval = setInterval(() => fetchFlight(flightId), 2000);
    return () => clearInterval(interval);
  }, [flightId]);

  const planeIcon = new L.DivIcon({
    html: `<div style="transform: rotate(${flight?.heading || 0}deg); font-size: 30px;">✈️</div>`,
    className: "plane-icon",
    iconSize: [35, 35],
    iconAnchor: [17, 17],
  });

  return (
    <div style={{ height: "100vh", width: "100%", position: "relative" }}>
      {/* Flight ID input */}
      <div style={{ position: "absolute", top: "20px", left: "20px", zIndex: 1000, display: "flex", gap: "10px" }}>
        <input
          type="text"
          placeholder="Enter Flight ID"
          value={flightId}
          onChange={e => setFlightId(e.target.value.toUpperCase())}
          style={{ padding: "8px", borderRadius: "8px", border: "1px solid #ccc" }}
        />
        <button
          onClick={() => fetchFlight(flightId)}
          style={{ padding: "8px 12px", borderRadius: "8px", cursor: "pointer" }}
        >
          Track
        </button>
      </div>

      {/* Flight Info Card */}
      {flight && (
        <div
          style={{
            position: "absolute",
            top: "20px",
            right: "20px",
            backgroundColor: "rgba(26,26,26,0.85)",
            color: "#eaeaea",
            padding: "20px",
            borderRadius: "12px",
            fontFamily: "Poppins, sans-serif",
            boxShadow: "0 0 15px rgba(0,0,0,0.6)",
            minWidth: "220px",
            zIndex: 1000,
          }}
        >
          <h3 style={{ marginBottom: "10px", color: "#FF4C4C", textAlign: "center" }}>Flight Info</h3>
          <p><strong>Flight:</strong> {flight.flight}</p>
          <p><strong>Route:</strong> {flight.from} → {flight.to}</p>
          <p><strong>Latitude:</strong> {flight.lat.toFixed(3)}</p>
          <p><strong>Longitude:</strong> {flight.lng.toFixed(3)}</p>
          <p><strong>Altitude:</strong> {flight.altitude.toLocaleString()} ft</p>
          <p><strong>Speed:</strong> {flight.speed} km/h</p>
          <p style={{ color: flight.heading === 0 ? "#FF4444" : "#00FF88" }}>
            <strong>Status:</strong> {flight.heading === 0 ? "🛬 Landed" : "🟢 Tracking Active"}
          </p>
        </div>
      )}

      {/* Map */}
      <MapContainer center={planePos} zoom={6} style={{ height: "100%", width: "100%" }} zoomControl={false}>
        <TileLayer
          url="https://tiles.stadiamaps.com/tiles/alidade_smooth_dark/{z}/{x}/{y}{r}.png"
          attribution='&copy; <a href="https://stadiamaps.com/">Stadia Maps</a>'
        />
        {path.length > 0 && (
          <Polyline positions={path} color="#930d0dff" dashArray="10,10" weight={2} />
        )}
        {planePos && flight && (
          <Marker position={planePos} icon={planeIcon}>
            <Popup>
              <strong>{flight.flight}</strong>
              <br />
              {flight.from} → {flight.to}
              <br />
              Altitude: {flight.altitude.toLocaleString()} ft
              <br />
              Speed: {flight.speed} km/h
            </Popup>
          </Marker>
        )}
        {planePos && <MapAutoPan position={planePos} />}
        {/* Bottom-left zoom control */}
        <ZoomControl position="bottomleft" />
      </MapContainer>
    </div>
  );
}
