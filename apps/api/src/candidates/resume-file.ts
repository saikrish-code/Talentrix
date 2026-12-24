import { BadRequestException } from '@nestjs/common';
import * as mammoth from 'mammoth';

export const MAX_RESUME_BYTES = 4 * 1024 * 1024; // Vercel rejects requests over 4.5 MB

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

/** Reads a resume. The type comes from the file's own bytes, never from its name. */
export async function readResume(data: Buffer): Promise<{ text: string; mimeType: string }> {
  const isPdf = data.subarray(0, 1024).includes('%PDF-');
  const isZip = data.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]));
  if (!isPdf && !isZip) throw new BadRequestException('Please upload a PDF or DOCX file.');

  let text = '';
  try {
    if (isPdf) {
      // unpdf ships only as an ES module
      const { extractText, getDocumentProxy } = await import('unpdf');
      const pdf = await getDocumentProxy(new Uint8Array(data));
      text = (await extractText(pdf)).text.join('\n');
    } else {
      text = (await mammoth.extractRawText({ buffer: data })).value;
    }
  } catch {
    throw new BadRequestException('We could not read this file. Try saving it again as a PDF.');
  }

  // PostgreSQL text cannot hold NUL characters
  text = text.replaceAll('\0', '').trim();
  if (text.length < 50) {
    throw new BadRequestException('We found no text in this file. Please upload a resume that is not a scan.');
  }
  return { text: text.slice(0, 100_000), mimeType: isPdf ? 'application/pdf' : DOCX };
}
