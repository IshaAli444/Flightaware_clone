import mongoose from "mongoose";

const locationSchema = new mongoose.Schema({
  latitude: Number,
  longitude: Number,
  altitude: Number,
  timestamp: Date
});

const flightSchema = new mongoose.Schema({
  flightNumber: String,
  airline: String,
  origin: String,
  destination: String,
  status: { type: String, default: "in-air" },
  locations: [locationSchema]
});

export default mongoose.model("Flight", flightSchema);
