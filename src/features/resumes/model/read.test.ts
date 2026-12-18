import { describe, it, expect, vi, beforeEach } from 'vitest';
import { deflateRawSync } from 'node:zlib';
import { buildDocx } from '@/shared/lib/docx';
import type * as PdfJs from 'pdfjs-dist';
import { readResumeFile, ReadError } from './read';

const pdf = vi.hoisted(() => ({
  pages: [] as Array<Array<{ str: string; hasEOL?: boolean }>>,
  fail: false,
  destroyed: 0,
}));
vi.mock(import('pdfjs-dist'), () => {
  const mock = {
    GlobalWorkerOptions: { workerSrc: '' },
    getDocument: () => ({
      promise: pdf.fail
        ? Promise.reject(new Error('Invalid PDF'))
        : Promise.resolve({
            numPages: pdf.pages.length,
            getPage: async (i: number) => ({
              getTextContent: async () => ({ items: [...pdf.pages[i - 1], { type: 'marked' }] }),
            }),
          }),
      destroy: async () => {
        pdf.destroyed += 1;
      },
    }),
  };
  return mock as unknown as Partial<typeof PdfJs>;
});
vi.mock(import('pdfjs-dist/build/pdf.worker.min.mjs?url'), () => ({ default: 'worker.js' }));

const LONG = 'Аналитик данных. Собирал отчёты в Power BI для отдела закупок.';
const codeOf = async (f: File) => {
  try {
    await readResumeFile(f);
  } catch (error) {
    expect(error).toBeInstanceOf(ReadError);
    return (error as ReadError).code;
  }
  return 'ok';
};

function deflatedDocx(xml: string): File {
  const raw = new TextEncoder().encode(xml);
  const data = new Uint8Array(deflateRawSync(raw));
  const name = new TextEncoder().encode('word/document.xml');
  const local = new DataView(new ArrayBuffer(30));
  local.setUint32(0, 0x04_03_4b_50, true);
  local.setUint16(8, 8, true);
  local.setUint32(18, data.length, true);
  local.setUint32(22, raw.length, true);
  local.setUint16(26, name.length, true);
  const cen = new DataView(new ArrayBuffer(46));
  cen.setUint32(0, 0x02_01_4b_50, true);
  cen.setUint16(10, 8, true);
  cen.setUint32(20, data.length, true);
  cen.setUint32(24, raw.length, true);
  cen.setUint16(28, name.length, true);
  const offset = 30 + name.length + data.length;
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06_05_4b_50, true);
  end.setUint16(8, 1, true);
  end.setUint16(10, 1, true);
  end.setUint32(12, 46 + name.length, true);
  end.setUint32(16, offset, true);
  return new File([local.buffer, name, data, cen.buffer, name, end.buffer], 'cv.docx');
}

if (!('stream' in Blob.prototype)) {
  Object.defineProperty(Blob.prototype, 'stream', {
    configurable: true,
    value(this: Blob) {
      return new ReadableStream({
        start: async (c) => {
          c.enqueue(new Uint8Array(await this.arrayBuffer()));
          c.close();
        },
      });
    },
  });
}

beforeEach(() => {
  pdf.pages = [];
  pdf.fail = false;
  pdf.destroyed = 0;
});

describe('readResumeFile', () => {
  it('reads plain text and tidies blank lines', async () => {
    const f = new File([`${LONG}   \n\n\n\n\nОпыт работы  \nАльфа Лаб`], 'cv.txt', {
      type: 'text/plain',
    });
    await expect(readResumeFile(f)).resolves.toBe(`${LONG}\n\nОпыт работы\nАльфа Лаб`);
  });

  it('rejects files over 10 MB', async () => {
    const f = new File(['x'], 'cv.txt');
    Object.defineProperty(f, 'size', { value: 11 * 1024 * 1024 });
    await expect(codeOf(f)).resolves.toBe('tooBig');
  });

  it('rejects images as scans and unknown formats', async () => {
    await expect(codeOf(new File(['x'], 'cv.png', { type: 'image/png' }))).resolves.toBe('scan');
    await expect(codeOf(new File(['x'], 'cv.rtf', { type: 'application/rtf' }))).resolves.toBe(
      'format',
    );
  });

  it('rejects text that is too short', async () => {
    await expect(codeOf(new File(['Иван Петров'], 'cv.txt'))).resolves.toBe('broken');
  });

  it('reads a stored docx with paragraphs, tabs and list bullets', async () => {
    const blob = buildDocx([
      { kind: 'title', text: 'Иван Петров' },
      { kind: 'heading', text: 'Опыт' },
      { kind: 'text', text: LONG },
    ]);
    const text = await blob.text();
    const xml = text.includes('w:document');
    expect(xml).toBe(true);
    await expect(readResumeFile(new File([blob], 'Резюме.DOCX'))).resolves.toBe(
      `Иван Петров\nОпыт\n${LONG}`,
    );
  });

  it('reads a deflated docx and marks numbered paragraphs', async () => {
    const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    const xml = `<?xml version="1.0"?><w:document xmlns:w="${W}"><w:body>
      <w:p><w:r><w:t>Опыт</w:t><w:tab/><w:t>2024</w:t></w:r></w:p>
      <w:p><w:pPr><w:numPr><w:ilvl w:val="0"/></w:numPr></w:pPr><w:r><w:t xml:space="preserve"> ${LONG} </w:t></w:r></w:p>
      <w:p><w:r><w:t>Строка</w:t><w:br/><w:t>вторая</w:t></w:r></w:p>
    </w:body></w:document>`;
    await expect(readResumeFile(deflatedDocx(xml))).resolves.toBe(
      `Опыт\t2024\n• ${LONG}\nСтрока\nвторая`,
    );
  });

  it('calls a broken docx broken', async () => {
    await expect(
      codeOf(new File(['not a zip at all, just some text here'], 'cv.docx')),
    ).resolves.toBe('broken');
  });

  it('reads pdf text page by page', async () => {
    pdf.pages = [[{ str: 'Иван Петров', hasEOL: true }, { str: LONG }], [{ str: 'Навыки: SQL' }]];
    await expect(
      readResumeFile(new File(['%PDF'], 'cv.pdf', { type: 'application/pdf' })),
    ).resolves.toBe(`Иван Петров\n${LONG}\n\nНавыки: SQL`);
    expect(pdf.destroyed).toBe(1);
  });

  it('calls a pdf without text a scan', async () => {
    pdf.pages = [[{ str: ' ' }], [{ str: '' }]];
    await expect(codeOf(new File(['%PDF'], 'scan.pdf'))).resolves.toBe('scan');
  });

  it('calls an unreadable pdf broken', async () => {
    pdf.fail = true;
    await expect(codeOf(new File(['%PDF'], 'cv.pdf'))).resolves.toBe('broken');
  });
});
