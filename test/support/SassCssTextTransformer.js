const sass = require('sass');

/**
 * Jest's stand-in for the webpack rule that hands a `.sass` file to the code
 * that imports it as CSS text (`sass-loader`, then `asset/source`): the
 * module's export is the compiled CSS, so code under test broadcasting a
 * stylesheet's text broadcasts the rules the file holds.
 */
module.exports = {
    process(sourceText) {
        const { css } = sass.compileString(sourceText, { syntax: 'indented' });
        return { code: `module.exports = ${JSON.stringify(css)};` };
    },
};
