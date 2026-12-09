import { describe, it } from 'node:test';

import { parser } from 'typescript-eslint';
import { RuleTester } from 'eslint';

import rule from '../feature-dependency-direction.js';

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
    languageOptions: { parser, ecmaVersion: 'latest', sourceType: 'module' },
});

ruleTester.run('novel-glide/feature-dependency-direction', rule, {
    valid: [
        // A Service reaches its own runners; a runner reaches its entities and dto.
        { filename: 'src/features/lookup/domain/services/LookupService.ts', code: "import { LookupFoo } from './runners/LookupFoo';" },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: "import { LookupBarEntity } from '../entities/LookupBarEntity';" },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: "import { LookupBarDto } from '../dto/LookupBarDto';" },
        // A runner reaches another folder's Service (a different rule's business).
        { filename: 'src/lookup/runners/LookupFoo.ts', code: "import { HighlightService } from '../../highlight/HighlightService';" },
        // entities/ and dto/ reach their own entities/ and dto/.
        { filename: 'src/lookup/dto/LookupFooDto.ts', code: "import { LookupBarEntity } from '../entities/LookupBarEntity';" },
        { filename: 'src/lookup/entities/LookupFooEntity.ts', code: "import { LookupBarEnum } from './LookupBarEnum';" },
        // Only the 13 feature folders are looked at: a shared base folder's entities/ reaches its runners/.
        { filename: 'src/foliate/entities/FoliateFooEntity.ts', code: "import { FoliateBar } from '../runners/FoliateBar';" },
        { filename: 'src/book-text/dto/BookTextFooDto.ts', code: "import { BookTextBar } from '../runners/BookTextBar';" },
        // A shared base folder's runner reaches a Service-less neighbour.
        { filename: 'src/foliate/runners/FoliateFoo.ts', code: "import { FoliateBar } from '../FoliateBar';" },
        // reader/ as the source: not a feature folder, nothing to flag.
        { filename: 'src/features/reader/domain/services/ReaderPageChangedService.ts', code: "import { LookupService } from '../../lookup/LookupService';" },
        // npm and foliate-js are not looked at.
        { filename: 'src/lookup/runners/LookupFoo.ts', code: "import { Container } from 'awilix';" },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: "import { Overlayer } from '@foliate/overlayer.js';" },
    ],
    invalid: [
        // runners/ import their own folder's Service, every form with a specifier.
        { filename: 'src/lookup/runners/LookupFoo.ts', code: "import { LookupService } from '../LookupService';", errors: 1 },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: "import type { LookupService } from '../LookupService';", errors: 1 },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: "import { type LookupService } from '../LookupService';", errors: 1 },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: "import { LookupService } from '@src/features/lookup/domain/services/LookupService';", errors: 1 },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: "import '../LookupService';", errors: 1 },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: "export { LookupService } from '../LookupService';", errors: 1 },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: "export * from '../LookupService';", errors: 1 },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: "async function f() { await import('../LookupService'); }", errors: 1 },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: "let x: import('../LookupService').LookupService;", errors: 1 },
        // entities/ and dto/ import their own folder's runners/.
        { filename: 'src/lookup/entities/LookupFooEntity.ts', code: "import { LookupBar } from '../runners/LookupBar';", errors: 1 },
        { filename: 'src/lookup/entities/LookupFooEntity.ts', code: "import type { LookupBar } from '../runners/LookupBar';", errors: 1 },
        { filename: 'src/lookup/dto/LookupFooDto.ts', code: "import { LookupBar } from '../runners/LookupBar';", errors: 1 },
        // Another feature folder, to be sure it is not tied to one name.
        { filename: 'src/text-mark/runners/TextMarkFoo.ts', code: "import { TextMarkService } from '../TextMarkService';", errors: 1 },
        // The path counts from the last /src/.
        { filename: '/work/src/clone/src/lookup/runners/LookupFoo.ts', code: "import { LookupService } from '../LookupService';", errors: 1 },
    ],
});
