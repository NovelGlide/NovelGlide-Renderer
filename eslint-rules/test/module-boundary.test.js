import { describe, it } from 'node:test';

import { parser } from 'typescript-eslint';
import { RuleTester } from 'eslint';

import rule from '../module-boundary.js';

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
    languageOptions: { parser, ecmaVersion: 'latest', sourceType: 'module' },
});

const LOOKUP_SERVICE = 'src/features/lookup/domain/services/LookupService.ts';
const LOOKUP_IMPL = 'src/features/lookup/data/repositories/LookupHostRepositoryImpl.ts';
const FOLIATE_IMPL = 'src/core/foliate/data/repositories/FoliateReaderRepositoryImpl.ts';
const BOOK_TEXT_SERVICE = 'src/core/book-text/domain/services/BookTextReader.ts';

ruleTester.run('novel-glide/module-boundary', rule, {
    valid: [
        // Another module's domain/, each kind.
        { filename: LOOKUP_SERVICE, code: "import { HighlightService } from '../../../highlight/domain/services/HighlightService';" },
        { filename: LOOKUP_SERVICE, code: "import { HighlightEntity } from '../../../highlight/domain/entities/HighlightEntity';" },
        { filename: LOOKUP_SERVICE, code: "import type { FoliateReaderRepository } from '../../../../core/foliate/domain/repositories/FoliateReaderRepository';" },
        { filename: LOOKUP_SERVICE, code: "import { FoliateLoadError } from '@src/core/foliate/domain/exceptions/FoliateLoadError';" },
        // Another module's types/.
        { filename: LOOKUP_SERVICE, code: "import type { FoliateBook } from '../../../../core/foliate/types/FoliateBook';" },
        // A data/ file reaches core/'s data/.
        { filename: LOOKUP_IMPL, code: "import { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';" },
        { filename: LOOKUP_IMPL, code: "import { FlutterRectDto } from '../../../../core/flutter/data/data_transfer_objects/FlutterRectDto';" },
        { filename: FOLIATE_IMPL, code: "import { FlutterChannelDataSource } from '../../../flutter/data/data_sources/FlutterChannelDataSource';" },
        // Its own module, any layer: layer-direction judges it.
        { filename: LOOKUP_SERVICE, code: "import { LookupHostRepositoryImpl } from '../../data/repositories/LookupHostRepositoryImpl';" },
        // core/ reaches core/.
        { filename: BOOK_TEXT_SERVICE, code: "import { SharedFoo } from '../../../shared/domain/services/SharedFoo';" },
        // app/ as the source reaches anything.
        { filename: 'src/app/AppContainer.ts', code: "import { LookupHostRepositoryImpl } from '../features/lookup/data/repositories/LookupHostRepositoryImpl';" },
        // Not under src/: packages, foliate, sass.
        { filename: LOOKUP_SERVICE, code: "import { Overlayer } from '@foliate/overlayer.js';" },
        { filename: LOOKUP_SERVICE, code: "import { createContainer } from 'awilix';" },
        { filename: FOLIATE_IMPL, code: "import css from '../../../../sass/book-content.sass';" },
        // A file outside the classification is not looked at.
        { filename: 'src/sass/x.ts', code: "import { X } from '../features/lookup/data/repositories/X';" },
    ],
    invalid: [
        // Another feature's data/, from domain/ and from data/.
        { filename: LOOKUP_SERVICE, code: "import { HighlightHostRepositoryImpl } from '../../../highlight/data/repositories/HighlightHostRepositoryImpl';", errors: [{ messageId: 'otherModuleNotPublic' }] },
        { filename: LOOKUP_IMPL, code: "import { HighlightDto } from '../../../highlight/data/data_transfer_objects/HighlightDto';", errors: [{ messageId: 'otherModuleNotPublic' }] },
        // core/'s data/ from a domain/ file.
        { filename: LOOKUP_SERVICE, code: "import { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';", errors: [{ messageId: 'otherModuleNotPublic' }] },
        // core/ reaches a feature, its domain/ included.
        { filename: FOLIATE_IMPL, code: "import { LookupService } from '../../../../features/lookup/domain/services/LookupService';", errors: [{ messageId: 'coreImportsFeature' }] },
        { filename: BOOK_TEXT_SERVICE, code: "import type { LookupRectEntity } from '@src/features/lookup/domain/entities/LookupRectEntity';", errors: [{ messageId: 'coreImportsFeature' }] },
        // A module reaches app/.
        { filename: LOOKUP_SERVICE, code: "import { AppContainer } from '../../../../app/AppContainer';", errors: [{ messageId: 'moduleImportsApp' }] },
        // A misplaced file of another module.
        { filename: LOOKUP_SERVICE, code: "import { HighlightX } from '../../../highlight/HighlightX';", errors: 1 },
        // Every import form.
        { filename: LOOKUP_SERVICE, code: "export { X } from '../../../highlight/data/repositories/X';", errors: 1 },
        { filename: LOOKUP_SERVICE, code: "export * from '../../../highlight/data/repositories/X';", errors: 1 },
        { filename: LOOKUP_SERVICE, code: "const x = import('../../../highlight/data/repositories/X');", errors: 1 },
        { filename: LOOKUP_SERVICE, code: "type X = import('../../../highlight/data/repositories/X').X;", errors: 1 },
        { filename: LOOKUP_SERVICE, code: "import X = require('../../../highlight/data/repositories/X');", errors: 1 },
        // The path counts from the last /src/.
        { filename: `/work/src/clone/${LOOKUP_SERVICE}`, code: "import { X } from '../../../highlight/data/repositories/X';", errors: 1 },
    ],
});
