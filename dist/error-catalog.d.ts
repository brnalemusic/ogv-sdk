export interface OgvErrorExplanation {
    code: string;
    cause: string;
    action: string;
    /** HTTP status when the code comes from the API. */
    status?: number;
}
export declare const OGV_ERROR_CODES: readonly string[];
export declare function explainOgvError(input: string): OgvErrorExplanation | null;
