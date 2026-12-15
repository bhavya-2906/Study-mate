import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { initializeFirestore, doc, getDocFromServer } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

// Using initializeFirestore instead of getFirestore to configure settings
export const db = initializeFirestore(app, {
  experimentalForceLongPolling: true,
}, firebaseConfig.firestoreDatabaseId);

export const auth = getAuth();

async function testConnection() {
  try {
    // Try to reach the server directly
    await getDocFromServer(doc(db, 'test', 'connection'));
    console.log('Firestore connection established successfully.');
  } catch (error: any) {
    console.warn("Firestore connection test failed (expected if DB is fresh or offline):", error.message);
  }
}

if (typeof window !== 'undefined') {
  testConnection();
}
