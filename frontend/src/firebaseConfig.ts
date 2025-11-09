// Import the functions you need from the SDKs you need
import { getStorage } from "firebase/storage";
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { GoogleAuthProvider } from "firebase/auth";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyC-beFQyWGtIeRE-oWb-HeMCfw1H9IQcwk",
  authDomain: "file-transfer-v2.firebaseapp.com",
  projectId: "file-transfer-v2",
  storageBucket: "file-transfer-v2.firebasestorage.app",
  messagingSenderId: "100919212761",
  appId: "1:100919212761:web:9906e761d57995761d5cc8"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Cloud Firestore and get a reference to the service
export const db = getFirestore(app);
export const storage = getStorage(app); 
export const provider = new GoogleAuthProvider();
