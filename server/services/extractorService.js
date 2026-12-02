
const fs = require('fs');
const fsp = require('fs').promises;
const path = require('path');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');
const Tesseract = require('tesseract.js');
const OpenAI = require('openai');

async function extractText(filePath, mimeType, originalName) {
  const extension = path.extname(originalName).toLowerCase();

  try {
    // 1. TXT files
    if (mimeType === 'text/plain' || extension === '.txt') {
      const text = await fsp.readFile(filePath, 'utf-8');
      return text.trim();
    }

    // 2. PDF files
    if (mimeType === 'application/pdf' || extension === '.pdf') {
      const buffer = await fsp.readFile(filePath);
      const data = await pdfParse(buffer);
      return data.text.trim();
    }

    // 3. DOCX files
    if (
      mimeType ===
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      extension === '.docx'
    ) {
      const result = await mammoth.extractRawText({ path: filePath });
      return result.value.trim();
    }

    // 4. Image files using OCR
    if (
      mimeType.startsWith('image/') ||
      ['.png', '.jpg', '.jpeg', '.bmp', '.tiff'].includes(extension)
    ) {
      const result = await Tesseract.recognize(filePath, 'eng');
      return result.data.text.trim();
    }

    // 5. Audio files using real speech-to-text transcription
    if (
      mimeType.startsWith('audio/') ||
      ['.mp3', '.wav', '.ogg', '.m4a', '.flac', '.mpeg', '.mpga', '.webm'].includes(extension)
    ) {
      if (!process.env.OPENAI_API_KEY) {
        throw new Error(
          'Audio transcription is not configured. Add OPENAI_API_KEY to the server .env file.'
        );
      }

      // OpenAI audio transcription API has a 25 MB file limit.
      const stats = await fsp.stat(filePath);
      if (stats.size > 25 * 1024 * 1024) {
        throw new Error(
          'Audio file exceeds the 25 MB transcription limit. Please upload a smaller audio file.'
        );
      }

      const { spawn } = require('child_process');

const python = spawn('python', [
  path.join(__dirname, '..', 'transcribe.py'),
  filePath
]);

let output = '';
let errorOutput = '';

python.stdout.on('data', (data) => {
  output += data.toString();
});

python.stderr.on('data', (data) => {
  errorOutput += data.toString();
});

await new Promise((resolve, reject) => {
  python.on('close', (code) => {
    if (code === 0) {
      resolve();
    } else {
      reject(new Error(errorOutput || `Whisper exited with code ${code}`));
    }
  });

  python.on('error', reject);
});

return output.trim();
    }

    // 6. Video is not transcribed by this implementation
    if (
      mimeType.startsWith('video/') ||
      ['.mp4', '.avi', '.mkv', '.mov'].includes(extension)
    ) {
      throw new Error(
        'Video transcription is not configured. Please upload an audio file or another supported document.'
      );
    }

    throw new Error(
      'Unsupported file format. Please upload a PDF, DOCX, TXT, image, or supported audio file.'
    );
  } catch (error) {
    console.error(`Error extracting text from ${originalName}:`, error);
    throw new Error(`Failed to extract text from file: ${error.message}`);
  }
}

module.exports = {
  extractText,
};
