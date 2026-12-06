// The folder classification of `src/` and how to resolve an import
// specifier to a path under `src/`. The classification is a fixed list; a
// folder outside it (today only `sass/`) is not checked and is not an
// import target. A new feature folder is checked only once it is added to
// `FEATURE_FOLDERS`.
// The folder rules are the lists below.

import path from 'node:path';

export const FLUTTER_FOLDER = 'flutter';
export const SHARED_FOLDERS = [FLUTTER_FOLDER, 'foliate', 'book-text', 'shared'];
export const APP_FOLDER = 'app';
export const READER_FOLDER = 'reader';
export const FEATURE_FOLDERS = [
    'book-open',
    'page-navigation',
    'text-style',
    'column-layout',
    'reading-position',
    'read-aloud',
    'text-mark',
    'reading-aid',
    'lookup',
    'footnote',
    'highlight',
    'search',
    'image-tap',
];
export const ENTITIES_FOLDER = 'entities';
export const DTO_FOLDER = 'dto';
export const RUNNERS_FOLDER = 'runners';
export const TYPES_FOLDER = 'types';
export const SUB_FOLDERS = [ENTITIES_FOLDER, DTO_FOLDER, RUNNERS_FOLDER, TYPES_FOLDER];

export const PLACEMENT_SRC_ROOT = 'src-root';
export const PLACEMENT_FOLDER_ROOT = 'folder-root';
export const PLACEMENT_KIND_FOLDER = 'kind-folder';
export const PLACEMENT_NESTED = 'nested';

export const GROUP_SHARED = 'shared';
export const GROUP_APP = 'app';
export const GROUP_READER = 'reader';
export const GROUP_FEATURE = 'feature';

function getGroup(folder) {
    if (SHARED_FOLDERS.includes(folder)) {
        return GROUP_SHARED;
    }
    if (folder === APP_FOLDER) {
        return GROUP_APP;
    }
    if (folder === READER_FOLDER) {
        return GROUP_READER;
    }
    if (FEATURE_FOLDERS.includes(folder)) {
        return GROUP_FEATURE;
    }
    return null;
}

// The part of a file path after its last `src/` segment, or null.
export function getPathUnderSrc(filename) {
    const normalized = filename.replaceAll('\\', '/');
    const match = /(?:^|\/)src\/(?!.*(?:^|\/)src\/)(.+)$/.exec(normalized);
    return match === null ? null : match[1];
}

// Classifies a path under `src/`. `folder` is null for a file straight
// under `src/`; `group` is null for a folder outside the list.
// `subFolder` is set only for a file directly in one of the four kind
// folders; every other depth below a folder is `PLACEMENT_NESTED`.
export function classify(pathInSrc) {
    const parts = pathInSrc.split('/');
    const fileName = parts[parts.length - 1];
    const baseName = fileName.replace(/(\.d)?\.[^.]+$/, '');
    if (parts.length === 1) {
        return {
            folder: null,
            group: null,
            placement: PLACEMENT_SRC_ROOT,
            subFolder: null,
            fileName,
            baseName,
        };
    }
    const [folder] = parts;
    const group = getGroup(folder);
    if (parts.length === 2) {
        return { folder, group, placement: PLACEMENT_FOLDER_ROOT, subFolder: null, fileName, baseName };
    }
    if (parts.length === 3 && SUB_FOLDERS.includes(parts[1])) {
        return { folder, group, placement: PLACEMENT_KIND_FOLDER, subFolder: parts[1], fileName, baseName };
    }
    return { folder, group, placement: PLACEMENT_NESTED, subFolder: null, fileName, baseName };
}

export const SERVICE_ENDING = 'Service';
export const DTO_ENDING = 'Dto';

export function isService(info) {
    return info.group === GROUP_FEATURE
        && info.placement === PLACEMENT_FOLDER_ROOT
        && info.baseName.endsWith(SERVICE_ENDING);
}

// Resolves an import specifier written in the file at `fromPathInSrc` to a
// classified path under `src/`; null when it does not resolve there
// (npm packages, `@foliate/`, `.sass` files, anything outside `src/`).
export function resolveImport(specifier, fromPathInSrc) {
    let target;
    if (specifier.startsWith('@src/')) {
        target = path.posix.normalize(specifier.slice('@src/'.length));
    } else if (specifier.startsWith('.')) {
        target = path.posix.join(path.posix.dirname(fromPathInSrc), specifier);
    } else {
        return null;
    }
    if (target.endsWith('.sass') || target.startsWith('..') || target.startsWith('/')) {
        return null;
    }
    return classify(target);
}

// Visitor entries that call `onImport(node, specifier)` for every syntax
// that can carry a module specifier.
export function createImportVisitors(onImport) {
    function visitSpecifier(node, literal) {
        if (literal && literal.type === 'Literal' && typeof literal.value === 'string') {
            onImport(node, literal.value);
        }
    }
    return {
        ImportDeclaration(node) {
            visitSpecifier(node, node.source);
        },
        ExportNamedDeclaration(node) {
            visitSpecifier(node, node.source);
        },
        ExportAllDeclaration(node) {
            visitSpecifier(node, node.source);
        },
        ImportExpression(node) {
            visitSpecifier(node, node.source);
        },
        TSImportType(node) {
            const argument = node.argument ?? node.parameter;
            visitSpecifier(node, argument && argument.type === 'TSLiteralType' ? argument.literal : null);
        },
        TSImportEqualsDeclaration(node) {
            const reference = node.moduleReference;
            if (reference.type === 'TSExternalModuleReference') {
                visitSpecifier(node, reference.expression);
            }
        },
    };
}

// The member name a key spells out, or null when it is computed from a
// variable.
export function getKeyName(key, isComputed) {
    if (!isComputed && key.type === 'Identifier') {
        return key.name;
    }
    if (key.type === 'Literal' && typeof key.value === 'string') {
        return key.value;
    }
    return null;
}

export function getFolderPrefix(folder) {
    return folder
        .split('-')
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join('');
}
