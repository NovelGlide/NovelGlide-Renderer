// `flutter/FlutterChannel` is imported only by a feature folder's root
// Service, by `app/` and by `flutter/` itself. `window.communicationService`
// and `window.foliateBridge` are read and written only in `app/`.
// Folder classification: `src-layout.js`.

import {
    APP_FOLDER,
    FLUTTER_FOLDER,
    GROUP_APP,
    PLACEMENT_FOLDER_ROOT,
    classify,
    createImportVisitors,
    getKeyName,
    getPathUnderSrc,
    isService,
    resolveImport,
} from './src-layout.js';

const WINDOW_OBJECTS = ['window', 'globalThis'];
const WINDOW_MEMBERS = ['communicationService', 'foliateBridge'];
const TRANSPARENT_WRAPPERS = ['TSAsExpression', 'TSNonNullExpression', 'TSTypeAssertion', 'TSSatisfiesExpression'];

function unwrap(node) {
    let current = node;
    while (TRANSPARENT_WRAPPERS.includes(current.type)) {
        current = current.expression;
    }
    return current;
}

function isWindowObject(node) {
    const inner = unwrap(node);
    return inner.type === 'Identifier' && WINDOW_OBJECTS.includes(inner.name);
}

export default {
    meta: {
        type: 'problem',
        docs: {
            description:
                'Keep `FlutterChannel` and the two `window` bridges to '
                + 'their owners.',
        },
        schema: [],
        messages: {
            channelOutsideService:
                '`flutter/FlutterChannel` is imported only by a feature '
                + 'folder\'s root Service, `app/` and `flutter/`.',
            windowOutsideApp:
                '`{{ name }}` on `window` is read and written only in `app/`.',
        },
    },

    create(context) {
        const fromPath = getPathUnderSrc(context.filename);
        if (fromPath === null) {
            return {};
        }
        const from = classify(fromPath);
        const visitors = {};

        const isChannelImportAllowed = from.folder === APP_FOLDER
            || from.folder === FLUTTER_FOLDER
            || isService(from);
        if (!isChannelImportAllowed) {
            Object.assign(visitors, createImportVisitors((node, specifier) => {
                const target = resolveImport(specifier, fromPath);
                if (target !== null && target.folder === FLUTTER_FOLDER && target.placement === PLACEMENT_FOLDER_ROOT && target.baseName === 'FlutterChannel') {
                    context.report({ node, messageId: 'channelOutsideService' });
                }
            }));
        }

        function reportMember(node, name) {
            if (WINDOW_MEMBERS.includes(name)) {
                context.report({ node, messageId: 'windowOutsideApp', data: { name } });
            }
        }
        function reportPattern(pattern, source) {
            if (pattern.type !== 'ObjectPattern' || !isWindowObject(source)) {
                return;
            }
            for (const property of pattern.properties) {
                if (property.type === 'Property') {
                    reportMember(property, getKeyName(property.key, property.computed));
                }
            }
        }
        if (from.group !== GROUP_APP) {
            visitors.MemberExpression = (node) => {
                if (isWindowObject(node.object)) {
                    reportMember(node, getKeyName(node.property, node.computed));
                }
            };
            visitors.VariableDeclarator = (node) => {
                if (node.init) {
                    reportPattern(node.id, node.init);
                }
            };
            visitors.AssignmentExpression = (node) => {
                reportPattern(node.left, node.right);
            };
        }
        return visitors;
    },
};
