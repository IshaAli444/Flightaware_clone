# Flightaware_clone
# FlightAware Clone – Backend (Node.js + Express + MongoDB)

This project is a system for tracking flights, inspired by FlightAware.
It allows users to add, view, search, and update flight records stored in MongoDB.
Flight locations are stored using GeoJSON to support geospatial queries and route tracking.
There's also UI with map to visualize flight path of both LANDED and ENROUTE flights, there's live path changes as you sen POST manually or automatically through sample_ingest.

# Features

1. Add a new flight with live path/history
2. Get all flights from the database
3. Track a specific flight using flight number
4. Update flight details
5. GeoJSON support for coordinates
6. REST API built with Express + Mongoose

# Tech Stack

Component             	Technology
Backend	                Node.js, Express.js
Database	              MongoDB + Mongoose
Data Format	            JSON + GeoJSON (for coordinates)

# API Endpoints

Method	                Endpoint	                          Description
POST	                  /api/flights	                      Add a new flight
GET	                    /api/flights	                      Fetch all flights
GET	                    /api/flights/track/:flightNumber	  Track flight by number

# Future Improvements

1. Live real-time flight tracking (WebSockets)

2. Authentication system

3. Flight status prediction using ML
