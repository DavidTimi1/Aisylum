import { AlertTriangle, Download, Loader2, ShieldCheck } from "lucide-react";
import { Button } from "./ui/button";
import type { AIAvailability } from "@/lib/built-in-ai";

export interface MissingModelInfo {
    name: string;
    label?: string;
    status: AIAvailability;
}

const AIWarningModal = ({
    missing = [],
    isDownloading = false,
    downloadProgress = {},
    onDownload,
    onContinue,
    onCancel,
}: {
    missing: MissingModelInfo[];
    isDownloading?: boolean;
    downloadProgress?: Record<string, number>;
    onDownload?: (modelNames: string[]) => void;
    onContinue: () => void;
    onCancel: () => void;
}) => {
    const downloadableModels = missing.filter(
        (m) => m.status === "downloadable" || m.status === "downloading"
    );

    return (
        <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[2000] animate-fadeIn p-4"
            onClick={onContinue}
        >
            <div
                className="bg-background border border-foreground/10 w-full max-w-lg rounded-2xl p-6 md:p-8 shadow-xl animate-scaleIn"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="flex items-center gap-3 text-foreground mb-4">
                    <AlertTriangle className="w-6 h-6 text-amber-600 dark:text-amber-400 shrink-0" />
                    <h2 className="text-xl font-bold montserrat-font">AI Environment Notice</h2>
                </div>

                <p className="text-foreground/80 text-sm leading-relaxed mb-5">
                    Some required offline AI models are not ready on this device.
                    {downloadableModels.length > 0
                        ? " You can download the supported models directly to your browser for 100% offline use, or fall back to "
                        : " Aisylum can temporarily fall back to "}
                    <span className="font-semibold text-primary">Remote AI</span>, where
                    <span className="font-semibold text-primary"> your data remains private and is never saved outside your device</span>.
                </p>

                {/* Missing Models List */}
                <ul className="space-y-2.5 text-sm mb-5">
                    {missing.map((m) => {
                        const isDownloadable = m.status === "downloadable" || m.status === "downloading";
                        const progress = downloadProgress[m.name];
                        const displayName = m.label || m.name;

                        return (
                            <li
                                key={displayName}
                                className="flex flex-col gap-2 bg-amber-500/10 dark:bg-amber-500/15 px-3.5 py-3 rounded-xl border border-amber-600/30 dark:border-amber-400/30 text-amber-950 dark:text-amber-200"
                            >
                                <div className="flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                                        <div className="truncate">
                                            <span className="font-semibold">{displayName}</span>
                                            <span className="ml-1.5 text-xs opacity-80">
                                                • {isDownloadable ? "Downloadable" : "Unavailable"}
                                            </span>
                                        </div>
                                    </div>

                                    {isDownloadable && onDownload && (
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            disabled={isDownloading}
                                            onClick={() => onDownload([m.name])}
                                            className="h-8 px-3 text-xs font-medium shrink-0 border-amber-600/40 dark:border-amber-400/40 bg-background/90 hover:bg-background text-foreground"
                                        >
                                            {isDownloading && progress !== undefined ? (
                                                <>
                                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                    <span>{progress}%</span>
                                                </>
                                            ) : (
                                                <>
                                                    <Download className="w-3.5 h-3.5" />
                                                    <span>Download</span>
                                                </>
                                            )}
                                        </Button>
                                    )}
                                </div>

                                {progress !== undefined && (
                                    <div className="w-full bg-amber-950/10 dark:bg-amber-100/10 rounded-full h-1.5 overflow-hidden">
                                        <div
                                            className="bg-amber-600 dark:bg-amber-400 h-full transition-all duration-300"
                                            style={{ width: `${progress}%` }}
                                        />
                                    </div>
                                )}
                            </li>
                        );
                    })}
                </ul>

                {/* Privacy reassurance */}
                <div className="bg-primary/10 border border-primary/30 rounded-xl p-3.5 text-sm text-foreground mb-6 flex items-center gap-2.5">
                    <ShieldCheck className="w-4 h-4 shrink-0 text-primary" />
                    <span>Secure fallback enabled — still private & stateless</span>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-foreground/10">
                    <Button
                        variant="outline"
                        className="w-full sm:w-auto px-4 font-medium"
                        onClick={onCancel}
                        disabled={isDownloading}
                    >
                        Go Back
                    </Button>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
                        {downloadableModels.length > 0 && onDownload && (
                            <Button
                                variant="secondary"
                                className="w-full sm:w-auto px-4 font-medium"
                                disabled={isDownloading}
                                onClick={() => onDownload(downloadableModels.map((m) => m.name))}
                            >
                                {isDownloading ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        <span>Downloading...</span>
                                    </>
                                ) : (
                                    <>
                                        <Download className="w-4 h-4" />
                                        <span>Download {downloadableModels.length > 1 ? "All" : "Model"}</span>
                                    </>
                                )}
                            </Button>
                        )}

                        <Button
                            className="w-full sm:w-auto px-5 font-medium"
                            onClick={onContinue}
                            disabled={isDownloading}
                        >
                            Use Remote AI
                        </Button>
                    </div>
                </div>

                {/* Learn More */}
                <a
                    href="https://www.oxfordreference.com/display/10.1093/oi/authority.20110803100529185"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block text-xs text-primary underline text-center mt-5"
                >
                    Learn how stateless remote inference still keeps you private »
                </a>
            </div>
        </div>
    );
};

export default AIWarningModal;
