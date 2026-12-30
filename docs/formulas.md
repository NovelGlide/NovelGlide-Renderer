# Formulas

How a book's MathML becomes a picture. `CLAUDE.md` holds the short rule.

- **When.** `FormulaService` gets a section's text before foliate loads it
  (`FoliateSectionTextListener`), so the first layout already has every formula at
  its final size. Fixed-layout files are left alone: the author placed what is in them.
- **What stays.** The MathML keeps every node, so CFIs, search and screen readers
  still find it. The drawing is set as variables on the `math` element, with the
  class `reader-formula`; the rules in `book-content.sass` paint it.
- **Colours.** The shape is a mask with `currentColor` behind it, so a formula
  follows the theme. A second SVG, painted over that colour, holds only the parts
  the book colours. A colour from the book's stylesheets is known only once the
  document is in the reader: `redrawStyledFormulas` then compares the computed colours
  of a formula's parts, and draws it again, at the same size, when one differs or has a
  background. The background of the `math` element itself is read there too, so the rules
  in `book-content.sass` paint only over it, and never set `background-color`. Keep `no-repeat` on the background: without it Chromium shows a
  hairline and clips a glyph.
- **Size.** `--reader-formula-width`, `-height` and `-depth` are in `em`, so a new
  font size needs no new drawing.
- **Room at the edges.** Ink touches the box MathJax gives a formula, so a picture
  of just that size loses up to a pixel of it. The picture reaches 0.2em past both
  sides, in padding that a negative margin takes back. Above and below, the box
  itself is a little higher: WebKit and Chromium disagree on the baseline of a box
  with negative margins there.
- **The worker.** MathJax takes a while on a chapter with hundreds of formulas, so
  it runs in `dist/formula/worker.js`. It loads the font files for rarer symbols with
  `importScripts` the first time one is needed. Which files are shipped is listed in
  `src/app/formula-font-files.json`; `reader_server_repository_impl.dart` serves the
  same list, and a Dart test compares the two.
- **A chapter waits 10 seconds at most.** The worker answers 25 formulas at a time. When
  the time is up, or the worker fails, the chapter opens with what is drawn, the others
  show the text, and the next load asks for them again.
- **What MathJax can't read** is rewritten in a copy first, never in the book:
  `FormulaNotationDataSource` (`maction`, `mglyph`, `mlabeledtr` and so on) and
  `FormulaElementaryMathDataSource` (`mstack` and `mlongdiv`, laid out as tables). In a sum
  or a product, the operator stands one column to the left of the widest number it works on.
- **Blank columns at the end** of a formula that is one table are left out of the drawing, and
  so is the space after its last column. TeX converters write them where a label could go, and a
  formula too wide for the page would be shrunk to make room for them.
- **When it fails**, the host's text (`setFormulaErrorText`) is drawn in place of the
  formula. Content MathML with no form to show fails too.
- **Not selectable.** A selection across a formula works, and the copied text has only
  the words around it. A highlight across one isn't drawn over it, and one saved inside it
  keeps its data without being drawn.
- **Wider than the page**: `features/wide-content/` gives it a smaller `font-size`, and a
  tap hands its pictures to the host (gotcha #55). It reads them from the variables in the
  element's `style`, so drawing it again must leave everything else there alone. A formula
  that shows the host's text has the class `reader-formula-failed`, and is not handed over.
