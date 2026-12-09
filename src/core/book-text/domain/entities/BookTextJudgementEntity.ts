import type { BookTextBlockEntity } from './BookTextBlockEntity';

/**
 * How far the judgement of one laid-out section document has got (gotcha
 * #39): [unmeasured] walks the text nodes not measured yet, markup that skips
 * them passed by, and its position is how far measuring has got; [shown]
 * holds the measured nodes the layout shows. Each node is measured once.
 * [blocks] are cut once they are first asked for, as cutting walks the whole
 * document; null until then.
 */
export class BookTextJudgementEntity {
    readonly shown = new Set<Text>();

    blocks: Promise<readonly BookTextBlockEntity[]> | null = null;

    constructor(readonly unmeasured: TreeWalker) {}
}
