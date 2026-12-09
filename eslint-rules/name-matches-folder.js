// Every exported class, interface, enum and type under a module starts with
// the module's PascalCase name (`core/foliate/` → `Foliate`, `app/` →
// `App`); a file sits only in a layer's kind folder or in `types/` (and
// `app/` itself); `types/` holds only `.d.ts` files. A kind folder fixes
// the ending of what it holds, as in the Flutter app:
// - `domain/entities/`: a class ends with `Entity`, an enum with `Enum`.
// - `domain/exceptions/`: a class ends with `Error` (the shared
//   `require-error-suffix` asks it of every error class).
// - `domain/repositories/`: an interface ends with `Repository` or
//   `Listener`; no class (the implementation is in `data/repositories/`).
// - `domain/services/`: only a module's Services: a class ends with
//   `Service`, and nothing but a class is declared there (a `const` or a
//   function aside).
// - `domain/services/<module>/`: the parts the module's Services build,
//   named by role: a class ends with none of the endings another folder
//   owns, nor with `Service`.
// - `data/data_sources/`: a class ends with `DataSource`.
// - `data/data_transfer_objects/`: a class or interface ends with `Dto`.
// - `data/repositories/`: a class ends with `RepositoryImpl`.
// An interface ending with `Dependencies` (what the container hands a
// class) is free of the ending. The exported name is the outside name:
// `export { X as Y }` is judged by `Y`. Only two export forms are allowed:
// `export` straight before a declaration, and `export { X }` of a name
// declared in the same file by `export`-able forms (no `var`, no
// `namespace`); every other export node is reported once and its names are
// not looked at. Names inside `declare module` and `declare global` are not
// looked at. Folder classification: `src-layout.js`.

import {
    DATA_LAYER,
    DATA_SOURCES_KIND,
    DOMAIN_LAYER,
    DTO_KIND,
    ENTITIES_KIND,
    EXCEPTIONS_KIND,
    PLACEMENT_MISPLACED,
    PLACEMENT_TYPES_FOLDER,
    PLACEMENT_UNCHECKED,
    REPOSITORIES_KIND,
    SERVICES_KIND,
    classify,
    getKeyName,
    getPathUnderSrc,
    getFolderPrefix,
} from './src-layout.js';

const DEPENDENCIES_ENDING = 'Dependencies';
const SERVICE_ENDING = 'Service';
const OWNED_ENDINGS = ['Entity', 'Enum', 'Error', 'Exception', 'Repository', 'RepositoryImpl', 'DataSource', 'Dto'];

// What each kind folder asks of a name, by layer and kind: for each declared
// kind ('class', 'interface', 'enum'), the endings it may have, or null for
// a kind not allowed at all. A kind left out is free.
const ENDINGS = {
    [DOMAIN_LAYER]: {
        [SERVICES_KIND]: { class: [SERVICE_ENDING], interface: null, enum: null, type: null },
        [ENTITIES_KIND]: { class: ['Entity'], enum: ['Enum'] },
        [EXCEPTIONS_KIND]: { class: ['Error'] },
        [REPOSITORIES_KIND]: { class: null, interface: ['Repository', 'Listener'] },
    },
    [DATA_LAYER]: {
        [DATA_SOURCES_KIND]: { class: ['DataSource'] },
        [DTO_KIND]: { class: ['Dto'], interface: ['Dto'] },
        [REPOSITORIES_KIND]: { class: ['RepositoryImpl'] },
    },
};

const NAMED_KINDS = {
    ClassDeclaration: 'class',
    TSInterfaceDeclaration: 'interface',
    TSEnumDeclaration: 'enum',
    TSTypeAliasDeclaration: 'type',
};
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
            misplaced:
                'A file sits in a layer\'s kind folder (`domain/{entities,exceptions,repositories,services}/`, '
                + '`data/{data_sources,data_transfer_objects,repositories}/`), in `domain/services/<module>/`, '
                + 'in `types/`, or straight in `app/`.',
            typesNeedDts:
                '`types/` holds only `.d.ts` files.',
            namePrefix:
                '`{{ name }}` must start with `{{ prefix }}`, the name of its module.',
            nameEnding:
                '`{{ name }}` in `{{ folder }}/` must end with {{ endings }}.',
            kindNotAllowed:
                '`{{ folder }}/` holds no {{ kind }}: `{{ name }}` belongs in another folder.',
            servicePartEnding:
                '`{{ name }}` in `domain/services/<module>/` must not end with `{{ ending }}`: '
                + 'a Service sits in `domain/services/`, and another folder owns every other ending.',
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
        if (from.placement === PLACEMENT_UNCHECKED) {
            return {};
        }
        const prefix = from.module === null ? null : getFolderPrefix(from.module);
        const endings = from.layer === null ? {} : (ENDINGS[from.layer]?.[from.kind] ?? {});
        const folder = `${from.layer}/${from.kind}`;

        function checkServicePartEnding(node, name, kind) {
            if (kind !== 'class') {
                return;
            }
            const ending = [...OWNED_ENDINGS, SERVICE_ENDING].find((owned) => name.endsWith(owned));
            if (ending !== undefined) {
                context.report({ node, messageId: 'servicePartEnding', data: { name, ending } });
            }
        }

        function checkEnding(node, name, kind) {
            if (from.isServicePart) {
                checkServicePartEnding(node, name, kind);
                return;
            }
            const allowed = endings[kind];
            if (allowed === undefined) {
                return;
            }
            if (allowed === null) {
                context.report({ node, messageId: 'kindNotAllowed', data: { folder, kind, name } });
                return;
            }
            if (!allowed.some((ending) => name.endsWith(ending))) {
                const list = allowed.map((ending) => `\`${ending}\``).join(' or ');
                context.report({ node, messageId: 'nameEnding', data: { name, folder, endings: list } });
            }
        }

        // Checks one exported name. `kind` is 'class', 'interface', 'enum',
        // 'type' or 'other'.
        function checkName(node, name, kind) {
            if (kind === OTHER_KIND) {
                return;
            }
            if (!hasPrefix(name, prefix)) {
                context.report({ node, messageId: 'namePrefix', data: { name, prefix } });
                return;
            }
            if (kind === 'interface' && name.endsWith(DEPENDENCIES_ENDING)) {
                return;
            }
            checkEnding(node, name, kind);
        }

        function hasExportsToCheck(program) {
            if (from.placement === PLACEMENT_MISPLACED) {
                context.report({ node: program, messageId: 'misplaced' });
                return false;
            }
            if (from.placement === PLACEMENT_TYPES_FOLDER && !from.fileName.endsWith('.d.ts')) {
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
