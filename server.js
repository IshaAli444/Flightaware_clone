// server.js

require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const swaggerJsDoc = require("swagger-jsdoc");
const swaggerUi = require("swagger-ui-express");

const app = express();
app.use(express.json());

// ⚡ CORS must be before routes
app.use(cors({
  origin: 'http://localhost:3000', // React frontend
  credentials: true,
}));

// Swagger setup
const swaggerOptions = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "FlightAware Clone API",
      version: "1.0.0",
      description: "Backend APIs for flight tracking (GET, POST, tracks, logs)",
    },
    servers: [{ url: "http://localhost:5004" }],
  },
  apis: ["./server.js"],
};
const swaggerDocs = swaggerJsDoc(swaggerOptions);
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerDocs));

// MongoDB connection
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/flightaware';
mongoose.connect(MONGO_URI)
  .then(() => console.log('MongoDB connected'))
  .catch(err => { console.error('Mongo connect error', err); process.exit(1); });

// Schemas
const FlightSchema = new mongoose.Schema({
  flightId: { type: String, required: true, unique: true },
  callsign: String,
  aircraftId: String,
  origin: String,
  destination: String,
  status: { type: String, default: 'SCHEDULED' }
}, { timestamps: true });
const Flight = mongoose.model('Flight', FlightSchema);

const TrackSchema = new mongoose.Schema({
  flightId: { type: String, index: true },
  timestamp: { type: Date, index: true },
  position: { type: { type: String, enum: ['Point'], default: 'Point' }, coordinates: [Number] },
  altitude: Number,
  groundSpeed: Number,
  heading: Number,
  verticalRate: { type: Number, default: 0 },
  receiverId: { type: String, default: 'SIM' },
  raw: mongoose.Schema.Types.Mixed
});
TrackSchema.index({ flightId: 1, timestamp: 1 });
TrackSchema.index({ position: '2dsphere' });
const Track = mongoose.model('Tracks', TrackSchema);

const FlightLogSchema = new mongoose.Schema({
  flightId: String,
  flightMeta: mongoose.Schema.Types.Mixed,
  track: [mongoose.Schema.Types.Mixed],
  archivedAt: Date
});
const FlightLog = mongoose.model('FlightLog', FlightLogSchema);

// Helpers
function isValidLatLon(lat, lon) {
  return typeof lat === 'number' && typeof lon === 'number' && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180;
}

// POST /api/tracks
app.post('/api/tracks', async (req, res) => {
  try {
    const body = req.body;
    if (!body.flightId || !body.timestamp || !isValidLatLon(body.latitude, body.longitude)) {
      return res.status(400).json({ error: 'flightId, timestamp, latitude, longitude required and must be valid' });
    }

    // Upsert flight
    await Flight.updateOne(
      { flightId: body.flightId },
      { $setOnInsert: { flightId: body.flightId, callsign: body.callsign || body.flightId } },
      { upsert: true }
    );

    // Insert track point
    const trackDoc = new Track({
      flightId: body.flightId,
      timestamp: new Date(body.timestamp),
      position: { type: 'Point', coordinates: [body.longitude, body.latitude] },
      altitude: body.altitude,
      groundSpeed: body.groundSpeed,
      heading: body.heading,
      verticalRate: body.verticalRate || 0,
      receiverId: body.receiverId || 'SIM',
      raw: body.raw
    });
    await trackDoc.save();

    // Archive if landed
    if (body.status === 'LANDED') {
      const flight = await Flight.findOneAndUpdate({ flightId: body.flightId }, { status: 'LANDED' }, { new: true });
      const allTracks = await Track.find({ flightId: body.flightId }).sort({ timestamp: 1 }).lean();
      await FlightLog.create({ flightId: body.flightId, flightMeta: flight, track: allTracks, archivedAt: new Date() });
      await Track.deleteMany({ flightId: body.flightId });
      return res.status(201).json({ ok: true, archived: true });
    }

    return res.status(201).json({ ok: true });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'server error' });
  }
});

// ✅ UPDATED ROUTE: GET /api/tracks/:flightId
app.get('/api/tracks/:flightId', async (req, res) => {
  try {
    const flightId = req.params.flightId;

    // Get flight info
    const flight = await Flight.findOne({ flightId }).lean();
    if (!flight) return res.status(404).json({ error: 'Flight not found' });

    // Get live track points
    let trackData = await Track.find({ flightId }).sort({ timestamp: 1 }).lean();

    // If no live tracks, fallback to archived logs
    if (trackData.length === 0) {
      const log = await FlightLog.findOne({ flightId }).lean();
      if (!log) return res.status(404).json({ error: 'Flight not found' });

      const features = log.track.map(pt => ({
        type: 'Feature',
        properties: { timestamp: pt.timestamp, altitude: pt.altitude, groundSpeed: pt.groundSpeed, heading: pt.heading },
        geometry: { type: 'Point', coordinates: pt.position.coordinates }
      }));

      return res.json({
        flightId,
        origin: log.flightMeta.origin || flight.origin,
        destination: log.flightMeta.destination || flight.destination,
        track: { type: 'FeatureCollection', features }
      });
    }

    // Convert live tracks to GeoJSON features
    const features = trackData.map(d => ({
      type: 'Feature',
      properties: { timestamp: d.timestamp, altitude: d.altitude, groundSpeed: d.groundSpeed, heading: d.heading },
      geometry: { type: 'Point', coordinates: d.position.coordinates }
    }));

    return res.json({
      flightId,
      origin: flight.origin,
      destination: flight.destination,
      track: { type: 'FeatureCollection', features }
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'server error' });
  }
});

// ✅ GET all active flights
app.get('/api/flights/active', async (req, res) => {
  try {
    const activeFlights = await Flight.find({ status: 'SCHEDULED' }).lean();
    res.json(activeFlights);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'server error' });
  }
});


const PORT = process.env.PORT || 5004;
app.listen(PORT, () => console.log('Server listening on', PORT));
