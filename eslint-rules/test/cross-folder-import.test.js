import { describe, it } from 'node:test';

import { parser } from 'typescript-eslint';
import { RuleTester } from 'eslint';

import rule from '../cross-folder-import.js';

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
    languageOptions: { parser, ecmaVersion: 'latest', sourceType: 'module' },
});

const FROM_LOOKUP = 'src/features/lookup/domain/services/LookupService.ts';
const OTHER_RUNNER = '../highlight/runners/HighlightFoo';

ruleTester.run('novel-glide/cross-folder-import', rule, {
    valid: [
        // A feature folder reaches another's root Service and entities/.
        { filename: FROM_LOOKUP, code: "import { HighlightService } from '../highlight/HighlightService';" },
        { filename: FROM_LOOKUP, code: "import { HighlightFooEntity } from '../highlight/entities/HighlightFooEntity';" },
        { filename: FROM_LOOKUP, code: "import { HighlightService } from '@src/features/highlight/domain/services/HighlightService';" },
        // Its own folder is not "another folder".
        { filename: 'src/lookup/runners/LookupFoo.ts', code: "import { LookupBar } from './LookupBar';" },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: "import { LookupBar } from '../dto/LookupBar';" },
        // The target is a shared base folder.
        { filename: FROM_LOOKUP, code: "import { FoliateBridge } from '../foliate/FoliateBridge';" },
        { filename: FROM_LOOKUP, code: "import { FlutterChannel } from '../flutter/FlutterChannel';" },
        { filename: FROM_LOOKUP, code: "import { BookTextFoo } from '../book-text/runners/BookTextFoo';" },
        { filename: FROM_LOOKUP, code: "import { SharedFoo } from '../shared/SharedFoo';" },
        // Shared base folders reach each other.
        { filename: 'src/core/foliate/data/repositories/FoliateReaderRepositoryImpl.ts', code: "import { FlutterFoo } from '../flutter/FlutterFoo';" },
        { filename: 'src/book-text/runners/BookTextFoo.ts', code: "import { SharedFoo } from '../../shared/SharedFoo';" },
        // app/ as the source reaches anything.
        { filename: 'src/app/AppContainer.ts', code: "import { HighlightFoo } from '../highlight/runners/HighlightFoo';" },
        { filename: 'src/app/AppContainer.ts', code: "import { ReaderFoo } from '../reader/runners/ReaderFoo';" },
        // reader/ as the source: another folder's root Service and entities/.
        { filename: 'src/features/reader/domain/services/ReaderPageChangedService.ts', code: "import { LookupService } from '../../lookup/LookupService';" },
        { filename: 'src/features/reader/domain/services/ReaderPageChangedService.ts', code: "import { LookupFooEntity } from '../../lookup/entities/LookupFooEntity';" },
        // entities/ and dto/ reach entities/ of another folder and shared base.
        { filename: 'src/lookup/dto/LookupFooDto.ts', code: "import { HighlightFooEntity } from '../../highlight/entities/HighlightFooEntity';" },
        // Not under src/: foliate-js alias, npm packages, sass, foliate-js by path.
        { filename: FROM_LOOKUP, code: "import { Overlayer } from '@foliate/overlayer.js';" },
        { filename: FROM_LOOKUP, code: "import { Container } from 'awilix';" },
        { filename: 'src/core/foliate/data/repositories/FoliateReaderRepositoryImpl.ts', code: "import '../sass/book-content.sass';" },
        { filename: FROM_LOOKUP, code: "import x from '../../foliate-js/view.js';" },
        // A folder outside the list is not a target.
        { filename: FROM_LOOKUP, code: "import x from '../sass/book-content.sass';" },
        // A .sass file is not checked, even inside a listed folder.
        { filename: FROM_LOOKUP, code: "import '../highlight/highlight.sass';" },
        // The path counts from the last /src/.
        { filename: '/work/src/clone/src/features/lookup/domain/services/LookupService.ts', code: "import { HighlightService } from '../highlight/HighlightService';" },
    ],
    invalid: [
        // A feature folder imports another folder's non-Service, non-entities file.
        { filename: FROM_LOOKUP, code: `import { HighlightFoo } from '${OTHER_RUNNER}';`, errors: 1 },
        { filename: FROM_LOOKUP, code: "import { HighlightFooDto } from '../highlight/dto/HighlightFooDto';", errors: 1 },
        { filename: FROM_LOOKUP, code: "import { HighlightFoo } from '@src/highlight/runners/HighlightFoo';", errors: 1 },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: "import { HighlightFoo } from '../../highlight/runners/HighlightFoo';", errors: 1 },
        // Every form with a specifier counts.
        { filename: FROM_LOOKUP, code: `import type { HighlightFoo } from '${OTHER_RUNNER}';`, errors: 1 },
        { filename: FROM_LOOKUP, code: `import { type HighlightFoo } from '${OTHER_RUNNER}';`, errors: 1 },
        { filename: FROM_LOOKUP, code: `import '${OTHER_RUNNER}';`, errors: 1 },
        { filename: FROM_LOOKUP, code: `export { HighlightFoo } from '${OTHER_RUNNER}';`, errors: 1 },
        { filename: FROM_LOOKUP, code: `export * from '${OTHER_RUNNER}';`, errors: 1 },
        { filename: FROM_LOOKUP, code: `async function f() { await import('${OTHER_RUNNER}'); }`, errors: 1 },
        { filename: FROM_LOOKUP, code: `let x: import('${OTHER_RUNNER}').HighlightFoo;`, errors: 1 },
        // reader/ as the source: another folder's runner.
        { filename: 'src/features/reader/domain/services/ReaderPageChangedService.ts', code: "import { LookupFoo } from '../../lookup/runners/LookupFoo';", errors: 1 },
        // A shared base folder reaches a feature folder, reader/ or app/.
        { filename: 'src/core/foliate/data/repositories/FoliateReaderRepositoryImpl.ts', code: "import { LookupService } from '../lookup/LookupService';", errors: 1 },
        { filename: 'src/core/flutter/data/data_sources/FlutterChannelDataSource.ts', code: "import { ReaderFoo } from '../reader/runners/ReaderFoo';", errors: 1 },
        { filename: 'src/book-text/runners/BookTextFoo.ts', code: "import { AppContainer } from '../../app/AppContainer';", errors: 1 },
        { filename: 'src/shared/SharedFoo.ts', code: "import { HighlightFooEntity } from '../highlight/entities/HighlightFooEntity';", errors: 1 },
        // entities/ and dto/ import a Service, import type included.
        { filename: 'src/lookup/entities/LookupFooEntity.ts', code: "import { HighlightService } from '../../highlight/HighlightService';", errors: 1 },
        { filename: 'src/lookup/entities/LookupFooEntity.ts', code: "import type { HighlightService } from '../../highlight/HighlightService';", errors: 1 },
        { filename: 'src/lookup/entities/LookupFooEntity.ts', code: "import type { LookupService } from '../LookupService';", errors: 1 },
        { filename: 'src/lookup/dto/LookupFooDto.ts', code: "import type { HighlightService } from '../../highlight/HighlightService';", errors: 1 },
        { filename: 'src/lookup/dto/LookupFooDto.ts', code: "import { LookupService } from '../LookupService';", errors: 1 },
        // The path counts from the last /src/.
        { filename: '/work/src/clone/src/features/lookup/domain/services/LookupService.ts', code: `import { HighlightFoo } from '${OTHER_RUNNER}';`, errors: 1 },
    ],
});
