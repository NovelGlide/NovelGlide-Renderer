// Every exported class, interface, enum and type under `src/<folder>/`
// starts with the folder's PascalCase name; a feature folder's root exports
// only `<Prefix>Service` and `<Prefix>ServiceDependencies`; `entities/`,
// `dto/` and `runners/` constrain the ending of a name; `types/` holds only
// `.d.ts` files; a folder holds only `entities/`, `dto/`, `runners/` and
// `types/` below it. The exported name is the outside name:
// `export { X as Y }` is judged by `Y`. Only two export forms are allowed:
// `export` straight before a declaration, and `export { X }` of a name
// declared in the same file by `export`-able forms (no `var`, no `namespace`);
// every other export node is reported once and
// its names are not looked at. Names inside `declare module` and
// `declare global` are not looked at. Folder classification:
// `src-layout.js`.

import {
    GROUP_FEATURE,
    DTO_ENDING,
    DTO_FOLDER,
    ENTITIES_FOLDER,
    PLACEMENT_FOLDER_ROOT,
    PLACEMENT_NESTED,
    PLACEMENT_SRC_ROOT,
    RUNNERS_FOLDER,
    SERVICE_ENDING,
    TYPES_FOLDER,
    classify,
    getKeyName,
    getPathUnderSrc,
    getFolderPrefix,
} from './src-layout.js';

const NAMED_KINDS = {
    ClassDeclaration: 'class',
    TSInterfaceDeclaration: 'interface',
    TSEnumDeclaration: 'enum',
    TSTypeAliasDeclaration: 'type',
};
const RUNNER_FORBIDDEN_ENDINGS = [SERVICE_ENDING, 'Entity', 'Enum', 'Error', DTO_ENDING];
const ENTITY_ENDINGS = ['Entity', 'Enum', 'Error'];

const OTHER_KIND = 'other';
const BLOCKED_EXPORT_NODES = [
    'ExportDefaultDeclaration',
    'ExportAllDeclaration',
    'TSExportAssignment',
    'TSNamespaceExportDeclaration',
];
const FUNCTION_DECLARATIONS = ['FunctionDeclaration', 'TSDeclareFunction'];
const ALLOWED_VARIABLE_KINDS = ['const', 'let'];

// The kind of a declaration node the export rule allows: one of the four
// named kinds, or 'other' (function, `const`, `let`). Null for every other
// node: `var`, `namespace`, `import X = …`.
function getDeclarationKind(declaration) {
    if (NAMED_KINDS[declaration.type] !== undefined) {
        return NAMED_KINDS[declaration.type];
    }
    if (FUNCTION_DECLARATIONS.includes(declaration.type)) {
        return OTHER_KIND;
    }
    const isAllowedVariable = declaration.type === 'VariableDeclaration'
        && ALLOWED_VARIABLE_KINDS.includes(declaration.kind);
    return isAllowedVariable ? OTHER_KIND : null;
}

function collectPatternNames(pattern) {
    switch (pattern.type) {
        case 'Identifier':
            return [pattern.name];
        case 'ObjectPattern':
            return pattern.properties.flatMap((property) => collectPatternNames(
                property.type === 'Property' ? property.value : property,
            ));
        case 'ArrayPattern':
            return pattern.elements.flatMap((element) => (element === null ? [] : collectPatternNames(element)));
        case 'AssignmentPattern':
            return collectPatternNames(pattern.left);
        case 'RestElement':
            return collectPatternNames(pattern.argument);
        default:
            return [];
    }
}

function collectDeclaredNames(declaration) {
    if (declaration.type === 'VariableDeclaration') {
        return declaration.declarations.flatMap((declarator) => collectPatternNames(declarator.id));
    }
    return declaration.id && declaration.id.type === 'Identifier' ? [declaration.id.name] : [];
}

// The kind of every name the file declares at its top level, exported or not.
// A name with any declaration the export rule does not allow (`var`,
// `namespace`) gets null, whatever else declares it.
function collectLocalKinds(statements) {
    const localKinds = new Map();
    for (const statement of statements) {
        const declaration = statement.type === 'ExportNamedDeclaration' ? statement.declaration : statement;
        if (declaration) {
            const kind = getDeclarationKind(declaration);
            for (const name of collectDeclaredNames(declaration)) {
                const isBlocked = kind === null || localKinds.get(name) === null;
                localKinds.set(name, isBlocked ? null : kind);
            }
        }
    }
    return localKinds;
}

function hasPrefix(name, prefix) {
    return name === prefix || (name.startsWith(prefix) && /[A-Z]/.test(name.charAt(prefix.length)));
}

