import { describe, expect, it, vi } from 'vitest';
import { buildDocx, downloadBlob } from './docx';

interface Entry {
  name: string;
  data: Uint8Array;
  crc: number;
}

function unzip(buf: Uint8Array): { entries: Entry[]; count: number } {
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const entries: Entry[] = [];
  let p = 0;
  while (v.getUint32(p, true) === 0x04_03_4b_50) {
    const crc = v.getUint32(p + 14, true);
    const size = v.getUint32(p + 18, true);
    const nameLen = v.getUint16(p + 26, true);
    const name = new TextDecoder().decode(buf.slice(p + 30, p + 30 + nameLen));
    const data = buf.slice(p + 30 + nameLen, p + 30 + nameLen + size);
    entries.push({ name, data, crc });
    p += 30 + nameLen + size;
  }
  const end = buf.length - 22;
  expect(v.getUint32(end, true)).toBe(0x06_05_4b_50);
  expect(v.getUint32(end + 16, true)).toBe(p);
  return { entries, count: v.getUint16(end + 10, true) };
}

function crc32(b: Uint8Array) {
  let c = 0xff_ff_ff_ff;
  for (const x of b) {
    c ^= x;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xed_b8_83_20 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xff_ff_ff_ff) >>> 0;
}

const read = async (b: Blob) => new Uint8Array(await b.arrayBuffer());

describe('buildDocx', () => {
  it('builds a stored zip with the three docx parts', async () => {
    const blob = buildDocx([{ kind: 'title', text: 'Резюме' }]);
    expect(blob.type).toBe(
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    );
    const { entries, count } = unzip(await read(blob));
    expect(count).toBe(3);
    expect(entries.map((e) => e.name)).toStrictEqual([
      '[Content_Types].xml',
      '_rels/.rels',
      'word/document.xml',
    ]);
    for (const e of entries) {
      expect(e.crc).toBe(crc32(e.data));
    }
  });

  it('renders each block kind and escapes xml', async () => {
    const blob = buildDocx([
      { kind: 'title', text: 'Иван <Dev>' },
      { kind: 'heading', text: 'Опыт & навыки' },
      { kind: 'text', text: 'SQL' },
      { kind: 'muted', text: '2024' },
      { kind: 'bullet', text: 'Пункт' },
    ]);
    const doc = new TextDecoder().decode(unzip(await read(blob)).entries[2].data);
    expect(doc).toContain('Иван &lt;Dev&gt;');
    expect(doc).toContain('Опыт &amp; навыки');
    expect(doc).toContain('• Пункт');
    expect(doc).toContain('<w:ind w:left="284"/>');
    expect(doc).toContain('<w:color w:val="495767"/>');
    expect(doc.match(/<w:b\/>/g)).toHaveLength(2);
    expect(doc).toContain('<w:sz w:val="36"/>');
    expect(doc.match(/<w:p>/g)).toHaveLength(5);
  });

  it('builds an empty document', async () => {
    const doc = new TextDecoder().decode(unzip(await read(buildDocx([]))).entries[2].data);
    expect(doc).toContain('<w:body><w:sectPr>');
  });
});

describe('downloadBlob', () => {
  it('clicks a download link and revokes the url later', () => {
    vi.useFakeTimers();
    const create = vi.fn<(b: Blob) => string>(() => 'blob:x');
    const revoke = vi.fn<(url: string) => void>();
    vi.stubGlobal(
      'URL',
      class extends URL {
        static createObjectURL = create;
        static revokeObjectURL = revoke;
      },
    );
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      expect(this.download).toBe('cv.docx');
      expect(this.href).toBe('blob:x');
    });
    const blob = new Blob(['x']);
    downloadBlob(blob, 'cv.docx');
    expect(create).toHaveBeenCalledWith(blob);
    expect(click).toHaveBeenCalledOnce();
    expect(revoke).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(revoke).toHaveBeenCalledWith('blob:x');
    vi.useRealTimers();
  });
});
