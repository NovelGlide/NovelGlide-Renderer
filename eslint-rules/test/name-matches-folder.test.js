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

ruleTester.run('novel-glide/name-matches-folder', rule, {
    valid: [
        // Prefix match, all four kinds, in a feature folder's subfolders.
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'export class LookupFoo {}' },
        { filename: 'src/lookup/runners/LookupFooRunner.ts', code: 'export interface LookupFooRunner {}' },
        { filename: 'src/lookup/runners/LookupFooRunner.ts', code: 'export type LookupFooRunner = string;' },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'export class Lookup {}' },
        { filename: 'src/features/text-mark/domain/services/TextMarkPainter.ts', code: 'export class TextMarkPainter {}' },
        // Feature root: the Service and its Dependencies only.
        { filename: 'src/features/lookup/domain/services/LookupService.ts', code: 'export class LookupService {}' },
        { filename: 'src/features/lookup/domain/services/LookupService.ts', code: 'export interface LookupServiceDependencies {}' },
        // entities/: Entity, Enum, Error endings.
        { filename: 'src/lookup/entities/LookupRectEntity.ts', code: 'export class LookupRectEntity {}' },
        { filename: 'src/lookup/entities/LookupModeEnum.ts', code: 'export enum LookupModeEnum { A }' },
        { filename: 'src/lookup/entities/LookupFailedError.ts', code: 'export class LookupFailedError extends Error {}' },
        // dto/: Dto ending.
        { filename: 'src/features/lookup/data/data_transfer_objects/LookupRectDto.ts', code: 'export class LookupRectDto {}' },
        // runners/: none of the other kinds' endings.
        { filename: 'src/lookup/runners/LookupFinder.ts', code: 'export class LookupFinder {}' },
        // types/: only .d.ts files.
        { filename: 'src/core/foliate/types/FoliateBook.d.ts', code: 'export interface FoliateBook {}' },
        // The prefix check skips const and function.
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'export const FOO = 1;' },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'export function helper() {}' },
        // declare module / declare global names are not checked.
        { filename: 'src/app/types/globals.d.ts', code: 'declare global { interface Window { a: string } }' },
        { filename: 'src/app/types/modules.d.ts', code: "declare module 'x' { export interface Whatever {} }" },
        // Shared base folders, app and reader are not feature folders.
        { filename: 'src/core/foliate/data/repositories/FoliateReaderRepositoryImpl.ts', code: 'export class FoliateBridge {}' },
        { filename: 'src/core/flutter/data/data_sources/FlutterChannelDataSource.ts', code: 'export class FlutterChannel {}' },
        { filename: 'src/book-text/runners/BookTextFinder.ts', code: 'export class BookTextFinder {}' },
        { filename: 'src/core/shared/domain/services/SharedSectionHrefResolver.ts', code: 'export class SharedSectionHrefResolver {}' },
        { filename: 'src/app/AppContainer.ts', code: 'export class AppContainer {}' },
        // reader/runners/ as the source: reader/ is not a feature folder.
        { filename: 'src/features/reader/domain/services/ReaderPageChangedService.ts', code: 'export class ReaderPageChangedRunner {}' },
        // export { X as Y } checks the outside name Y.
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'class Foo {} export { Foo as LookupFoo };' },
        // export { X }: a local declaration, checked with its own kind.
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'class LookupFoo {} export { LookupFoo };' },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'function helper() {} export { helper };' },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'const Foo = 1; export { Foo as LookupFoo };' },
        // export type { X } of a local type, and an empty export, are allowed.
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'interface LookupFoo {} export type { LookupFoo };' },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'export {};' },
        // export let: a var-kind declaration passes when its name is lowerCamel with the prefix.
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'export let lookupX = 1;' },
        // export default inside declare module is not checked.
        { filename: 'src/app/types/modules.d.ts', code: "declare module 'x' { export default class Whatever {} }" },
        // A path with src/ at the very start counts, and so does an absolute one.
        { filename: '/work/src/features/lookup/domain/services/LookupService.ts', code: 'export class LookupService {}' },
        // A folder outside the list is not checked.
        { filename: 'src/sass/anything.ts', code: 'export class Whatever {}' },
        // The path counts from the last /src/.
        { filename: '/work/src/clone/src/features/lookup/domain/services/LookupService.ts', code: 'export class LookupService {}' },
    ],
    invalid: [
        // A feature root re-exporting everything leaks more than the Service.
        { filename: 'src/features/lookup/domain/services/LookupService.ts', code: "export * from './runners/LookupFoo';", errors: 1 },
        { filename: 'src/features/lookup/domain/services/LookupService.ts', code: "export * as ns from './runners/LookupFoo';", errors: 1 },
        // Prefix: each of the four kinds.
        { filename: 'src/lookup/runners/Foo.ts', code: 'export class Foo {}', errors: 1 },
        { filename: 'src/lookup/runners/Foo.ts', code: 'export interface Foo {}', errors: 1 },
        { filename: 'src/lookup/runners/Foo.ts', code: 'export enum Foo { A }', errors: 1 },
        { filename: 'src/lookup/runners/Foo.ts', code: 'export type Foo = string;', errors: 1 },
        // Prefix must be followed by a capital letter.
        { filename: 'src/text-mark/runners/TextMarkerFoo.ts', code: 'export class TextMarkerFoo {}', errors: 1 },
        // Feature root: any other name, of any kind of export.
        { filename: 'src/lookup/LookupHelper.ts', code: 'export class LookupHelper {}', errors: 1 },
        { filename: 'src/features/lookup/domain/services/LookupService.ts', code: 'export const LOOKUP_X = 1;', errors: 1 },
        { filename: 'src/features/lookup/domain/services/LookupService.ts', code: 'export function lookupHelper() {}', errors: 1 },
        // entities/: wrong ending.
        { filename: 'src/lookup/entities/LookupFoo.ts', code: 'export class LookupFoo {}', errors: 1 },
        { filename: 'src/lookup/entities/LookupFooDto.ts', code: 'export class LookupFooDto {}', errors: 1 },
        // dto/: wrong ending, all four kinds.
        { filename: 'src/lookup/dto/LookupFoo.ts', code: 'export class LookupFoo {}', errors: 1 },
        { filename: 'src/lookup/dto/LookupFoo.ts', code: 'export interface LookupFoo {}', errors: 1 },
        { filename: 'src/lookup/dto/LookupFoo.ts', code: 'export enum LookupFoo { A }', errors: 1 },
        { filename: 'src/lookup/dto/LookupFoo.ts', code: 'export type LookupFoo = string;', errors: 1 },
        // runners/: each forbidden ending.
        { filename: 'src/lookup/runners/LookupFooService.ts', code: 'export class LookupFooService {}', errors: 1 },
        { filename: 'src/lookup/runners/LookupFooEntity.ts', code: 'export class LookupFooEntity {}', errors: 1 },
        { filename: 'src/lookup/runners/LookupFooEnum.ts', code: 'export enum LookupFooEnum { A }', errors: 1 },
        { filename: 'src/lookup/runners/LookupFooError.ts', code: 'export class LookupFooError extends Error {}', errors: 1 },
        { filename: 'src/lookup/runners/LookupFooDto.ts', code: 'export class LookupFooDto {}', errors: 1 },
        // types/: a file that is not .d.ts.
        { filename: 'src/foliate/types/FoliateBook.ts', code: 'export interface FoliateBook {}', errors: 1 },
        // A file straight under src/.
        { filename: 'src/Foo.ts', code: 'export class Foo {}', errors: 1 },
        // A subfolder of a feature folder that is not entities/dto/runners/types.
        { filename: 'src/lookup/helpers/LookupX.ts', code: 'export class LookupX {}', errors: 1 },
        // Subfolders outside the four kinds, under a shared base folder, app/ and reader/.
        { filename: 'src/foliate/helpers/FoliateX.ts', code: 'export class FoliateX {}', errors: 1 },
        { filename: 'src/app/helpers/AppX.ts', code: 'export class AppX {}', errors: 1 },
        { filename: 'src/reader/helpers/ReaderX.ts', code: 'export class ReaderX {}', errors: 1 },
        // A folder nested under one of the four kinds.
        { filename: 'src/lookup/runners/sub/LookupX.ts', code: 'export class LookupX {}', errors: 1 },
        // runners/ ending: all four kinds.
        { filename: 'src/lookup/runners/LookupFooService.ts', code: 'export interface LookupFooService {}', errors: 1 },
        { filename: 'src/lookup/runners/LookupFooDto.ts', code: 'export type LookupFooDto = string;', errors: 1 },
        { filename: 'src/lookup/runners/LookupFooEnum.ts', code: 'export interface LookupFooEnum {}', errors: 1 },
        { filename: 'src/lookup/runners/LookupFooError.ts', code: 'export type LookupFooError = string;', errors: 1 },
        // export { X as Y } checks Y, not X.
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'class LookupFoo {} export { LookupFoo as Foo };', errors: 1 },
        // export default is blocked, named or not.
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'export default class LookupFoo {}', errors: 1 },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'export default function () {}', errors: 1 },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'class LookupFoo {} export { LookupFoo as default };', errors: 1 },
        // Re-exports are blocked outside a feature root too.
        { filename: 'src/lookup/runners/LookupFoo.ts', code: "export { LookupX } from './LookupX';", errors: 1 },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: "export * from './LookupX';", errors: 1 },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: "export * as ns from './LookupX';", errors: 1 },
        // export { x } of an imported name is blocked.
        { filename: 'src/lookup/runners/LookupFoo.ts', code: "import { LookupX } from './LookupX'; export { LookupX };", errors: 1 },
        // An unnamed class or interface default stays blocked.
        { filename: 'src/lookup/runners/Foo.ts', code: 'export default class Foo {}', errors: 1 },
        { filename: 'src/lookup/runners/Foo.ts', code: 'export default class {}', errors: 1 },
        { filename: 'src/lookup/runners/Foo.ts', code: 'export default interface Foo {}', errors: 1 },
        // The other export forms are blocked: export =, export as namespace, export import.
        { filename: 'src/core/foliate/types/FoliateBook.d.ts', code: 'declare const x: number; export = x;', errors: 1 },
        { filename: 'src/core/foliate/types/FoliateBook.d.ts', code: 'export as namespace X;', errors: 1 },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'namespace N { export type Y = string; } export import X = N.Y;', errors: 1 },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: "export import X = require('./y');", errors: 1 },
        // A destructured export at a feature root: a is not the Service.
        { filename: 'src/features/lookup/domain/services/LookupService.ts', code: 'const obj = { a: 1 }; export const { a } = obj;', errors: 1 },
        // Namespaces, var and the export-list form of both are exports too.
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'export namespace LookupN {}', errors: 1 },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'export declare namespace LookupN {}', errors: 1 },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'export var lookupX = 1', errors: 1 },
        { filename: 'src/features/lookup/domain/services/LookupService.ts', code: 'export namespace LookupService {}', errors: 1 },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'var lookupX = 1; export { lookupX }', errors: 1 },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'namespace LookupN {} export { LookupN }', errors: 1 },
        // Each name in one export list is its own node.
        { filename: 'src/lookup/runners/LookupFoo.ts', code: "import { a, b } from './x'; export { a, b };", errors: 2 },
        // One of the name's declarations is a namespace.
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'class LookupFoo {} namespace LookupFoo {} export { LookupFoo }', errors: 1 },
        // The namespace comes before the class.
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'namespace LookupFoo {} class LookupFoo {} export { LookupFoo };', errors: 1 },
        // The path counts from the last /src/.
        { filename: '/work/src/clone/src/lookup/runners/Foo.ts', code: 'export class Foo {}', errors: 1 },
    ],
});
