import { useState as state, useRef } from "react";
import {
  User,
  signOut,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile,
} from "firebase/auth";
import { auth, account } from "./firebase";
import face from "./face.svg";
import { Brand } from "./brand";
type Row = Record<string, any>;
const errors: Record<string, string> = {
  "auth/email-already-in-use": "這個信箱已註冊，請登入或重設密碼。",
  "auth/invalid-email": "請確認電子信箱格式。",
  "auth/weak-password": "密碼強度不足，請使用更長的密碼。",
  "auth/too-many-requests": "嘗試次數過多，請稍後再試。",
  "auth/network-request-failed": "網路連線中斷，請重新連線。",
  "auth/popup-blocked": "請允許彈出視窗，再使用 Google 登入。",
  "auth/popup-closed-by-user": "已取消 Google 登入。",
  "auth/requires-recent-login": "請重新登入後再試。",
};
export function Login({
  done,
  close,
  resume,
}: {
  done: () => void;
  close: () => void;
  resume: boolean;
}) {
  const [mode, set] = state<"login" | "signup" | "reset">("login"),
    [email, E] = state(""),
    [pw, P] = state(""),
    [show, S] = state(false),
    [error, err] = state(""),
    [busy, B] = state(false),
    [sent, I] = state(false);
  const reset = mode === "reset",
    signup = mode === "signup";
  function change(next: typeof mode) {
    set(next);
    err("");
    I(false);
    P("");
    S(false);
  }
  async function submit(google = false) {
    if (busy) return;
    B(true);
    err("");
    try {
      if (google) await signInWithPopup(auth, new GoogleAuthProvider());
      else if (reset) {
        await sendPasswordResetEmail(auth, email.trim());
        I(true);
        return;
      } else if (signup) {
        const r = await createUserWithEmailAndPassword(auth, email.trim(), pw);
        await sendEmailVerification(r.user).catch(() => {});
      } else await signInWithEmailAndPassword(auth, email.trim(), pw);
      done();
    } catch (e: any) {
      err(
        errors[e.code] ||
          (google
            ? "暫時無法使用 Google 登入。"
            : reset
              ? "無法寄送重設信，請確認信箱。"
              : "請確認電子信箱與密碼是否正確。"),
      );
    } finally {
      B(false);
    }
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="wordmark">
        <Brand />
      </div>
      <h2>{reset ? "重設密碼" : signup ? "建立收藏家帳號" : "登入 Pikadex"}</h2>
      <p>
        {reset
          ? "輸入註冊信箱，取得重設密碼的連結。"
          : resume
            ? "登入後，會接續你剛才的收藏操作。"
            : "在不同裝置上查看你的收藏和願望清單。"}
      </p>
      <fieldset disabled={busy}>
        {!reset && (
          <>
            <button className="wide" type="button" onClick={() => submit(true)}>
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  fill="#4285f4"
                  d="M23.5 12.3q0-1.2-.2-2.3H12v4.5h6.5a5.5 5.5 0 0 1-2.4 3.6v3h3.9q3.5-3.2 3.5-8.8"
                />
                <path
                  fill="#34a853"
                  d="M12 24q4.8 0 8-2.9l-3.9-3a7.2 7.2 0 0 1-10.9-3.8h-4v3A12 12 0 0 0 12 24"
                />
                <path
                  fill="#fbbc05"
                  d="M5.2 14.3a7 7 0 0 1 0-4.6v-3h-4a12 12 0 0 0 0 10.6z"
                />
                <path
                  fill="#ea4335"
                  d="M5.2 9.7A7.2 7.2 0 0 1 12 4.6q2.7 0 4.6 1.8l3.5-3.5A12 12 0 0 0 1.2 6.7z"
                />
              </svg>
              <span>使用 Google 登入</span>
            </button>
            <div className="divider">或使用電子信箱</div>
          </>
        )}
        {sent ? (
          <p role="status">若信箱已註冊，請至 {email} 收取重設連結。</p>
        ) : (
          <>
            <label htmlFor="member-email">電子信箱</label>
            <input
              id="member-email"
              type="email"
              autoComplete="email"
              placeholder="name@example.com"
              required
              value={email}
              onChange={(e) => {
                E(e.target.value);
                err("");
              }}
            />
            {!reset && (
              <>
                <div className="between">
                  <label htmlFor="member-pw">密碼</label>
                  {!signup && (
                    <button
                      type="button"
                      className="link"
                      onClick={() => change("reset")}
                    >
                      忘記密碼？
                    </button>
                  )}
                </div>
                <div className="password">
                  <input
                    id="member-pw"
                    type={show ? "text" : "password"}
                    autoComplete={signup ? "new-password" : "current-password"}
                    required
                    minLength={signup ? 6 : undefined}
                    placeholder={signup ? "至少 6 個字元" : "輸入密碼"}
                    value={pw}
                    onChange={(e) => {
                      P(e.target.value);
                      err("");
                    }}
                  />
                  <button
                    type="button"
                    className="link"
                    onClick={() => S(!show)}
                  >
                    {show ? "隱藏" : "顯示"}
                  </button>
                </div>
              </>
            )}
            {error && <p role="alert">{error}</p>}
            <button className="wide cta">
              {busy
                ? "處理中…"
                : reset
                  ? "寄送重設連結"
                  : signup
                    ? "建立帳號"
                    : "登入"}
            </button>
          </>
        )}
        <div className="switch">
          {reset ? "" : signup ? "已有帳號？" : "第一次來嗎？"}{" "}
          <button
            className="link"
            type="button"
            onClick={() => change(signup || reset ? "login" : "signup")}
          >
            {reset ? "返回登入" : signup ? "登入" : "建立帳號"}
          </button>
        </div>
        <button type="button" className="browse" onClick={close}>
          {resume ? "返回圖鑑，取消操作" : "先逛逛圖鑑"}
        </button>
      </fieldset>
    </form>
  );
}

