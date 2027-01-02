// Coordinates use the approved 1122 × 1402 illustration. Stations are vertices
// along each individual trail, so labels, the route and the player's position
// stay in one coordinate system across zoom levels.
export const island = {
  name: "皮卡丘之森",
  width: 1122,
  height: 1402,
  image: "/trip/island.webp",
  places: [
    [
      "初遇草原",
      155,
      1200,
      [0, 3, 6, 10],
      [
        [261, 1138],
        [330, 1166],
        [401, 1181],
        [448, 1186],
        [533, 1180],
        [571, 1145],
        [540, 1111],
        [485, 1072],
        [512, 1030],
        [448, 991],
        [350, 967],
      ],
    ],
    [
      "電氣森林",
      124,
      422,
      [0, 3, 6, 9],
      [
        [218, 859],
        [214, 812],
        [281, 767],
        [240, 738],
        [196, 715],
        [174, 685],
        [231, 645],
        [248, 612],
        [204, 597],
        [221, 550],
      ],
    ],
    [
      "微風湖畔",
      441,
      873,
      [0, 3, 5, 8],
      [
        [284, 754],
        [364, 718],
        [435, 710],
        [506, 701],
        [553, 668],
        [635, 651],
        [721, 672],
        [741, 709],
        [815, 751],
      ],
    ],
    [
      "花見小徑",
      850,
      1080,
      [0, 2, 5, 7],
      [
        [798, 820],
        [750, 897],
        [679, 980],
        [684, 1029],
        [775, 1031],
        [858, 1000],
        [970, 1026],
        [1006, 966],
      ],
    ],
    [
      "海港小鎮",
      986,
      585,
      [0, 3, 5, 7],
      [
        [862, 654],
        [801, 648],
        [763, 635],
        [746, 611],
        [778, 594],
        [827, 579],
        [878, 565],
        [877, 487],
      ],
    ],
    [
      "星光山谷",
      548,
      538,
      [0, 3, 5, 7],
      [
        [686, 620],
        [704, 552],
        [773, 509],
        [815, 475],
        [755, 413],
        [687, 361],
        [630, 348],
        [579, 409],
      ],
    ],
    [
      "雪境山脈",
      146,
      211,
      [0, 3, 6, 8],
      [
        [388, 485],
        [403, 452],
        [343, 412],
        [270, 389],
        [344, 357],
        [301, 339],
        [282, 298],
        [433, 232],
        [322, 214],
      ],
    ],
    [
      "雷鳴之巔",
      603,
      74,
      [0, 4, 7, 12],
      [
        [628, 338],
        [652, 317],
        [739, 300],
        [700, 285],
        [831, 245],
        [764, 210],
        [785, 193],
        [812, 178],
        [734, 147],
        [776, 127],
        [769, 117],
        [749, 111],
        [729, 96],
      ],
    ],
  ].map(([name, x, y, stops, path]) => ({ name, x, y, stops, path })),
};
export function renderMap(host, selected, count, zoom) {
  const { width: w, height: h, places, image } = island;
  const place = places[selected],
    overview = zoom === 1;
  const panel = host.querySelector(".jWorld");
  if (zoom > 1 && zoom < 3) {
    const xs = place.path.map((point) => point[0]);
    zoom = Math.min(
      selected === 0 ? 1.9 : zoom,
      (w * 0.8) / (Math.max(...xs) - Math.min(...xs)),
    );
  }
  const W = panel.clientWidth * zoom,
    H = (W * h) / w;
  const pos = ([x, y]) => `left:${(100 * x) / w}%;top:${(100 * y) / h}%`;
  const label = (p, i) =>
    `<button class="place" aria-current="${i === active ? "location" : "false"}" data-do="area:${i}" style="${pos([Math.max((54 * w) / W, Math.min(w - (54 * w) / W, p.x)), p.y])}"><b>${String(i + 1).padStart(2, "0")}</b> ${p.name}${count >= 20 * (i + 1) ? " ✓" : ""}</button>`;
  const start = selected * 20;
  const points = place.path;
  const route = `<svg aria-hidden="true" width="100%" height="100%" viewBox="0 0 ${w} ${h}"><polyline points="${points.join(" ")}" fill="none" stroke="white" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" opacity=".8"/><polyline points="${points.join(" ")}" fill="none" stroke="#183357" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 8" vector-effect="non-scaling-stroke"/></svg>`;
  const active = places.findIndex((_, i) => count < (i + 1) * 20);
  const here =
    place.stops[Math.min(3, Math.max(0, Math.floor((count - start) / 5)))];
  const [px, py] = points[here];
  const marker =
    selected === active
      ? `<img alt="目前所在站" class="jMe" src="/book.svg" style="${pos([px, py])}">`
      : "";
  const stations = place.stops
    .map((ix, j) => {
      const n = start + (j + 1) * 5;
      return `<button class="station ${count >= n ? "visited" : count >= n - 5 ? "next" : ""}" style="${pos(points[ix])}" data-do="prize:${n}" aria-label="第 ${n} 款 · ${count >= n ? "已取得" : "尚未取得"}">${String(n).padStart(2, "0")}</button>`;
    })
    .join("");
  panel.parentElement.classList.toggle("overview", overview);
  panel.innerHTML = `<div class="jTerrain" style="width:${W}px;height:${H}px;background-image:url('${image}')">${overview ? places.map(label).join("") : route + stations + marker}</div>`;
  if (!overview) {
    const xs = points.map((p) => p[0]),
      ys = points.map((p) => p[1]);
    const center = (a) => (Math.min(...a) + Math.max(...a)) / 2;
    const target =
      points[
        place.stops[Math.max(0, Math.min(3, Math.floor((count - start) / 5)))]
      ];
    panel.scrollLeft =
      ((zoom > 3 ? target[0] : selected === 0 ? 303 : center(xs)) * W) / w -
      panel.clientWidth / 2;
    panel.scrollTop =
      ((zoom > 3 ? target[1] : center(ys)) * H) / h - panel.clientHeight / 2;
  }
  // Native overflow supports touch and keyboard. Add drag for desktop.
  let drag = null;
  panel.onpointerdown = (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    drag = [e.clientX, e.clientY, panel.scrollLeft, panel.scrollTop];
  };
  panel.onpointermove = (e) => {
    if (!drag || !e.buttons) return;
    const dx = e.clientX - drag[0],
      dy = e.clientY - drag[1];
    if (Math.abs(dx) + Math.abs(dy) > 5) {
      panel.setPointerCapture(e.pointerId);
      panel.scrollTo(drag[2] - dx, drag[3] - dy);
    }
  };
  panel.onpointerup = panel.onpointercancel = () => {
    drag = null;
  };
}
