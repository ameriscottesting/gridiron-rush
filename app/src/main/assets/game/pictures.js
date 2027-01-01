// The player's own helmet pictures. They are kept in the phone's storage for this
// app, one for each team, and are never sent anywhere.
(function () {
  const SS = (globalThis.SS = globalThis.SS || {});
  const KEY = 'gridiron-rush-pictures';
  const SIZE = 192;

  SS.loadPictures = function (storage) {
    try {
      const all = JSON.parse(storage.getItem(KEY)) || {};
      return Object.fromEntries(Object.entries(all).filter(([id, url]) => SS.teamById(id) && /^data:image\/png;base64,/.test(url)));
    } catch (e) {
      return {};
    }
  };

  SS.writePictures = function (storage, pictures) {
    try {
      storage.setItem(KEY, JSON.stringify(pictures));
      return true;
    } catch (e) {
      return false;
    }
  };

  // Clears a plain background: every pixel like the corners that can be reached
  // from the edge. Pictures that already have a clear background stay as they are.
  SS.clearBackground = function (data, w, h, tolerance = 40) {
    const at = (x, y) => (y * w + x) * 4;
    const corners = [at(0, 0), at(w - 1, 0), at(0, h - 1), at(w - 1, h - 1)];
    const [r, g, b] = data.slice(corners[0], corners[0] + 3);
    const alike = (i) => data[i + 3] > 0 && Math.hypot(data[i] - r, data[i + 1] - g, data[i + 2] - b) <= tolerance;
    if (!corners.every((i) => data[i + 3] > 250 && alike(i))) return false;
    const queue = [];
    for (let x = 0; x < w; x++) queue.push([x, 0], [x, h - 1]);
    for (let y = 0; y < h; y++) queue.push([0, y], [w - 1, y]);
    while (queue.length) {
      const [x, y] = queue.pop();
      if (x < 0 || y < 0 || x >= w || y >= h || !alike(at(x, y))) continue;
      data[at(x, y) + 3] = 0;
      queue.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
    return true;
  };

  // The smallest box that holds everything visible, or null if nothing is.
  SS.visibleBox = function (data, w, h) {
    let [l, t, r, b] = [w, h, -1, -1];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4 + 3] < 20) continue;
        l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y);
      }
    }
    return r < 0 ? null : { x: l, y: t, w: r - l + 1, h: b - t + 1 };
  };

  SS.openPicture = (url) => new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Not a picture'));
    img.src = url;
  });

  // Turns any picture file into a small one with a clear background.
  SS.preparePicture = async function (file) {
    const url = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
    const img = await SS.openPicture(url);
    const k = SIZE / Math.max(img.width, img.height);
    const a = document.createElement('canvas');
    a.width = Math.max(1, Math.round(img.width * k));
    a.height = Math.max(1, Math.round(img.height * k));
    const c = a.getContext('2d', { willReadFrequently: true });
    c.imageSmoothingQuality = 'high';
    c.drawImage(img, 0, 0, a.width, a.height);
    const pixels = c.getImageData(0, 0, a.width, a.height);
    if (SS.clearBackground(pixels.data, a.width, a.height)) c.putImageData(pixels, 0, 0);
    const box = SS.visibleBox(pixels.data, a.width, a.height);
    if (!box) throw new Error('Empty picture');
    const out = document.createElement('canvas');
    out.width = box.w;
    out.height = box.h;
    out.getContext('2d').drawImage(a, -box.x, -box.y);
    return out.toDataURL('image/png');
  };
})();
