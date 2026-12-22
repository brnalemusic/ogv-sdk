import type { OgvValidationIssue } from '../types.js';
export type OgvMediaSlot = 'icon' | 'maskableIcon' | 'cover' | 'banner' | 'portraitCover' | 'screenshot';
export interface OgvMediaSpec {
    slot: OgvMediaSlot;
    field: string;
    label: string;
    required: boolean;
    aspectLabel: string;
    aspectRatio: number;
    aspectTolerance: number;
    minWidth: number;
    minHeight: number;
    recommendedWidth: number;
    recommendedHeight: number;
    maxWidth: number;
    maxHeight: number;
    maxBytes: number;
    examplePath: string;
}
export declare const OGV_MEDIA_SPECS: Readonly<Record<OgvMediaSlot, OgvMediaSpec>>;
export interface OgvParsedPngInfo {
    ok: true;
    width: number;
    height: number;
    bitDepth: number;
    colorType: number;
}
export type ParsePngResult = OgvParsedPngInfo | {
    ok: false;
    error: string;
};
export declare function parsePngInfo(bytes: Uint8Array): ParsePngResult;
export declare function validateOgvMediaPath(normalizedPath: string, field: string): OgvValidationIssue[];
export declare function validateOgvMediaPng(bytes: Uint8Array, slot: OgvMediaSlot, path: string, field: string): {
    ok: boolean;
    width?: number;
    height?: number;
    errors: OgvValidationIssue[];
};
export declare function createProceduralOgvPng(options: {
    kind: 'icon' | 'cover' | 'banner';
    seed?: string;
    accentHex?: string;
}): Uint8Array;
