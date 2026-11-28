import { useEffect, useState } from "react";
import { IDBPromise, initDB } from "@/lib/db";
import { useChatSessionStore } from "@/stores/useChatSessionStore";

export interface Message {
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

export function useMessages(chatID: number | undefined) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isResponding, setIsResponding] = useState(false);
  const [isError, setIsError] = useState(false);

  const getChatSession = useChatSessionStore(s => s.getSession);

  const loadMessages = async (chatID: number) => {
    try {
      const msgs = await getMessagesForChat(chatID);
      setMessages(msgs);

    } catch (error) {
      console.error("Failed to load messages:", error);
    }
  };

  const sendMessage = async (content: string, overrideChatID?: number) => {
    const targetChatID = overrideChatID ?? chatID;
    if (!targetChatID) return;

    setIsResponding(true);
    setIsError(false);

    const userMessage: Message = {
      role: "user",
      content,
      timestamp: new Date().toLocaleTimeString()
    };

    try {
      const chatSession = await getChatSession(targetChatID);
      const response = await chatSession!.prompt(content);

      await saveMessageToDB(userMessage, targetChatID);
      setMessages((prevMessages) => [...prevMessages, userMessage]);

      const assistantMessage: Message = {
        role: "assistant",
        content: response,
        timestamp: new Date().toLocaleTimeString()
      };
      await saveMessageToDB(assistantMessage, targetChatID);

      // Update local state
      setMessages((prevMessages) => [...prevMessages, assistantMessage]);
      setIsResponding(false);

    } catch (error) {
      setIsError(true);
      console.error("Error sending message:", error);
      setIsResponding(false);
      throw error instanceof Error ? error.message : String(error);

    } finally {
      setIsResponding(false);
    }
  };

  useEffect(() => {
    if (chatID) {
      setIsLoading(true);

      loadMessages(chatID)
        .then(() => {
          setIsLoading(false);
        });
    } else {
      setMessages([]);
      setIsLoading(false);
      setIsError(false);
    }
  }, [chatID]);

  return {
    messages,
    sendMessage,
    isLoading,
    isResponding,
    isError
  };
}


async function saveMessageToDB(messageObj: Message, chatID: number) {
  const db = await initDB();
  const transaction = db.transaction(["messages"], "readwrite");
  const store = transaction.objectStore("messages");
  return await IDBPromise(
    store.add({ ...messageObj, chatID })
  );
}

export async function getMessagesForChat(chatID: number): Promise<Message[]> {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    try {
      const transaction = db.transaction(["messages"], "readonly");
      const store = transaction.objectStore("messages");
      const index = store.index("chatID");
      const request = index.getAll(IDBKeyRange.only(chatID));

      request.onsuccess = () => {
        resolve(request.result as Message[]);
      };

      request.onerror = () => {
        reject(request.error);
      };
    } catch (error) {
      reject(error);
    }
  });
}


export async function chatHasMessages(chatID: number | undefined | null): Promise<boolean> {
  if (chatID === undefined || chatID === null) {
    return false;
  }

  const db = await initDB();
  return new Promise((resolve, reject) => {
    try {
      const transaction = db.transaction(["messages"], "readonly");
      const store = transaction.objectStore("messages");
      const index = store.index("chatID");
      const request = index.count(IDBKeyRange.only(chatID));

      request.onsuccess = () => {
        resolve(request.result > 0);
      };

      request.onerror = () => {
        reject(request.error);
      };
    } catch (error) {
      reject(error);
    }
  });
}

export async function changeChatName(chatID: number, newName: string): Promise<void> {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    try {
      const transaction = db.transaction(["chats"], "readwrite");
      const store = transaction.objectStore("chats");
      const request = store.get(chatID);

      request.onsuccess = () => {
        const chat = request.result;
        if (chat) {
          chat.name = newName;
          store.put(chat);
          resolve();
        } else {
          reject(new Error("Chat not found"));
        }
      };

      request.onerror = () => {
        reject(request.error);
      };
    } catch (error) {
      reject(error);
    }
  });
}