export default {
    meta: {
        type: 'problem',
        docs: {
            description:
                'Make exported names, file layout and file types match '
                + 'the folder they live in.',
        },
        schema: [],
        messages: {
            fileUnderSrc:
                'A file must sit in one of the folders under `src/`, '
                + 'not straight under `src/`.',
            badSubFolder:
                '`{{ folder }}/` holds only `entities/`, `dto/`, `runners/` '
                + 'and `types/` below it, each one level deep.',
            typesNeedDts:
                '`types/` holds only `.d.ts` files.',
            namePrefix:
                '`{{ name }}` must start with `{{ prefix }}`, the name of '
                + 'its folder.',
            nameAtRoot:
                '`{{ name }}` is not allowed at the root of `{{ folder }}/`: '
                + 'only `{{ prefix }}Service` and '
                + '`{{ prefix }}ServiceDependencies`.',
            entityEnding:
                '`{{ name }}` in `entities/` must end with `Entity`, '
                + '`Enum` or `Error`.',
            dtoEnding:
                '`{{ name }}` in `dto/` must end with `Dto`.',
            runnerEnding:
                '`{{ name }}` in `runners/` must not end with `Service`, '
                + '`Entity`, `Enum`, `Error` or `Dto`.',
            exportForm:
                'Export a declaration with `export` straight before it, '
                + 'or a name declared in this file with `export { X }`; '
                + 'no other export form is allowed.',
        },
    },

    create(context) {
        const fromPath = getPathUnderSrc(context.filename);
        if (fromPath === null) {
            return {};
        }
        const from = classify(fromPath);
        if (from.folder !== null && from.group === null) {
            return {};
        }
        const prefix = from.folder === null ? null : getFolderPrefix(from.folder);
        const isFeatureRoot = from.group === GROUP_FEATURE && from.placement === PLACEMENT_FOLDER_ROOT;
        const rootNames = [`${prefix}Service`, `${prefix}ServiceDependencies`];

        // Checks one exported name. `kind` is 'class', 'interface', 'enum',
        // 'type' or 'other'.
        function checkName(node, name, kind) {
            if (isFeatureRoot) {
                if (!rootNames.includes(name)) {
                    context.report({
                        node,
                        messageId: 'nameAtRoot',
                        data: { name, folder: from.folder, prefix },
                    });
                }
                return;
            }
            if (kind === OTHER_KIND) {
                return;
            }
            if (!hasPrefix(name, prefix)) {
                context.report({ node, messageId: 'namePrefix', data: { name, prefix } });
                return;
            }
            if (from.subFolder === ENTITIES_FOLDER) {
                const isChecked = kind === 'class' || kind === 'enum';
                if (isChecked && !ENTITY_ENDINGS.some((ending) => name.endsWith(ending))) {
                    context.report({ node, messageId: 'entityEnding', data: { name } });
                }
            } else if (from.subFolder === DTO_FOLDER) {
                if (!name.endsWith(DTO_ENDING)) {
                    context.report({ node, messageId: 'dtoEnding', data: { name } });
                }
            } else if (from.subFolder === RUNNERS_FOLDER) {
                if (RUNNER_FORBIDDEN_ENDINGS.some((ending) => name.endsWith(ending))) {
                    context.report({ node, messageId: 'runnerEnding', data: { name } });
                }
            }
        }

        function hasExportsToCheck(program) {
            if (from.placement === PLACEMENT_SRC_ROOT) {
                context.report({ node: program, messageId: 'fileUnderSrc' });
                return false;
            }
            if (from.placement === PLACEMENT_NESTED) {
                context.report({ node: program, messageId: 'badSubFolder', data: { folder: from.folder } });
                return false;
            }
            if (from.subFolder === TYPES_FOLDER && !from.fileName.endsWith('.d.ts')) {
                context.report({ node: program, messageId: 'typesNeedDts' });
            }
            return true;
        }

        function checkSpecifier(specifier, localKinds) {
            const localName = getKeyName(specifier.local, false);
            const name = getKeyName(specifier.exported, false);
            if (!localKinds.get(localName) || name === 'default') {
                context.report({ node: specifier, messageId: 'exportForm' });
                return;
            }
            checkName(specifier, name, localKinds.get(localName));
        }

        function checkExport(statement, localKinds) {
            if (statement.source) {
                context.report({ node: statement, messageId: 'exportForm' });
                return;
            }
            if (statement.declaration) {
                const kind = getDeclarationKind(statement.declaration);
                if (kind === null) {
                    context.report({ node: statement, messageId: 'exportForm' });
                    return;
                }
                for (const name of collectDeclaredNames(statement.declaration)) {
                    checkName(statement, name, kind);
                }
                return;
            }
            for (const specifier of statement.specifiers) {
                checkSpecifier(specifier, localKinds);
            }
        }

        return {
            Program(program) {
                if (!hasExportsToCheck(program)) {
                    return;
                }
                const localKinds = collectLocalKinds(program.body);
                for (const statement of program.body) {
                    if (statement.type === 'ExportNamedDeclaration') {
                        checkExport(statement, localKinds);
                    } else if (BLOCKED_EXPORT_NODES.includes(statement.type)) {
                        context.report({ node: statement, messageId: 'exportForm' });
                    }
                }
            },
        };
    },
};
