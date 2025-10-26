const axios = require('axios');
require('dotenv').config();

const flightId = 'PK123';
const baseUrl = process.env.BASE_URL || 'http://localhost:5004';

const path = [
  [24.8615, 67.0099, 0],
  [25.0, 67.2, 60],
  [25.5, 68.0, 120],
  [26.1, 69.0, 240],
  [31.5204, 74.3587, 360] // destination
];

(async () => {
  for (let i = 0; i < path.length; i++) {
    const [lat, lon, offset] = path[i];
    const timestamp = new Date(Date.now() + offset * 1000).toISOString();
    const body = {
      flightId,
      timestamp,
      latitude: lat,
      longitude: lon,
      altitude: 10000 + i * 2000,
      groundSpeed: 300 - i * 10,
      heading: 90 + i * 5,
      receiverId: 'SIM-01',
      status: i === path.length - 1 ? 'LANDED' : 'ENROUTE'
    };

    try {
      const res = await axios.post(`${baseUrl}/api/ingest`, body);
      console.log('sent point', i, 'resp', res.data);
    } catch (err) {
      console.error('Error sending point', i, err.message);
    }

    await new Promise(r => setTimeout(r, 500));
  }
})();
