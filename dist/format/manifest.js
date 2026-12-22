import { OGV_MANIFEST_SCHEMA_VERSION, OGV_RUNTIME_VERSION, OGV_VALID_INPUT_METHODS, OGV_VALID_ORIENTATIONS, OGV_VALID_PERMISSIONS, } from '../constants.js';
import { compareSemver, isValidSemver } from '../semver.js';
import { validateOgvMediaPath } from './media.js';
import { normalizeArchivePath } from './zip.js';
export { compareSemver, isValidSemver } from '../semver.js';
const APP_ID_RE = /^[a-z0-9][a-z0-9._-]{2,63}$/;
const VALID_AGE_RATINGS = new Set(['L', '10', '12', '14', '16', '18']);
export function checkRuntimeCompatibility(manifest, runtimeVersion = OGV_RUNTIME_VERSION) {
    const minReq = manifest.minRuntimeVersion;
    if (!isValidSemver(minReq)) {
        return {
            compatible: false,
            runtimeVersion,
            requiredRuntimeVersion: String(minReq),
            sdkVersion: manifest.sdkVersion,
            reason: 'Versão mínima do runtime inválida no manifesto.',
        };
    }
    const cmp = compareSemver(runtimeVersion, minReq);
    if (cmp < 0) {
        return {
            compatible: false,
            runtimeVersion,
            requiredRuntimeVersion: minReq,
            sdkVersion: manifest.sdkVersion,
            reason: `Este pacote exige OGV Runtime >= ${minReq} (atual: ${runtimeVersion}).`,
        };
    }
    return {
        compatible: true,
        runtimeVersion,
        requiredRuntimeVersion: minReq,
        sdkVersion: manifest.sdkVersion,
    };
}
function isSafeHttpsUrl(value) {
    try {
        const parsed = new URL(value);
        return parsed.protocol === 'https:';
    }
    catch {
        return false;
    }
}
function validateRelativePathField(raw, field, errors, requiredExtension) {
    if (typeof raw !== 'string' || !raw.trim()) {
        errors.push({
            code: 'MANIFEST_FIELD_MISSING',
            field,
            message: `O campo "${field}" deve ser um caminho relativo válido.`,
        });
        return null;
    }
    const norm = normalizeArchivePath(raw.trim());
    if (!norm.ok) {
        errors.push({
            code: 'MANIFEST_INVALID_PATH',
            field,
            message: `Caminho inválido em "${field}": ${norm.error}`,
        });
        return null;
    }
    if (requiredExtension && !norm.path.toLowerCase().endsWith(requiredExtension)) {
        errors.push({
            code: 'MANIFEST_INVALID_ENTRY_EXT',
            field,
            message: `O campo "${field}" deve terminar com "${requiredExtension}".`,
        });
        return null;
    }
    return norm.path;
}
export function validateOgvManifest(input) {
    const errors = [];
    const warnings = [];
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
        return {
            valid: false,
            errors: [{ code: 'MANIFEST_NOT_OBJECT', message: 'manifest.json deve ser um objeto JSON.' }],
            warnings,
        };
    }
    const raw = input;
    if (raw.schemaVersion !== OGV_MANIFEST_SCHEMA_VERSION) {
        errors.push({
            code: 'MANIFEST_UNSUPPORTED_SCHEMA',
            field: 'schemaVersion',
            message: `schemaVersion deve ser ${OGV_MANIFEST_SCHEMA_VERSION} (recebido: ${String(raw.schemaVersion)}).`,
        });
    }
    const id = typeof raw.id === 'string' ? raw.id.trim() : '';
    if (!APP_ID_RE.test(id)) {
        errors.push({
            code: 'MANIFEST_INVALID_ID',
            field: 'id',
            message: 'id deve ter 3–64 caracteres em minúsculas, números, ponto, hífen ou underscore.',
        });
    }
    const name = typeof raw.name === 'string' ? raw.name.trim() : '';
    if (name.length < 2 || name.length > 80) {
        errors.push({
            code: 'MANIFEST_INVALID_NAME',
            field: 'name',
            message: 'name deve ter entre 2 e 80 caracteres.',
        });
    }
    const description = typeof raw.description === 'string' ? raw.description.trim() : '';
    if (description.length < 10 || description.length > 2000) {
        errors.push({
            code: 'MANIFEST_INVALID_DESCRIPTION',
            field: 'description',
            message: 'description deve ter entre 10 e 2000 caracteres.',
        });
    }
    const version = typeof raw.version === 'string' ? raw.version.trim() : '';
    if (!isValidSemver(version)) {
        errors.push({
            code: 'MANIFEST_INVALID_VERSION',
            field: 'version',
            message: 'version deve seguir SemVer (ex.: 1.0.0 ou 0.1.0-beta).',
        });
    }
    // developer
    const devRaw = raw.developer;
    let developer = null;
    if (!devRaw || typeof devRaw !== 'object' || Array.isArray(devRaw)) {
        errors.push({
            code: 'MANIFEST_INVALID_DEVELOPER',
            field: 'developer',
            message: 'developer deve ser um objeto com id e name.',
        });
    }
    else {
        const d = devRaw;
        const devId = typeof d.id === 'string' ? d.id.trim() : '';
        const devName = typeof d.name === 'string' ? d.name.trim() : '';
        if (devId.length < 2 || devId.length > 64) {
            errors.push({
                code: 'MANIFEST_INVALID_DEVELOPER_ID',
                field: 'developer.id',
                message: 'developer.id deve ter entre 2 e 64 caracteres.',
            });
        }
        if (devName.length < 2 || devName.length > 80) {
            errors.push({
                code: 'MANIFEST_INVALID_DEVELOPER_NAME',
                field: 'developer.name',
                message: 'developer.name deve ter entre 2 e 80 caracteres.',
            });
        }
        let devUrl;
        if (d.url !== undefined) {
            if (typeof d.url === 'string' && d.url.trim()) {
                if (!isSafeHttpsUrl(d.url.trim())) {
                    errors.push({
                        code: 'MANIFEST_INVALID_DEVELOPER_URL',
                        field: 'developer.url',
                        message: 'developer.url deve ser uma URL HTTPS válida.',
                    });
                }
                else {
                    devUrl = d.url.trim();
                }
            }
        }
        developer = { id: devId, name: devName, ...(devUrl ? { url: devUrl } : {}) };
    }
    // type
    const type = raw.type;
    if (type !== 'game' && type !== 'application') {
        errors.push({
            code: 'MANIFEST_INVALID_TYPE',
            field: 'type',
            message: 'type deve ser "game" ou "application".',
        });
    }
    // entry
    const entry = validateRelativePathField(raw.entry, 'entry', errors, '.html');
    // runtime & sdk versions
    const minRuntimeVersion = typeof raw.minRuntimeVersion === 'string' ? raw.minRuntimeVersion.trim() : '';
    if (!isValidSemver(minRuntimeVersion)) {
        errors.push({
            code: 'MANIFEST_INVALID_MIN_RUNTIME',
            field: 'minRuntimeVersion',
            message: 'minRuntimeVersion deve seguir SemVer (ex.: 0.1.0).',
        });
    }
    const sdkVersion = typeof raw.sdkVersion === 'string' ? raw.sdkVersion.trim() : '';
    if (!isValidSemver(sdkVersion)) {
        errors.push({
            code: 'MANIFEST_INVALID_SDK_VERSION',
            field: 'sdkVersion',
            message: 'sdkVersion deve seguir SemVer (ex.: 0.1.0).',
        });
    }
    // inputMethods
    const inputSet = new Set(OGV_VALID_INPUT_METHODS);
    const inputMethods = [];
    if (!Array.isArray(raw.inputMethods) || raw.inputMethods.length === 0) {
        errors.push({
            code: 'MANIFEST_INVALID_INPUT_METHODS',
            field: 'inputMethods',
            message: 'inputMethods deve ser uma lista não vazia (keyboard, mouse, gamepad, touch).',
        });
    }
    else {
        for (const item of raw.inputMethods) {
            if (typeof item !== 'string' || !inputSet.has(item)) {
                errors.push({
                    code: 'MANIFEST_UNKNOWN_INPUT_METHOD',
                    field: 'inputMethods',
                    message: `Método de entrada desconhecido: "${String(item)}".`,
                });
            }
            else if (!inputMethods.includes(item)) {
                inputMethods.push(item);
            }
        }
    }
    // orientations
    const orientationSet = new Set(OGV_VALID_ORIENTATIONS);
    const orientations = [];
    if (!Array.isArray(raw.orientations) || raw.orientations.length === 0) {
        errors.push({
            code: 'MANIFEST_INVALID_ORIENTATIONS',
            field: 'orientations',
            message: 'orientations deve ser uma lista não vazia (any, landscape, portrait).',
        });
    }
    else {
        for (const item of raw.orientations) {
            if (typeof item !== 'string' || !orientationSet.has(item)) {
                errors.push({
                    code: 'MANIFEST_UNKNOWN_ORIENTATION',
                    field: 'orientations',
                    message: `Orientação desconhecida: "${String(item)}".`,
                });
            }
            else if (!orientations.includes(item)) {
                orientations.push(item);
            }
        }
    }
    // permissions
    const permSet = new Set(OGV_VALID_PERMISSIONS);
    const permissions = [];
    if (!Array.isArray(raw.permissions)) {
        errors.push({
            code: 'MANIFEST_INVALID_PERMISSIONS',
            field: 'permissions',
            message: 'permissions deve ser uma lista (pode ser vazia).',
        });
    }
    else {
        for (const item of raw.permissions) {
            if (typeof item !== 'string' || !permSet.has(item)) {
                errors.push({
                    code: 'MANIFEST_UNKNOWN_PERMISSION',
                    field: 'permissions',
                    message: `Permissão desconhecida: "${String(item)}". Permitidas: ${OGV_VALID_PERMISSIONS.join(', ')}.`,
                });
            }
            else if (!permissions.includes(item)) {
                permissions.push(item);
            }
        }
    }
    // icons (obrigatório em assets/*.png, proporção 1:1)
    let icons = null;
    if (!raw.icons || typeof raw.icons !== 'object' || Array.isArray(raw.icons)) {
        errors.push({
            code: 'MANIFEST_INVALID_ICONS',
            field: 'icons',
            message: 'icons deve ser um objeto com o campo default (ex.: "assets/icon.png", PNG 1:1).',
        });
    }
    else {
        const ic = raw.icons;
        const def = validateRelativePathField(ic.default, 'icons.default', errors);
        if (def) {
            errors.push(...validateOgvMediaPath(def, 'icons.default'));
        }
        const maskable = ic.maskable !== undefined
            ? validateRelativePathField(ic.maskable, 'icons.maskable', errors)
            : null;
        if (maskable) {
            errors.push(...validateOgvMediaPath(maskable, 'icons.maskable'));
        }
        if (def) {
            icons = { default: def, ...(maskable ? { maskable } : {}) };
        }
    }
    // covers (obrigatórios: landscape 16:9 e banner 21:9, ambos PNG em assets/)
    let covers = null;
    if (!raw.covers || typeof raw.covers !== 'object' || Array.isArray(raw.covers)) {
        errors.push({
            code: 'MANIFEST_INVALID_COVERS',
            field: 'covers',
            message: 'covers deve ser um objeto com os campos obrigatórios landscape (assets/*.png 16:9) e banner (assets/*.png 21:9).',
        });
    }
    else {
        const cv = raw.covers;
        const landscape = validateRelativePathField(cv.landscape, 'covers.landscape', errors);
        if (landscape) {
            errors.push(...validateOgvMediaPath(landscape, 'covers.landscape'));
        }
        const banner = validateRelativePathField(cv.banner, 'covers.banner', errors);
        if (banner) {
            errors.push(...validateOgvMediaPath(banner, 'covers.banner'));
        }
        const portrait = cv.portrait !== undefined
            ? validateRelativePathField(cv.portrait, 'covers.portrait', errors)
            : null;
        if (portrait) {
            errors.push(...validateOgvMediaPath(portrait, 'covers.portrait'));
        }
        if (landscape && banner) {
            covers = { landscape, banner, ...(portrait ? { portrait } : {}) };
        }
    }
    // offlineCompatible
    if (typeof raw.offlineCompatible !== 'boolean') {
        errors.push({
            code: 'MANIFEST_INVALID_OFFLINE_FLAG',
            field: 'offlineCompatible',
            message: 'offlineCompatible deve ser booleano (true ou false).',
        });
    }
    // storageSchemaVersion & minCompatibleSaveVersion (optional save migration contract)
    let storageSchemaVersion;
    if (raw.storageSchemaVersion !== undefined) {
        if (typeof raw.storageSchemaVersion !== 'number' ||
            !Number.isSafeInteger(raw.storageSchemaVersion) ||
            raw.storageSchemaVersion < 1 ||
            raw.storageSchemaVersion > 10000) {
            errors.push({
                code: 'MANIFEST_INVALID_STORAGE_SCHEMA',
                field: 'storageSchemaVersion',
                message: 'storageSchemaVersion deve ser um número inteiro positivo (1–10000).',
            });
        }
        else {
            storageSchemaVersion = raw.storageSchemaVersion;
        }
    }
    let minCompatibleSaveVersion;
    if (raw.minCompatibleSaveVersion !== undefined) {
        const effectiveSchema = storageSchemaVersion ?? 1;
        if (typeof raw.minCompatibleSaveVersion !== 'number' ||
            !Number.isSafeInteger(raw.minCompatibleSaveVersion) ||
            raw.minCompatibleSaveVersion < 1 ||
            raw.minCompatibleSaveVersion > effectiveSchema) {
            errors.push({
                code: 'MANIFEST_INVALID_MIN_SAVE_VERSION',
                field: 'minCompatibleSaveVersion',
                message: `minCompatibleSaveVersion deve ser um inteiro entre 1 e ${effectiveSchema}.`,
            });
        }
        else {
            minCompatibleSaveVersion = raw.minCompatibleSaveVersion;
        }
    }
    // Optional fields
    let screenshots;
    if (raw.screenshots !== undefined) {
        if (!Array.isArray(raw.screenshots)) {
            errors.push({
                code: 'MANIFEST_INVALID_SCREENSHOTS',
                field: 'screenshots',
                message: 'screenshots deve ser uma lista de caminhos relativos.',
            });
        }
        else {
            const list = [];
            for (let i = 0; i < Math.min(raw.screenshots.length, 10); i += 1) {
                const p = validateRelativePathField(raw.screenshots[i], `screenshots[${i}]`, errors);
                if (p) {
                    errors.push(...validateOgvMediaPath(p, `screenshots[${i}]`));
                    list.push(p);
                }
            }
            screenshots = list;
        }
    }
    let categories;
    if (raw.categories !== undefined) {
        if (Array.isArray(raw.categories)) {
            categories = raw.categories
                .filter((c) => typeof c === 'string' && c.trim().length > 0)
                .map((c) => c.trim().slice(0, 32))
                .slice(0, 5);
        }
        else {
            warnings.push({
                code: 'MANIFEST_INVALID_CATEGORIES',
                field: 'categories',
                message: 'categories foi ignorado porque não é uma lista de strings.',
            });
        }
    }
    let graphics;
    if (raw.graphics && typeof raw.graphics === 'object' && !Array.isArray(raw.graphics)) {
        const gr = raw.graphics;
        graphics = {
            ...(typeof gr.webgl === 'boolean' ? { webgl: gr.webgl } : {}),
            ...(typeof gr.webgpu === 'boolean' ? { webgpu: gr.webgpu } : {}),
            ...(typeof gr.canvas2d === 'boolean' ? { canvas2d: gr.canvas2d } : {}),
            ...(typeof gr.wasm === 'boolean' ? { wasm: gr.wasm } : {}),
            ...(typeof gr.minFpsTarget === 'number' && Number.isFinite(gr.minFpsTarget)
                ? { minFpsTarget: Math.max(15, Math.min(240, Math.round(gr.minFpsTarget))) }
                : {}),
        };
    }
    let publish;
    if (raw.publish && typeof raw.publish === 'object' && !Array.isArray(raw.publish)) {
        const pub = raw.publish;
        if (pub.pricingTier !== undefined && pub.pricingTier !== 'free') {
            errors.push({
                code: 'MANIFEST_PRICING_UNSUPPORTED',
                field: 'publish.pricingTier',
                message: 'Nesta fase beta todos os pacotes OGV devem usar pricingTier "free".',
            });
        }
        const ageRating = typeof pub.ageRating === 'string' && VALID_AGE_RATINGS.has(pub.ageRating)
            ? pub.ageRating
            : undefined;
        if (pub.ageRating !== undefined && !ageRating) {
            warnings.push({
                code: 'MANIFEST_INVALID_AGE_RATING',
                field: 'publish.ageRating',
                message: `ageRating "${String(pub.ageRating)}" ignorado. Valores válidos: L, 10, 12, 14, 16, 18.`,
            });
        }
        publish = {
            ...(typeof pub.license === 'string' ? { license: pub.license.trim().slice(0, 64) } : {}),
            ...(Array.isArray(pub.tags)
                ? {
                    tags: pub.tags
                        .filter((t) => typeof t === 'string' && t.trim().length > 0)
                        .map((t) => t.trim().slice(0, 24))
                        .slice(0, 12),
                }
                : {}),
            ...(ageRating ? { ageRating } : {}),
            ...(typeof pub.releaseNotes === 'string'
                ? { releaseNotes: pub.releaseNotes.trim().slice(0, 2000) }
                : {}),
            pricingTier: 'free',
        };
    }
    if (errors.length === 0 && developer && entry && icons && covers) {
        if (!inputMethods.includes('gamepad') && type === 'game') {
            warnings.push({
                code: 'MANIFEST_GAME_NO_GAMEPAD',
                field: 'inputMethods',
                message: 'Recomendado suportar "gamepad" em jogos OGV para compatibilidade com controle.',
            });
        }
        if (!inputMethods.includes('touch')) {
            warnings.push({
                code: 'MANIFEST_NO_TOUCH',
                field: 'inputMethods',
                message: 'Recomendado suportar "touch" para dispositivos móveis.',
            });
        }
        const manifest = {
            schemaVersion: 1,
            id,
            name,
            description,
            version,
            developer,
            type: type,
            entry,
            minRuntimeVersion,
            sdkVersion,
            inputMethods,
            orientations,
            permissions,
            icons,
            covers,
            offlineCompatible: raw.offlineCompatible,
            ...(storageSchemaVersion !== undefined ? { storageSchemaVersion } : {}),
            ...(minCompatibleSaveVersion !== undefined ? { minCompatibleSaveVersion } : {}),
            ...(graphics ? { graphics } : {}),
            ...(categories ? { categories } : {}),
            ...(screenshots ? { screenshots } : {}),
            ...(publish ? { publish } : {}),
        };
        return { valid: true, manifest, errors, warnings };
    }
    return { valid: false, errors, warnings };
}
