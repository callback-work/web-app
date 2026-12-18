export class ReadError extends Error {
  code: 'scan' | 'format' | 'tooBig' | 'broken';

  constructor(code: 'scan' | 'format' | 'tooBig' | 'broken') {
    super(code);
    this.name = 'ReadError';
    this.code = code;
  }
}

const MAX = 10 * 1024 * 1024;

export async function readResumeFile(f: File): Promise<string> {
  if (f.size > MAX) {
    throw new ReadError('tooBig');
  }
  if (f.type.startsWith('image/')) {
    throw new ReadError('scan');
  }
  const ext = f.name.toLowerCase().split('.').pop();
  let text: string;
  try {
    if (ext === 'pdf' || f.type === 'application/pdf') {
      text = await readPdf(f);
    } else if (ext === 'docx') {
      text = await readDocx(f);
    } else if (ext === 'txt' || f.type === 'text/plain') {
      text = await f.text();
    } else {
      throw new ReadError('format');
    }
  } catch (error) {
    if (error instanceof ReadError) {
      throw error;
    }
    throw new ReadError('broken');
  }
  const clean = text
    .replaceAll(/[ \t]+\n/g, '\n')
    .replaceAll(/\n{3,}/g, '\n\n')
    .trim();
  if (clean.replaceAll(/\s/g, '').length < 40) {
    throw new ReadError(ext === 'pdf' ? 'scan' : 'broken');
  }
  return clean;
}

async function readPdf(f: File): Promise<string> {
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const task = pdfjs.getDocument({ data: new Uint8Array(await f.arrayBuffer()) });
  const doc = await task.promise;
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i += 1) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    pages.push(
      content.items.map((it) => ('str' in it ? it.str + (it.hasEOL ? '\n' : '') : '')).join(''),
    );
  }
  await task.destroy();
  return pages.join('\n\n');
}

async function readDocx(f: File): Promise<string> {
  const buf = new Uint8Array(await f.arrayBuffer());
  const view = new DataView(buf.buffer);
  let end = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65_557); i -= 1) {
    if (view.getUint32(i, true) === 0x06_05_4b_50) {
      end = i;
      break;
    }
  }
  if (end < 0) {
    throw new ReadError('broken');
  }
  const count = view.getUint16(end + 10, true);
  let p = view.getUint32(end + 16, true);
  for (let n = 0; n < count && view.getUint32(p, true) === 0x02_01_4b_50; n += 1) {
    const method = view.getUint16(p + 10, true);
    const size = view.getUint32(p + 20, true);
    const nameLen = view.getUint16(p + 28, true);
    const skip = view.getUint16(p + 30, true) + view.getUint16(p + 32, true);
    const local = view.getUint32(p + 42, true);
    const name = new TextDecoder().decode(buf.subarray(p + 46, p + 46 + nameLen));
    if (name === 'word/document.xml') {
      const start =
        local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      const raw = buf.subarray(start, start + size);
      const xml =
        method === 0
          ? raw
          : new Uint8Array(
              await new Response(
                new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')),
              ).arrayBuffer(),
            );
      return docxText(new TextDecoder().decode(xml));
    }
    p += 46 + nameLen + skip;
  }
  throw new ReadError('broken');
}

function docxText(xml: string): string {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const lines: string[] = [];
  for (const para of doc.getElementsByTagNameNS(W, 'p')) {
    let line = '';
    for (const el of para.querySelectorAll('*')) {
      if (el.namespaceURI !== W) {
        continue;
      }
      if (el.localName === 't') {
        line += el.textContent ?? '';
      } else if (el.localName === 'tab') {
        line += '\t';
      } else if (el.localName === 'br') {
        line += '\n';
      }
    }
    const listed = para.getElementsByTagNameNS(W, 'numPr').length > 0;
    lines.push(listed && line.trim() ? `• ${line.trim()}` : line);
  }
  return lines.join('\n');
}
