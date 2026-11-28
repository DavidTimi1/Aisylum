import { useState, useEffect } from "react";
import { initDB } from "@/lib/db";

export interface DictionaryWord {
  id?: number;
  word: string;
  fromLang: string;
  toLang: string;
  meaning: string;
  timestamp: number;
}

// Hook for dictionary
export const useDictionary = () => {
  const [words, setWords] = useState<DictionaryWord[]>([]);

  const loadWords = async () => {
    try {
      const db = await initDB();
      const transaction = db.transaction(["dictionary"], "readonly");
      const store = transaction.objectStore("dictionary");
      const request = store.getAll();

      request.onsuccess = () => {
        setWords(request.result as DictionaryWord[]);
      };
    } catch (error) {
      console.error("Error loading dictionary:", error);
    }
  };

  const addWord = async (word: string, fromLang: string, toLang: string, meaning: string) => {
    try {
      const db = await initDB();
      const transaction = db.transaction(["dictionary"], "readwrite");
      const store = transaction.objectStore("dictionary");

      store.add({ word, fromLang, toLang, meaning, timestamp: Date.now() });
      transaction.oncomplete = () => {
        loadWords();
      };
    } catch (error) {
      console.error("Error adding word:", error);
    }
  };

  const deleteWord = async (id: number) => {
    try {
      const db = await initDB();
      const transaction = db.transaction(["dictionary"], "readwrite");
      transaction.objectStore("dictionary").delete(id);
      transaction.oncomplete = () => {
        loadWords();
      };
    } catch (error) {
      console.error("Error deleting word:", error);
    }
  };

  useEffect(() => {
    loadWords();
  }, []);

  return { words, addWord, deleteWord, refreshWords: loadWords };
};
