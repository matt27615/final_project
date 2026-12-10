// config.js
// Central place for the values you may want to edit.

// ---- Student / course information shown on the Home screen -------------
export const TEAM_MEMBERS = [
  { name: 'Matthew Schilling', role: 'Developer, designer, documentation', email: 'schillingma@uwplatt.edu' },
];

export const COURSE = {
  code: 'CS3720',
  name: 'Mobile Applications Development',
  professor: 'Dr. Abraham Aldaco',
  semester: 'Fall 2026',
  project: 'Final Project',
};

export const APP_INFO = {
  title: 'LineCompare',
  tagline: 'Compare sportsbook lines side by side',
};

// ---- Backend server ------------------------------------------------------
// URL of the FastAPI server (see ../backend/README.md).
//  * Deployed on Render:   https://YOUR-SERVICE-NAME.onrender.com
//  * Running on your PC:   http://YOUR-PC-LAN-IP:8000   (a phone cannot use "localhost";
//                          find the IP with `ipconfig`, e.g. http://192.168.1.25:8000)
// The free Render plan sleeps when idle, so the first request can take up to a minute.
export const API_URL = 'https://linecompare-api.onrender.com';

// ---- Saved snapshot -------------------------------------------------------
// The Lines screen can also show a snapshot of lines bundled with the app (assets/lines.json),
// or download it from a public URL (optional). Empty = use the bundled copy.
export const DATA_URL = '';
