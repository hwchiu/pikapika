import { useState, useEffect, useRef } from "react";
import QR from "qrcode";
import "./circle.css";

export type Card = { code: string; name: string; open: boolean };
export type Person = {
  uid: string;
  name: string;
  code?: string;
  kind?: "in" | "out" | "friend" | "blocked";
  expires?: number;
  id?: string;
  mask?: number;
  access?: number;
  follow?: boolean;
};
export type Model = {
  card?: Card;
  people: Person[];
  error?: string;
  demo?: string;
  lookup: (code: string) => Promise<Person>;
  act: (op: string, p?: Person, value?: number | string) => Promise<void>;
  view: (p: Person) => void;
};
const pretty = (s: string) => s.match(/.{1,4}/g)?.join(" ");
const url = (code: string) =>
  location.origin + location.pathname + "#invite=" + code;
function parse(s: string) {
  const t =
    s.trim().startsWith("https:") || s.trim().startsWith("http:")
      ? s.trim()
      : s.trim().replace(/[ -]/g, "");
  return /^\d{12}$/.test(t)
    ? t
    : t === url(t.slice(-12)) && /^\d{12}$/.test(t.slice(-12))
      ? t.slice(-12)
      : "";
}
async function decode(source: CanvasImageSource, w: number, h: number) {
  const canvas = document.createElement("canvas"),
    scale = Math.min(1, 1200 / Math.max(w, h));
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return (await import("jsqr")).default(
    pixels.data,
    pixels.width,
    pixels.height,
  )?.data;
}
function Camera({
  read,
  fail,
}: {
  read: (s: string) => void;
  fail: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    let active = true,
      stream: MediaStream | undefined;
    const stop = () => stream?.getTracks().forEach((t) => t.stop());
    async function start() {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      if (!active) return stop();
      const v = video.current!;
      v.srcObject = stream;
      await v.play();
      while (active) {
        const result =
          v.videoWidth && (await decode(v, v.videoWidth, v.videoHeight));
        if (result && active) {
          read(result);
          return;
        }
        await new Promise((r) => setTimeout(r, 300));
      }
    }
    start().catch(() => active && fail());
    return () => {
      active = false;
      stop();
    };
  }, []);
  return (
    <video
      style={{ width: "100%", maxHeight: 300 }}
      muted
      playsInline
      ref={video}
    />
  );
}
function Pass({ card, notify }: { card: Card; notify: (s: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null),
    link = url(card.code);
  useEffect(() => {
    const c = ref.current!,
      g = c.getContext("2d")!;
    g.fillStyle = "#10213b";
    g.fillRect(0, 0, 900, 480);
    g.fillStyle = "#ffdb24";
    g.font = "900 34px sans-serif";
    g.fillText("PIKADEX   /   025", 52, 85);
    g.fillStyle = "white";
    g.font = "bold 52px sans-serif";
    g.fillText(card.name, 52, 217, 404);
    g.font = "24px sans-serif";
    g.fillText("C O L L E C T O R   I D", 52, 337);
    g.font = "bold 42px monospace";
    g.fillText(pretty(card.code)!, 52, 403);
    let live = true;
    QR.toCanvas(link, { width: 360, margin: 4 }).then((q) => {
      if (live) g.drawImage(q, 492, 60);
    });
    return () => {
      live = false;
    };
  }, [link, card.name]);
  async function share(code = false) {
    try {
      if (!code && navigator.share) {
        await navigator.share({
          title: "Pikadex",
          text: "一起收藏皮卡丘！加我為好友",
          url: link,
        });
        return;
      }
      await navigator.clipboard.writeText(code ? card.code : link);
      notify(code ? "已複製好友代碼" : "已複製邀請連結");
    } catch (e: any) {
      if (e.name !== "AbortError") prompt("請複製", code ? card.code : link);
    }
  }
  return (
    <>
      <canvas
        ref={ref}
        width="900"
        height="480"
        aria-label={"好友名片 " + pretty(card.code)}
      />
      <div className="ca">
        <button onClick={() => share(true)}>複製代碼</button>
        <button onClick={() => share()}>分享連結</button>
        <button
          onClick={() => {
            const a = document.createElement("a");
            a.download = "Pikadex.png";
            a.href = ref.current!.toDataURL();
            a.click();
          }}
        >
          儲存名片
        </button>
      </div>
    </>
  );
}
const scope = ["未分享", "願望清單", "圖鑑狀態", "願望與圖鑑"];
export function Circle({ model: m }: { model: Model }) {
  const [input, I] = useState(
      () => location.hash.match(/^#invite=(\d{12})$/)?.[1] || "",
    ),
    [target, T] = useState<Person>(),
    [msg, N] = useState(""),
    [busy, B] = useState(false),
    [scan, S] = useState(false),
    [name, A] = useState("");
  const c = m.card;
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    B(true);
    N("");
    try {
      await fn();
    } catch {
      N("無法完成操作，請確認網路、好友代碼或邀請狀態。");
    } finally {
      B(false);
    }
  }
  function act(op: string, p?: Person, v?: number | string) {
    run(async () => {
      await m.act(op, p, v);
      if (op === "send") {
        T(undefined);
        I("");
        N("已送出申請。");
        if (location.hash.startsWith("#invite="))
          history.replaceState(null, "", "#friends");
      }
    });
  }
  function search(s: string) {
    S(false);
    I(s);
    T(undefined);
    const code = parse(s);
    if (!code) return N("請輸入 12 位好友代碼，或使用本站的邀請連結。");
    if (code === c?.code) return N("這是你自己的名片。");
    run(async () => {
      const p = await m.lookup(code),
        old = m.people.find((x) => x.uid === p.uid);
      if (old)
        return N(
          {
            friend: "已經是好友了。",
            in: "對方已送出申請，請在下方接受。",
            out: "已送出申請，請等待回覆。",
            blocked: "此代碼無法使用。",
          }[old.kind!],
        );
      T(p);
    });
  }
  if (!c)
    return (
      <section className="pc">
        <h2>建立收藏家名片</h2>
        <p>好友會看見你的暱稱。收藏及願望預設保密。</p>
        <input
          placeholder="公開暱稱"
          maxLength={40}
          value={name}
          onChange={(e) => A(e.target.value)}
        />
        <button
          className="yes"
          disabled={busy || !name.trim()}
          onClick={() => act("init", undefined, name.trim())}
        >
          建立名片
        </button>
        <p role="status">{m.error || msg}</p>
      </section>
    );
  return (
    <div className="pc">
      <div className="duo">
        <section>
          <h2>新增好友</h2>
          <p>
            貼上好友代碼或邀請連結，確認暱稱後再送出。
            {m.demo && "體驗版只支援範例好友，名片僅供預覽。"}
          </p>
          <form
            className="ca"
            onSubmit={(e) => {
              e.preventDefault();
              search(input);
            }}
          >
            <input
              aria-label="好友代碼"
              placeholder="0000 0000 0000"
              inputMode="numeric"
              value={input}
              disabled={busy}
              onChange={(e) => {
                I(e.target.value);
                T(undefined);
                N("");
              }}
            />
            <button disabled={busy} className="yes">
              查詢
            </button>
          </form>
          <div className="ca">
            <button onClick={() => S(!scan)}>
              {scan ? "停止掃描" : "掃描 QR Code"}
            </button>
            <label>
              從照片讀取
              <input
                hidden
                type="file"
                accept="image/*"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  S(false);
                  e.target.value = "";
                  try {
                    const im = await createImageBitmap(f);
                    const result = await decode(im, im.width, im.height);
                    im.close();
                    if (result) search(result);
                    else N("找不到 QR Code。");
                  } catch {
                    N("請改用代碼或重新選擇照片。");
                  }
                }}
              />
            </label>
          </div>
          {scan && (
            <Camera
              read={search}
              fail={() => {
                S(false);
                N("相機無法使用，請改用照片或好友代碼。");
              }}
            />
          )}
          {m.demo && (
            <button className="sample" onClick={() => search(m.demo!)}>
              試用範例　{pretty(m.demo)}
            </button>
          )}
          {target && (
            <div className="row">
              <strong>{target.name}</strong>
              <button
                disabled={busy}
                className="yes"
                onClick={() => act("send", target)}
              >
                送出好友申請
              </button>
              <button onClick={() => T(undefined)}>取消</button>
            </div>
          )}
        </section>
        <section>
          <h2>我的名片</h2>
          {c.open ? <Pass card={c} notify={N} /> : <p>已暫停接受新邀請</p>}
          <details>
            <summary>名片與隱私設定</summary>
            <button onClick={() => act("pause")}>
              {c.open ? "暫停邀請" : "重新開放邀請"}
            </button>
            <button
              onClick={() =>
                confirm(
                  "舊代碼、連結與名片將失效，保留現有好友和已送出的申請。",
                ) && act("rotate")
              }
            >
              重設代碼
            </button>
          </details>
        </section>
      </div>
      <p role="status">{m.error || msg}</p>
      {(["in", "out", "friend", "blocked"] as const).map((kind) => {
        const list = m.people.filter((x) => x.kind === kind);
        if (!list.length && kind !== "friend") return null;
        return (
          <section key={kind}>
            <h2>
              {
                {
                  in: "收到的申請",
                  out: "等待回覆",
                  friend: "我的好友",
                  blocked: "已封鎖",
                }[kind]
              }{" "}
              · {list.length}
            </h2>
            {!list.length && <p>分享名片給親友，開始一起收藏。</p>}
            {list.map((p) => (
              <div key={p.uid} className="row">
                <div className="who">
                  <strong>{p.name}</strong>
                  <small>
                    {p.expires
                      ? "到期日 " +
                        new Date(p.expires).toLocaleDateString("zh-TW")
                      : kind === "friend"
                        ? "對方分享 · " + scope[p.access || 0]
                        : ""}
                  </small>
                </div>
                {kind === "in" && (
                  <>
                    <button className="yes" onClick={() => act("accept", p)}>
                      接受
                    </button>
                    <button onClick={() => act("delete", p)}>婉拒</button>
                  </>
                )}
                {kind === "out" && (
                  <>
                    {m.demo && (
                      <button onClick={() => act("accept", p)}>
                        模擬對方接受
                      </button>
                    )}
                    <button onClick={() => act("delete", p)}>撤回</button>
                  </>
                )}
                {kind === "friend" && (
                  <>
                    <button onClick={() => m.view(p)}>查看圖鑑</button>
                    <button
                      aria-pressed={p.follow}
                      onClick={() => act("follow", p)}
                    >
                      {p.follow ? "取消追蹤" : "追蹤"}
                    </button>
                    <details>
                      <summary>我分享的內容 · {scope[p.mask || 0]}</summary>
                      <p>
                        只分享勾選的項目，實物照片、數量、價格和備註保持私人。
                      </p>
                      {["願望清單", "圖鑑狀態"].map((s, i) => (
                        <label key={s}>
                          <input
                            type="checkbox"
                            disabled={busy}
                            checked={!!((p.mask || 0) & (i + 1))}
                            onChange={() =>
                              act("share", p, (p.mask || 0) ^ (i + 1))
                            }
                          />
                          {s}
                        </label>
                      ))}
                      <button
                        onClick={() =>
                          confirm("解除好友並停止雙向分享？") &&
                          act("delete", p)
                        }
                      >
                        解除好友
                      </button>
                      <button
                        onClick={() =>
                          confirm("封鎖並解除好友？") && act("block", p)
                        }
                      >
                        封鎖
                      </button>
                    </details>
                  </>
                )}
                {kind === "in" && (
                  <button
                    onClick={() =>
                      confirm("封鎖這位收藏家？") && act("block", p)
                    }
                  >
                    封鎖
                  </button>
                )}
                {kind === "blocked" && (
                  <button onClick={() => act("unblock", p)}>解除封鎖</button>
                )}
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
}
