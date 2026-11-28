import { SidebarOpenIcon, MessageSquareIcon, Trash2Icon, SidebarCloseIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useChats } from "@/hooks/use-chat";
import { forwardRef, useImperativeHandle, useState } from "react";
import { formatDistanceToNow } from 'date-fns';
import { rateLimit } from "@/lib/utils";
import useActivityStore from "@/stores/activityStore";

export interface ChatHistoryProps {
  activeChat?: number;
  setActiveChat: (id: number | undefined) => void;
}

export type triggerHandler = {
  refreshChats: () => void;
  sentMessageCallback: (chatId?: number) => void;
};

export const ChatHistory = forwardRef<triggerHandler, ChatHistoryProps>((props, ref) => {
  const { activeChat, setActiveChat } = props;
  const { chats, loading, deleteChat, refreshChats } = useChats();
  const { addChatActivity } = useActivityStore();
  const [isOpen, setIsOpen] = useState(false);
  const timePast = (date: Date | number) => formatDistanceToNow(date, { addSuffix: true });

  function startBlankChat() {
    setActiveChat(undefined);
    setIsOpen(false);
  }

  function sentMessageCallback(targetChatId?: number) {
    const id = targetChatId ?? activeChat;
    if (!id) return;

    const chatName = chats.find(c => c.id === id)?.name || "New Chat";
    addChatActivity(id, chatName);
    refreshChats();
  }

  // Expose functions to parent via ref
  useImperativeHandle(ref, () => ({
    refreshChats,
    sentMessageCallback
  }));

  const handleNewChat = rateLimit(() => startBlankChat(), 300);

  return (
    <div className="h-full relative">

      {/* Overlay for mobile */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 md:hidden size-screen z-20 top-0 left-0"
          onClick={() => setIsOpen(false)}
        />
      )}
      <div
        className={`size-full absolute h-screen transition-transform duration-300 ease-in-out md:translate-x-0 w-[calc(100vw-50px)] md:w-full ${isOpen ? "translate-x-0 z-30" : "-translate-x-full"
          }`}
      >
        <div className="size-full flex flex-col gap-2 bg-zinc-200 rounded-lg p-4">
          {/* Header */}
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-foreground">Chat History</h2>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant={activeChat === undefined ? "default" : "outline"}
                onClick={handleNewChat}
              >
                <PlusIcon className="h-4 w-4" />
                New Chat
              </Button>
            </div>
          </div>

          {/* Chat list */}
          <div className="flex-1 overflow-y-auto space-y-2">
            {loading ? (
              <div className="flex items-center justify-center h-full">
                <p className="text-sm text-muted-foreground">Loading...</p>
              </div>
            ) : chats.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center space-y-3 py-8">
                <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                  <MessageSquareIcon className="h-6 w-6 text-primary" />
                </div>
                <p className="text-sm text-muted-foreground">
                  No conversations yet. Send a message to start a chat.
                </p>
              </div>
            ) : (
              chats.map((chat) => (
                <div
                  key={chat.id}
                  onClick={() => {
                    setActiveChat(chat.id);
                    setIsOpen(false);
                  }}
                  className={`group flex items-start justify-between gap-2 p-3 rounded-md cursor-pointer transition-colors ${activeChat === chat.id
                    ? "bg-white shadow-sm"
                    : "bg-zinc-100 hover:bg-white"
                    }`}
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">
                      {chat.name}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {timePast(chat.lastModified)}
                    </p>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7 md:opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={(e) => handleDeleteChat(chat.id, e)}
                  >
                    <Trash2Icon className="h-4 w-4" />
                    <span className="sr-only">Delete</span>
                  </Button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Mobile toggle button */}
        <Button
          size="icon"
          className="absolute md:hidden shadow-md top-2 left-[calc(100%+10px)]"
          onClick={() => setIsOpen(!isOpen)}
        >
          {
            isOpen ? <SidebarCloseIcon /> : <SidebarOpenIcon />
          }
          <span className="sr-only"> {isOpen ? 'close' : 'open'} </span>
        </Button>
      </div>

    </div>
  );

  function handleDeleteChat(id: number, e: React.MouseEvent) {
    e.stopPropagation();
    deleteChat(id);
    if (id === activeChat) {
      setActiveChat(undefined);
    }
  }

});
