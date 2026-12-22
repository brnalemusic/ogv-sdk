import { crc32 } from './zip.js';
export const OGV_MEDIA_SPECS = {
    icon: {
        slot: 'icon',
        field: 'icons.default',
        label: 'Ícone do app/jogo',
        required: true,
        aspectLabel: '1:1',
        aspectRatio: 1,
        aspectTolerance: 0.02,
        minWidth: 256,
        minHeight: 256,
        recommendedWidth: 512,
        recommendedHeight: 512,
        maxWidth: 2048,
        maxHeight: 2048,
        maxBytes: 2 * 1024 * 1024,
        examplePath: 'assets/icon.png',
    },
    maskableIcon: {
        slot: 'maskableIcon',
        field: 'icons.maskable',
        label: 'Ícone adaptável (maskable)',
        required: false,
        aspectLabel: '1:1',
        aspectRatio: 1,
        aspectTolerance: 0.02,
        minWidth: 256,
        minHeight: 256,
        recommendedWidth: 512,
        recommendedHeight: 512,
        maxWidth: 2048,
        maxHeight: 2048,
        maxBytes: 2 * 1024 * 1024,
        examplePath: 'assets/icon-maskable.png',
    },
    cover: {
        slot: 'cover',
        field: 'covers.landscape',
        label: 'Capa horizontal da loja',
        required: true,
        aspectLabel: '16:9',
        aspectRatio: 16 / 9,
        aspectTolerance: 0.03,
        minWidth: 640,
        minHeight: 360,
        recommendedWidth: 1280,
        recommendedHeight: 720,
        maxWidth: 3840,
        maxHeight: 2160,
        maxBytes: 5 * 1024 * 1024,
        examplePath: 'assets/cover.png',
    },
    banner: {
        slot: 'banner',
        field: 'covers.banner',
        label: 'Banner panorâmico da loja',
        required: true,
        aspectLabel: '21:9',
        aspectRatio: 21 / 9,
        aspectTolerance: 0.03,
        minWidth: 1050,
        minHeight: 450,
        recommendedWidth: 1680,
        recommendedHeight: 720,
        maxWidth: 3840,
        maxHeight: 1646,
        maxBytes: 5 * 1024 * 1024,
        examplePath: 'assets/banner.png',
    },
    portraitCover: {
        slot: 'portraitCover',
        field: 'covers.portrait',
        label: 'Capa vertical',
        required: false,
        aspectLabel: '3:4',
        aspectRatio: 3 / 4,
        aspectTolerance: 0.03,
        minWidth: 480,
        minHeight: 640,
        recommendedWidth: 720,
        recommendedHeight: 960,
        maxWidth: 2160,
        maxHeight: 2880,
        maxBytes: 5 * 1024 * 1024,
        examplePath: 'assets/cover-portrait.png',
    },
    screenshot: {
        slot: 'screenshot',
        field: 'screenshots[]',
        label: 'Captura de tela',
        required: false,
        aspectLabel: '16:9',
        aspectRatio: 16 / 9,
        aspectTolerance: 0.03,
        minWidth: 640,
        minHeight: 360,
        recommendedWidth: 1280,
        recommendedHeight: 720,
        maxWidth: 3840,
        maxHeight: 2160,
        maxBytes: 5 * 1024 * 1024,
        examplePath: 'assets/screenshot-1.png',
    },
};
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
export function parsePngInfo(bytes) {
    if (bytes.byteLength < 33) {
        return { ok: false, error: 'Arquivo PNG truncado ou pequeno demais.' };
    }
    for (let i = 0; i < PNG_SIGNATURE.length; i += 1) {
        if (bytes[i] !== PNG_SIGNATURE[i]) {
            return { ok: false, error: 'Assinatura PNG inválida. Envie um arquivo PNG real.' };
        }
    }
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let offset = 8;
    let seenIhdr = false;
    let seenIdat = false;
    let seenIend = false;
    let width = 0;
    let height = 0;
    let bitDepth = 0;
    let colorType = 0;
    while (offset + 12 <= bytes.byteLength) {
        const length = view.getUint32(offset, false);
        const type = String.fromCharCode(bytes[offset + 4]) +
            String.fromCharCode(bytes[offset + 5]) +
            String.fromCharCode(bytes[offset + 6]) +
            String.fromCharCode(bytes[offset + 7]);
        const dataStart = offset + 8;
        const dataEnd = dataStart + length;
        const nextOffset = dataEnd + 4;
        if (nextOffset > bytes.byteLength) {
            return { ok: false, error: `Chunk PNG "${type}" truncado ou corrompido.` };
        }
        if (!seenIhdr) {
            if (type !== 'IHDR' || length !== 13) {
                return { ok: false, error: 'Chunk inicial IHDR ausente ou inválido no PNG.' };
            }
            width = view.getUint32(dataStart, false);
            height = view.getUint32(dataStart + 4, false);
            bitDepth = bytes[dataStart + 8];
            colorType = bytes[dataStart + 9];
            if (width === 0 || height === 0) {
                return { ok: false, error: 'Dimensões inválidas no cabeçalho IHDR do PNG.' };
            }
            seenIhdr = true;
        }
        else if (type === 'IDAT') {
            if (length > 0)
                seenIdat = true;
        }
        else if (type === 'IEND') {
            if (length !== 0) {
                return { ok: false, error: 'Chunk IEND inválido no PNG.' };
            }
            seenIend = true;
            break;
        }
        offset = nextOffset;
    }
    if (!seenIhdr || !seenIdat || !seenIend) {
        return { ok: false, error: 'Estrutura PNG incompleta (IHDR, IDAT ou IEND ausente).' };
    }
    return { ok: true, width, height, bitDepth, colorType };
}
export function validateOgvMediaPath(normalizedPath, field) {
    const errors = [];
    if (!normalizedPath.startsWith('assets/')) {
        errors.push({
            code: 'MANIFEST_MEDIA_NOT_IN_ASSETS',
            field,
            path: normalizedPath,
            message: `O campo "${field}" deve apontar para um arquivo dentro da pasta "assets/" (ex.: "assets/icon.png").`,
        });
    }
    if (!normalizedPath.toLowerCase().endsWith('.png')) {
        errors.push({
            code: 'MANIFEST_MEDIA_NOT_PNG',
            field,
            path: normalizedPath,
            message: `O campo "${field}" deve ser uma imagem PNG (.png). Recebido: "${normalizedPath}".`,
        });
    }
    return errors;
}
export function validateOgvMediaPng(bytes, slot, path, field) {
    const spec = OGV_MEDIA_SPECS[slot];
    const errors = [];
    if (bytes.byteLength > spec.maxBytes) {
        errors.push({
            code: 'MEDIA_FILE_TOO_LARGE',
            field,
            path,
            message: `"${field}" (${path}) excede o limite de ${(spec.maxBytes / (1024 * 1024)).toFixed(0)} MiB.`,
        });
        return { ok: false, errors };
    }
    const parsed = parsePngInfo(bytes);
    if (!parsed.ok) {
        errors.push({
            code: 'MEDIA_INVALID_PNG',
            field,
            path,
            message: `"${field}" (${path}) não é um PNG válido: ${parsed.error}`,
        });
        return { ok: false, errors };
    }
    const { width, height } = parsed;
    if (width < spec.minWidth || height < spec.minHeight) {
        errors.push({
            code: 'MEDIA_RESOLUTION_TOO_LOW',
            field,
            path,
            message: `${field} ("${path}") tem ${width}×${height}, abaixo do mínimo ${spec.minWidth}×${spec.minHeight} (recomendado: ${spec.recommendedWidth}×${spec.recommendedHeight}).`,
        });
    }
    if (width > spec.maxWidth || height > spec.maxHeight) {
        errors.push({
            code: 'MEDIA_RESOLUTION_TOO_HIGH',
            field,
            path,
            message: `${field} ("${path}") tem ${width}×${height}, acima do máximo ${spec.maxWidth}×${spec.maxHeight} (recomendado: ${spec.recommendedWidth}×${spec.recommendedHeight}).`,
        });
    }
    const actualRatio = width / height;
    const relDiff = Math.abs(actualRatio - spec.aspectRatio) / spec.aspectRatio;
    if (relDiff > spec.aspectTolerance) {
        errors.push({
            code: 'MEDIA_INVALID_ASPECT_RATIO',
            field,
            path,
            message: `${field} ("${path}") tem ${width}×${height} (proporção ${actualRatio.toFixed(2)}), mas deve ter proporção ${spec.aspectLabel} (ex.: ${spec.recommendedWidth}×${spec.recommendedHeight}).`,
        });
    }
    return {
        ok: errors.length === 0,
        width,
        height,
        errors,
    };
}
class BitWriter {
    buf = [];
    current = 0;
    bitCount = 0;
    writeBitsLsb(value, count) {
        let v = value;
        for (let i = 0; i < count; i += 1) {
            this.current |= (v & 1) << this.bitCount;
            v >>>= 1;
            this.bitCount += 1;
            if (this.bitCount === 8) {
                this.buf.push(this.current);
                this.current = 0;
                this.bitCount = 0;
            }
        }
    }
    writeBitsMsb(value, count) {
        for (let i = count - 1; i >= 0; i -= 1) {
            this.writeBitsLsb((value >>> i) & 1, 1);
        }
    }
    finish() {
        if (this.bitCount > 0) {
            this.buf.push(this.current);
            this.current = 0;
            this.bitCount = 0;
        }
        return new Uint8Array(this.buf);
    }
}
const LEN_BASE = [
    3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131,
    163, 195, 227, 258,
];
const LEN_EXTRA = [
    0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0,
];
const DIST_BASE = [
    1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049,
    3073, 4097, 6145, 8193, 12289, 16385, 24577,
];
const DIST_EXTRA = [
    0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13,
];
function writeFixedLiteral(bw, sym) {
    if (sym <= 143) {
        bw.writeBitsMsb(0x30 + sym, 8);
    }
    else if (sym <= 255) {
        bw.writeBitsMsb(0x190 + (sym - 144), 9);
    }
    else if (sym <= 279) {
        bw.writeBitsMsb(sym - 256, 7);
    }
    else {
        bw.writeBitsMsb(0xc0 + (sym - 280), 8);
    }
}
function writeFixedMatch(bw, length, distance) {
    let lenIdx = 0;
    for (let i = LEN_BASE.length - 1; i >= 0; i -= 1) {
        if (length >= LEN_BASE[i]) {
            lenIdx = i;
            break;
        }
    }
    writeFixedLiteral(bw, 257 + lenIdx);
    if (LEN_EXTRA[lenIdx] > 0) {
        bw.writeBitsLsb(length - LEN_BASE[lenIdx], LEN_EXTRA[lenIdx]);
    }
    let distIdx = 0;
    for (let i = DIST_BASE.length - 1; i >= 0; i -= 1) {
        if (distance >= DIST_BASE[i]) {
            distIdx = i;
            break;
        }
    }
    bw.writeBitsMsb(distIdx, 5);
    if (DIST_EXTRA[distIdx] > 0) {
        bw.writeBitsLsb(distance - DIST_BASE[distIdx], DIST_EXTRA[distIdx]);
    }
}
function adler32(data) {
    let a = 1;
    let b = 0;
    const MOD = 65521;
    for (let i = 0; i < data.byteLength; i += 1) {
        a = (a + data[i]) % MOD;
        b = (b + a) % MOD;
    }
    return ((b << 16) | a) >>> 0;
}
function zlibCompressFixed(data, rowStride) {
    const bw = new BitWriter();
    bw.writeBitsLsb(1, 1);
    bw.writeBitsLsb(1, 2);
    const len = data.byteLength;
    let i = 0;
    while (i < len) {
        let runLen = 0;
        if (i > 0) {
            const prev = data[i - 1];
            const maxRun = Math.min(258, len - i);
            while (runLen < maxRun && data[i + runLen] === prev) {
                runLen += 1;
            }
        }
        let rowLen = 0;
        if (i >= rowStride && rowStride <= 32768) {
            const maxRow = Math.min(258, len - i);
            while (rowLen < maxRow && data[i + rowLen] === data[i - rowStride + rowLen]) {
                rowLen += 1;
            }
        }
        if (rowLen >= runLen && rowLen >= 4) {
            writeFixedMatch(bw, rowLen, rowStride);
            i += rowLen;
        }
        else if (runLen >= 4) {
            writeFixedMatch(bw, runLen, 1);
            i += runLen;
        }
        else {
            writeFixedLiteral(bw, data[i]);
            i += 1;
        }
    }
    writeFixedLiteral(bw, 256);
    const deflated = bw.finish();
    const out = new Uint8Array(2 + deflated.byteLength + 4);
    out[0] = 0x78;
    out[1] = 0x01;
    out.set(deflated, 2);
    const check = adler32(data);
    const dv = new DataView(out.buffer);
    dv.setUint32(2 + deflated.byteLength, check, false);
    return out;
}
function makePngChunk(type, data) {
    const chunk = new Uint8Array(12 + data.byteLength);
    const view = new DataView(chunk.buffer);
    view.setUint32(0, data.byteLength, false);
    chunk[4] = type.charCodeAt(0);
    chunk[5] = type.charCodeAt(1);
    chunk[6] = type.charCodeAt(2);
    chunk[7] = type.charCodeAt(3);
    chunk.set(data, 8);
    const crc = crc32(chunk.subarray(4, 8 + data.byteLength));
    view.setUint32(8 + data.byteLength, crc, false);
    return chunk;
}
function parseHexColor(hex) {
    const clean = /^#?([0-9a-fA-F]{6})$/.exec(hex.trim());
    if (!clean)
        return [245, 158, 108];
    const n = Number.parseInt(clean[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function seedShift(seed) {
    let h = 0;
    for (let i = 0; i < seed.length; i += 1) {
        h = (h * 31 + seed.charCodeAt(i)) | 0;
    }
    return Math.abs(h);
}
export function createProceduralOgvPng(options) {
    const spec = OGV_MEDIA_SPECS[options.kind];
    const width = spec.recommendedWidth;
    const height = spec.recommendedHeight;
    const [ar, ag, ab] = parseHexColor(options.accentHex ?? '#f59e6c');
    const hash = seedShift(options.seed ?? options.kind);
    const paletteSize = 64;
    const plte = new Uint8Array(paletteSize * 3);
    for (let i = 0; i < 48; i += 1) {
        const t = i / 47;
        const ease = t * t * (3 - 2 * t);
        plte[i * 3] = Math.round(11 + (ar - 11) * ease * 0.72);
        plte[i * 3 + 1] = Math.round(11 + (ag - 11) * ease * 0.72);
        plte[i * 3 + 2] = Math.round(15 + (ab - 15) * ease * 0.72);
    }
    for (let i = 0; i < 16; i += 1) {
        const t = i / 15;
        plte[(48 + i) * 3] = Math.round(ar + (246 - ar) * t);
        plte[(48 + i) * 3 + 1] = Math.round(ag + (243 - ag) * t);
        plte[(48 + i) * 3 + 2] = Math.round(ab + (238 - ab) * t);
    }
    const rowStride = width + 1;
    const raw = new Uint8Array(rowStride * height);
    const cx = options.kind === 'icon'
        ? width * 0.5
        : options.kind === 'banner'
            ? width * (0.62 + ((hash % 15) - 7) * 0.01)
            : width * (0.56 + ((hash % 11) - 5) * 0.01);
    const cy = height * (0.48 + ((hash % 7) - 3) * 0.015);
    const minDim = Math.min(width, height);
    const ringR1 = minDim * (options.kind === 'icon' ? 0.28 : 0.27);
    const ringR2 = minDim * (options.kind === 'icon' ? 0.12 : 0.42);
    const border = Math.max(8, Math.round(minDim * 0.03));
    for (let y = 0; y < height; y += 1) {
        const rowOffset = y * rowStride;
        raw[rowOffset] = 0;
        const dy = y - cy;
        const isTopBottomBorder = y === border || y === border + 1 || y === height - border - 1 || y === height - border - 2;
        for (let x = 0; x < width; x += 1) {
            const dx = x - cx;
            const dist = Math.sqrt(dx * dx + dy * dy);
            const norm = dist / (minDim * (options.kind === 'icon' ? 0.65 : 0.92));
            const glow = Math.max(0, 1 - norm);
            let idx = Math.min(44, Math.floor(glow * glow * 44));
            if (Math.abs(dist - ringR1) < (options.kind === 'icon' ? 14 : 6)) {
                idx = 52;
            }
            else if (options.kind === 'icon' && dist < ringR2) {
                idx = 46;
            }
            else if (options.kind !== 'icon' && Math.abs(dist - ringR2) < 3) {
                idx = 30;
            }
            if ((isTopBottomBorder && x >= border && x < width - border) ||
                (y >= border &&
                    y < height - border &&
                    (x === border || x === border + 1 || x === width - border - 1 || x === width - border - 2))) {
                idx = Math.max(idx, 18);
            }
            raw[rowOffset + 1 + x] = idx;
        }
    }
    const ihdr = new Uint8Array(13);
    const ihdrView = new DataView(ihdr.buffer);
    ihdrView.setUint32(0, width, false);
    ihdrView.setUint32(4, height, false);
    ihdr[8] = 8;
    ihdr[9] = 3;
    ihdr[10] = 0;
    ihdr[11] = 0;
    ihdr[12] = 0;
    const idat = zlibCompressFixed(raw, rowStride);
    const chunks = [
        new Uint8Array(PNG_SIGNATURE),
        makePngChunk('IHDR', ihdr),
        makePngChunk('PLTE', plte),
        makePngChunk('IDAT', idat),
        makePngChunk('IEND', new Uint8Array(0)),
    ];
    const totalLen = chunks.reduce((sum, c) => sum + c.byteLength, 0);
    const out = new Uint8Array(totalLen);
    let pos = 0;
    for (const c of chunks) {
        out.set(c, pos);
        pos += c.byteLength;
    }
    return out;
}
