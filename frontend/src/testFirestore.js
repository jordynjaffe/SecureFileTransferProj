import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs } from "firebase/firestore";

// ✅ Correct Firebase config for your new project
const firebaseConfig = {
  apiKey: "AIzaSyC-beFQyWGtIeRE-oWb-HeMCfw1H9IQcwk",
  authDomain: "file-transfer-v2.firebaseapp.com",
  projectId: "file-transfer-v2",
  storageBucket: "file-transfer-v2.appspot.com", // ✅ corrected
  messagingSenderId: "100919212761",
  appId: "1:100919212761:web:9906e761d57995761d5cc8"
};

// ✅ Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// ✅ Test connection and read documents
const testFirestoreConnection = async () => {
  try {
    console.log("🔥 Testing Firestore connection...");
    const querySnapshot = await getDocs(collection(db, "testcollection"));

    if (querySnapshot.empty) {
      console.log("❌ No documents found.");
    } else {
      console.log(`✅ Connected! Found ${querySnapshot.size} document(s).`);
      querySnapshot.forEach(doc => {
        console.log(`📄 Document ID: ${doc.id}`, doc.data());
      });
    }
  } catch (error) {
    console.error("❌ Firestore error:", error.message);
    console.error(error.stack);
  }
};

// ✅ Run the test
testFirestoreConnection();



