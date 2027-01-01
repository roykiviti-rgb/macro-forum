// Firebase project settings, from:
// Firebase console → Project settings → General → Your apps → Web app → SDK setup and configuration → Config.
// These values are public by design; access is controlled by firestore.rules.

// On the live site, sign-in goes through the site's own address (vercel.json forwards /__/auth/ to Firebase).
// Browsers that block third-party storage otherwise lose the sign-in on the way back from Google.
// The address must be listed in the Google OAuth client as https://macro-forum.vercel.app/__/auth/handler
const LIVE_HOST = "macro-forum.vercel.app";

export const firebaseConfig = {
  apiKey: "AIzaSyAsH6OLIpLDF0DiXPSQDSXpxU11wF1IpTk",
  authDomain: globalThis.location?.hostname === LIVE_HOST ? LIVE_HOST : "macro-forum.firebaseapp.com",
  projectId: "macro-forum",
  storageBucket: "macro-forum.firebasestorage.app",
  messagingSenderId: "866489321086",
  appId: "1:866489321086:web:f7e52f3ff08fd7cb2f7a2f",
};
