// Standards-compliant QR Code (Versions 1-6, Error Correction L, Byte Mode) -> inline SVG
const QRCodeSVG = (() => {
  // GF(256) with primitive polynomial x^8 + x^4 + x^3 + x^2 + 1 (0x11d)
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return EXP[LOG[a] + LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsRemainder(data, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const res = new Uint8Array(data.length + ecCount);
    res.set(data);
    for (let i = 0; i < data.length; i++) {
      const factor = res[i];
      if (factor !== 0) {
        for (let j = 0; j < gen.length; j++) {
          res[i + j] ^= gfMul(gen[j], factor);
        }
      }
    }
    return Array.from(res.slice(data.length));
  }

  // Version specs for EC level L (single block for v1..v5, 2 blocks for v6)
  // [version, size, totalDataBytes, ecBytesPerBlock, numBlocks, alignmentCoords]
  const VERSIONS = [
    null,
    [1, 21, 19, 7, 1, []],
    [2, 25, 34, 10, 1, [6, 18]],
    [3, 29, 55, 15, 1, [6, 22]],
    [4, 33, 80, 20, 1, [6, 26]],
    [5, 37, 108, 26, 1, [6, 30]],
    [6, 41, 136, 18, 2, [6, 34]],
  ];

  // Format info for EC level L (01) and mask 0..7 (15 bits, BCH(15,5) ^ 0x5412)
  const FORMAT_BITS_L = [
    0x77c4, 0x72f3, 0x7daa, 0x789d, 0x662f, 0x6318, 0x6c41, 0x6976,
  ];

  function pickVersion(byteLen) {
    for (let v = 1; v < VERSIONS.length; v++) {
      const cap = VERSIONS[v][2];
      // 4 bits mode + 8 bits len + byteLen*8 <= cap*8
      if (byteLen + 2 <= cap) return v;
    }
    return 6;
  }

  function encodeData(bytes, version) {
    const [, , totalData, ecPerBlock, numBlocks] = VERSIONS[version];
    const bits = [];
    const pushBits = (val, count) => {
      for (let i = count - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };

    const maxBytes = totalData - 2;
    const payload = bytes.slice(0, maxBytes);

    // Byte mode indicator (0100) + 8-bit length
    pushBits(0b0100, 4);
    pushBits(payload.length, 8);
    for (const b of payload) pushBits(b, 8);

    // Terminator (up to 4 zeros)
    const maxBits = totalData * 8;
    const termLen = Math.min(4, maxBits - bits.length);
    pushBits(0, termLen);

    // Pad to byte boundary
    while (bits.length % 8 !== 0) bits.push(0);

    // Pack into bytes
    const dataBytes = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      dataBytes.push(b);
    }

    // Pad codewords 0xEC, 0x11
    let padToggle = true;
    while (dataBytes.length < totalData) {
      dataBytes.push(padToggle ? 0xec : 0x11);
      padToggle = !padToggle;
    }

    // Split into blocks & interleave
    const blockSize = Math.floor(totalData / numBlocks);
    const dataBlocks = [];
    const ecBlocks = [];
    for (let b = 0; b < numBlocks; b++) {
      const slice = dataBytes.slice(b * blockSize, (b + 1) * blockSize);
      dataBlocks.push(slice);
      ecBlocks.push(rsRemainder(slice, ecPerBlock));
    }

    const codewords = [];
    for (let i = 0; i < blockSize; i++) {
      for (let b = 0; b < numBlocks; b++) codewords.push(dataBlocks[b][i]);
    }
    for (let i = 0; i < ecPerBlock; i++) {
      for (let b = 0; b < numBlocks; b++) codewords.push(ecBlocks[b][i]);
    }
    return codewords;
  }

  function buildMatrix(text) {
    const encoder = new TextEncoder();
    const bytes = Array.from(encoder.encode(text));
    const version = pickVersion(bytes.length);
    const [, size, , , , alignCoords] = VERSIONS[version];
    const codewords = encodeData(bytes, version);

    const grid = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    const setMod = (r, c, dark) => {
      if (r < 0 || r >= size || c < 0 || c >= size) return;
      grid[r][c] = dark ? 1 : 0;
      isFunc[r][c] = 1;
    };

    // Finder patterns + separators
    const placeFinder = (row, col) => {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const rr = row + r;
          const cc = col + c;
          if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
          const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
          const onBorder = r === 0 || r === 6 || c === 0 || c === 6;
          const inCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          setMod(rr, cc, inOuter && (onBorder || inCenter));
        }
      }
    };
    placeFinder(0, 0);
    placeFinder(0, size - 7);
    placeFinder(size - 7, 0);

    // Alignment patterns
    if (alignCoords.length) {
      for (const r of alignCoords) {
        for (const c of alignCoords) {
          if (isFunc[r][c]) continue;
          for (let dr = -2; dr <= 2; dr++) {
            for (let dc = -2; dc <= 2; dc++) {
              const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
              setMod(r + dr, c + dc, dark);
            }
          }
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      if (!isFunc[6][i]) setMod(6, i, i % 2 === 0);
      if (!isFunc[i][6]) setMod(i, 6, i % 2 === 0);
    }

    // Reserve format areas + dark module
    for (let i = 0; i <= 8; i++) {
      if (i !== 6) {
        isFunc[8][i] = 1;
        isFunc[i][8] = 1;
      }
    }
    for (let i = 0; i < 8; i++) {
      isFunc[8][size - 1 - i] = 1;
      isFunc[size - 1 - i][8] = 1;
    }
    setMod(size - 8, 8, true);

    // Place data bits (mask 0: (r + c) % 2 === 0)
    const maskId = 0;
    let bitIdx = 0;
    const totalBits = codewords.length * 8;
    let upward = true;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let i = 0; i < size; i++) {
        const r = upward ? size - 1 - i : i;
        for (let dx = 0; dx < 2; dx++) {
          const c = right - dx;
          if (isFunc[r][c]) continue;
          let bit = 0;
          if (bitIdx < totalBits) {
            bit = (codewords[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1;
            bitIdx++;
          }
          if ((r + c) % 2 === 0) bit ^= 1;
          grid[r][c] = bit;
        }
      }
      upward = !upward;
    }

    // Write format info for mask 0, EC L
    const fmt = FORMAT_BITS_L[maskId];
    for (let i = 0; i <= 5; i++) grid[8][i] = (fmt >> (14 - i)) & 1;
    grid[8][7] = (fmt >> 8) & 1;
    grid[8][8] = (fmt >> 7) & 1;
    grid[7][8] = (fmt >> 6) & 1;
    for (let i = 0; i <= 5; i++) grid[5 - i][8] = (fmt >> (5 - i)) & 1;

    for (let i = 0; i < 7; i++) grid[size - 1 - i][8] = (fmt >> (14 - i)) & 1;
    for (let i = 0; i < 8; i++) grid[8][size - 8 + i] = (fmt >> (7 - i)) & 1;

    return { grid, size };
  }

  function renderSVG(text, pixelSize = 156) {
    const { grid, size } = buildMatrix(text);
    const quiet = 4;
    const viewSize = size + quiet * 2;
    let rects = '';
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (grid[r][c] === 1) {
          rects += `<rect x="${c + quiet}" y="${r + quiet}" width="1" height="1"/>`;
        }
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${pixelSize}" height="${pixelSize}" viewBox="0 0 ${viewSize} ${viewSize}" shape-rendering="crispEdges" role="img" aria-label="Join game QR code"><rect width="${viewSize}" height="${viewSize}" fill="#ffffff" rx="2"/><g fill="#0b0e17">${rects}</g></svg>`;
  }

  return { renderSVG };
})();