export async function createChatInDB(name: string): Promise<number> {
  const db = await initDB();
  const transaction = db.transaction(["chats"], "readwrite");
  const store = transaction.objectStore("chats");
  const chat = {
    name,
    lastModified: Date.now()
  };

  const chatID = await IDBPromise(store.add(chat));
  return chatID as number;
}


export interface Chat {
  id: number;
  name: string;
  lastModified: number;
  hasMessages?: boolean;
}

// Hook for chats
export const useChats = () => {
  const [chats, setChats] = useState<Chat[]>([]);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);

  const loadChats = async () => {

    try {
      const db = await initDB();
      const transaction = db.transaction(["chats"], "readonly");
      const store = transaction.objectStore("chats");
      const index = store.index("lastModified");
      const request = index.openCursor(null, "prev"); // Get in descending order

      const rawResults = [] as Chat[];
      request.onsuccess = async (event) => {
        const target = event.target as IDBRequest<IDBCursorWithValue | null> | null;
        const cursor = target?.result;
        if (cursor) {
          rawResults.push(cursor.value);
          cursor.continue();

        } else {
          // Filter out empty chats that have no messages so they never clutter history
          const checkedChats = await Promise.all(
            rawResults.map(async (chat) => {
              const hasMessages = await chatHasMessages(chat.id);
              return { ...chat, hasMessages };
            })
          );

          const nonEmptyChats = checkedChats.filter((c) => c.hasMessages);

          // Clean up any orphaned empty chats from DB in the background
          const emptyChats = checkedChats.filter((c) => !c.hasMessages);
          if (emptyChats.length > 0) {
            try {
              const cleanTx = db.transaction(["chats"], "readwrite");
              const cleanStore = cleanTx.objectStore("chats");
              for (const empty of emptyChats) {
                cleanStore.delete(empty.id);
              }
            } catch (cleanErr) {
              console.warn("Failed to clean empty chats:", cleanErr);
            }
          }

          setChats(nonEmptyChats);
          setLoaded(true);
        }
      };

    } catch (error) {
      console.error("Error loading chats:", error);
    }
  };

  const addChat = async (name: string) => {
    try {
      const chatID = await createChatInDB(name);
      await loadChats();
      return chatID;

    } catch (error) {
      console.error("Error adding chat:", error);
    }
  };

  const deleteChat = async (id: number) => {
    try {
      const db = await initDB();
      const transaction = db.transaction(["chats", "messages"], "readwrite");

      // Delete chat
      transaction.objectStore("chats").delete(id);

      // Delete associated messages
      const messagesStore = transaction.objectStore("messages");
      const index = messagesStore.index("chatID");
      const request = index.openCursor(IDBKeyRange.only(id));

      request.onsuccess = (event) => {
        const target = event.target as IDBRequest<IDBCursorWithValue | null> | null;
        const cursor = target?.result;
        if (cursor) {
          cursor.delete();
          cursor.continue();
        }
      };

      transaction.oncomplete = () => {
        loadChats();
      };
    } catch (error) {
      console.error("Error deleting chat:", error);
    }
  };

  const updateChatTimestamp = async (id: number) => {
    try {
      const db = await initDB();
      const transaction = db.transaction(["chats"], "readwrite");
      const store = transaction.objectStore("chats");
      const request = store.get(id);

      request.onsuccess = () => {
        const chat = request.result;
        if (chat) {
          chat.lastModified = Date.now();
          store.put(chat);
          loadChats();
        }
      };
    } catch (error) {
      console.error("Error updating chat timestamp:", error);
    }
  };

  useEffect(() => {
    setLoading(true);

    loadChats()
      .then(() => {
        setLoading(false);
      });
  }, []);

  return { chats, loaded, loading, addChat, deleteChat, updateChatTimestamp, refreshChats: loadChats };
};
