import type { Document } from "@/pages/Documents";

// IndexedDB setup and hooks
const DB_NAME = "Aisylum DB";
const DB_VERSION = 3;

// Initialize IndexedDB
export const initDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);

    request.onupgradeneeded = (event) => {
      const target = event.target as IDBOpenDBRequest | null;
      if (!target) return;
      const db = target.result;

      // Create chats store
      if (!db.objectStoreNames.contains("chats")) {
        const chatsStore = db.createObjectStore("chats", { keyPath: "id", autoIncrement: true });
        chatsStore.createIndex("lastModified", "lastModified", { unique: false });
      }

      // Create messages store
      if (db.objectStoreNames.contains("messages")) {
        const messagesStore = target.transaction!.objectStore("messages");

        if (messagesStore.indexNames.contains("chatId")) {
          messagesStore.deleteIndex("chatId");
        }

        // CREATE NEW INDEX
        if (!messagesStore.indexNames.contains("chatID")) {
          messagesStore.createIndex("chatID", "chatID", { unique: false });
        }

      } else {
        const messagesStore = db.createObjectStore("messages", { keyPath: "id", autoIncrement: true });
        messagesStore.createIndex("chatID", "chatID", { unique: false });
      }

      if (!db.objectStoreNames.contains("vocabulary")) {
        const vocabStore = db.createObjectStore("vocabulary", {
          keyPath: "id",
          autoIncrement: true,
        });

        // Indexes to speed up searches and filters
        vocabStore.createIndex("word", "word", { unique: false });
        vocabStore.createIndex("language", "language", { unique: false });
        vocabStore.createIndex("dateAdded", "dateAdded", { unique: false });
      }

      // Create documents store
      if (!db.objectStoreNames.contains("documents")) {
        const documentsStore = db.createObjectStore("documents", { keyPath: "id", autoIncrement: true });
        documentsStore.createIndex("lastModified", "lastModified", { unique: false });
        documentsStore.createIndex("uploadedAt", "uploadedAt", { unique: false });
        documentsStore.createIndex("type", "type", { unique: false });
      }
    };
  });
};


// Wrap any IDBRequest into a Promise
export function IDBPromise<T = unknown>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}



export const getAllDocuments = async (): Promise<Document[]> => {
  const db = await initDB();

  const tx = db.transaction('documents', 'readonly');
  const store = tx.objectStore('documents');
  return await IDBPromise<Document[]>(store.getAll());
};

export const saveDocument = async (doc: Document): Promise<number> => {
  const db = await initDB();

  const tx = db.transaction('documents', 'readwrite');
  const store = tx.objectStore('documents');
  return (await IDBPromise<IDBValidKey>(store.put(doc))) as number;
};

export const deleteDocument = async (id: number) => {
  const db = await initDB();

  const tx = db.transaction('documents', 'readwrite');
  const store = tx.objectStore('documents');
  return await IDBPromise(store.delete(id));
};
