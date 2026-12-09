// `FlutterChannelDataSource` (the channel to the host) is imported only by a
// `data/` file of any module and by `app/`: a Service reaches the host
// through its module's repository. `window.communicationService` and
// `window.foliateReaderRepository` are read and written only in `app/`. Folder classification: `src-layout.js`.

import {
    APP_AREA,
    DATA_LAYER,
    classify,
    createImportVisitors,
    getKeyName,
    getPathUnderSrc,
    resolveImport,
} from './src-layout.js';

const CHANNEL_NAME = 'FlutterChannelDataSource';
const WINDOW_OBJECTS = ['window', 'globalThis'];
const WINDOW_MEMBERS = ['communicationService', 'foliateReaderRepository'];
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
            description: 'Keep the Flutter channel in `data/` and the two `window` members in `app/`.',
        },
        schema: [],
        messages: {
            channelOutsideData:
                '`FlutterChannelDataSource` is imported only by a `data/` file and `app/`; '
                + 'a Service reaches the host through its repository.',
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

        if (from.area !== APP_AREA && from.layer !== DATA_LAYER) {
            Object.assign(visitors, createImportVisitors((node, specifier) => {
                const target = resolveImport(specifier, fromPath);
                if (target !== null && target.baseName === CHANNEL_NAME) {
                    context.report({ node, messageId: 'channelOutsideData' });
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
        if (from.area !== APP_AREA) {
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
