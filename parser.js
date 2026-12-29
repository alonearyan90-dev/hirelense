/* ==========================================================================
   HireLense — Multi-Format Resume Parser (PDF, DOCX, TXT, MD, RTF)
   Includes pure-JS ZIP/XML DOCX fallback so .docx works even completely offline!
   ========================================================================== */

(function (global) {
  'use strict';

  const SUPPORTED_EXTENSIONS = new Set(['pdf', 'docx', 'txt', 'md', 'rtf', 'csv', 'json']);

  function getFileExtension(filename) {
    if (!filename || typeof filename !== 'string') return '';
    const dotIdx = filename.lastIndexOf('.');
    if (dotIdx === -1) return '';
    return filename.slice(dotIdx + 1).toLowerCase().trim();
  }

  function isSupportedFile(file) {
    return SUPPORTED_EXTENSIONS.has(getFileExtension(file.name));
  }

  // Configure PDF.js worker if loaded
  function configurePdfWorker() {
    if (global.pdfjsLib && global.pdfjsLib.GlobalWorkerOptions) {
      if (!global.pdfjsLib.GlobalWorkerOptions.workerSrc) {
        global.pdfjsLib.GlobalWorkerOptions.workerSrc =
          'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      }
    }
  }

  async function parsePDF(file) {
    const buffer = await file.arrayBuffer();

    if (global.pdfjsLib) {
      configurePdfWorker();
      try {
        const loadingTask = global.pdfjsLib.getDocument({
          data: new Uint8Array(buffer),
          isEvalSupported: false,
        });
        const pdf = await loadingTask.promise;
        const pageTexts = [];
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const content = await page.getTextContent();
          // Preserve rough line breaks using transform Y coordinates
          let lastY = null;
          let line = '';
          const lines = [];
          for (const item of content.items) {
            if (!('str' in item)) continue;
            const y = item.transform ? Math.round(item.transform[5]) : null;
            if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
              if (line.trim()) lines.push(line.trim());
              line = item.str;
            } else {
              line += (line && !line.endsWith(' ') && !item.str.startsWith(' ') ? ' ' : '') + item.str;
            }
            if (y !== null) lastY = y;
          }
          if (line.trim()) lines.push(line.trim());
          pageTexts.push(lines.join('\n'));
        }
        const fullText = cleanExtractedText(pageTexts.join('\n\n'));
        if (fullText.length >= 20) return fullText;
        throw new Error('This PDF appears to be scanned/image-only (no selectable text found).');
      } catch (err) {
        // Retry with disableWorker if worker blocked (common on strict file:// origins)
        if (!String(err.message || '').includes('scanned')) {
          try {
            const retryTask = global.pdfjsLib.getDocument({
              data: new Uint8Array(buffer),
              disableWorker: true,
              isEvalSupported: false,
            });
            const pdf = await retryTask.promise;
            const chunks = [];
            for (let i = 1; i <= pdf.numPages; i++) {
              const page = await pdf.getPage(i);
              const content = await page.getTextContent();
              chunks.push(content.items.map((it) => it.str || '').join(' '));
            }
            const text = cleanExtractedText(chunks.join('\n\n'));
            if (text.length >= 20) return text;
          } catch (_) {
            // fall through to clear error below
          }
        }
        throw new Error(err.message || 'Could not extract text from PDF.');
      }
    }

    throw new Error('PDF parser library (PDF.js) is offline. Please connect to internet or upload DOCX/TXT.');
  }

  // Pure-JS DOCX fallback using ZIP Central Directory + DecompressionStream
  async function extractDocxFallback(arrayBuffer) {
    const view = new DataView(arrayBuffer);
    const bytes = new Uint8Array(arrayBuffer);
    const decoder = new TextDecoder('utf-8');

    // Locate End of Central Directory signature (0x06054b50)
    let eocdOffset = -1;
    const minSearch = Math.max(0, bytes.length - 65557);
    for (let i = bytes.length - 22; i >= minSearch; i--) {
      if (view.getUint32(i, true) === 0x06054b50) {
        eocdOffset = i;
        break;
      }
    }
    if (eocdOffset === -1) throw new Error('Invalid DOCX archive structure.');

    const cdOffset = view.getUint32(eocdOffset + 16, true);
    const totalEntries = view.getUint16(eocdOffset + 10, true);
    let offset = cdOffset;

    for (let i = 0; i < totalEntries; i++) {
      if (view.getUint32(offset, true) !== 0x02014b50) break;
      const method = view.getUint16(offset + 10, true);
      const compSize = view.getUint32(offset + 20, true);
      const nameLen = view.getUint16(offset + 28, true);
      const extraLen = view.getUint16(offset + 30, true);
      const commentLen = view.getUint16(offset + 32, true);
      const localHeaderOffset = view.getUint32(offset + 42, true);
      const entryName = decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLen));

      if (entryName === 'word/document.xml') {
        const localNameLen = view.getUint16(localHeaderOffset + 26, true);
        const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
        const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
        const compressed = bytes.subarray(dataStart, dataStart + compSize);

        let xmlString = '';
        if (method === 0) {
          xmlString = decoder.decode(compressed);
        } else if (method === 8 && typeof DecompressionStream !== 'undefined') {
          const ds = new DecompressionStream('deflate-raw');
          const writer = ds.writable.getWriter();
          const outPromise = new Response(ds.readable).arrayBuffer();
          await writer.write(compressed);
          await writer.close();
          const decompressed = await outPromise;
          xmlString = decoder.decode(decompressed);
        } else {
          throw new Error('Browser cannot decompress DOCX offline.');
        }

        // Convert Word XML paragraphs & line breaks cleanly to text
        const textWithBreaks = xmlString
          .replace(/<\/w:p>/g, '\n')
          .replace(/<w:br\s*\/?>/g, '\n')
          .replace(/<w:tab\s*\/?>/g, ' ')
          .replace(/<\/w:tc>/g, '  ')
          .replace(/<[^>]+>/g, '');
        return decodeXmlEntities(textWithBreaks);
      }

      offset += 46 + nameLen + extraLen + commentLen;
    }

    throw new Error('No document text found inside DOCX file.');
  }

  function decodeXmlEntities(str) {
    return str
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(parseInt(code, 10)));
  }

  async function parseDOCX(file) {
    const buffer = await file.arrayBuffer();
    if (global.mammoth && typeof global.mammoth.extractRawText === 'function') {
      try {
        const result = await global.mammoth.extractRawText({ arrayBuffer: buffer });
        const cleaned = cleanExtractedText(result.value || '');
        if (cleaned.length > 0) return cleaned;
      } catch (_) {
        // Fallback below
      }
    }
    const fallbackText = await extractDocxFallback(buffer);
    return cleanExtractedText(fallbackText);
  }

  function stripRTF(rtf) {
    return rtf
      .replace(/\\par[d]?/g, '\n')
      .replace(/\\line/g, '\n')
      .replace(/\\tab/g, ' ')
      .replace(/\{\\[^{}]+\}/g, '')
      .replace(/\\'[0-9a-fA-F]{2}/g, ' ')
      .replace(/\\[a-zA-Z]+-?\d* ?/g, '')
      .replace(/[{}]/g, '');
  }

  function cleanExtractedText(raw) {
    return String(raw || '')
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .replace(/\u00a0/g, ' ')
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  async function parseResumeFile(file) {
    const ext = getFileExtension(file.name);
    let text = '';

    if (ext === 'pdf') {
      text = await parsePDF(file);
    } else if (ext === 'docx') {
      text = await parseDOCX(file);
    } else if (ext === 'rtf') {
      const raw = await file.text();
      text = cleanExtractedText(stripRTF(raw));
    } else {
      text = cleanExtractedText(await file.text());
    }

    const meta = extractMetadata(text, file.name);
    return {
      text,
      fileType: ext.toUpperCase() || 'TXT',
      ...meta,
    };
  }

  function cleanNameFromFilename(filename) {
    const base = String(filename || 'Candidate')
      .replace(/\.[^.]+$/, '')
      .replace(/\b(resume|cv|curriculum|vitae|updated|final|new|latest|copy|pdf|doc|docx|v\d+)\b/gi, ' ')
      .replace(/[\(\)\[\]_.-]+/g, ' ')
      .replace(/\b\d+\b/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (!base) return 'Unknown Candidate';
    return base
      .split(' ')
      .slice(0, 4)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
  }

  function looksLikeName(line) {
    const trimmed = line.trim();
    if (trimmed.length < 3 || trimmed.length > 42) return false;
    if (/@|http|www|\d{4,}|resume|curriculum|vitae|profile|summary|objective|education|experience|skills|contact|phone|email|address|linkedin|github/i.test(trimmed)) {
      return false;
    }
    const words = trimmed.split(/\s+/);
    if (words.length < 1 || words.length > 4) return false;
    return words.every((w) => /^[A-Za-z][A-Za-z.'-]*$/.test(w));
  }

  function extractMetadata(text, filename) {
    const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
    const email = emailMatch ? emailMatch[0].toLowerCase() : '';

    let phone = '';
    const phoneCandidates = text.match(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4,5}/g) || [];
    for (const c of phoneCandidates) {
      const digits = c.replace(/\D/g, '');
      if (digits.length >= 10 && digits.length <= 13 && !/^20\d{2}/.test(digits)) {
        phone = c.trim();
        break;
      }
    }

    // Extract candidate name from first non-empty lines or fallback to filename
    let name = '';
    const topLines = text.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 6);
    for (const line of topLines) {
      if (looksLikeName(line)) {
        name = line
          .split(/\s+/)
          .map((w) => w === w.toUpperCase() ? w.charAt(0) + w.slice(1).toLowerCase() : w)
          .join(' ');
        break;
      }
    }
    if (!name) name = cleanNameFromFilename(filename);

    // Experience detection (years)
    let experience = null;
    if (/\bfresher\b|\bentry[\s-]level\b|\b0\s*(?:-\s*1)?\s*(?:years?|yrs?)\b/i.test(text)) {
      experience = 0;
    }
    const expRegex = /(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)\s+(?:of\s+)?(?:experience|exp|working|hands[- ]on|in)/gi;
    let m;
    while ((m = expRegex.exec(text)) !== null) {
      const val = parseFloat(m[1]);
      if (val >= 0 && val <= 40) {
        if (experience === null || val > experience) experience = val;
      }
    }
    if (experience === null) {
      const altExp = text.match(/\bexperience\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)/i);
      if (altExp) {
        const val = parseFloat(altExp[1]);
        if (val >= 0 && val <= 40) experience = val;
      }
    }

    const wordCount = text ? text.split(/\s+/).filter(Boolean).length : 0;

    return { name, email, phone, experience, wordCount };
  }

  global.ResumeParser = {
    isSupportedFile,
    parseResumeFile,
    extractMetadata,
    cleanExtractedText,
  };
})(window);
