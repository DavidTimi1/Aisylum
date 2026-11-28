import { useState, useEffect } from "react";
import { Outlet } from "react-router-dom";
import { Navbar } from "./navbar";
import { CustomTooltip } from "./ui/tooltip";
import { CloudOffIcon } from "lucide-react";
import { useOnlineStatus } from "@/hooks/use-online";
import { useIsMobile } from "@/hooks/use-mobile";
import { ContextualTools } from "./editor/contextualTools";

export function AppLayout() {
  const isOnline = useOnlineStatus();
  const isMobile = useIsMobile();
  const [selectedText, setSelectedText] = useState("");

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const handleSelectionChange = () => {
      const selection = window.getSelection();
      const text = selection ? selection.toString().trim() : "";
      
      if (text) {
        clearTimeout(timeoutId);
        setSelectedText(text);
      } else {
        timeoutId = setTimeout(() => {
          setSelectedText("");
        }, 200);
      }
    };
    document.addEventListener("selectionchange", handleSelectionChange);
    return () => {
      document.removeEventListener("selectionchange", handleSelectionChange);
      clearTimeout(timeoutId);
    };
  }, []);

  return (
    <div className="flex flex-col h-full w-full bg-background">
      <Navbar />
      <main className="flex-1 pb-20 md:py-20 md:pb-0 ">
        {
          !isOnline && isMobile && (
            <div className="fixed top-5 right-5">
              <CustomTooltip
                Trigger={<CloudOffIcon className="w-5 h-5" />}
              >
                You are offline currently
              </CustomTooltip>
            </div>
          )
        }
        <Outlet />
      </main>

      {selectedText && (
        <ContextualTools
          selectedText={selectedText}
          onClear={() => {
            window.getSelection()?.removeAllRanges();
            setSelectedText("");
          }}
        />
      )}
    </div>
  );
}
