import { MAX_ARCHIVE_ENTRIES, MAX_ARCHIVE_PATH_LENGTH, MAX_COMPRESSION_RATIO, MAX_PACKAGE_COMPRESSED_BYTES, MAX_PACKAGE_UNCOMPRESSED_BYTES, MAX_SINGLE_FILE_BYTES, } from '../constants.js';
export const DEFAULT_ZIP_SECURITY_LIMITS = {
    maxCompressedBytes: MAX_PACKAGE_COMPRESSED_BYTES,
    maxTotalUncompressedBytes: MAX_PACKAGE_UNCOMPRESSED_BYTES,
    maxSingleFileBytes: MAX_SINGLE_FILE_BYTES,
    maxEntries: MAX_ARCHIVE_ENTRIES,
    maxCompressionRatio: MAX_COMPRESSION_RATIO,
};
const SIG_LOCAL_FILE_HEADER = 0x04034b50;
const SIG_CENTRAL_DIR_HEADER = 0x02014b50;
const SIG_END_OF_CENTRAL_DIR = 0x06054b50;
const ZIP_METHOD_STORE = 0;
const ZIP_METHOD_DEFLATE = 8;
const ZIP_FLAG_ENCRYPTED = 0x0001;
const ZIP_FLAG_UTF8 = 0x0800;
// Fixed deterministic DOS timestamp: 1980-01-01 00:00:00
const FIXED_DOS_TIME = 0x0000;
const FIXED_DOS_DATE = 0x0021;
const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i += 1) {
        let c = i;
        for (let j = 0; j < 8; j += 1) {
            c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        }
        table[i] = c >>> 0;
    }
    return table;
})();
export function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.byteLength; i += 1) {
        c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
}
export async function computeSha256Hex(bytes) {
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', copy.buffer);
    const out = new Uint8Array(digest);
    let hex = '';
    for (let i = 0; i < out.length; i += 1) {
        hex += out[i].toString(16).padStart(2, '0');
    }
    return hex;
}
export function normalizeArchivePath(rawPath) {
    if (typeof rawPath !== 'string' || rawPath.length === 0) {
        return { ok: false, error: 'Caminho de arquivo vazio.' };
    }
    if (rawPath.length > MAX_ARCHIVE_PATH_LENGTH) {
        return { ok: false, error: `Caminho excede ${MAX_ARCHIVE_PATH_LENGTH} caracteres.` };
    }
    // Reject null bytes and ASCII control characters
    for (let i = 0; i < rawPath.length; i += 1) {
        const code = rawPath.charCodeAt(i);
        if (code <= 0x1f || code === 0x7f) {
            return { ok: false, error: 'Caminho contém caracteres de controle inválidos.' };
        }
    }
    if (rawPath.includes('\\')) {
        return { ok: false, error: 'Caminho não pode conter barras invertidas (\\).' };
    }
    if (rawPath.startsWith('/')) {
        return { ok: false, error: 'Caminho absoluto não é permitido.' };
    }
    if (/^[a-zA-Z]:/.test(rawPath)) {
        return { ok: false, error: 'Letras de unidade Windows não são permitidas.' };
    }
    let cleaned = rawPath;
    while (cleaned.startsWith('./')) {
        cleaned = cleaned.slice(2);
    }
    if (!cleaned || cleaned.endsWith('/')) {
        return { ok: false, error: 'Caminho aponta para um diretório ou é inválido.' };
    }
    const segments = cleaned.split('/');
    for (const seg of segments) {
        if (!seg || seg === '.' || seg === '..') {
            return { ok: false, error: `Segmento de caminho inválido ou travessia detectada: "${rawPath}".` };
        }
    }
    return { ok: true, path: segments.join('/') };
}
async function compressDeflateRaw(data) {
    if (typeof CompressionStream === 'undefined') {
        return null;
    }
    try {
        const copy = new Uint8Array(data.byteLength);
        copy.set(data);
        const cs = new CompressionStream('deflate-raw');
        const writer = cs.writable.getWriter();
        const writePromise = writer.write(copy).then(() => writer.close());
        const reader = cs.readable.getReader();
        const chunks = [];
        let total = 0;
        while (true) {
            const { done, value } = await reader.read();
            if (done)
                break;
            if (value) {
                chunks.push(value);
                total += value.byteLength;
            }
        }
        await writePromise;
        const out = new Uint8Array(total);
        let offset = 0;
        for (const ch of chunks) {
            out.set(ch, offset);
            offset += ch.byteLength;
        }
        return out;
    }
    catch {
        return null;
    }
}
async function inflateRawWithLimit(compressed, maxOutputBytes) {
    if (typeof DecompressionStream === 'undefined') {
        return {
            ok: false,
            code: 'DEFLATE_UNSUPPORTED',
            error: 'Este ambiente não suporta DecompressionStream(deflate-raw).',
        };
    }
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    const reader = ds.readable.getReader();
    const copy = new Uint8Array(compressed.byteLength);
    copy.set(compressed);
    const chunks = [];
    let total = 0;
    let aborted = false;
    const writePromise = writer
        .write(copy)
        .then(() => writer.close())
        .catch((err) => {
        if (!aborted)
            throw err;
    });
    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done)
                break;
            if (value) {
                total += value.byteLength;
                if (total > maxOutputBytes) {
                    aborted = true;
                    await reader.cancel().catch(() => { });
                    await writer.abort().catch(() => { });
                    return {
                        ok: false,
                        code: 'ZIP_BOMB_SIZE_EXCEEDED',
                        error: `Arquivo descomprimido excede o limite de segurança (${maxOutputBytes} bytes).`,
                    };
                }
                chunks.push(value);
            }
        }
        await writePromise;
    }
    catch {
        return {
            ok: false,
            code: 'ZIP_DECOMPRESS_FAILED',
            error: 'Falha ao descomprimir entrada deflate do pacote.',
        };
    }
    const out = new Uint8Array(total);
    let offset = 0;
    for (const ch of chunks) {
        out.set(ch, offset);
        offset += ch.byteLength;
    }
    return { ok: true, data: out };
}
function concatUint8Arrays(parts) {
    let total = 0;
    for (const p of parts)
        total += p.byteLength;
    const out = new Uint8Array(total);
    let offset = 0;
    for (const p of parts) {
        out.set(p, offset);
        offset += p.byteLength;
    }
    return out;
}
export async function createZipArchive(entries) {
    const encoder = new TextEncoder();
    const normalizedMap = new Map();
    for (const entry of entries) {
        const norm = normalizeArchivePath(entry.path);
        if (!norm.ok) {
            throw new Error(`Invalid archive entry path "${entry.path}": ${norm.error}`);
        }
        if (normalizedMap.has(norm.path)) {
            throw new Error(`Duplicate archive entry path: "${norm.path}"`);
        }
        normalizedMap.set(norm.path, { ...entry, path: norm.path });
    }
    const sorted = Array.from(normalizedMap.values()).sort((a, b) => a.path.localeCompare(b.path, 'en'));
    const localParts = [];
    const centralParts = [];
    let localOffset = 0;
    for (const entry of sorted) {
        const nameBytes = encoder.encode(entry.path);
        const uncompressed = entry.data;
        const checksum = crc32(uncompressed);
        const wantsCompress = entry.compress !== false && uncompressed.byteLength > 64;
        let method = ZIP_METHOD_STORE;
        let payload = uncompressed;
        if (wantsCompress) {
            const deflated = await compressDeflateRaw(uncompressed);
            if (deflated && deflated.byteLength < uncompressed.byteLength) {
                method = ZIP_METHOD_DEFLATE;
                payload = deflated;
            }
        }
        // Local File Header (30 bytes + name)
        const lfh = new Uint8Array(30 + nameBytes.byteLength);
        const lfhView = new DataView(lfh.buffer);
        lfhView.setUint32(0, SIG_LOCAL_FILE_HEADER, true);
        lfhView.setUint16(4, 20, true); // version needed: 2.0
        lfhView.setUint16(6, ZIP_FLAG_UTF8, true);
        lfhView.setUint16(8, method, true);
        lfhView.setUint16(10, FIXED_DOS_TIME, true);
        lfhView.setUint16(12, FIXED_DOS_DATE, true);
        lfhView.setUint32(14, checksum, true);
        lfhView.setUint32(18, payload.byteLength, true);
        lfhView.setUint32(22, uncompressed.byteLength, true);
        lfhView.setUint16(26, nameBytes.byteLength, true);
        lfhView.setUint16(28, 0, true);
        lfh.set(nameBytes, 30);
        localParts.push(lfh, payload);
        // Central Directory Header (46 bytes + name)
        const cdh = new Uint8Array(46 + nameBytes.byteLength);
        const cdhView = new DataView(cdh.buffer);
        cdhView.setUint32(0, SIG_CENTRAL_DIR_HEADER, true);
        cdhView.setUint16(4, 0x0314, true); // version made by: Unix 2.0
        cdhView.setUint16(6, 20, true); // version needed: 2.0
        cdhView.setUint16(8, ZIP_FLAG_UTF8, true);
        cdhView.setUint16(10, method, true);
        cdhView.setUint16(12, FIXED_DOS_TIME, true);
        cdhView.setUint16(14, FIXED_DOS_DATE, true);
        cdhView.setUint32(16, checksum, true);
        cdhView.setUint32(20, payload.byteLength, true);
        cdhView.setUint32(24, uncompressed.byteLength, true);
        cdhView.setUint16(28, nameBytes.byteLength, true);
        cdhView.setUint16(30, 0, true); // extra len
        cdhView.setUint16(32, 0, true); // comment len
        cdhView.setUint16(34, 0, true); // disk start
        cdhView.setUint16(36, 0, true); // internal attr
        cdhView.setUint32(38, 0o100644 << 16, true); // regular file rw-r--r--
        cdhView.setUint32(42, localOffset, true);
        cdh.set(nameBytes, 46);
        centralParts.push(cdh);
        localOffset += lfh.byteLength + payload.byteLength;
    }
    const centralDir = concatUint8Arrays(centralParts);
    const eocd = new Uint8Array(22);
    const eocdView = new DataView(eocd.buffer);
    eocdView.setUint32(0, SIG_END_OF_CENTRAL_DIR, true);
    eocdView.setUint16(4, 0, true);
    eocdView.setUint16(6, 0, true);
    eocdView.setUint16(8, sorted.length, true);
    eocdView.setUint16(10, sorted.length, true);
    eocdView.setUint32(12, centralDir.byteLength, true);
    eocdView.setUint32(16, localOffset, true);
    eocdView.setUint16(20, 0, true);
    return concatUint8Arrays([...localParts, centralDir, eocd]);
}
function findEocdOffset(bytes) {
    const minOffset = Math.max(0, bytes.byteLength - 65557);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    for (let i = bytes.byteLength - 22; i >= minOffset; i -= 1) {
        if (view.getUint32(i, true) === SIG_END_OF_CENTRAL_DIR) {
            return i;
        }
    }
    return -1;
}
export async function extractZipArchive(zipBytes, customLimits) {
    const limits = {
        ...DEFAULT_ZIP_SECURITY_LIMITS,
        ...(customLimits ?? {}),
    };
    const fail = (errorCode, error) => ({
        ok: false,
        files: new Map(),
        entries: [],
        compressedBytes: zipBytes.byteLength,
        uncompressedBytes: 0,
        errorCode,
        error,
    });
    if (!(zipBytes instanceof Uint8Array) || zipBytes.byteLength < 22) {
        return fail('ZIP_INVALID', 'Arquivo ZIP/OGV muito pequeno ou corrompido.');
    }
    if (zipBytes.byteLength > limits.maxCompressedBytes) {
        return fail('ZIP_TOO_LARGE', `Pacote comprimido excede o limite de ${limits.maxCompressedBytes} bytes.`);
    }
    const eocdOffset = findEocdOffset(zipBytes);
    if (eocdOffset < 0) {
        return fail('ZIP_NO_EOCD', 'Assinatura EOCD ausente. Arquivo não é um ZIP/.ogv válido.');
    }
    const view = new DataView(zipBytes.buffer, zipBytes.byteOffset, zipBytes.byteLength);
    const diskNum = view.getUint16(eocdOffset + 4, true);
    const cdDisk = view.getUint16(eocdOffset + 6, true);
    const totalEntries = view.getUint16(eocdOffset + 10, true);
    const cdSize = view.getUint32(eocdOffset + 12, true);
    const cdOffset = view.getUint32(eocdOffset + 16, true);
    if (diskNum !== 0 || cdDisk !== 0) {
        return fail('ZIP_MULTIDISK_UNSUPPORTED', 'Pacotes ZIP multi-disco não são suportados.');
    }
    if (totalEntries > limits.maxEntries) {
        return fail('ZIP_TOO_MANY_ENTRIES', `Pacote contém ${totalEntries} entradas (máximo: ${limits.maxEntries}).`);
    }
    if (cdOffset + cdSize > eocdOffset) {
        return fail('ZIP_INVALID_CD', 'Diretório central do ZIP fora dos limites do arquivo.');
    }
    const decoder = new TextDecoder('utf-8', { fatal: false });
    const files = new Map();
    const entries = [];
    let totalUncompressed = 0;
    let cursor = cdOffset;
    for (let i = 0; i < totalEntries; i += 1) {
        if (cursor + 46 > cdOffset + cdSize) {
            return fail('ZIP_TRUNCATED_CD', 'Entrada do diretório central truncada.');
        }
        const sig = view.getUint32(cursor, true);
        if (sig !== SIG_CENTRAL_DIR_HEADER) {
            return fail('ZIP_INVALID_CD_SIG', 'Assinatura inválida no diretório central do ZIP.');
        }
        const versionMadeBy = view.getUint16(cursor + 4, true);
        const flags = view.getUint16(cursor + 8, true);
        const method = view.getUint16(cursor + 10, true);
        const expectedCrc = view.getUint32(cursor + 16, true);
        const compressedSize = view.getUint32(cursor + 20, true);
        const uncompressedSize = view.getUint32(cursor + 24, true);
        const nameLen = view.getUint16(cursor + 28, true);
        const extraLen = view.getUint16(cursor + 30, true);
        const commentLen = view.getUint16(cursor + 32, true);
        const externalAttr = view.getUint32(cursor + 38, true);
        const localHeaderOffset = view.getUint32(cursor + 42, true);
        if (cursor + 46 + nameLen + extraLen + commentLen > cdOffset + cdSize) {
            return fail('ZIP_TRUNCATED_CD_ENTRY', 'Metadados de entrada truncados no ZIP.');
        }
        const rawName = decoder.decode(zipBytes.subarray(cursor + 46, cursor + 46 + nameLen));
        cursor += 46 + nameLen + extraLen + commentLen;
        // Skip explicit directory records
        if (rawName.endsWith('/')) {
            continue;
        }
        if ((flags & ZIP_FLAG_ENCRYPTED) !== 0) {
            return fail('ZIP_ENCRYPTED_ENTRY', `Entrada encriptada não permitida: "${rawName}".`);
        }
        // Reject UNIX symlinks (0o120000)
        const unixFileType = (externalAttr >>> 16) & 0o170000;
        const madeByUnix = (versionMadeBy >>> 8) === 3;
        if (unixFileType === 0o120000 || (madeByUnix && unixFileType !== 0 && unixFileType !== 0o100000)) {
            return fail('ZIP_SYMLINK_REJECTED', `Links simbólicos ou arquivos especiais não são permitidos: "${rawName}".`);
        }
        const normalized = normalizeArchivePath(rawName);
        if (!normalized.ok) {
            return fail('ZIP_UNSAFE_PATH', normalized.error);
        }
        if (files.has(normalized.path)) {
            return fail('ZIP_DUPLICATE_ENTRY', `Entrada duplicada no pacote: "${normalized.path}".`);
        }
        if (uncompressedSize > limits.maxSingleFileBytes) {
            return fail('ZIP_FILE_TOO_LARGE', `Arquivo "${normalized.path}" excede o limite de ${limits.maxSingleFileBytes} bytes.`);
        }
        const checkRatio = uncompressedSize > 32 * 1024 && compressedSize > 0;
        if (checkRatio && uncompressedSize / compressedSize > limits.maxCompressionRatio) {
            return fail('ZIP_BOMB_RATIO', `Taxa de compressão suspeita em "${normalized.path}" (possível ZIP bomb).`);
        }
        if (totalUncompressed + uncompressedSize > limits.maxTotalUncompressedBytes) {
            return fail('ZIP_TOTAL_SIZE_EXCEEDED', `Tamanho total descomprimido excede o limite de ${limits.maxTotalUncompressedBytes} bytes.`);
        }
        // Validate Local File Header
        if (localHeaderOffset + 30 > cdOffset) {
            return fail('ZIP_INVALID_LOCAL_OFFSET', `Offset local inválido para "${normalized.path}".`);
        }
        if (view.getUint32(localHeaderOffset, true) !== SIG_LOCAL_FILE_HEADER) {
            return fail('ZIP_INVALID_LFH_SIG', `Assinatura local inválida para "${normalized.path}".`);
        }
        const localNameLen = view.getUint16(localHeaderOffset + 26, true);
        const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
        const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
        const dataEnd = dataStart + compressedSize;
        if (dataEnd > cdOffset || dataEnd > zipBytes.byteLength) {
            return fail('ZIP_DATA_OUT_OF_BOUNDS', `Dados fora dos limites para "${normalized.path}".`);
        }
        const rawData = zipBytes.subarray(dataStart, dataEnd);
        let extracted;
        if (method === ZIP_METHOD_STORE) {
            if (rawData.byteLength > limits.maxSingleFileBytes) {
                return fail('ZIP_FILE_TOO_LARGE', `Arquivo "${normalized.path}" excede o limite.`);
            }
            extracted = rawData.slice();
        }
        else if (method === ZIP_METHOD_DEFLATE) {
            const remainingTotal = limits.maxTotalUncompressedBytes - totalUncompressed;
            const ratioCap = Math.max(32 * 1024, Math.max(1, compressedSize) * limits.maxCompressionRatio);
            const effectiveMax = Math.min(limits.maxSingleFileBytes, remainingTotal, ratioCap);
            const inflated = await inflateRawWithLimit(rawData, effectiveMax);
            if (!inflated.ok) {
                return fail(inflated.code, `${inflated.error} ("${normalized.path}")`);
            }
            extracted = inflated.data;
        }
        else {
            return fail('ZIP_UNSUPPORTED_METHOD', `Método de compressão ZIP (${method}) não suportado em "${normalized.path}".`);
        }
        // Double-check actual inflated length & ratio (guards against lying headers)
        if (extracted.byteLength > limits.maxSingleFileBytes) {
            return fail('ZIP_BOMB_SIZE_EXCEEDED', `Tamanho real excedeu o limite em "${normalized.path}".`);
        }
        if (extracted.byteLength > 32 * 1024 &&
            compressedSize > 0 &&
            extracted.byteLength / compressedSize > limits.maxCompressionRatio) {
            return fail('ZIP_BOMB_RATIO', `Taxa real de compressão excedeu o limite em "${normalized.path}".`);
        }
        totalUncompressed += extracted.byteLength;
        if (totalUncompressed > limits.maxTotalUncompressedBytes) {
            return fail('ZIP_TOTAL_SIZE_EXCEEDED', `Tamanho total descomprimido excede ${limits.maxTotalUncompressedBytes} bytes.`);
        }
        const actualCrc = crc32(extracted);
        if (actualCrc !== expectedCrc) {
            return fail('ZIP_CRC_MISMATCH', `Falha de integridade CRC-32 em "${normalized.path}".`);
        }
        files.set(normalized.path, extracted);
        entries.push({
            path: normalized.path,
            compressedBytes: compressedSize,
            uncompressedBytes: extracted.byteLength,
            crc32: actualCrc,
            method,
        });
    }
    return {
        ok: true,
        files,
        entries,
        compressedBytes: zipBytes.byteLength,
        uncompressedBytes: totalUncompressed,
    };
}
