import { doc, collection, addDoc, setDoc, getDoc, Timestamp, getDocs, DocumentData } from "firebase/firestore";
import { db, storage, provider } from "./firebaseConfig";
import { FileItem } from "./utils";
import { getBytes, ref } from "firebase/storage";
import { generateKeyPair, keyToString, stringToRSA } from "./cryptoUtils";
import { getAuth, signInWithPopup } from "firebase/auth";

export async function signInWithGoogle(): Promise<string | undefined> {
	const auth = getAuth();
    try {
        const result = await signInWithPopup(auth, provider);
        if (result.user.email) {
            logIn(result.user.email);
        }
        return result.user.email ?? undefined;
    }
    catch(error) {
        console.error("Error logging in:", error);
    };
}

// Log in. If the email is new, add the new user to Firestore.
// Otherwise this function does nothing.
export async function logIn(email: string): Promise<void> {
    try {
        const user = await getDoc(doc(db, "users", email));
        if (!user.exists()) {
            // Generate a new key pair
            const keyPair = await generateKeyPair();
            // Store private key on user's local computer
            localStorage.setItem(`privateKey-${email}`, await keyToString(keyPair.privateKey));
            console.log("LOGIN privateKey", keyPair.privateKey);
            console.log("LOGIN privateKeyString", keyToString(keyPair.privateKey));
            // Store public key in Firestore
            await setDoc(doc(db, "users", email), {
                email: email,
                key: await keyToString(keyPair.publicKey)
            });
            console.log("User added with email:", email);
        } else {
            // PROBLEM: If the user already exists, we are not restoring the private key to local storage!
            console.log("User already exists:", email);
        }
    } catch (e) {
        console.error("Error logging in:", e);
    }
}

// Upload a new file to Firestore
export async function uploadFile(
    fileData: string, // Could be a base64 string or a Firebase Storage URL
    encryptedSymmetricKey: string
): Promise<void> {
    try {
        const docRef = await addDoc(collection(db, "files"), {
            file: fileData,
            key: encryptedSymmetricKey,
            timestamp: Timestamp.now()
        });
        console.log("File uploaded with generated transaction ID:", docRef.id);
    } catch (e) {
        console.error("Error uploading file:", e);
    }
}

export async function getFileData(file: FileItem): Promise<DocumentData | undefined> {
    try {
        const docRef = await getDocs(collection(db, "files"));
        const docData = docRef.docs.find(doc => doc.data().fileName === file.name)?.data();
        if (docData) {
            return docData;
        } else {
            console.log("No such document.");
            return undefined;
        }
    } catch (e) {
        console.error("Error getting file:", e);
        return undefined;
    }
}

export async function getEncryptedFile(filePath: string): Promise<Uint8Array<any>> {
    const fileRef = await getBytes(ref(storage, filePath));
    const encryptedFile = new Uint8Array(fileRef);
    return encryptedFile;
}

// Get recipient's public key from Firestore
export async function getPublicKey(email: string): Promise<CryptoKey | null> {
    try {
        const docRef = await getDoc(doc(db, "users", email));

        if (docRef.exists()) {
            const publicKey = stringToRSA(docRef.data().key);
            return publicKey;
        } else {
            console.log("No public key found for this email.");
            return null;
        }
    } catch (err) {
        console.error("Error fetching public key:", err);
        return null;
    }
}
