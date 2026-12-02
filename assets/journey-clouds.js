(() => {
  const fog = document.querySelector('.journey-fog');
  const cloudDirectory = new URL('effects/clouds/', document.currentScript.src);
  const textures = [[1,1.347],[3,1.42],[5,1.036],[6,1.18],[8,.945],[10,1.38]];
  const edges = [[-1,0],[0,-1],[1,0],[0,1]];
  const layers = document.createDocumentFragment();

  function cloud(tag, index, properties) {
    const el = document.createElement(tag);
    const [id, ratio] = textures[index % textures.length];
    const file = String(id).padStart(2, '0');
    el.style.setProperty('--photo', 'url("' + new URL('bank-' + file + '.webp', cloudDirectory).href + '")');
    el.style.setProperty('--ratio', ratio);
    for (const [key, value] of Object.entries(properties)) el.style.setProperty('--' + key, value);
    layers.append(el);
  }

  // Four banks per side, anchored on the boundary in either orientation.
  for (let i = 0; i < 16; i++) {
    const [dx, dy] = edges[i % 4];
    const along = 10 + Math.floor(i / 4) * 25 + (i % 3) * 2;
    cloud('i', i, {
      x: (dx ? 50 + dx * 50 : along) + '%', y: (dy ? 50 + dy * 50 : along) + '%',
      size: (29 + i * 7 % 15) + 'vmin', density: .62 + (i % 4) * .07,
      'out-x': dx * 100 + '%', 'out-y': dy * 100 + '%',
      'in-x': -dx * 18 + 'vw', 'in-y': -dy * 18 + 'vh'
    });
  }

  // Three crossing waves cover a staggered grid; both pages use the same landing positions.
  for (let i = 0; i < 48; i++) {
    const row = Math.floor(i / 8), col = i % 8;
    const [dx, dy] = edges[(col + row) % 4];
    cloud('b', i + row, {
      x: (col * 12.5 - 10 + i * 7 % 6) + '%', y: (row * 17 - 13 + i * 5 % 8) + '%',
      w: (26 + i * 5 % 13) + 'vmax', alpha: .62 + i % 5 * .07,
      angle: (i * 11 % 39 - 19) + 'deg', lag: (i * 73 % 320) + 'ms',
      dx: dx * 160 + 'vmax', dy: dy * 160 + 'vmax'
    });
  }
  fog.append(layers);
})();
