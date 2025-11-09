// Generate symmetric key for file
export async function generateSymmetricKey(): Promise<CryptoKey> {
    try {
        return await crypto.subtle.generateKey(
            {
                name: "AES-GCM",
                length: 256,
            },
            true,
            ["encrypt", "decrypt"]
        );
    } catch (error) {
        console.error("Error generating symmetric key:", error);
        throw error;
    }
}

// Generate key pair for user
export async function generateKeyPair(): Promise<CryptoKeyPair> {
    try {
        return await window.crypto.subtle.generateKey(
            {
                name: "RSA-OAEP",
                modulusLength: 4096,
                publicExponent: new Uint8Array([1, 0, 1]),
                hash: "SHA-256",
            },
            true,
            ["encrypt", "decrypt"]
        );
    } catch (error) {
        console.error("Error generating key pair:", error);
        throw error;
    }
}

// Encrypt file with the symmetric key
export async function encryptFileWithSymmetricKey(file: File, key: CryptoKey) {
    try {
        const iv = crypto.getRandomValues(new Uint8Array(12)); // recommended IV length for AES-GCM

        const fileBuffer = await file.arrayBuffer();
        const encryptedData = await crypto.subtle.encrypt(
            {
                name: "AES-GCM",
                iv,
            },
            key,
            fileBuffer
        );

        return {
            encryptedData: new Uint8Array(encryptedData),
            iv: Array.from(iv), // so we can store it in Firestore or alongside the file
        };
    } catch (error) {
        console.error("Error encrypting file:", error);
        throw error;
    }
}

// Encrypt symmetric key with recipient's public key
export async function encryptSymmetricKey(symKey: CryptoKey, publicKey: CryptoKey): Promise<Uint8Array> {
    try {
        const rawKey = await crypto.subtle.exportKey("raw", symKey);
        const encryptedKey = await crypto.subtle.encrypt(
            { name: "RSA-OAEP" },
            publicKey,
            rawKey
        );
        return new Uint8Array(encryptedKey);
    } catch (error) {
        console.error("Error encrypting symmetric key:", error);
        throw error;
    }
}

// Decrypt symmetric key with user's private key
export async function decryptSymmetricKey(
    encryptedSymKey: Uint8Array,
    privateKey: CryptoKey
): Promise<CryptoKey> {
    try {
        console.log(privateKey);
        console.log(encryptedSymKey);
        const decryptedKeyRaw = await crypto.subtle.decrypt(
            { name: "RSA-OAEP" },
            privateKey,
            encryptedSymKey
        );
        console.log("arrived here");

        return await crypto.subtle.importKey(
            "raw",
            decryptedKeyRaw,
            "AES-GCM",
            true,
            ["decrypt"]
        );
    } catch (error) {
        console.error("Error decrypting symmetric key:", error);
        throw error;
    }
}

// Decrypt file with the symmetric key
export async function decryptFile(
    encryptedData: Uint8Array,
    symKey: CryptoKey,
    iv: number[]
): Promise<Blob> {
    try {
        const decrypted = await crypto.subtle.decrypt(
            { name: "AES-GCM", iv: new Uint8Array(iv) },
            symKey,
            encryptedData
        );
        return new Blob([decrypted]);
    } catch (error) {
        console.error("Error decrypting file:", error);
        throw error;
    }
}

// Convert CryptoKey to string
export async function keyToString(key: CryptoKey): Promise<string> {
    try {
        const exportedKey = await crypto.subtle.exportKey("jwk", key);
        const keyString = JSON.stringify(exportedKey);
        return keyString;
    } catch (error) {
        console.error("Error converting key to string:", error);
        throw error;
    }
}

// Convert symmetric string key to CryptoKey
export async function stringToAES(keyString: string): Promise<CryptoKey> {
    try {
        const keyObj = JSON.parse(keyString);
        return await crypto.subtle.importKey(
            "jwk",
            keyObj,
            {
                name: "AES-GCM",
            },
            true,
            ["encrypt", "decrypt"]
        );
    } catch (error) {
        console.error("Error converting string to AES key:", error);
        throw error;
    }
}

// Convert asymmetric string key to CryptoKey
export async function stringToRSA(keyString: string): Promise<CryptoKey> {
    try {
        const keyObj = JSON.parse(keyString);
        const isPrivate = keyObj.d !== undefined;
        return await crypto.subtle.importKey(
            "jwk",
            keyObj,
            {
                name: "RSA-OAEP",
                hash: "SHA-256",
            },
            true,
            isPrivate ? ["decrypt"] : ["encrypt"]
        );
    } catch (error) {   
        console.error("Error converting string to RSA key:", error);
        throw error;
    }
}