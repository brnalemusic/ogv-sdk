/** Minimal PNG reader, resizer and writer for store media. No dependencies. */
import { deflateSync, inflateSync } from 'node:zlib';
import { crc32 } from '../format/zip.js';
import { CliError } from './output.js';
const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const MAX_PIXELS = 64_000_000;
const CHANNELS = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
const invalid = (message) => new CliError(message, 'MEDIA_INVALID_PNG');
export function decodePng(bytes) {
    if (SIGNATURE.some((value, i) => bytes[i] !== value))
        throw invalid('A arte não é um arquivo PNG.');
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let width = 0;
    let height = 0;
    let depth = 0;
    let type = 0;
    let palette = new Uint8Array();
    let transparency = new Uint8Array();
    const idat = [];
    for (let at = 8; at + 12 <= bytes.byteLength;) {
        const length = view.getUint32(at);
        const name = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
        const start = at + 8;
        if (start + length + 4 > bytes.byteLength)
            throw invalid('O PNG está truncado.');
        const body = bytes.slice(start, start + length);
        if (name === 'IHDR') {
            width = view.getUint32(start);
            height = view.getUint32(start + 4);
            depth = bytes[start + 8];
            type = bytes[start + 9];
            if (bytes[start + 12] !== 0)
                throw invalid('PNG entrelaçado não é suportado. Exporte sem "interlace".');
        }
        else if (name === 'PLTE')
            palette = body;
        else if (name === 'tRNS')
            transparency = body;
        else if (name === 'IDAT')
            idat.push(body);
        else if (name === 'IEND')
            break;
        at = start + length + 4;
    }
    const channels = CHANNELS[type];
    if (!width || !height || !channels || !idat.length)
        throw invalid('O PNG está incompleto.');
    if (width * height > MAX_PIXELS)
        throw invalid('A arte é grande demais.');
    const bitsPerPixel = channels * depth;
    const stride = Math.ceil((width * bitsPerPixel) / 8);
    const pixelBytes = Math.max(1, bitsPerPixel >> 3);
    let raw;
    try {
        raw = inflateSync(Buffer.concat(idat), { maxOutputLength: (stride + 1) * height });
    }
    catch {
        throw invalid('Os dados do PNG estão corrompidos.');
    }
    if (raw.byteLength < (stride + 1) * height)
        throw invalid('O PNG está truncado.');
    const rows = new Uint8Array(stride * height);
    for (let y = 0; y < height; y += 1) {
        const filter = raw[y * (stride + 1)];
        const from = y * (stride + 1) + 1;
        const to = y * stride;
        for (let x = 0; x < stride; x += 1) {
            const left = x >= pixelBytes ? rows[to + x - pixelBytes] : 0;
            const up = y > 0 ? rows[to + x - stride] : 0;
            const corner = y > 0 && x >= pixelBytes ? rows[to + x - stride - pixelBytes] : 0;
            let predicted = 0;
            if (filter === 1)
                predicted = left;
            else if (filter === 2)
                predicted = up;
            else if (filter === 3)
                predicted = (left + up) >> 1;
            else if (filter === 4) {
                const p = left + up - corner;
                const [a, b, c] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - corner)];
                predicted = a <= b && a <= c ? left : b <= c ? up : corner;
            }
            rows[to + x] = raw[from + x] + predicted;
        }
    }
    const max = 2 ** Math.min(depth, 8) - 1;
    // 16-bit samples keep only the high byte.
    const sample = (y, index) => {
        if (depth >= 8)
            return rows[y * stride + index * (depth >> 3)];
        const bit = index * depth;
        return (rows[y * stride + (bit >> 3)] >> (8 - depth - (bit & 7))) & max;
    };
    const key = (index) => (transparency.length > index * 2 + 1 ? transparency[index * 2 + (depth === 16 ? 0 : 1)] : -1);
    const data = new Uint8Array(width * height * 4);
    for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
            const at = (y * width + x) * 4;
            const first = sample(y, x * channels);
            if (type === 3) {
                data.set(palette.subarray(first * 3, first * 3 + 3), at);
                data[at + 3] = transparency[first] ?? 255;
            }
            else if (type === 0 || type === 4) {
                data.fill(Math.round((first * 255) / max), at, at + 3);
                data[at + 3] = type === 4 ? sample(y, x * channels + 1) : first === key(0) ? 0 : 255;
            }
            else {
                const green = sample(y, x * channels + 1);
                const blue = sample(y, x * channels + 2);
                data[at] = first;
                data[at + 1] = green;
                data[at + 2] = blue;
                data[at + 3] = type === 6 ? sample(y, x * channels + 3) : first === key(0) && green === key(1) && blue === key(2) ? 0 : 255;
            }
        }
    }
    return { width, height, data };
}
/** Fill the target size, cropping the excess equally from both sides. Averages when shrinking. */
export function resizeToCover(image, width, height) {
    const scale = Math.max(width / image.width, height / image.height);
    const cropWidth = width / scale;
    const cropHeight = height / scale;
    const offsetX = (image.width - cropWidth) / 2;
    const offsetY = (image.height - cropHeight) / 2;
    const samples = Math.min(8, Math.max(2, Math.ceil(1 / scale)));
    const data = new Uint8Array(width * height * 4);
    for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
            let red = 0;
            let green = 0;
            let blue = 0;
            let alpha = 0;
            for (let j = 0; j < samples; j += 1) {
                const sy = Math.min(image.height - 1, Math.floor(offsetY + (y + (j + 0.5) / samples) / scale));
                for (let i = 0; i < samples; i += 1) {
                    const sx = Math.min(image.width - 1, Math.floor(offsetX + (x + (i + 0.5) / samples) / scale));
                    const at = (sy * image.width + sx) * 4;
                    const a = image.data[at + 3];
                    // Weighted by alpha, so transparent pixels do not darken the edges.
                    red += image.data[at] * a;
                    green += image.data[at + 1] * a;
                    blue += image.data[at + 2] * a;
                    alpha += a;
                }
            }
            const at = (y * width + x) * 4;
            if (alpha) {
                data[at] = Math.round(red / alpha);
                data[at + 1] = Math.round(green / alpha);
                data[at + 2] = Math.round(blue / alpha);
                data[at + 3] = Math.round(alpha / (samples * samples));
            }
        }
    }
    return { width, height, data };
}
function chunk(name, body) {
    const content = Buffer.concat([Buffer.from(name, 'latin1'), body]);
    const out = Buffer.alloc(content.byteLength + 8);
    out.writeUInt32BE(body.byteLength, 0);
    content.copy(out, 4);
    out.writeUInt32BE(crc32(new Uint8Array(content)) >>> 0, content.byteLength + 4);
    return out;
}
export function encodePng(image) {
    const { width, height, data } = image;
    let opaque = true;
    for (let i = 3; i < data.length && opaque; i += 4)
        opaque = data[i] === 255;
    const channels = opaque ? 3 : 4;
    const stride = width * channels;
    const raw = Buffer.alloc((stride + 1) * height);
    const current = new Uint8Array(stride);
    let previous = new Uint8Array(stride);
    for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
            for (let c = 0; c < channels; c += 1)
                current[x * channels + c] = data[(y * width + x) * 4 + c];
        }
        // The Up filter is simple and compresses artwork well.
        raw[y * (stride + 1)] = 2;
        for (let i = 0; i < stride; i += 1)
            raw[y * (stride + 1) + 1 + i] = current[i] - previous[i];
        previous = Uint8Array.from(current);
    }
    const header = Buffer.alloc(13);
    header.writeUInt32BE(width, 0);
    header.writeUInt32BE(height, 4);
    header.set([8, opaque ? 2 : 6, 0, 0, 0], 8);
    return new Uint8Array(Buffer.concat([Buffer.from(SIGNATURE), chunk('IHDR', header), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', new Uint8Array())]));
}