export function Profile({
  user,
  records,
  total,
  ids,
  jump,
  backup,
  leave,
  admin,
}: {
  user: User;
  records: Record<string, Row>;
  total: number;
  ids: Set<string>;
  jump: (n: number) => void;
  backup: () => void;
  leave: () => void;
  admin?: () => void;
}) {
  const [screen, set] = state("我的帳號"),
    [name, N] = state(user.displayName || ""),
    [busy, B] = state(false),
    [info, I] = state(""),
    [error, E] = state(""),
    [preview, V] = state<{ rows: Row[]; skip: number } | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const rows = Object.values(records);
  function go(s = "我的帳號") {
    set(s);
    I("");
    E("");
    V(null);
  }
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    B(true);
    I("");
    E("");
    try {
      await fn();
    } catch (e: any) {
      E(
        errors[e.code] ||
          (/^[\u3400-\u9fff]/.test(e.message)
            ? e.message
            : "操作失敗，請確認資料或重新登入後再試。"),
      );
    } finally {
      B(false);
    }
  }
  async function read(file: File) {
    V(null);
    let f;
    try {
      f = JSON.parse(await file.text());
    } catch {
      throw Error("無法讀取檔案，請選擇 PIKADEX 的 JSON 備份。");
    }
    if (
      ![2, 3].includes(f?.pikadex) ||
      !f.state ||
      typeof f.state !== "object" ||
      Array.isArray(f.state)
    )
      throw Error("請選擇 PIKADEX 的 JSON 備份。");
    const entries = Object.entries<Row>(f.state);
    const rows = entries
      .filter(([k]) => ids.has(k))
      .map(([productId, v]) => {
        if (!v || typeof v !== "object" || ![0, 1, 2].includes(v.status ?? 0))
          throw Error("收藏狀態格式錯誤。");
        return { productId, status: v.status ?? 0, like: !!v.like };
      });
    V({ rows, skip: entries.length - rows.length });
  }
  const root = screen === "我的帳號";
  return (
    <>
      <div className="memberTitle">
        {!root && (
          <button className="link" onClick={() => go()} disabled={busy}>
            返回
          </button>
        )}
        <h2>{screen}</h2>
        {screen === "匯入收藏" && (
          <p>只合併娃娃狀態與願望。徽章、展示設定和到訪紀錄僅供匯出。</p>
        )}
      </div>
      <fieldset disabled={busy} key={screen}>
        {root ? (
          <>
            <div className="identity">
              <img src={face} alt="" />
              <h3>
                {user.displayName || user.email?.split("@")[0] || "收藏家"}
              </h3>
              <p>{user.email}</p>
            </div>
            <div className="numbers">
              {["收藏款式", "實物數量", "願望清單"].map((t, i) => (
                <button key={t} onClick={() => jump(i === 2 ? 2 : 3)}>
                  <b>
                    {
                      [
                        rows.filter((r) => r.status === 1).length,
                        total,
                        rows.filter((r) => r.like).length,
                      ][i]
                    }
                  </b>
                  {t}
                </button>
              ))}
            </div>
            <div className="groups">
              <div>
                <h4>帳號設定</h4>
                <button className="entry" onClick={() => go("電子信箱")}>
                  電子信箱
                  <span className={user.emailVerified ? "verified" : ""}>
                    {user.emailVerified ? "✓ 已驗證" : "待驗證"}
                  </span>
                </button>
                <button className="entry" onClick={() => go("帳號管理")}>
                  帳號管理
                </button>
                {admin && (
                  <button className="entry" onClick={admin}>
                    管理後台
                  </button>
                )}
              </div>
              <div>
                <h4>收藏資料</h4>
                <button
                  className="entry"
                  onClick={() => {
                    backup();
                    I("已產生 PIKADEX.json 備份");
                  }}
                >
                  匯出收藏與實物紀錄
                </button>
                <button className="entry" onClick={() => go("匯入收藏")}>
                  匯入收藏狀態與願望清單
                </button>
              </div>
            </div>
            <button
              className="wide signout"
              onClick={() =>
                run(async () => {
                  await signOut(auth);
                  leave();
                })
              }
            >
              登出
            </button>
          </>
        ) : screen === "電子信箱" ? (
          <>
            <p>{user.email}</p>
            {user.emailVerified ? (
              <p className="verified">信箱已驗證</p>
            ) : (
              <>
                <button
                  className="wide"
                  onClick={() =>
                    run(async () => {
                      await sendEmailVerification(user);
                      I("驗證信已寄出，請查看收件匣。");
                    })
                  }
                >
                  重寄驗證信
                </button>
                <button
                  className="wide"
                  onClick={() =>
                    run(async () => {
                      await user.reload();
                      I(user.emailVerified ? "信箱已驗證" : "尚未完成驗證");
                    })
                  }
                >
                  我已完成驗證
                </button>
              </>
            )}
          </>
        ) : screen === "帳號管理" ? (
          <>
            <label>
              顯示名稱
              <input
                value={name}
                maxLength={40}
                onChange={(e) => N(e.target.value)}
              />
            </label>
            <button
              className="wide cta"
              disabled={!name.trim()}
              onClick={() =>
                run(async () => {
                  await updateProfile(user, { displayName: name.trim() });
                  I("名稱已更新");
                })
              }
            >
              儲存名稱
            </button>
            {user.providerData.some((p) => p.providerId === "password") &&
              user.email && (
                <button
                  className="entry"
                  onClick={() =>
                    run(async () => {
                      await sendPasswordResetEmail(auth, user.email!);
                      I("重設密碼連結已寄出");
                    })
                  }
                >
                  寄送重設密碼連結
                </button>
              )}
            <button className="entry danger" onClick={() => go("刪除帳號")}>
              刪除帳號
            </button>
          </>
        ) : screen === "刪除帳號" ? (
          <>
            <p>
              帳號、私人照片、收藏及實物紀錄將永久移除，無法復原。建議先匯出資料。
            </p>
            <button className="wide" onClick={() => go()}>
              取消
            </button>
            <button
              className="wide danger"
              onClick={() => {
                if (confirm("確定永久刪除帳號和所有收藏資料？"))
                  run(async () => {
                    await account({ op: "delete" });
                    await signOut(auth);
                    leave();
                  });
              }}
            >
              永久刪除帳號
            </button>
          </>
        ) : (
          <>
            <p>
              只合併收藏狀態與願望清單，保留既有收藏狀態。不還原實物細節或照片。
            </p>
            <input
              type="file"
              hidden
              accept=".json"
              ref={picker}
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) run(() => read(f));
              }}
            />
            <button className="wide" onClick={() => picker.current?.click()}>
              選擇 JSON 備份檔
            </button>
            {preview && (
              <>
                <p>
                  可合併 {preview.rows.length} 筆，略過 {preview.skip}{" "}
                  筆未知款式。
                </p>
                <button
                  className="wide cta"
                  disabled={!preview.rows.length}
                  onClick={() =>
                    run(async () => {
                      for (let i = 0; i < preview.rows.length; i += 20)
                        await account({
                          op: "importBatch",
                          records: preview.rows.slice(i, i + 20),
                        });
                      I(
                        "已處理 " +
                          preview.rows.length +
                          " 筆，略過 " +
                          preview.skip +
                          " 筆。",
                      );
                      V(null);
                    })
                  }
                >
                  確認合併
                </button>
              </>
            )}
          </>
        )}
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <p role="status">{busy ? "處理中…" : info}</p>
    </>
  );
}
