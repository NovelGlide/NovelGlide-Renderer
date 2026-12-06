// Inside a feature folder the dependency runs one way: the root Service
// reaches `runners/`, `entities/` and `dto/`; a runner never imports its
// own folder's Service, and `entities/` and `dto/` never import their own
// folder's `runners/`. Only the 13 feature folders are looked at.
// Folder classification: `src-layout.js`.

import {
    DTO_FOLDER,
    ENTITIES_FOLDER,
    GROUP_FEATURE,
    RUNNERS_FOLDER,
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
                'Keep the dependency direction inside a feature folder: '
                + 'Service, then runners, then entities and dto.',
        },
        schema: [],
        messages: {
            runnerImportsService:
                'A runner must not import its own folder\'s Service.',
            dataImportsRunner:
                '`entities/` and `dto/` must not import their own '
                + 'folder\'s `runners/`.',
        },
    },

    create(context) {
        const fromPath = getPathUnderSrc(context.filename);
        if (fromPath === null) {
            return {};
        }
        const from = classify(fromPath);
        if (from.group !== GROUP_FEATURE || from.subFolder === null) {
            return {};
        }

        function judge(target) {
            if (from.subFolder === RUNNERS_FOLDER) {
                return isService(target) ? 'runnerImportsService' : null;
            }
            if (from.subFolder === ENTITIES_FOLDER || from.subFolder === DTO_FOLDER) {
                return target.subFolder === RUNNERS_FOLDER ? 'dataImportsRunner' : null;
            }
            return null;
        }

        return createImportVisitors((node, specifier) => {
            const target = resolveImport(specifier, fromPath);
            if (target === null || target.folder !== from.folder) {
                return;
            }
            const messageId = judge(target);
            if (messageId !== null) {
                context.report({ node, messageId });
            }
        });
    },
};
