import React, { useEffect, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

const planeIcon = L.icon({
  iconUrl: 'https://cdn-icons-png.flaticon.com/512/744/744927.png',
  iconSize: [32, 32],
  iconAnchor: [16, 16]
});

export default function MapComponent({ flightaware }) {
  const mapRef = useRef(null);
  const [map, setMap] = useState(null);
  const [markers, setMarkers] = useState([]);
  const [polyline, setPolyline] = useState(null);

  useEffect(() => {
    if (!mapRef.current) return;

    const initMap = L.map(mapRef.current).setView([24.8615, 67.0099], 5);

    L.tileLayer(
      'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
      {
        attribution: '&copy; OpenStreetMap &copy; CARTO',
        subdomains: 'abcd',
        maxZoom: 19
      }
    ).addTo(initMap);

    setMap(initMap);
  }, []);

  const fetchFlight = async () => {
    if (!map) return;

    try {
      const res = await fetch(`http://localhost:5004/api/track/${flightaware}`);
      const data = await res.json();

      const coords = data.track.features.map(f => [
        f.geometry.coordinates[1],
        f.geometry.coordinates[0]
      ]);

      // Remove old markers
      markers.forEach(m => map.removeLayer(m));
      setMarkers([]);

      // Add new markers
      const newMarkers = data.track.features.map(f => {
        const [lat, lon] = [f.geometry.coordinates[1], f.geometry.coordinates[0]];
        return L.marker([lat, lon], { icon: planeIcon })
          .addTo(map)
          .bindPopup(
            `✈️ Time: ${f.properties.timestamp}<br>` +
            `Alt: ${f.properties.altitude} ft<br>` +
            `Speed: ${f.properties.groundSpeed} kts`
          );
      });

      setMarkers(newMarkers);

      // Remove old polyline
      if (polyline) map.removeLayer(polyline);

      // Draw new polyline
      const newPolyline = L.polyline(coords, { color: 'red', dashArray: '5,5' }).addTo(map);
      setPolyline(newPolyline);

      if (coords.length) map.fitBounds(newPolyline.getBounds());
    } catch (err) {
      console.error('Error fetching flight:', err);
    }
  };

  useEffect(() => {
    fetchFlight();
    const interval = setInterval(fetchFlight, 5000);
    return () => clearInterval(interval);
  }, [map, flightaware]);

  return <div ref={mapRef} style={{ height: '100vh', width: '100%' }} />;
}
