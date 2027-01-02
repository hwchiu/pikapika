import { island, renderMap } from "./island.js";
import logoUrl from "./pikadex.svg";
export function mountJourney(root, pop, data, rows, collect, guest, trial) {
  const $j = (s) => pop.querySelector(s);
  const idx = Object.fromEntries(data.map((p) => [p.id, p]));
  const img = (id) => esc(idx[id]?.url || "/book.svg");
  const esc = (v) =>
    String(v ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  const gyms = island.places.map((p) => p.name);
  const badges = "萌芽 雷光 漣漪 花綻 潮汐 星耀 雪晶 王者".split(" ");
  const gifts =
    "草原日出 旅行背包 林間木橋 杉林晨光 探險望遠鏡 樹屋燈火 微風湖畔 湖畔小船 睡蓮池 櫻花小徑 賞花便當 春日茶屋 海岸線 船長帽 港灣燈塔 星光山谷 露營燈 星夜天文台 雪松小徑 毛線帽 雪地小屋 金色山脈 登山旗 雲上殿堂".split(
      " ",
    );
  const pad = (n) => String(n).padStart(2, "0"),
    today = () => new Date().toLocaleDateString("sv-SE");
  const zone = (n) => Math.floor((n - 1) / 20) % 8,
    kind = (n) => (n % 20 === 0 ? "徽章" : n % 20 === 10 ? "貼紙" : "印章");
  const title = (n) =>
    (n > 160 ? "延伸旅程 " + Math.ceil(n / 160) + " · " : "") +
    (n % 20 ? gifts[zone(n) * 3 + (n % 20) / 5 - 1] : badges[zone(n)]) +
    kind(n);

  let book = { rows, notes: {} },
    sample = null,
    current = 0,
    view = 0,
    images = {},
    renderId = 0,
    zoom = 2.15;
  const log = () => sample || book,
    count = () => log().rows.length;

  function open(n = null, v = 0) {
    sample =
      n === null
        ? null
        : {
            rows: data.slice(0, n).map((p) => ({ id: p.id, date: today() })),
            notes: {},
          };
    current = Math.min(7, Math.floor(count() / 20));
    view = v;
    zoom = 2.15;
    draw();
    window.scrollTo(0, 0);
  }
  const btn = (act, txt, cl = "") =>
    `<button class="${cl}" data-do="${act}">${txt}</button>`;
  const art = (n) =>
    `<canvas width="360" height="360" data-art="${n}" role="img" aria-label="${title(n)}"></canvas>`;

  function scene(i) {
    const { x, y } = island.places[i];
    return (
      "background-image:url(/trip/island.webp);background-size:310% auto;background-position:" +
      (100 * x) / island.width +
      "% " +
      (100 * y) / island.height +
      "%"
    );
  }
  function draw() {
    const n = count(),
      start = current * 20,
      done = Math.max(0, Math.min(20, n - start)),
      num = Math.floor(done / 5),
      next = start + 5 * (num + 1);

    const milestones = [5, 10, 15, 20].map((i) => start + i);

    const spot = `<div class="jRoute"><label><b>${pad(current + 1)}</b> ${gyms[current]} <i>⌄</i><select aria-label="選擇道館" id="jGym">${gyms.map((t, i) => `<option value="${i}" ${i === current ? "selected" : ""}>${pad(i + 1)}　${t}</option>`).join("")}</select></label><span>${view ? num + " / 4" : "累計 " + n + " 款"}</span></div>`;
    const tools = sample
      ? `<div class="jDemo"><strong>獨立體驗</strong><select aria-label="模擬進度" id="jSim">${[
          ...new Set([n, 4, 9, 14, 19, 39, 59, 79, 99, 119, 139, 159, 160]),
        ]
          .sort((a, b) => a - b)
          .map(
            (m) =>
              `<option value="${m}" ${n === m ? "selected" : ""}>${m} 款</option>`,
          )
          .join("")}</select>${btn("real", "退出體驗")}</div>`
      : "";
    const summary =
      done < 20
        ? `再 <b>${next - n}</b> 款獲得${title(next)}`
        : "已收齊本館 4 件紀念品";
    const bottom =
      sample && n < 160
        ? btn("step", "模擬登錄第 " + (n + 1) + " 款", "jMain")
        : n >= 160
          ? btn("cert", "查看地區完成認定證", "jMain")
          : btn("collect", guest ? "登入並開始收藏" : "前往圖鑑登錄", "jMain");
    let content;
    if (!view)
      content = `<div class="jStage">${spot}<div class="mapWrap"><div class="jWorld" tabindex="0" aria-label="皮卡丘之森旅程地圖"></div><div class="jZoom">${btn("world", zoom === 1 ? "返回路線" : "全島")}${btn("zoom", zoom > 3 ? "縮小" : "放大")}</div></div><div class="jInfo"><progress max="20" value="${done}"></progress><p><b>${done} / 20</b>　${summary}</p>${bottom}</div></div>`;
    if (view === 1)
      content = `<div class="jPaper">${spot}<div class="jGrid">${milestones.map((m) => btn("prize:" + m, art(m) + `<span>${pad(m)} · ${n >= m ? title(m) : "未取得"}</span>`, n < m ? "locked" : "")).join("")}</div></div>${done === 20 && current < 7 ? btn("area:" + (current + 1), "下一站　" + gyms[current + 1] + "　›", "jLink") : bottom}`;
    if (view === 2)
      content = `<div class="jCase"><div class="jRoute"><strong>皮卡丘之森</strong><span>${Math.min(8, Math.floor(n / 20))} / 8</span></div>
 <div class="jBox">${badges.map((b, i) => `<button data-do="prize:${20 * (i + 1)}" aria-label="${b}徽章" class="${n < 20 * (i + 1) ? "unwon" : ""}"></button>`).join("")}</div>
 <h2>${n >= 160 ? "已完成 8 座道館" : "下一枚 · " + badges[Math.floor(n / 20)] + "徽章"}</h2>
 ${n >= 160 ? bottom : btn("area:" + Math.floor(n / 20), "前往" + gyms[Math.floor(n / 20)], "jMain")}</div>`;
    root.innerHTML = `<div class="jTabs">${["我的旅程", "旅行護照", "徽章盒"].map((v, i) => `<button data-do="tab:${i}" aria-pressed="${view === i}">${v}</button>`).join("")}</div>${tools}${content}
 ${view !== 2 ? `<div class="jZones">${gyms.map((v, i) => `<button data-do="area:${i}" aria-pressed="${i === current}"><i style="${scene(i)}"></i>${v}</button>`).join("")}</div>` : ""}
 <div class="jFoot">${sample ? "模擬資料不影響收藏" : data.length >= 160 ? btn("trial", "體驗里程碑 ↗") : ""} ${btn("history", "相遇紀錄 · " + n + " 款")}</div>`;
    paint(root);
    if (!view) renderMap(root, current, n, zoom);
    const a = root.querySelector(".jZones [aria-pressed=true]");
    if (a) a.parentNode.scrollLeft = a.offsetLeft - 12;
  }

  function load(src) {
    return (images[src] ??= new Promise((resolve, reject) => {
      const im = new Image();
      im.crossOrigin = "anonymous";
      im.onload = () => resolve(im);
      im.onerror = () => {
        delete images[src];
        reject(Error(src));
      };
      im.src = src;
    }));
  }
  const atlas = (id) => load("/trip/" + id + ".webp");
  function canvas(w = 360, h = w) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }
  async function souvenir(n) {
    const i = zone(n),
      k = (n % 20) / 5,
      c = canvas(),
      g = c.getContext("2d");
    if (!k) {
      const rects = [
        [62, 199, 352, 312],
        [486, 194, 247, 323],
        [803, 191, 276, 317],
        [1136, 186, 340, 330],
        [58, 560, 349, 330],
        [426, 547, 368, 339],
        [814, 548, 259, 344],
        [1117, 574, 364, 290],
      ];
      const [x, y, w, h] = rects[i],
        scale = 350 / Math.max(w, h);
      g.drawImage(
        await atlas("2bcd"),
        x,
        y,
        w,
        h,
        (360 - w * scale) / 2,
        (360 - h * scale) / 2,
        w * scale,
        h * scale,
      );
    } else if (i === 0 && n <= 160) {
      const [x, y, w, h] = [
        [548, 315, 218, 221],
        [765, 300, 221, 249],
        [547, 570, 220, 231],
      ][k - 1];
      g.drawImage(
        await atlas("748b"),
        x,
        y,
        w,
        h,
        (360 - (350 * w) / h) / 2,
        5,
        (350 * w) / h,
        350,
      );
    } else {
      let j = i * 3 + k - 1,
        xx = [126, 364, 601, 843, 1081, 1320][j % 6],
        yy = [159, 422, 681, 945][Math.floor(j / 6)];
      g.drawImage(
        await atlas("38e2"),
        xx - 119,
        yy - 125,
        238,
        250,
        9,
        0,
        342,
        360,
      );
    }
    // Knock out only contiguous background pixels from the edge of the sprite.
    const frame = g.getImageData(0, 0, 360, 360),
      p = frame.data,
      stack = [0],
      seen = new Uint8Array(360 * 360);
    while (stack.length) {
      const pos = stack.pop(),
        off = pos * 4;
      if (pos < 0 || pos >= seen.length || seen[pos]) continue;
      seen[pos] = 1;
      const [r, b, v] = [p[off], p[off + 1], p[off + 2]];
      if (
        p[off + 3] &&
        (k
          ? Math.min(r, b, v) < (i ? 219 : 211) ||
            Math.max(r, b, v) - Math.min(r, b, v) > 38
          : b > 119 || r > 75 || v > 108)
      )
        continue;
      p[off + 3] = 0;
      stack.push(pos + 1, pos - 1, pos + 360, pos - 360);
    }
    g.putImageData(frame, 0, 0);
    return c;
  }
  function paint(host) {
    for (let c of host.querySelectorAll("[data-art]"))
      souvenir(+c.dataset.art)
        .then((im) => c.getContext("2d").drawImage(im, 0, 0))
        .catch(() => c.replaceWith(c.getAttribute("aria-label")));
  }
  function dialog(label, html) {
    renderId++;
    pop.innerHTML = `<div class="jHead"><b id="jTitle">${label}</b><button data-do="close" aria-label="關閉">×</button></div>${html}`;
    if (!pop.open) pop.showModal();
    pop.scrollTop = 0;
    paint(pop);
    pop.querySelector("button").focus({ preventScroll: true });
  }
  function prize(n, fresh = false) {
    const yes = n <= count(),
      i = zone(n),
      d = log().rows[n - 1]?.date;
    const info = yes
      ? fresh
        ? "第 " + n + " 款收藏"
        : d || "既有收藏回顧"
      : "再登錄 " + (n - count()) + " 款即可取得";
    dialog(
      (sample ? "體驗 · " : "") +
        (yes ? (fresh ? "獲得新紀念品" : kind(n) + "詳情") : "尚未取得"),
      `<div class="jAward ${fresh ? "jNew" : ""} ${yes ? "" : "locked"}" style="${scene(i)}">${art(n)}</div><div class="jBody"><h2>${title(n)}</h2><p>${gyms[i]} · ${info}</p>
 ${
   yes
     ? `<div class="jFive">${log()
         .rows.slice(n - 5, n)
         .map(
           (r) =>
             `<img src="${img(r.id)}" alt="${esc(idx[r.id]?.name || "已下架款式")}">`,
         )
         .join(
           "",
         )}</div>${n === 160 ? btn("cert", "查看地區完成認定證", "jMain") : ""}${btn("card:" + n, "分享明信片", n === 160 ? "jLink" : "jMain")}${btn("passport:" + n, "查看護照", "jLink")}`
     : btn("close", "繼續旅程", "jMain")
 }</div>`,
    );
  }
  function historyView() {
    const rows = log().rows;
    dialog(
      "相遇紀錄",
      `<div class="jHistory"><p>每款首次登錄「已擁有」時前進一步，取消後仍保留足跡。舊收藏依圖鑑識別碼排序，無原始日期。${rows.length > 160 ? "首區已完成，延伸旅程沿用首區主題。" : ""}</p>${
        rows
          .map(
            (r, i) =>
              `<div><small>${pad(i + 1)}</small><img loading="lazy" src="${img(r.id)}" alt=""><span>${esc(idx[r.id]?.name || "已下架款式")}<small>${r.date || "既有收藏回顧"}</small></span>${(i + 1) % 5 ? "" : btn("prize:" + (i + 1), "紀念品 ›")}</div>`,
          )
          .reverse()
          .join("") || "從第一款收藏開始旅程。"
      }</div>`,
    );
  }
  let format = 1350,
    side = 0,
    cardN = 0,
    blob,
    filename;
  function card(n, back = 0) {
    cardN = n;
    side = back;
    const cert = !n,
      notes = log().notes[n] || {};
    dialog(
      cert ? "地區完成認定證" : "旅行明信片",
      `<div class="jBody jShare">
 ${cert ? "" : `<div class="jSwitch">${["正面", "背面"].map((s, i) => `<button data-do="side:${i}" aria-pressed="${i === side}">${s}</button>`).join("")}<select id="jRatio" aria-label="圖片比例">${[1350, 1920, 1080].map((h, i) => `<option value="${h}" ${h === format ? "selected" : ""}>${["4:5", "9:16", "1:1"][i]}</option>`).join("")}</select></div>`}
 <canvas id="jPrint" aria-label="${cert ? "認定證" : "明信片"}預覽"></canvas>
 ${back || cert ? `<label>${cert ? "收藏家署名" : "署名（選填）"}<input id="jName" maxlength="20" placeholder="不顯示姓名" value="${esc(notes.name || "")}"></label>${cert ? "" : `<label>旅行留言<textarea id="jNote" rows="2" maxlength="80" placeholder="寫給未來的自己…">${esc(notes.text || "")}</textarea></label>`}<label class="jCheck"><input id="jDate" type="checkbox"> 顯示取得日期</label>` : ""}
 <small id="jStatus" role="status"></small><div class="jPair">${btn("save", "儲存圖片", "jAlt")}${btn("share", "分享", "jMain")}</div>${btn(cert ? "box" : "prize:" + n, cert ? "返回徽章盒" : "返回紀念品", "jLink")}</div>`,
    );
    make();
  }
  function make() {
    const id = ++renderId,
      c = $j("#jPrint"),
      status = $j("#jStatus");
    blob = null;
    status.textContent = "正在製作…";
    pop.querySelectorAll(".jPair button").forEach((b) => (b.disabled = true));
    const n = cardN,
      h = n ? format : 1350,
      rows = log().rows,
      date = rows[(n || 160) - 1]?.date || "",
      name = $j("#jName")?.value.trim() || "",
      note = $j("#jNote")?.value || "",
      stamp = $j("#jDate")?.checked && date ? date.replaceAll("-", ".") : "";
    const im = canvas(1080, h),
      g = im.getContext("2d");
    function text(
      t,
      x,
      y,
      size,
      align = "left",
      weight = 500,
      color = "#10213b",
      max = 940,
    ) {
      g.font =
        weight +
        " " +
        size +
        'px "Microsoft JhengHei","PingFang TC","Noto Sans CJK TC",sans-serif';
      g.textAlign = align;
      g.fillStyle = color;
      g.fillText(t, x, y, max);
    }
    function rule(x, y, w) {
      g.fillStyle = "#abc3cd";
      g.fillRect(x, y, w, 2);
    }
    async function compose() {
      g.fillStyle = "#fffaf3";
      g.fillRect(0, 0, 1080, h);
      const logo = await load(logoUrl);
      if (!n) {
        const cert = await atlas("e452");
        g.drawImage(cert, 0, 0, 1080, h);
        // Dynamic certificate fields use the blank stock from the same design.
        function patch(x, y, w, t) {
          g.drawImage(cert, 78, 380, 102, 52, x, y, w, t);
        }
        patch(341, 301, 397, 105);
        patch(124, 1250, 279, 58);
        patch(713, 1250, 241, 58);
        text(
          name || "收藏家",
          540,
          383,
          name.length > 7 ? 45 : 68,
          "center",
          700,
          "#10213b",
          382,
        );
        const serial = rows
          .slice(0, 160)
          .reduce(
            (v, r) =>
              [...r.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, v),
            7,
          );
        text("PF-01-" + serial.toString(36).toUpperCase(), 145, 1294, 24);
        text(stamp || "8 / 8", 932, 1294, 25, "right");
        return;
      }
      const i = zone(n),
        shift = h === 1920 ? 275 : 0;
      if (!side) {
        const end = h - 270 - shift;
        if (n === 10) {
          const pic = await atlas("5dc6"),
            sourceH = 1110;
          if (h === 1350) g.drawImage(pic, 0, 0, 1122, 1140, 0, 0, 1080, 1097);
          else {
            const sw = Math.min(1122, (sourceH * 1080) / end),
              sh = (sw * end) / 1080;
            g.drawImage(
              pic,
              (1122 - sw) / 2,
              (1110 - sh) / 2,
              sw,
              sh,
              0,
              0,
              1080,
              end,
            );
          }
        } else {
          const landscape = await atlas("island"),
            ratio = 1080 / end,
            sw = Math.min(540, 516 * ratio),
            sh = sw / ratio;
          const [cx, cy] = island.places[i].path.at(-1);
          g.drawImage(
            landscape,
            Math.max(0, Math.min(landscape.width - sw, cx - sw / 2)),
            Math.max(0, Math.min(landscape.height - sh, cy - sh / 2)),
            sw,
            sh,
            0,
            0,
            1080,
            end,
          );
        }
        if (n !== 10) {
          const item = await souvenir(n);
          g.save();
          g.shadowColor = "#18243977";
          g.shadowBlur = 18;
          g.shadowOffsetY = 8;
          g.fillStyle = "#fffaf3";
          g.beginPath();
          g.arc(247, end - 133, 178, 0, 7);
          g.fill();
          g.restore();
          g.drawImage(item, 100, end - 280, 294, 294);
        }
        text(gyms[i], 78, end + 129, 63, "left", 600);
        text("第 " + n + " 款收藏", 78, end + 180, 31, "left", 500, "#486584");
        g.drawImage(logo, 807, end + 108, 193, 45);
      } else {
        const items = await Promise.all(
          rows
            .slice(n - 5, n)
            .map((r) =>
              load(idx[r.id]?.url || "/book.svg").catch(() =>
                load("/book.svg"),
              ),
            ),
        );
        const symbol = await load("/book.svg");
        g.save();
        g.translate(0, shift);
        g.scale(1, (h - shift * 2) / 1350);
        g.drawImage(logo, 78, 82, 193, 45);
        text("旅 行 明 信 片", 78, 199, 31, "left", 500, "#486584");
        g.fillStyle = "#dfeff6";
        g.fillRect(825, 78, 170, 200);
        g.drawImage(symbol, 860, 102, 100, 117);
        text("PIKADEX  " + pad(n), 910, 258, 18, "center", 700);
        g.save();
        g.translate(756, 222);
        g.rotate(-0.18);
        g.strokeStyle = "#08779c";
        g.lineWidth = 4;
        for (const r of [85, 74]) {
          g.beginPath();
          g.arc(0, 0, r, 0, 7);
          g.stroke();
        }
        for (const y of [-25, 0, 25]) {
          g.beginPath();
          g.moveTo(-221, y);
          g.bezierCurveTo(-160, y - 32, -136, y + 25, -84, y);
          g.stroke();
        }
        text(gyms[i], 0, -12, 23, "center", 600, "#08779c");
        text(stamp || "No. " + pad(n), 0, 26, 21, "center", 500, "#08779c");
        g.restore();
        text("給未來的我", 78, 357, 52, "left", 700);
        let lines = [""];
        for (const ch of note || "這一站，和五隻皮卡丘相遇。") {
          if (ch === "\n" || Array.from(lines.at(-1)).length >= 23)
            lines.push("");
          if (ch !== "\n") lines[lines.length - 1] += ch;
        }
        for (let j = 0; j < 4; j++) {
          text(
            (lines[j] || "") + (j === 3 && lines.length > 4 ? "…" : ""),
            78,
            436 + 65 * j,
            34,
          );
          rule(78, 453 + 65 * j, 924);
        }
        text(name, 1000, 727, 36, "right");
        rule(78, 778, 924);
        text("這一站的相遇", 78, 858, 37, "left", 700);
        text(pad(n - 4) + " — " + pad(n), 1000, 858, 30, "right");
        items.forEach((p, j) => {
          const x = 166 + j * 187,
            s = 170 / Math.max(p.width, p.height);
          g.drawImage(
            p,
            x - (p.width * s) / 2,
            1000 - (p.height * s) / 2,
            p.width * s,
            p.height * s,
          );
          text(pad(n - 4 + j), x, 1140, 27, "center");
        });
        rule(78, 1190, 924);
        text("皮卡丘之森  /  " + gyms[i], 78, 1260, 30);
        text("第 " + n + " 款收藏", 1000, 1260, 30, "right");
        g.restore();
      }
    }
    compose()
      .then(() => {
        if (id !== renderId) return;
        c.width = 1080;
        c.height = h;
        c.getContext("2d").drawImage(im, 0, 0);
        c.toBlob((b) => {
          if (id !== renderId || !b) return;
          blob = b;
          filename =
            "Pikadex-" +
            (n ? n + (side ? "-back" : "-front") : "certificate") +
            ".png";
          status.textContent =
            (sample ? "示範資料 · " : "") + "1080 × " + h + " · 僅分享目前畫面";
          pop
            .querySelectorAll(".jPair button")
            .forEach((b) => (b.disabled = false));
        });
      })
      .catch(() => {
        status.textContent = "圖片未載入完成，請重新開啟。";
      });
  }

  function download() {
    if (!blob) return;
    const a = document.createElement("a");
    a.download = filename;
    a.href = URL.createObjectURL(blob);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
  async function action(e) {
    const b = e.target.closest("[data-do]");
    if (!b) return;
    const [cmd, str] = b.dataset.do.split(":"),
      m = +str;
    switch (cmd) {
      case "world":
        zoom = zoom === 1 ? 2.15 : 1;
        draw();
        break;
      case "zoom":
        zoom = zoom > 3 ? 2.15 : 3.5;
        draw();
        break;
      case "tab":
        view = m;
        draw();
        break;
      case "area":
        current = m;
        zoom = 2.15;
        view = 0;
        draw();
        window.scrollTo(0, 0);
        break;
      case "trial":
        open(19);
        break;
      case "real":
        open(null);
        break;
      case "step":
        if (sample && count() < 160) {
          sample.rows.push({ id: data[count()].id, date: today() });
          current = zone(count());
          draw();
          if (count() % 5 === 0) prize(count(), true);
        }
        break;
      case "prize":
        prize(m);
        break;
      case "collect":
        collect();
        break;
      case "passport":
        pop.close();
        current = zone(m);
        view = 1;
        draw();
        window.scrollTo(0, 0);
        break;
      case "history":
        historyView();
        break;
      case "card":
        card(m);
        break;
      case "box":
        pop.close();
        view = 2;
        draw();
        break;
      case "side":
        card(cardN, m);
        break;
      case "cert":
        if (count() >= 160) {
          card(0);
        }
        break;
      case "close":
        pop.close();
        break;
      case "save":
        download();
        break;
      case "share":
        if (blob) {
          const files = [new File([blob], filename, { type: "image/png" })];
          try {
            if (navigator.canShare?.({ files }))
              await navigator.share({ files });
            else {
              download();
              $j("#jStatus").textContent =
                "此瀏覽器不支援直接分享，已改為下載圖片。";
            }
          } catch (err) {
            if (err.name !== "AbortError")
              $j("#jStatus").textContent = "請先儲存圖片再分享。";
          }
        }
        break;
    }
  }
  root.onclick = pop.onclick = action;
  root.onchange = (e) => {
    if (e.target.id === "jSim") open(+e.target.value);
    else if (e.target.id === "jGym") {
      current = +e.target.value;
      zoom = 2.15;
      draw();
    }
  };
  pop.oninput = (e) => {
    if (e.target.id === "jRatio") {
      format = +e.target.value;
      make();
      return;
    }
    if (!["jNote", "jName", "jDate"].includes(e.target.id)) return;
    log().notes[cardN] = {
      text: $j("#jNote")?.value || "",
      name: $j("#jName")?.value || "",
    };
    make();
  };

  open(trial && data.length >= 160 ? 19 : null);
  const observer = new ResizeObserver(() => {
    if (!view && root.isConnected) renderMap(root, current, count(), zoom);
  });
  observer.observe(root);
  return {
    update(rows) {
      book.rows = rows;
      if (!sample) {
        if (rows.length) current = Math.min(7, Math.floor(rows.length / 20));
        draw();
      }
    },
    reward(n) {
      sample = null;
      current = zone(n);
      draw();
      prize(n, true);
    },
    destroy() {
      observer.disconnect();
      renderId++;
      pop.close();
      pop.innerHTML = "";
      root.innerHTML = "";
      root.onclick = pop.onclick = root.onchange = pop.oninput = null;
    },
  };
}
