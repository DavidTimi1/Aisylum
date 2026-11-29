import { useEffect, useRef, useState } from "react";
import { Camera, ShieldCheck, AlertTriangle, RefreshCw } from "lucide-react";
import { AdaptiveModal } from "@/components/v2/primitives/AdaptiveModal";
import { Button } from "@/components/ui/button";

interface InAppCameraModalProps {
  open: boolean;
  onClose: () => void;
  onCaptureFile: (file: File) => void;
  onFallbackNativeUpload: () => void;
}

/**
 * Ephemeral in-app camera capture using `getUserMedia`.
 * Captures a frame directly into an in-memory Canvas -> Blob -> File so NO copy
 * is ever written to the user's phone Camera Roll / Gallery.
 */
export function InAppCameraModal({
  open,
  onClose,
  onCaptureFile,
  onFallbackNativeUpload,
}: InAppCameraModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    async function startCamera() {
      setCameraError(null);
      setIsReady(false);
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          "In-app camera is not supported on this browser. You can upload a file instead."
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setIsReady(true);
        }
      } catch (err) {
        if (!cancelled) {
          setCameraError(
            err instanceof Error
              ? `Camera permission denied or unavailable (${err.message}).`
              : "Could not access device camera."
          );
        }
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [open]);

  const handleSnap = () => {
    const video = videoRef.current;
    if (!video || !isReady) return;

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], "in-app-letter-scan.png", {
          type: "image/png",
        });
        onClose();
        onCaptureFile(file);
      },
      "image/png",
      0.95
    );
  };

  return (
    <AdaptiveModal
      open={open}
      onClose={onClose}
      title="Private In-App Scanner"
      subtitle="Captures straight to memory — never saved to your Camera Roll."
      size="lg"
    >
      <div className="space-y-4">
        <div className="inline-flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-lg bg-[var(--local-teal-bg)]/60 text-[var(--local-teal)]">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>No copy is stored in your phone gallery</span>
        </div>

        {cameraError ? (
          <div className="p-5 rounded-xl border border-[var(--cloud-amber)]/40 bg-[var(--cloud-amber-bg)]/40 space-y-3 text-sm">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-[var(--cloud-amber)] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold text-foreground">{cameraError}</p>
                <p className="text-xs text-muted-foreground">
                  Note: If you use the device file picker to take a photo, your
                  phone’s gallery may keep a copy until you delete it.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  onClose();
                  onFallbackNativeUpload();
                }}
              >
                Use File Picker Instead
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="relative rounded-xl overflow-hidden bg-black aspect-[4/3] flex items-center justify-center border border-border">
              <video
                ref={videoRef}
                playsInline
                muted
                className="w-full h-full object-cover"
              />
              {/* Crisp alignment guide corners */}
              <div className="pointer-events-none absolute inset-4 border-2 border-white/40 rounded-lg" />
              {!isReady && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-white text-xs gap-2">
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Starting viewfinder...</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button
                type="button"
                disabled={!isReady}
                onClick={handleSnap}
                className="bg-[var(--local-teal)] hover:bg-[var(--local-teal)]/90 text-white font-semibold"
              >
                <Camera className="w-4 h-4 me-2" />
                Capture Letter
              </Button>
            </div>
          </div>
        )}
      </div>
    </AdaptiveModal>
  );
}

