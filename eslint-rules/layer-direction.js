// The direction inside the layers, as in the Flutter app:
// `presentation → domain ← data`, with no presentation here.
// - `domain/` imports no `data/`, of any module.
// - `domain/entities/` and `domain/exceptions/` import no
//   `domain/services/` or `domain/repositories/`; `domain/repositories/`
//   imports no `domain/services/`. Of any module: an entity is no less
//   plain for the service being another module's.
// - `data/` imports no `domain/services/`, of any module, parts included:
//   a repository serves the Services, never calls one.
// - `data/data_transfer_objects/` imports no `data/data_sources/` or
//   `data/repositories/`.
// - `domain/` imports foliate-js (`@foliate/…`) only as types; the one
//   value it may import is `@foliate/overlayer.js`, whose static draw
//   functions build SVG and reach nothing else.
// `app/` and `types/` are not looked at. Folder classification:
// `src-layout.js`.

import {
    DATA_LAYER,
    DATA_SOURCES_KIND,
    DOMAIN_LAYER,
    DTO_KIND,
    ENTITIES_KIND,
    EXCEPTIONS_KIND,
    MODULE_AREAS,
    REPOSITORIES_KIND,
    SERVICES_KIND,
    classify,
    createImportVisitors,
    getPathUnderSrc,
    resolveImport,
} from './src-layout.js';

const FOLIATE_PREFIX = '@foliate/';
const FOLIATE_VALUES_IN_DOMAIN = ['@foliate/overlayer.js'];

// The kind folders each kind folder must not import, by layer.
const FORBIDDEN_KINDS = {
    [DOMAIN_LAYER]: {
        [ENTITIES_KIND]: [SERVICES_KIND, REPOSITORIES_KIND],
        [EXCEPTIONS_KIND]: [SERVICES_KIND, REPOSITORIES_KIND],
        [REPOSITORIES_KIND]: [SERVICES_KIND],
    },
    [DATA_LAYER]: {
        [DTO_KIND]: [DATA_SOURCES_KIND, REPOSITORIES_KIND],
    },
};

export default {
    meta: {
        type: 'problem',
        docs: {
            description: 'Keep the direction between and inside the domain and data layers.',
        },
        schema: [],
        messages: {
            domainImportsData:
                '`domain/` must not import `data/` (`import type` included): '
                + 'reach it through a repository interface in `domain/repositories/`.',
            dataImportsService:
                '`data/` must not import `domain/services/` (`import type` included): data serves the '
                + 'domain, so what it needs of the domain is an entity, or a value the caller hands it.',
            kindImportsHigher:
                '`{{ layer }}/{{ kind }}/` must not import `{{ layer }}/{{ target }}/`.',
            foliateValueInDomain:
                '`domain/` imports `{{ specifier }}` only with `import type`; '
                + 'only `@foliate/overlayer.js` may be imported as a value.',
        },
    },

    create(context) {
        const fromPath = getPathUnderSrc(context.filename);
        if (fromPath === null) {
            return {};
        }
        const from = classify(fromPath);
        if (!MODULE_AREAS.includes(from.area) || (from.layer !== DOMAIN_LAYER && from.layer !== DATA_LAYER)) {
            return {};
        }
        const forbiddenKinds = FORBIDDEN_KINDS[from.layer][from.kind] ?? [];

        function judgeFoliate(specifier, isType) {
            const isValueInDomain = from.layer === DOMAIN_LAYER
                && !isType
                && !FOLIATE_VALUES_IN_DOMAIN.includes(specifier);
            return isValueInDomain ? 'foliateValueInDomain' : null;
        }

        function judge(target) {
            if (from.layer === DOMAIN_LAYER && target.layer === DATA_LAYER) {
                return 'domainImportsData';
            }
            if (from.layer === DATA_LAYER && target.layer === DOMAIN_LAYER && target.kind === SERVICES_KIND) {
                return 'dataImportsService';
            }
            const isForbidden = target.layer === from.layer && forbiddenKinds.includes(target.kind);
            return isForbidden ? 'kindImportsHigher' : null;
        }

        return createImportVisitors((node, specifier, isType) => {
            let messageId = null;
            let target = null;
            if (specifier.startsWith(FOLIATE_PREFIX)) {
                messageId = judgeFoliate(specifier, isType);
            } else {
                target = resolveImport(specifier, fromPath);
                messageId = target === null ? null : judge(target);
            }
            if (messageId !== null) {
                context.report({
                    node,
                    messageId,
                    data: { layer: from.layer, kind: from.kind, target: target?.kind, specifier },
                });
            }
        });
    },
};
