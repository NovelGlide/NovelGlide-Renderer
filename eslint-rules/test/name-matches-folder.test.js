import { describe, it } from 'node:test';

import { parser } from 'typescript-eslint';
import { RuleTester } from 'eslint';

import rule from '../name-matches-folder.js';

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
    languageOptions: { parser, ecmaVersion: 'latest', sourceType: 'module' },
});

const LOOKUP = 'src/features/lookup';
const SERVICE_ROOT = `${LOOKUP}/domain/services/LookupFoo.ts`;
// The parts a Service builds, where names are free of the Service ending.
const SERVICES = `${LOOKUP}/domain/services/lookup/LookupFoo.ts`;
const ENTITIES = `${LOOKUP}/domain/entities/LookupFoo.ts`;
const EXCEPTIONS = `${LOOKUP}/domain/exceptions/LookupFoo.ts`;
const REPOSITORIES = `${LOOKUP}/domain/repositories/LookupFoo.ts`;
const DATA_SOURCES = `${LOOKUP}/data/data_sources/LookupFoo.ts`;
const DTOS = `${LOOKUP}/data/data_transfer_objects/LookupFoo.ts`;
const IMPLS = `${LOOKUP}/data/repositories/LookupFoo.ts`;

ruleTester.run('novel-glide/name-matches-folder', rule, {
    valid: [
        // domain/services/: a Service and a const.
        { filename: SERVICE_ROOT, code: 'export class LookupService {}' },
        { filename: SERVICE_ROOT, code: 'export const LOOKUP_LIMIT = 1;' },
        // domain/services/<module>/: the module prefix, all four kinds, named by role.
        { filename: SERVICES, code: 'export class LookupFinder {}' },
        { filename: SERVICES, code: 'export type LookupFoo = string;' },
        { filename: SERVICES, code: 'export enum LookupModeKind { A }' },
        { filename: SERVICES, code: 'export class Lookup {}' },
        // A module in core/ and a two-word module.
        { filename: 'src/core/book-text/domain/services/book-text/BookTextBlockReader.ts', code: 'export class BookTextBlockReader {}' },
        { filename: 'src/features/text-mark/domain/services/TextMarkService.ts', code: 'export class TextMarkService {}' },
        // domain/entities/: Entity and Enum.
        { filename: ENTITIES, code: 'export class LookupRectEntity {}' },
        { filename: ENTITIES, code: 'export enum LookupModeEnum { A }' },
        // domain/exceptions/: Error.
        { filename: EXCEPTIONS, code: 'export class LookupFailedError extends Error {}' },
        // domain/repositories/: interfaces ending with Repository or Listener.
        { filename: REPOSITORIES, code: 'export interface LookupHostRepository {}' },
        { filename: REPOSITORIES, code: 'export interface LookupTapListener {}' },
        { filename: REPOSITORIES, code: 'export type LookupTap = string;' },
        { filename: REPOSITORIES, code: 'export const LOOKUP_LIMIT = 1;' },
        // data/data_sources/: DataSource.
        { filename: DATA_SOURCES, code: 'export class LookupCaretDataSource {}' },
        // data/data_transfer_objects/: Dto, class or interface.
        { filename: DTOS, code: 'export class LookupRectDto {}' },
        { filename: DTOS, code: 'export interface LookupRectDto {}' },
        // data/repositories/: RepositoryImpl.
        { filename: IMPLS, code: 'export class LookupHostRepositoryImpl {}' },
        // types/: only .d.ts files, in a module and in app/.
        { filename: 'src/core/foliate/types/FoliateBook.d.ts', code: 'export interface FoliateBook {}' },
        { filename: `${LOOKUP}/types/LookupCaretDocument.d.ts`, code: 'export interface LookupCaretDocument {}' },
        // app/: the App prefix, straight in app/.
        { filename: 'src/app/AppContainer.ts', code: 'export class AppContainer {}' },
        // The prefix check skips const and function.
        { filename: SERVICES, code: 'export const FOO = 1;' },
        { filename: SERVICES, code: 'export function helper() {}' },
        // declare module / declare global names are not checked.
        { filename: 'src/app/types/globals.d.ts', code: 'declare global { interface Window { a: string } }' },
        { filename: 'src/app/types/modules.d.ts', code: "declare module 'x' { export interface Whatever {} }" },
        { filename: 'src/app/types/modules.d.ts', code: "declare module 'x' { export default class Whatever {} }" },
        // export { X as Y } checks the outside name Y.
        { filename: SERVICES, code: 'class Foo {} export { Foo as LookupFoo };' },
        // export { X }: a local declaration, checked with its own kind.
        { filename: SERVICES, code: 'class LookupFoo {} export { LookupFoo };' },
        { filename: SERVICES, code: 'function helper() {} export { helper };' },
        { filename: SERVICES, code: 'const Foo = 1; export { Foo as LookupFoo };' },
        { filename: ENTITIES, code: 'class LookupFooEntity {} export { LookupFooEntity };' },
        // export type { X } of a local type, and an empty export, are allowed.
        { filename: SERVICES, code: 'interface LookupFoo {} export type { LookupFoo };' },
        { filename: SERVICES, code: 'export {};' },
        { filename: SERVICES, code: 'export let lookupX = 1;' },
        // A folder outside the classification is not checked.
        { filename: 'src/sass/anything.ts', code: 'export class Whatever {}' },
        // The path counts from the last /src/, absolute or not.
        { filename: `/work/${SERVICE_ROOT}`, code: 'export class LookupService {}' },
        { filename: `/work/src/clone/${SERVICE_ROOT}`, code: 'export class LookupService {}' },
    ],
    invalid: [
        // Prefix: each of the four kinds.
        { filename: SERVICES, code: 'export class Foo {}', errors: 1 },
        { filename: SERVICES, code: 'export interface Foo {}', errors: 1 },
        { filename: SERVICES, code: 'export enum Foo { A }', errors: 1 },
        { filename: SERVICES, code: 'export type Foo = string;', errors: 1 },
        // No folder has room for a Dependencies interface: a class takes its
        // collaborators as constructor parameters.
        { filename: SERVICE_ROOT, code: 'export interface LookupServiceDependencies {}', errors: [{ messageId: 'kindNotAllowed' }] },
        { filename: DATA_SOURCES, code: 'export interface LookupCaretDataSourceDependencies {}', errors: [{ messageId: 'kindNotAllowed' }] },
        { filename: IMPLS, code: 'export interface LookupHostRepositoryImplDependencies {}', errors: [{ messageId: 'kindNotAllowed' }] },
        // A value with fields is a class, not an interface; a data source or
        // repository needs no interface of its own.
        { filename: ENTITIES, code: 'export interface LookupRectShape {}', errors: [{ messageId: 'kindNotAllowed' }] },
        { filename: DATA_SOURCES, code: 'export interface LookupCaretMover {}', errors: [{ messageId: 'kindNotAllowed' }] },
        // The prefix must be followed by a capital letter.
        { filename: 'src/features/text-mark/domain/services/TextMarkerFoo.ts', code: 'export class TextMarkerFoo {}', errors: 1 },
        // app/ names take App.
        { filename: 'src/app/AppContainer.ts', code: 'export class Container {}', errors: 1 },
        // domain/services/: a class not ending with Service, and every other kind.
        { filename: SERVICE_ROOT, code: 'export class LookupFinder {}', errors: [{ messageId: 'nameEnding' }] },
        { filename: SERVICE_ROOT, code: 'export class LookupFooEntity {}', errors: [{ messageId: 'nameEnding' }] },
        { filename: SERVICE_ROOT, code: 'export interface LookupFoo {}', errors: [{ messageId: 'kindNotAllowed' }] },
        { filename: SERVICE_ROOT, code: 'export enum LookupFooEnum { A }', errors: [{ messageId: 'kindNotAllowed' }] },
        { filename: SERVICE_ROOT, code: 'export type LookupFoo = string;', errors: [{ messageId: 'kindNotAllowed' }] },
        // domain/services/<module>/: Service and each ending another folder owns.
        ...['Service', 'Entity', 'Enum', 'Error', 'Exception', 'Repository', 'RepositoryImpl', 'DataSource', 'Dto'].map((ending) => (
            { filename: SERVICES, code: `export class LookupFoo${ending} {}`, errors: [{ messageId: 'servicePartEnding' }] }
        )),
        // domain/entities/: wrong ending for a class and an enum.
        { filename: ENTITIES, code: 'export class LookupFoo {}', errors: [{ messageId: 'nameEnding' }] },
        { filename: ENTITIES, code: 'export class LookupFooDto {}', errors: [{ messageId: 'nameEnding' }] },
        { filename: ENTITIES, code: 'export enum LookupFooEntity { A }', errors: [{ messageId: 'nameEnding' }] },
        // domain/exceptions/: Exception is not the ending.
        { filename: EXCEPTIONS, code: 'export class LookupFailedException extends Error {}', errors: [{ messageId: 'nameEnding' }] },
        // domain/repositories/: an interface with another ending, and any class.
        { filename: REPOSITORIES, code: 'export interface LookupHost {}', errors: [{ messageId: 'nameEnding' }] },
        { filename: REPOSITORIES, code: 'export class LookupHostRepository {}', errors: [{ messageId: 'kindNotAllowed' }] },
        // data/: wrong endings.
        { filename: DATA_SOURCES, code: 'export class LookupCaret {}', errors: [{ messageId: 'nameEnding' }] },
        { filename: DTOS, code: 'export class LookupRect {}', errors: [{ messageId: 'nameEnding' }] },
        { filename: DTOS, code: 'export interface LookupRect {}', errors: [{ messageId: 'nameEnding' }] },
        { filename: IMPLS, code: 'export class LookupHostRepository {}', errors: [{ messageId: 'nameEnding' }] },
        // types/: a file that is not .d.ts.
        { filename: 'src/core/foliate/types/FoliateBook.ts', code: 'export interface FoliateBook {}', errors: [{ messageId: 'typesNeedDts' }] },
        { filename: 'src/app/types/AppX.ts', code: 'export interface AppX {}', errors: [{ messageId: 'typesNeedDts' }] },
        // Misplaced: straight under src/, a module or a layer, an unknown layer or kind, nested deeper.
        ...[
            'src/Foo.ts',
            'src/features/Foo.ts',
            'src/core/foliate/FoliateX.ts',
            `${LOOKUP}/LookupX.ts`,
            `${LOOKUP}/domain/LookupX.ts`,
            `${LOOKUP}/runners/LookupX.ts`,
            `${LOOKUP}/domain/data_sources/LookupX.ts`,
            `${LOOKUP}/data/services/LookupX.ts`,
            `${LOOKUP}/domain/services/sub/LookupX.ts`,
            `${LOOKUP}/domain/services/text-mark/LookupX.ts`,
            `${LOOKUP}/domain/services/lookup/deeper/LookupX.ts`,
            `${LOOKUP}/domain/entities/lookup/LookupX.ts`,
            `${LOOKUP}/types/sub/LookupX.d.ts`,
            'src/app/helpers/AppX.ts',
        ].map((filename) => ({ filename, code: 'export class X {}', errors: [{ messageId: 'misplaced' }] })),
        // export { X as Y } checks Y, not X.
        { filename: SERVICES, code: 'class LookupFoo {} export { LookupFoo as Foo };', errors: 1 },
        // export default is blocked, named or not.
        { filename: SERVICES, code: 'export default class LookupFoo {}', errors: 1 },
        { filename: SERVICES, code: 'export default function () {}', errors: 1 },
        { filename: SERVICES, code: 'class LookupFoo {} export { LookupFoo as default };', errors: 1 },
        { filename: SERVICES, code: 'export default class {}', errors: 1 },
        { filename: SERVICES, code: 'export default interface Foo {}', errors: 1 },
        // Re-exports are blocked.
        { filename: SERVICES, code: "export { LookupX } from './LookupX';", errors: 1 },
        { filename: SERVICES, code: "export * from './LookupX';", errors: 1 },
        { filename: SERVICES, code: "export * as ns from './LookupX';", errors: 1 },
        // export { x } of an imported name is blocked.
        { filename: SERVICES, code: "import { LookupX } from './LookupX'; export { LookupX };", errors: 1 },
        { filename: SERVICES, code: "import { a, b } from './x'; export { a, b };", errors: 2 },
        // The other export forms are blocked: export =, export as namespace, export import.
        { filename: 'src/core/foliate/types/FoliateBook.d.ts', code: 'declare const x: number; export = x;', errors: 1 },
        { filename: 'src/core/foliate/types/FoliateBook.d.ts', code: 'export as namespace X;', errors: 1 },
        { filename: SERVICES, code: 'namespace N { export type Y = string; } export import X = N.Y;', errors: 1 },
        { filename: SERVICES, code: "export import X = require('./y');", errors: 1 },
        // Namespaces, var and the export-list form of both.
        { filename: SERVICES, code: 'export namespace LookupN {}', errors: 1 },
        { filename: SERVICES, code: 'export declare namespace LookupN {}', errors: 1 },
        { filename: SERVICES, code: 'export var lookupX = 1', errors: 1 },
        { filename: SERVICES, code: 'var lookupX = 1; export { lookupX }', errors: 1 },
        { filename: SERVICES, code: 'namespace LookupN {} export { LookupN }', errors: 1 },
        // One of the name's declarations is a namespace, before or after the class.
        { filename: SERVICES, code: 'class LookupFoo {} namespace LookupFoo {} export { LookupFoo }', errors: 1 },
        { filename: SERVICES, code: 'namespace LookupFoo {} class LookupFoo {} export { LookupFoo };', errors: 1 },
        // The path counts from the last /src/.
        { filename: `/work/src/clone/${SERVICES}`, code: 'export class Foo {}', errors: 1 },
    ],
});
