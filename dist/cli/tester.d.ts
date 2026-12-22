export interface OgvTestCheck {
    name: string;
    status: 'pass' | 'warn' | 'fail';
    detail: string;
}
export interface OgvProjectTestResult {
    ok: boolean;
    appId: string | null;
    version: string | null;
    sha256: string | null;
    compressedBytes: number;
    checks: OgvTestCheck[];
}
export declare function testProjectFiles(files: Map<string, Uint8Array>): Promise<OgvProjectTestResult>;
