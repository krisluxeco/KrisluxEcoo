import sharp from "sharp";

// A tiny built-in 5x7 pixel font. Serverless hosts often have no system fonts,
// where normal SVG text renders as empty boxes, so glyphs are drawn as shapes.
const G = {
  A: "0E11111F111111", B: "1E11111E11111E", C: "0E11101010110E", D: "1E11111111111E", E: "1F10101E10101F", F: "1F10101E101010",
  G: "0E11101711110F", H: "1111111F111111", I: "0E04040404040E", J: "0702020202120C", K: "11121418141211", L: "1010101010101F",
  M: "111B1515111111", N: "11191513111111", O: "0E11111111110E", P: "1E11111E101010", Q: "0E11111115120D", R: "1E11111E141211",
  S: "0F10100E01011E", T: "1F040404040404", U: "1111111111110E", V: "11111111110A04", W: "11111115151B11", X: "11110A040A1111",
  Y: "11110A04040404", Z: "1F01020408101F", 0: "0E11131519110E", 1: "040C040404040E", 2: "0E11010204081F", 3: "1F02040201110E",
  4: "02060A121F0202", 5: "1F101E0101110E", 6: "0608101E11110E", 7: "1F010204080808", 8: "0E11110E11110E", 9: "0E11110F01020C",
  ":": "00040400040400", ".": "00000000000404", ",": "00000000040408", "-": "0000001F000000", "/": "01010204081010", "|": "04040404040404",
};

const textPath = (str, x0, y0, px) => {
  let d = "";
  [...str.toUpperCase()].forEach((ch, i) => {
    const g = G[ch];
    if (!g) return;
    for (let row = 0; row < 7; row++) {
      const bits = parseInt(g.slice(row * 2, row * 2 + 2), 16);
      for (let col = 0; col < 5; col++) {
        if (bits & (16 >> col)) d += `M${x0 + (i * 6 + col) * px} ${y0 + row * px}h${px}v${px}h-${px}z`;
      }
    }
  });
  return d;
};

export const istStamp = (date) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
  }).format(date).replace(",", "") + " IST";

/** Burns server time, GPS and order reference into the photo's pixels. */
export async function watermarkPhoto(buffer, lines) {
  const { data, info } = await sharp(buffer, { limitInputPixels: 40_000_000 })
    .rotate()
    .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
    .toBuffer({ resolveWithObject: true });
  const longest = Math.max(...lines.map((l) => l.length));
  const px = Math.max(1, Math.min(4, Math.floor((info.width - 24) / (longest * 6))));
  const lineH = 11 * px;
  const barH = Math.min(info.height, lines.length * lineH + 8 * px);
  const paths = lines.map((l, i) => textPath(l, 12, 6 * px + i * lineH, px)).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${info.width}" height="${barH}"><rect width="100%" height="100%" fill="#0D140F" fill-opacity="0.85"/><path d="${paths}" fill="#F2D49B"/></svg>`;
  return sharp(data).composite([{ input: Buffer.from(svg), gravity: "south" }]).jpeg({ quality: 88 }).toBuffer();
}
