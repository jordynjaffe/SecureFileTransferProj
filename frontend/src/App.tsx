import { collection, doc, setDoc, query, where, onSnapshot } from "firebase/firestore";
import { ref, uploadBytes } from "firebase/storage";
import { db, storage } from "./firebaseConfig";
import React, { useState } from 'react';
import { signInWithGoogle, getFileData, getEncryptedFile, getPublicKey } from './firebaseUtils.ts';
import { encryptFileWithSymmetricKey, encryptSymmetricKey, decryptFile, decryptSymmetricKey, generateSymmetricKey, stringToRSA } from './cryptoUtils.ts';
import { FileItem } from './utils.ts';
import { FileUp } from 'lucide-react';
import { Info } from 'lucide-react';

export default function App() {
  const [recipientEmail, setRecipientEmail] = useState('');
  const [receivedFiles, setReceivedFiles] = useState<FileItem[]>([]);
  const [sentFiles, setSentFiles] = useState<FileItem[]>([]);
  const [email, setEmail] = useState('');
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadComplete, setUploadComplete] = useState(false);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const handleFileUpload = async (file: File) => {
    if (!recipientEmail) {
      alert("Please enter a recipient email before uploading a file.");
      return;
    }

    try {
      const symKey = await generateSymmetricKey();
      const { encryptedData, iv } = await encryptFileWithSymmetricKey(file, symKey);
      const publicKey = await getPublicKey(recipientEmail);
      if (!publicKey) {
        alert("Could not find recipient’s public key. Make sure they’ve logged in at least once.");
        return;
      }

      const encryptedSymKey = await encryptSymmetricKey(symKey, publicKey);
      const blob = new Blob([encryptedData]);
      const fileId = `${Date.now()}-${file.name}`;
      const fileRef = ref(storage, `files/${fileId}`);
      const timestamp = new Date().toLocaleString('en-US', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
      await uploadBytes(fileRef, blob);

      const fileDocRef = doc(collection(db, "files"));
      await setDoc(fileDocRef, {
        fileName: file.name,
        filePath: `files/${fileId}`,
        iv: iv,
        encryptedSymKey: Array.from(encryptedSymKey),
        sender: email,
        recipient: recipientEmail,
        timestamp: timestamp
      });

      // setSentFiles((prevFiles) => [...prevFiles, { name: file.name, sender: email, recipient: recipientEmail, timestamp: timestamp, url: "" }]); // Remove, this causes a duplicate entry
      setUploadComplete(true);
      setRecipientEmail("");
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setSelectedFile(null);
    } catch (err) {
      console.error("Upload failed:", err);
      alert("Upload failed. See console for details.");
    }
  };

  const downloadFile = async (file: FileItem) => {
    try {
      const docData = await getFileData(file);
      if (!docData) {
        console.log("File not found.");
        return;
      }
      const { iv, encryptedSymKey, filePath } = docData;
      const encryptedFile = await getEncryptedFile(filePath);
      const privateKeyString = localStorage.getItem(`privateKey-${email}`);
      if (!privateKeyString) {
        alert("Private key not found in browser.");
        return;
      }
      const privateKey = await stringToRSA(privateKeyString);
      const symKey = await decryptSymmetricKey(new Uint8Array(encryptedSymKey), privateKey);
      const decryptedFile = await decryptFile(encryptedFile, symKey, iv);
      const url = URL.createObjectURL(decryptedFile);
      const a = document.createElement("a");
      a.href = url;
      a.download = file.name;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Decryption or download failed:", err);
    }
  };

  const handleLogin = async () => {
    try {
      const result = await signInWithGoogle();
      if (result) {
        setIsLoggedIn(true);
        setEmail(result);
      }
    } catch (err) {
      console.error("Login failed:", err);
    }
  };

  React.useEffect(() => {
    if (!email) return;
    const q = query(collection(db, "files"), where("recipient", "==", email));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const newFiles: FileItem[] = [];
      snapshot.forEach((doc) => {
        const data = doc.data();
        console.log(data.fileName);
        if (data.fileName && data.filePath) {
          newFiles.push({ name: data.fileName, sender: data.sender, recipient: data.recipient, timestamp: data.timestamp, url: "" });
        }
      });
      setReceivedFiles(newFiles);
    });
    return () => unsubscribe();
  }, [email]);

  React.useEffect(() => {
    if (!email) return;
    const q = query(collection(db, "files"), where("sender", "==", email));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const newFiles: FileItem[] = [];
      snapshot.forEach((doc) => {
        const data = doc.data();
        console.log(data.fileName);
        if (data.fileName && data.filePath) {
          newFiles.push({ name: data.fileName, sender: data.sender, recipient: data.recipient, timestamp: data.timestamp, url: "" });
        }
      });
      setSentFiles(newFiles);
    });
    return () => unsubscribe();
  }, [email]);

  /* Login page */
  if (!isLoggedIn) {
    return (
      <div className="flex flex-col items-center justify-center h-screen gap-4 bg-violet-400">
        <h1 className="text-white text-2xl font-bold">Log In to Secure File Transfer</h1>
        <button 
          onClick={handleLogin} 
          className="bg-violet-600 text-white px-4 py-2 rounded hover:bg-violet-800 cursor-pointer"
        >
          Log In
        </button>
      </div>
    );
  }

  /* Main page */
  return (
    <div className="bg-violet-400 min-h-screen flex items-center justify-center">
      <div className="flex flex-col gap-4 max-w-4xl w-full m-8 px-8">
        <h1 className="text-white text-5xl font-bold m-8 text-center">Secure File Transfer</h1>
        <div className="bg-white flex flex-col gap-4 max-w-4xl w-full mx-8 mb-8 px-8 py-8 rounded-lg">
          {/* Intro Blurb */}
          <div className="bg-violet-50 border border-violet-200 p-4 rounded mb-6">
            <p className="text-md text-gray-800">
              <strong>Secure File Transfer</strong> allows you to safely share your sensitive files! We encrypt every file immediately upon your upload; that is, your personal information can not be accessed by anyone but the email recipient, not even us 😉 Upload your file below and then enter the recipient’s email to share worry free, we’ll take care of the rest.
            </p>
            <p className="text-md text-gray-800 mt-2">
              <strong>Why use encryption?</strong> Encryption locks your data in a secure, unreadable form while it’s being sent, protecting it from hackers, data breaches, and other adversaries. It’s one of the best practices for sharing sensitive or personal files, giving you peace of mind that your information stays private and secure.
            </p>
          </div>

          {/* Upload Section */}
          <div>
            <h2 className="text-xl font-semibold mb-2">Upload File</h2>
            <div className="mb-4 flex items-center gap-2">
              <p className="text-sm font-normal w-32 text-left">Recipient email:</p>
              <div className="relative group flex items-center">
                <Info className="cursor-pointer" />
                <div className="absolute bottom-full mb-2 w-64 p-2 text-xs text-white bg-gray-500 rounded shadow-lg hidden group-hover:block">
                  Recipient email is only valid if the email is associated with a Secure File Transfer account. Please enter an email associated with an active user.
                </div>
              </div>

              <input
                type="email"
                placeholder="Enter recipient email"
                value={recipientEmail}
                onChange={(e) => {
                  setRecipientEmail(e.target.value);
                  setUploadComplete(false);
                }}
                className="border bg-violet-50 border-violet-200 px-2 py-1 w-full rounded"
              />
            </div>

            <label for="file-upload" className="flex flex-col items-center justify-center h-48 border-2 border-dashed border-gray-400 rounded-lg cursor-pointer hover:bg-violet-50 hover:border-violet-400 transition">
              <div className="text-8xl mb-2"><FileUp /></div>
              {selectedFile ? (
                <span className="text-sm text-gray-700">{selectedFile.name}</span>
              ) : (
                <span className="text-sm text-gray-600">Click to upload a file</span>
              )}
              <input
                type="file"
                id="file-upload"
                ref={fileInputRef}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setSelectedFile(file);
                    setUploadComplete(false);
                  }
                }}
                className="hidden"
              />
            </label>
            <button
              onClick={() => {
                setSelectedFile(null);
                setRecipientEmail("");
              }}
              className={"mt-4 px-4 py-2 mr-2 rounded bg-gray-300 hover:bg-gray-400 text-gray-700 cursor-pointer"}
            >
              Cancel
            </button>
            <button
              disabled={!recipientEmail || !selectedFile}
              onClick={() => {
                if (selectedFile) handleFileUpload(selectedFile);
              }}
              className={`mt-4 px-4 py-2 rounded ${recipientEmail && selectedFile
                ? "bg-violet-500 text-white hover:bg-violet-600 cursor-pointer"
                : "bg-gray-300 text-gray-700 cursor-not-allowed"
                }`}
            >
              {uploadComplete ? "Sent!" : "Send"}
            </button>
          </div>

          {/* Files Received Section */}
          <div className="mb-6 mt-10">
            <h2 className="text-xl font-semibold mb-2">Files Received</h2>
            <p className="text-sm">Click to download.</p>
            <table className="min-w-full border-violet-200 rounded-lg mt-2">
              <thead className="bg-violet-50">
                <tr>
                  <th className="border border-violet-200 px-4 py-2">File Name</th>
                  <th className="border border-violet-200 px-4 py-2">Sender</th>
                  <th className="border border-violet-200 px-4 py-2">Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {receivedFiles.map((file, index) => (
                  <tr key={index}>
                    <td className="border border-violet-200 px-4 py-2">
                      <button
                        onClick={() => downloadFile(file)}
                        className="text-violet-600 hover:text-violet-800 cursor-pointer underline"
                      >
                        {file.name}
                      </button>
                    </td>
                    <td className="border border-violet-200 px-4 py-2">{file.sender}</td>
                    <td className="border border-violet-200 px-4 py-2">{file.timestamp}</td>
                  </tr>
                ))}
                {receivedFiles.length === 0 && (
                  <tr>
                    <td className="border border-violet-200 px-4 py-2 text-center" colSpan={3}>
                      No files uploaded.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Files Sent Section */}
          <div className="mb-6 mt-4">
            <h2 className="text-xl font-semibold mb-2">Files Sent</h2>
            <table className="min-w-full border-violet-200 rounded-lg">
              <thead className="bg-violet-50">
                <tr>
                  <th className="border border-violet-200 px-4 py-2">File Name</th>
                  <th className="border border-violet-200 px-4 py-2">Recipient</th>
                  <th className="border border-violet-200 px-4 py-2">Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {sentFiles.map((file, index) => (
                  <tr key={index}>
                    <td className="border border-violet-200 px-4 py-2">{file.name}</td>
                    <td className="border border-violet-200 px-4 py-2">{file.recipient}</td>
                    <td className="border border-violet-200 px-4 py-2">{file.timestamp}</td>
                  </tr>
                ))}
                {sentFiles.length === 0 && (
                  <tr>
                    <td className="border border-violet-200 px-4 py-2 text-center" colSpan={3}>
                      No files uploaded.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}


