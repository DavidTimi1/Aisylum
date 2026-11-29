/**
 * Extract text locally from PDF, DOCX, TXT, and Image files.
 * 100% on-device execution using pdf.js, mammoth, and Tesseract.js OCR.
 * No audio/video cloud uploads — all document extraction remains strictly local.
 */

import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import * as Tesseract from 'tesseract.js';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ExtractionProgress {
  stage: 'reading' | 'pdf' | 'ocr' | 'docx' | 'done';
  progress: number; // 0 to 100
  message: string;
}

export const extractTextFromPDF = async (
  file: File,
  onProgress?: (p: ExtractionProgress) => void
): Promise<string> => {
  try {
    onProgress?.({ stage: 'pdf', progress: 15, message: 'Reading PDF pages locally...' });
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

    let fullText = '';

    for (let i = 1; i <= pdf.numPages; i++) {
      onProgress?.({
        stage: 'pdf',
        progress: Math.round(15 + (i / pdf.numPages) * 65),
        message: `Extracting text from page ${i} of ${pdf.numPages} locally...`,
      });
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ');

      fullText += pageText + '\n\n';
    }

    // If no text was extracted, it is likely a scanned PDF — run local Tesseract OCR
    if (fullText.trim().length < 50) {
      return await extractTextFromPDFWithOCR(file, onProgress);
    }

    onProgress?.({ stage: 'done', progress: 100, message: 'Extraction complete (local).' });
    return fullText.trim();
  } catch (error) {
    console.error('PDF extraction error:', error);
    throw new Error('Failed to extract text from PDF locally');
  }
};

const extractTextFromPDFWithOCR = async (
  file: File,
  onProgress?: (p: ExtractionProgress) => void
): Promise<string> => {
  try {
    onProgress?.({ stage: 'ocr', progress: 20, message: 'Scanned PDF detected — running local OCR...' });
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

    let fullText = '';

    for (let i = 1; i <= pdf.numPages; i++) {
      onProgress?.({
        stage: 'ocr',
        progress: Math.round(20 + (i / pdf.numPages) * 75),
        message: `Running local OCR on page ${i} of ${pdf.numPages}...`,
      });
      const page = await pdf.getPage(i);
      const viewport = page.getViewport({ scale: 2.0 });

      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d')!;
      canvas.width = viewport.width;
      canvas.height = viewport.height;

      await page.render({ canvasContext: context, viewport, canvas }).promise;

      const blob = await new Promise<Blob>((resolve) => {
        canvas.toBlob((b) => resolve(b!), 'image/png');
      });

      const pageText = await extractTextFromImage(new File([blob], 'page.png'));
      fullText += pageText + '\n\n';
    }

    onProgress?.({ stage: 'done', progress: 100, message: 'Local OCR extraction complete.' });
    return fullText.trim();
  } catch (error) {
    console.error('PDF OCR extraction error:', error);
    throw new Error('Failed to extract text from scanned PDF');
  }
};

export const extractTextFromImage = async (
  file: File,
  onProgress?: (p: ExtractionProgress) => void
): Promise<string> => {
  try {
    onProgress?.({ stage: 'ocr', progress: 25, message: 'Running on-device Tesseract OCR...' });
    const worker = await Tesseract.createWorker('eng');

    onProgress?.({ stage: 'ocr', progress: 60, message: 'Recognizing text on your device...' });
    const result = await worker.recognize(file);
    const text = result.data.text;

    await worker.terminate();
    onProgress?.({ stage: 'done', progress: 100, message: 'Local OCR complete.' });

    return text.trim();
  } catch (error) {
    console.error('OCR extraction error:', error);
    throw new Error('Failed to extract text from image');
  }
};

export const extractTextFromDOCX = async (
  file: File,
  onProgress?: (p: ExtractionProgress) => void
): Promise<string> => {
  try {
    onProgress?.({ stage: 'docx', progress: 40, message: 'Extracting Word document locally...' });
    const mammoth = await import('mammoth');

    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer });

    onProgress?.({ stage: 'done', progress: 100, message: 'Local Word extraction complete.' });
    return result.value.trim();
  } catch (error) {
    console.error('DOCX extraction error:', error);
    throw new Error('Failed to extract text from DOCX file');
  }
};

export const extractTextFromTXT = async (
  file: File,
  onProgress?: (p: ExtractionProgress) => void
): Promise<string> => {
  try {
    onProgress?.({ stage: 'reading', progress: 50, message: 'Reading text file locally...' });
    const text = await file.text();
    onProgress?.({ stage: 'done', progress: 100, message: 'File read complete.' });
    return text.trim();
  } catch (error) {
    console.error('TXT extraction error:', error);
    throw new Error('Failed to read text file');
  }
};

export const extractTextFromFile = async (
  file: File,
  onProgress?: (p: ExtractionProgress) => void
): Promise<string> => {
  const fileType = file.type.toLowerCase();
  const fileName = file.name.toLowerCase();

  if (fileType === 'application/pdf' || fileName.endsWith('.pdf')) {
    return await extractTextFromPDF(file, onProgress);
  }

  if (
    fileType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    fileName.endsWith('.docx')
  ) {
    return await extractTextFromDOCX(file, onProgress);
  }

  if (fileType === 'text/plain' || fileName.endsWith('.txt')) {
    return await extractTextFromTXT(file, onProgress);
  }

  if (
    fileType.startsWith('image/') ||
    /\.(jpg|jpeg|png|gif|bmp|tiff|webp)$/i.test(fileName)
  ) {
    return await extractTextFromImage(file, onProgress);
  }

  throw new Error(`Unsupported file type: ${fileType || fileName}. Use PDF, DOCX, TXT, or an image.`);
};

export const isSupportedFileType = (file: File): boolean => {
  const supportedTypes = [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/gif',
    'image/bmp',
    'image/tiff',
    'image/webp',
  ];

  const supportedExtensions = [
    '.pdf', '.docx', '.txt',
    '.jpg', '.jpeg', '.png', '.gif', '.bmp', '.tiff', '.webp',
  ];

  const fileName = file.name.toLowerCase();

  return (
    supportedTypes.includes(file.type.toLowerCase()) ||
    supportedExtensions.some((ext) => fileName.endsWith(ext))
  );
};

export const getFileTypeName = (file: File): string => {
  const type = file.type.toLowerCase();
  const name = file.name.toLowerCase();

  if (type === 'application/pdf' || name.endsWith('.pdf')) return 'PDF Document';
  if (type.includes('wordprocessingml') || name.endsWith('.docx')) return 'Word Document';
  if (type === 'text/plain' || name.endsWith('.txt')) return 'Text File';
  if (type.startsWith('image/')) return 'Photo / Scan';

  return 'Document';
};
