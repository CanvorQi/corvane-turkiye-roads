// The Corvane pixel font with Turkish letters, shared by the screen and the road signs.
// 5x7 glyphs, one base-32 digit per row
const GLYPHS = {
  A: 'ehhvhhh', B: 'uhhuhhu', C: 'ehggghe', D: 'uhhhhhu', E: 'vgguggv', F: 'vgguggg', G: 'ehgnhhf',
  H: 'hhhvhhh', I: 'e44444e', J: '72222ic', K: 'hikokih', L: 'ggggggv', M: 'hrllhhh', N: 'hhpljhh',
  O: 'ehhhhhe', P: 'uhhuggg', Q: 'ehhhlid', R: 'uhhukih', S: 'fgge11u', T: 'v444444', U: 'hhhhhhe',
  V: 'hhhhha4', W: 'hhhllla', X: 'hha4ahh', Y: 'hhha444', Z: 'v1248gv',
  0: 'ehjlphe', 1: '4c4444e', 2: 'eh1248v', 3: 'v2421he', 4: '26aiv22', 5: 'vgu11he', 6: '68guhhe',
  7: 'v124888', 8: 'ehhehhe', 9: 'ehhf12c',
  '.': '00000cc', ',': '0000c48', '!': '4444404', '?': 'eh12404', ':': '0cc0cc0', '-': '000v000',
  '+': '044v440', '/': '01248g0', "'": 'c480000', '%': 'op248j3', '(': '2488842', ')': '8422248',
  '>': '8421248', '<': '248g842', '©': 'ehnpnhe',
};
// Marks hang above (rows -3, -2) and below (rows 7, 8) the plain letter: [row, bits]
const MARKS = { Ç: ['C', [7, 4], [8, 12]], Ş: ['S', [7, 4], [8, 12]], Ğ: ['G', [-3, 17], [-2, 14]], İ: ['I', [-2, 4]], Ö: ['O', [-2, 10]], Ü: ['U', [-2, 10]] };

const plain = k => [...GLYPHS[k]].map((c, row) => [row, parseInt(c, 32)]);
const FONT = new Map(Object.keys(GLYPHS).map(k => [k, plain(k)]));
for (const [k, [base, ...marks]] of Object.entries(MARKS)) FONT.set(k, [...plain(base), ...marks]);

export const upper = s => String(s).toLocaleUpperCase('tr');
export const textWidth = s => s.length * 6 - 1;

// Calls rect(column, row, length) for every horizontal run of pixels
export function eachRun(text, rect) {
  [...upper(text)].forEach((ch, i) => {
    for (const [row, bits] of FONT.get(ch) || []) {
      for (let b = 0; b < 5; b++) {
        if (!(bits >> (4 - b) & 1)) continue;
        let n = 1;
        while (b + n < 5 && bits >> (4 - b - n) & 1) n++;
        rect(i * 6 + b, row, n);
        b += n;
      }
    }
  });
}
