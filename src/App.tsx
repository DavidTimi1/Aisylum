import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { PWAProvider } from "./contexts/pwa-context";
import { DocumentDesk } from "./components/v2/DocumentDesk";

const App = () => {
  return (
    <TooltipProvider>
      <PWAProvider>
        <Toaster />
        <DocumentDesk />
      </PWAProvider>
    </TooltipProvider>
  );
};

export default App;
