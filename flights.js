import express from "express";
import Flight from "../models/flight.js";

const router = express.Router();

//  1. POST — Add or update flight data
router.post("/ingest", async (req, res) => {
  try {
    const { flightNumber, airline, origin, destination, location } = req.body;
    let flight = await Flight.findOne({ flightNumber });

    if (!flight) {
      flight = new Flight({
        flightNumber,
        airline,
        origin,
        destination,
        locations: [location],
      });
    } else {
      flight.locations.push(location);
    }

    await flight.save();
    res.json({ message: "Flight data updated", flight });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to ingest data" });
  }
});

//  2. GET — Track specific flight
router.get("/track/:flightNumber", async (req, res) => {
  try {
    const flight = await Flight.findOne({ flightNumber });
    if (!flight) return res.status(404).json({ error: "Flight not found" });

    res.json({
      flightNumber: flight.flightNumber,
      airline: flight.airline,
      status: flight.status,
      currentLocation: flight.locations[flight.locations.length - 1],
      path: flight.locations
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to track flight" });
  }
});

export default router;
