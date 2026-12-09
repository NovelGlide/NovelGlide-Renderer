// The folder classification of `src/` and how to resolve an import
// specifier to a path under `src/`, shared by the four architecture rules.
//
// `src/` holds `app/` (the container and the page's entry), `core/<module>/`
// (what every feature shares: the Flutter channel, foliate, the book's text)
// and `features/<module>/`. A module has `domain/`, `data/` and `types/`,
// each kind folder one level below its layer, as in the Flutter app:
// `domain/{entities,exceptions,repositories,services}`,
// `data/{data_sources,data_transfer_objects,repositories}`. `sass/` is not
// checked and is not an import target.

import path from 'node:path';

export const APP_AREA = 'app';
export const CORE_AREA = 'core';
export const FEATURES_AREA = 'features';
export const MODULE_AREAS = [CORE_AREA, FEATURES_AREA];

export const DOMAIN_LAYER = 'domain';
export const DATA_LAYER = 'data';
export const TYPES_FOLDER = 'types';

export const ENTITIES_KIND = 'entities';
export const EXCEPTIONS_KIND = 'exceptions';
export const REPOSITORIES_KIND = 'repositories';
export const SERVICES_KIND = 'services';
export const DATA_SOURCES_KIND = 'data_sources';
export const DTO_KIND = 'data_transfer_objects';

export const KINDS_OF_LAYER = {
    [DOMAIN_LAYER]: [ENTITIES_KIND, EXCEPTIONS_KIND, REPOSITORIES_KIND, SERVICES_KIND],
    [DATA_LAYER]: [DATA_SOURCES_KIND, DTO_KIND, REPOSITORIES_KIND],
};

// Where a file sits. `kind-folder`: directly in a layer's kind folder;
// `types-folder`: directly in a module's or `app/`'s `types/`; `app-root`:
// directly in `app/`; `misplaced`: anywhere else under a checked folder;
// `unchecked`: under a folder this classification does not cover.
export const PLACEMENT_KIND_FOLDER = 'kind-folder';
export const PLACEMENT_TYPES_FOLDER = 'types-folder';
export const PLACEMENT_APP_ROOT = 'app-root';
export const PLACEMENT_MISPLACED = 'misplaced';
export const PLACEMENT_UNCHECKED = 'unchecked';

// The part of a file path after its last `src/` segment, or null.
export function getPathUnderSrc(filename) {
    const normalized = filename.replaceAll('\\', '/');
    const match = /(?:^|\/)src\/(?!.*(?:^|\/)src\/)(.+)$/.exec(normalized);
    return match === null ? null : match[1];
}

function classifyApp(parts) {
    if (parts.length === 2) {
        return { placement: PLACEMENT_APP_ROOT, layer: null, kind: null };
    }
    if (parts.length === 3 && parts[1] === TYPES_FOLDER) {
        return { placement: PLACEMENT_TYPES_FOLDER, layer: TYPES_FOLDER, kind: null };
    }
    return { placement: PLACEMENT_MISPLACED, layer: null, kind: null };
}

function classifyModule(parts) {
    const [, , layer, kind] = parts;
    if (parts.length === 4 && layer === TYPES_FOLDER) {
        return { placement: PLACEMENT_TYPES_FOLDER, layer, kind: null };
    }
    const kinds = KINDS_OF_LAYER[layer];
    if (parts.length === 5 && kinds !== undefined && kinds.includes(kind)) {
        return { placement: PLACEMENT_KIND_FOLDER, layer, kind, isServicePart: false };
    }
    // The parts a module's Services build: `domain/services/<module>/`.
    const isServicePartsFolder = parts.length === 6
        && layer === DOMAIN_LAYER
        && kind === SERVICES_KIND
        && parts[4] === parts[1];
    if (isServicePartsFolder) {
        return { placement: PLACEMENT_KIND_FOLDER, layer, kind, isServicePart: true };
    }
    const isLayer = kinds !== undefined || layer === TYPES_FOLDER;
    return { placement: PLACEMENT_MISPLACED, layer: isLayer ? layer : null, kind: null };
}

// Classifies a path under `src/`: its area (`app`, `core`, `features`, or
// null), module (the folder below `core/` or `features/`; `app` for `app/`),
// layer (`domain`, `data`, `types`, or null), kind folder and placement.
// `domain/services/<module>/`, the folder named after its own module, is the
// `services` kind folder too, with `isServicePart` set: the parts the
// module's Services build. No other folder nests in a kind folder.
export function classify(pathInSrc) {
    const parts = pathInSrc.split('/');
    const fileName = parts[parts.length - 1];
    const baseName = fileName.replace(/(\.d)?\.[^.]+$/, '');
    const [area] = parts;
    const common = { fileName, baseName };
    if (area === APP_AREA && parts.length > 1) {
        return { ...common, area, module: APP_AREA, ...classifyApp(parts) };
    }
    if (MODULE_AREAS.includes(area) && parts.length > 2) {
        return { ...common, area, module: parts[1], ...classifyModule(parts) };
    }
    const isMisplaced = parts.length === 1 || MODULE_AREAS.includes(area);
    return {
        ...common,
        area: isMisplaced ? area : null,
        module: null,
        layer: null,
        kind: null,
        placement: isMisplaced ? PLACEMENT_MISPLACED : PLACEMENT_UNCHECKED,
    };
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
    const classified = classify(target);
    return classified.placement === PLACEMENT_UNCHECKED ? null : classified;
}

// Whether an import or export node carries only types: `import type`,
// `export type`, or every specifier marked `type`.
export function isTypeOnly(node) {
    if (node.importKind === 'type' || node.exportKind === 'type') {
        return true;
    }
    const specifiers = node.specifiers ?? [];
    return specifiers.length > 0
        && specifiers.every((specifier) => specifier.importKind === 'type' || specifier.exportKind === 'type');
}

// Visitor entries that call `onImport(node, specifier, isType)` for every
// syntax that can carry a module specifier. `isType` is true for a
// type-only import or export and for `import('…')` in a type position.
export function createImportVisitors(onImport) {
    function visitSpecifier(node, literal, isType) {
        if (literal && literal.type === 'Literal' && typeof literal.value === 'string') {
            onImport(node, literal.value, isType);
        }
    }
    return {
        ImportDeclaration(node) {
            visitSpecifier(node, node.source, isTypeOnly(node));
        },
        ExportNamedDeclaration(node) {
            visitSpecifier(node, node.source, isTypeOnly(node));
        },
        ExportAllDeclaration(node) {
            visitSpecifier(node, node.source, node.exportKind === 'type');
        },
        ImportExpression(node) {
            visitSpecifier(node, node.source, false);
        },
        TSImportType(node) {
            const argument = node.argument ?? node.parameter;
            visitSpecifier(node, argument && argument.type === 'TSLiteralType' ? argument.literal : null, true);
        },
        TSImportEqualsDeclaration(node) {
            const reference = node.moduleReference;
            if (reference.type === 'TSExternalModuleReference') {
                visitSpecifier(node, reference.expression, node.importKind === 'type');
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
