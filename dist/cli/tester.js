import { buildProject, inspectOgvPackage, packProject, validateProjectFiles, } from '../format/packager.js';
const UNSAFE_PATTERNS = [
    { pattern: /\beval\s*\(/, label: 'eval()' },
    { pattern: /\bnew\s+Function\s*\(/, label: 'new Function()' },
    { pattern: /\bdocument\.write\s*\(/, label: 'document.write()' },
];
const EXTERNAL_REF_RE = /\b(?:src|href)\s*=\s*["']((?:https?:)?\/\/[^"']+)["']/gi;
const LOCAL_REF_RE = /\b(?:src|href)\s*=\s*["']([^"'#?:]+)["']/gi;
const OGV_SDK_READY_RE = /\blifecycle\s*(?:\?\.|\.)\s*ready\s*(?:\?\.\s*)?\(/;
function normalizeLocalRef(entryPath, rawRef) {
    const ref = rawRef.split('?')[0].split('#')[0].trim();
    if (!ref || ref.startsWith('data:') || ref.startsWith('blob:') || ref.startsWith('mailto:')) {
        return null;
    }
    // Exception: official standalone SDK guard URL hosted by Vespera runtime
    if (ref === '/ogv/sdk/ogv-sdk.js') {
        return null;
    }
    const baseParts = entryPath.split('/').slice(0, -1);
    const relParts = ref.replace(/^\/+/, '').split('/');
    const combined = ref.startsWith('/') ? relParts : [...baseParts, ...relParts];
    const resolved = [];
    for (const part of combined) {
        if (!part || part === '.')
            continue;
        if (part === '..') {
            if (resolved.length === 0)
                return null;
            resolved.pop();
        }
        else {
            resolved.push(part);
        }
    }
    return resolved.join('/');
}
const RELATIVE_IMPORT_RE = /(?:^|[;\n}])\s*(?:import|export)\b[^'"`;()]*?["']\.{1,2}\/[^"']+["']|\bimport\s*\(\s*["'`]\.{1,2}\//;
const MEDIA_TAG_RE = /<(?:img|audio|video|source)\b[^>]*?\ssrc\s*=\s*["'](?!data:|blob:)([^"'{]+)["']/gi;
const CSS_URL_RE = /url\(\s*["']?(?!data:|blob:|#)([^"')]+)["']?\s*\)/gi;
/**
 * The Runtime inlines scripts and styles in the HTML and serves no URLs, so these
 * references work in a browser tab but never inside the console.
 */
function findRuntimeOnlyProblems(files, html) {
    const decoder = new TextDecoder('utf-8', { fatal: false });
    const imports = [];
    const media = [...html.matchAll(MEDIA_TAG_RE)].map((match) => match[1]);
    if (/<script\b[^>]*type\s*=\s*["']module["']/i.test(html)) {
        if (RELATIVE_IMPORT_RE.test(html))
            imports.push('HTML de entrada');
        for (const [file, bytes] of files) {
            if (/\.m?js$/i.test(file) && !file.startsWith('vendor/') && RELATIVE_IMPORT_RE.test(decoder.decode(bytes)))
                imports.push(file);
        }
    }
    for (const [file, bytes] of files) {
        if (/\.css$/i.test(file))
            for (const match of decoder.decode(bytes).matchAll(CSS_URL_RE))
                media.push(`${file}: ${match[1]}`);
    }
    return { imports, media };
}
export async function testProjectFiles(files) {
    const checks = [];
    const decoder = new TextDecoder('utf-8', { fatal: false });
    // 1. Manifest & file validation
    const validation = validateProjectFiles(files);
    if (!validation.valid || !validation.manifest) {
        checks.push({
            name: 'manifest',
            status: 'fail',
            detail: validation.errors.map((e) => `${e.code}: ${e.message}`).join('; ') || 'Manifesto inválido',
        });
        return {
            ok: false,
            appId: null,
            version: null,
            sha256: null,
            compressedBytes: 0,
            checks,
        };
    }
    checks.push({
        name: 'manifest',
        status: validation.warnings.length > 0 ? 'warn' : 'pass',
        detail: validation.warnings.length > 0
            ? `${validation.manifest.id}@${validation.manifest.version} (${validation.warnings.length} aviso(s))`
            : `${validation.manifest.id}@${validation.manifest.version}`,
    });
    if (validation.mediaReport?.icon && validation.mediaReport?.cover && validation.mediaReport?.banner) {
        checks.push({
            name: 'store-media',
            status: 'pass',
            detail: `icon ${validation.mediaReport.icon.width}×${validation.mediaReport.icon.height} (1:1), cover ${validation.mediaReport.cover.width}×${validation.mediaReport.cover.height} (16:9), banner ${validation.mediaReport.banner.width}×${validation.mediaReport.banner.height} (21:9)`,
        });
    }
    else {
        checks.push({
            name: 'store-media',
            status: 'fail',
            detail: 'Imagens PNG obrigatórias ausentes ou inválidas (icon 1:1, cover 16:9, banner 21:9 em assets/).',
        });
    }
    // 2. Build step
    const build = await buildProject(files);
    if (!build.ok) {
        checks.push({
            name: 'build',
            status: 'fail',
            detail: build.diagnostics
                .filter((d) => d.severity === 'error')
                .map((d) => `${d.file}: ${d.message}`)
                .join('; '),
        });
        return {
            ok: false,
            appId: validation.manifest.id,
            version: validation.manifest.version,
            sha256: null,
            compressedBytes: 0,
            checks,
        };
    }
    checks.push({
        name: 'build',
        status: 'pass',
        detail: `${build.files.size} arquivo(s), ${build.uncompressedBytes} bytes`,
    });
    // 3. Entry HTML & references check
    const entryPath = validation.manifest.entry;
    const entryBytes = build.files.get(entryPath);
    if (!entryBytes) {
        checks.push({
            name: 'entry-html',
            status: 'fail',
            detail: `Arquivo de entrada não encontrado: ${entryPath}`,
        });
    }
    else {
        const html = decoder.decode(entryBytes);
        const externalRefs = [];
        for (const match of html.matchAll(EXTERNAL_REF_RE)) {
            if (match[1])
                externalRefs.push(match[1]);
        }
        if (externalRefs.length > 0) {
            checks.push({
                name: 'external-refs',
                status: 'fail',
                detail: `Referências externas bloqueadas pela CSP (connect-src 'none'): ${externalRefs.join(', ')}`,
            });
        }
        else {
            checks.push({
                name: 'external-refs',
                status: 'pass',
                detail: 'Nenhuma dependência externa HTTP/HTTPS no HTML de entrada.',
            });
        }
        const missingRefs = [];
        for (const match of html.matchAll(LOCAL_REF_RE)) {
            const ref = match[1];
            if (!ref)
                continue;
            if (/^https?:\/\//i.test(ref) || ref.startsWith('//'))
                continue;
            const normalized = normalizeLocalRef(entryPath, ref);
            if (normalized && !build.files.has(normalized)) {
                missingRefs.push(ref);
            }
        }
        if (missingRefs.length > 0) {
            checks.push({
                name: 'local-refs',
                status: 'fail',
                detail: `Referências locais inexistentes em ${entryPath}: ${missingRefs.join(', ')}`,
            });
        }
        else {
            checks.push({
                name: 'local-refs',
                status: 'pass',
                detail: 'Todas as referências locais resolvem dentro do pacote.',
            });
        }
    }
    // 4. Static scan for unsafe patterns & OGV.lifecycle.ready()
    const unsafeHits = [];
    let hasReadyCall = false;
    for (const [filePath, bytes] of build.files.entries()) {
        if (!/\.(html?|m?js)$/i.test(filePath))
            continue;
        const content = decoder.decode(bytes);
        if (OGV_SDK_READY_RE.test(content)) {
            hasReadyCall = true;
        }
        for (const rule of UNSAFE_PATTERNS) {
            if (rule.pattern.test(content)) {
                unsafeHits.push(`${filePath} (${rule.label})`);
            }
        }
    }
    const entry = build.files.get(entryPath);
    if (entry) {
        const { imports, media } = findRuntimeOnlyProblems(build.files, decoder.decode(entry));
        if (imports.length > 0) {
            checks.push({
                name: 'module-imports',
                status: 'fail',
                detail: `RELATIVE_MODULE_IMPORT: imports relativos não resolvem no Runtime (${imports.join(', ')}). Junte os módulos com um bundler ou use scripts comuns.`,
            });
        }
        if (/<form\b/i.test(decoder.decode(entry))) {
            checks.push({
                name: 'forms',
                status: 'warn',
                detail: 'FORM_SUBMIT_BLOCKED: o sandbox não dispara o evento submit de <form>. Trate o clique do botão e a tecla Enter.',
            });
        }
        if (media.length > 0) {
            checks.push({
                name: 'media-refs',
                status: 'warn',
                detail: `RELATIVE_MEDIA_SRC: estes arquivos não aparecem no Runtime por caminho relativo: ${media.slice(0, 5).join(', ')}. Use OGV.system.getAssetUrl().`,
            });
        }
    }
    if (unsafeHits.length > 0) {
        checks.push({
            name: 'security-scan',
            status: 'fail',
            detail: `Padrões inseguros proibidos encontrados: ${unsafeHits.join(', ')}`,
        });
    }
    else {
        checks.push({
            name: 'security-scan',
            status: 'pass',
            detail: 'Sem eval(), new Function() ou document.write().',
        });
    }
    if (hasReadyCall) {
        checks.push({
            name: 'sdk-lifecycle',
            status: 'pass',
            detail: 'Chamada OGV.lifecycle.ready() detectada.',
        });
    }
    else {
        checks.push({
            name: 'sdk-lifecycle',
            status: 'warn',
            detail: 'OGV.lifecycle.ready() não detectado — o Runtime pode exibir timeout de inicialização se não for chamado.',
        });
    }
    // 5. Pack & inspect round-trip
    const packed = await packProject(files);
    if (!packed.ok || !packed.ogvBytes || !packed.sha256) {
        checks.push({
            name: 'pack-roundtrip',
            status: 'fail',
            detail: packed.diagnostics.map((d) => `${d.file}: ${d.message}`).join('; ') || 'Falha ao empacotar.',
        });
        return {
            ok: false,
            appId: validation.manifest.id,
            version: validation.manifest.version,
            sha256: null,
            compressedBytes: 0,
            checks,
        };
    }
    const inspection = await inspectOgvPackage(packed.ogvBytes);
    if (!inspection.valid) {
        checks.push({
            name: 'pack-roundtrip',
            status: 'fail',
            detail: inspection.errors.map((e) => `${e.code}: ${e.message}`).join('; ') || 'Pacote gerado inválido.',
        });
    }
    else {
        checks.push({
            name: 'pack-roundtrip',
            status: 'pass',
            detail: `ZIP + SHA-256 válidos (${packed.compressedBytes} B, ${packed.sha256.slice(0, 12)}...)`,
        });
    }
    const hasFail = checks.some((c) => c.status === 'fail');
    return {
        ok: !hasFail,
        appId: validation.manifest.id,
        version: validation.manifest.version,
        sha256: packed.sha256,
        compressedBytes: packed.compressedBytes,
        checks,
    };
}
