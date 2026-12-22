export interface ZipSecurityLimits {
    maxCompressedBytes: number;
    maxTotalUncompressedBytes: number;
    maxSingleFileBytes: number;
    maxEntries: number;
    maxCompressionRatio: number;
}
export declare const DEFAULT_ZIP_SECURITY_LIMITS: ZipSecurityLimits;
export interface ZipArchiveInputEntry {
    path: string;
    data: Uint8Array;
    compress?: boolean;
}
export interface ZipExtractedEntryMeta {
    path: string;
    compressedBytes: number;
    uncompressedBytes: number;
    crc32: number;
    method: number;
}
export interface ZipExtractionResult {
    ok: boolean;
    files: Map<string, Uint8Array>;
    entries: ZipExtractedEntryMeta[];
    compressedBytes: number;
    uncompressedBytes: number;
    error?: string;
    errorCode?: string;
}
export declare function crc32(bytes: Uint8Array): number;
export declare function computeSha256Hex(bytes: Uint8Array): Promise<string>;
export declare function normalizeArchivePath(rawPath: string): {
    ok: true;
    path: string;
} | {
    ok: false;
    error: string;
};
export declare function createZipArchive(entries: ZipArchiveInputEntry[]): Promise<Uint8Array>;
export declare function extractZipArchive(zipBytes: Uint8Array, customLimits?: Partial<ZipSecurityLimits>): Promise<ZipExtractionResult>;
