// A feature folder and `reader/` reach another folder only through its
// root Service or its `entities/`; the shared base folders reach no
// feature folder, `reader/` or `app/`; `entities/` and `dto/` import no
// Service. `app/` as the source is free. Folder classification:
// `src-layout.js`.

import {
    GROUP_APP,
    DTO_FOLDER,
    ENTITIES_FOLDER,
    GROUP_SHARED,
    classify,
    createImportVisitors,
    getPathUnderSrc,
    isService,
    resolveImport,
} from './src-layout.js';

export default {
    meta: {
        type: 'problem',
        docs: {
            description:
                'Restrict which files a folder under `src/` may import '
                + 'from another folder.',
        },
        schema: [],
        messages: {
            sharedImportsHigher:
                'A shared base folder (`{{ source }}/`) must not import '
                + '`{{ target }}/`, which is a feature folder, `reader/` '
                + 'or `app/`.',
            otherFolderNotPublic:
                '`{{ source }}/` may import `{{ target }}/` only through '
                + 'its root Service or `entities/`.',
            dataImportsService:
                '`entities/` and `dto/` must not import a Service '
                + '(`import type` included).',
        },
    },

    create(context) {
        const fromPath = getPathUnderSrc(context.filename);
        if (fromPath === null) {
            return {};
        }
        const from = classify(fromPath);
        if (from.group === null || from.group === GROUP_APP) {
            return {};
        }

        function judge(target) {
            if (isService(target) && (from.subFolder === ENTITIES_FOLDER || from.subFolder === DTO_FOLDER)) {
                return 'dataImportsService';
            }
            if (target.group === null || target.folder === from.folder) {
                return null;
            }
            if (from.group === GROUP_SHARED) {
                return target.group === GROUP_SHARED ? null : 'sharedImportsHigher';
            }
            // A feature folder or reader/.
            if (target.group === GROUP_SHARED) {
                return null;
            }
            const isOpen = isService(target)
                || target.subFolder === ENTITIES_FOLDER;
            return isOpen ? null : 'otherFolderNotPublic';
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
                    data: { source: from.folder, target: target.folder },
                });
            }
        });
    },
};
