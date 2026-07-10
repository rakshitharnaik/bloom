import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyCYMCAumAptPLbhnZxg-Z3GpJLHyv2N3dY",
  authDomain: "bloom-a9312.firebaseapp.com",
  projectId: "bloom-a9312",
  storageBucket: "bloom-a9312.firebasestorage.app",
  messagingSenderId: "3621291010",
  appId: "1:3621291010:web:8a7b3010472fec19ce931b",
  measurementId: "G-11MW0W7TSG"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export { app, auth, db };
