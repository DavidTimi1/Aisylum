import { useCallback, useEffect, useState } from "react";
import AIWarningModal, { type MissingModelInfo } from "./AIWarningModal";
import { useNavigate } from "react-router-dom";
import { AI_APIS, checkAIAvailability, downloadAIModel, type AIAvailabilityOptions } from "@/lib/built-in-ai";
import useActivityStore from "@/stores/activityStore";
import { toast } from "sonner";


const AIEnvDetection = ({
  required = [],
  sourceLanguage = "en",
  targetLanguage = "es",
  children,
}: {
  required: string[];
  sourceLanguage?: string;
  targetLanguage?: string;
  children: React.ReactNode;
}) => {
  const [missingModels, setMissingModels] = useState<MissingModelInfo[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<Record<string, number>>({});
  const navigateTo = useNavigate();
  const { checkAllowedRemoteAI, addAllowedRemoteAI } = useActivityStore();

  const effectiveTarget = sourceLanguage === targetLanguage
    ? (sourceLanguage === "en" ? "es" : "en")
    : targetLanguage;
  const languagePairLabel = `${sourceLanguage}/${effectiveTarget}`;

  const detect = useCallback(async () => {
    const langOptions: AIAvailabilityOptions = {
      sourceLanguage,
      targetLanguage: effectiveTarget,
    };

    const allStatus = await Promise.all(
      required.map((model) => checkAIAvailability(model, langOptions))
    );

    const missing: MissingModelInfo[] = [];
    required.forEach((model, index) => {
      const status = allStatus[index];
      if (status !== 'available') {
        missing.push({
          name: model,
          label: model === AI_APIS.TRANSLATOR ? `${model} (${languagePairLabel})` : model,
          status,
        });
      }
    });

    setMissingModels(missing);
    if (missing.length > 0) {
      setModalOpen(true);
    } else {
      setModalOpen(false);
    }
  }, [required, sourceLanguage, effectiveTarget, languagePairLabel]);

  useEffect(() => {
    const configKey = [...required, `${sourceLanguage}->${effectiveTarget}`];
    if (!checkAllowedRemoteAI(configKey)) {
      detect();
    }
  }, [required, sourceLanguage, effectiveTarget, checkAllowedRemoteAI, detect]);

  const handleDownload = async (modelNames: string[]) => {
    setIsDownloading(true);
    const langOptions: AIAvailabilityOptions = {
      sourceLanguage,
      targetLanguage: effectiveTarget,
    };
    try {
      for (const name of modelNames) {
        setDownloadProgress((prev) => ({ ...prev, [name]: 0 }));
        await downloadAIModel(
          name,
          (progress) => {
            setDownloadProgress((prev) => ({ ...prev, [name]: Math.round(progress * 100) }));
          },
          langOptions
        );
        const displayLabel = name === AI_APIS.TRANSLATOR ? `${name} (${languagePairLabel})` : name;
        toast.success(`${displayLabel} downloaded!`);
      }
      await detect();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to download model");
    } finally {
      setIsDownloading(false);
    }
  };

  const handleProceed = () => {
    const configKey = [...required, `${sourceLanguage}->${effectiveTarget}`];
    setModalOpen(false);
    addAllowedRemoteAI(configKey);
  };

  const handleCancel = () => {
    navigateTo("/");
  };

  return (
    <>
      {children}

      {modalOpen && (
        <AIWarningModal
          missing={missingModels}
          isDownloading={isDownloading}
          downloadProgress={downloadProgress}
          onDownload={handleDownload}
          onContinue={handleProceed}
          onCancel={handleCancel}
        />
      )}
    </>
  );
};

export default AIEnvDetection;
