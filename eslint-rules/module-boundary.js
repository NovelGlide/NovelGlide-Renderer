// What a module may import of another module. `core/` imports no feature;
// neither imports `app/`; another module is reached through its `domain/`
// and `types/`, and a `data/` file may also reach `core/`'s `data/` (the
// Flutter channel and its DTOs, foliate's data sources). Its own module is
// free here; `layer-direction` judges it. `app/` as the source is free.
// Folder classification: `src-layout.js`.

import {
    APP_AREA,
    CORE_AREA,
    DATA_LAYER,
    DOMAIN_LAYER,
    FEATURES_AREA,
    MODULE_AREAS,
    TYPES_FOLDER,
    classify,
    createImportVisitors,
    getPathUnderSrc,
    resolveImport,
} from './src-layout.js';

const PUBLIC_LAYERS = [DOMAIN_LAYER, TYPES_FOLDER];

export default {
    meta: {
        type: 'problem',
        docs: {
            description: 'Restrict what a module under `src/` may import of another module.',
        },
        schema: [],
        messages: {
            coreImportsFeature:
                '`core/{{ source }}/` must not import `features/{{ target }}/`.',
            moduleImportsApp:
                '`{{ area }}/{{ source }}/` must not import `app/`.',
            otherModuleNotPublic:
                '`{{ area }}/{{ source }}/` may reach `{{ targetArea }}/{{ target }}/` only '
                + 'through its `domain/` and `types/` (and a `data/` file through `core/`\'s `data/`).',
        },
    },

    create(context) {
        const fromPath = getPathUnderSrc(context.filename);
        if (fromPath === null) {
            return {};
        }
        const from = classify(fromPath);
        if (!MODULE_AREAS.includes(from.area) || from.module === null) {
            return {};
        }

        function judge(target) {
            if (target.area === APP_AREA) {
                return 'moduleImportsApp';
            }
            if (target.module === null || (target.area === from.area && target.module === from.module)) {
                return null;
            }
            if (from.area === CORE_AREA && target.area === FEATURES_AREA) {
                return 'coreImportsFeature';
            }
            if (PUBLIC_LAYERS.includes(target.layer)) {
                return null;
            }
            const isCoreData = from.layer === DATA_LAYER
                && target.area === CORE_AREA
                && target.layer === DATA_LAYER;
            return isCoreData ? null : 'otherModuleNotPublic';
        }

        return createImportVisitors((node, specifier) => {
            const target = resolveImport(specifier, fromPath);
            if (target === null) {
                return;
            }
            const messageId = judge(target);
            if (messageId !== null) {
                context.report({
                    node,
                    messageId,
                    data: {
                        area: from.area,
                        source: from.module,
                        targetArea: target.area,
                        target: target.module,
                    },
                });
            }
        });
    },
};
