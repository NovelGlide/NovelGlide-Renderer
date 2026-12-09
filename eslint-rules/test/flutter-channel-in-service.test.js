import { describe, it } from 'node:test';

import { parser } from 'typescript-eslint';
import { RuleTester } from 'eslint';

import rule from '../flutter-channel-in-service.js';

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
    languageOptions: { parser, ecmaVersion: 'latest', sourceType: 'module' },
});

const CHANNEL = '../../flutter/FlutterChannel';

ruleTester.run('novel-glide/flutter-channel-in-service', rule, {
    valid: [
        // The import: a feature folder's root Service, app/, and flutter/ itself.
        { filename: 'src/features/lookup/domain/services/LookupService.ts', code: "import { FlutterChannel } from '../flutter/FlutterChannel';" },
        { filename: 'src/features/lookup/domain/services/LookupService.ts', code: "import type { FlutterChannel } from '@src/core/flutter/data/data_sources/FlutterChannelDataSource';" },
        { filename: 'src/app/AppContainer.ts', code: "import { FlutterChannel } from '../flutter/FlutterChannel';" },
        { filename: 'src/flutter/FlutterLogForwarder.ts', code: "import { FlutterChannel } from './FlutterChannel';" },
        // Other flutter/ files are not the channel.
        { filename: 'src/lookup/runners/LookupFoo.ts', code: "import { FlutterLogDto } from '../../flutter/dto/FlutterLogDto';" },
        // The window half: app/ reads and writes both members.
        { filename: 'src/app/AppContainer.ts', code: 'const c = window.communicationService;' },
        { filename: 'src/app/AppContainer.ts', code: 'window.foliateBridge = bridge;' },
        { filename: 'src/app/AppContainer.ts', code: "const b = window['foliateBridge'];" },
        // A local identifier with the same name is not window.
        { filename: 'src/features/lookup/domain/services/LookupService.ts', code: 'const { foliateBridge } = dependencies; foliateBridge.open();' },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'function f({ foliateBridge }) { return foliateBridge; }' },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'const foliateBridge = make(); foliateBridge.x();' },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'this.foliateBridge.open();' },
        // Other window members are free.
        { filename: 'src/lookup/runners/LookupFoo.ts', code: "window.addEventListener('resize', f);" },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'const { innerWidth } = window;' },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'window.appApi = api;' },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'const t = globalThis.setTimeout(f, 1);' },
        // A variable key hides the name, so window[name] is free.
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'const v = window[name];' },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'window[name] = v;' },
        // A variable named like a member, used as the key, hides the name.
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'const foliateBridge = key(); const v = window[foliateBridge];' },
        // reader/ as the source: no channel, no window member.
        { filename: 'src/features/reader/domain/services/ReaderPageChangedService.ts', code: "import { LookupService } from '../../lookup/LookupService';" },
        // The path counts from the last /src/.
        { filename: '/work/src/clone/src/features/lookup/domain/services/LookupService.ts', code: "import { FlutterChannel } from '../flutter/FlutterChannel';" },
    ],
    invalid: [
        // The import from a file that is not a feature folder's root Service.
        { filename: 'src/lookup/runners/LookupFoo.ts', code: `import { FlutterChannel } from '${CHANNEL}';`, errors: 1 },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: `import type { FlutterChannel } from '${CHANNEL}';`, errors: 1 },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: "import { FlutterChannel } from '@src/core/flutter/data/data_sources/FlutterChannelDataSource';", errors: 1 },
        { filename: 'src/lookup/LookupHelper.ts', code: "import { FlutterChannel } from '../flutter/FlutterChannel';", errors: 1 },
        { filename: 'src/lookup/entities/LookupFooEntity.ts', code: `import type { FlutterChannel } from '${CHANNEL}';`, errors: 1 },
        { filename: 'src/core/foliate/data/repositories/FoliateReaderRepositoryImpl.ts', code: "import { FlutterChannel } from '../flutter/FlutterChannel';", errors: 1 },
        { filename: 'src/features/reader/domain/services/ReaderPageChangedService.ts', code: "import { FlutterChannel } from '../../flutter/FlutterChannel';", errors: 1 },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: `export { FlutterChannel } from '${CHANNEL}';`, errors: 1 },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: `async function f() { await import('${CHANNEL}'); }`, errors: 1 },
        // import x = require(...) counts as an import.
        { filename: 'src/lookup/runners/LookupFoo.ts', code: `import x = require('${CHANNEL}');`, errors: 1 },
        // The window half: read, write, bracket, globalThis, destructure.
        { filename: 'src/features/lookup/domain/services/LookupService.ts', code: 'const c = window.communicationService;', errors: 1 },
        { filename: 'src/features/lookup/domain/services/LookupService.ts', code: 'const b = window.foliateBridge;', errors: 1 },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'window.communicationService = c;', errors: 1 },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'window.foliateBridge = b;', errors: 1 },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: "const b = window['foliateBridge'];", errors: 1 },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'const b = globalThis.foliateBridge;', errors: 1 },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: "const c = globalThis['communicationService'];", errors: 1 },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'const { foliateBridge } = window;', errors: 1 },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'const { communicationService } = globalThis;', errors: 1 },
        // A TS cast around window, and assignment destructuring.
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'const b = (window as any).foliateBridge;', errors: 1 },
        { filename: 'src/lookup/runners/LookupFoo.ts', code: 'let foliateBridge; ({ foliateBridge } = window);', errors: 1 },
        // flutter/ is not exempt from the window half.
        { filename: 'src/core/flutter/data/data_sources/FlutterChannelDataSource.ts', code: 'const c = window.communicationService;', errors: 1 },
        // reader/ as the source.
        { filename: 'src/features/reader/domain/services/ReaderPageChangedService.ts', code: 'const b = window.foliateBridge;', errors: 1 },
        // The path counts from the last /src/.
        { filename: '/work/src/clone/src/lookup/runners/LookupFoo.ts', code: `import { FlutterChannel } from '${CHANNEL}';`, errors: 1 },
    ],
});
