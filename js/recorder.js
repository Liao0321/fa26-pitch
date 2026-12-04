// 錄成影片：用瀏覽器的「分享畫面」錄下這個分頁（含聲音），錄完直接下載
//   電腦版 Chrome / Edge 最穩；手機請用手機內建的螢幕錄影
//   新版 Chrome 會存成 .mp4，其他瀏覽器是 .webm

export const canRecord = () => !!(navigator.mediaDevices?.getDisplayMedia && window.MediaRecorder);

// 開始錄影：使用者選好分頁後才 resolve，回傳 { stop() }；按取消回傳 null
//   onStop：錄影結束（自己呼叫 stop、按 Esc、或按瀏覽器的「停止分享」）並下載完之後呼叫
export async function startTabRecording({ filename = "頒獎典禮", onStop } = {}) {
  let stream;
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: 30 }, audio: true,
      preferCurrentTab: true, selfBrowserSurface: "include", surfaceSwitching: "exclude",
    });
  } catch {
    return null; // 使用者按了取消
  }
  const type = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"]
    .find((t) => MediaRecorder.isTypeSupported(t)) || "";
  const chunks = [];
  const rec = new MediaRecorder(stream, type ? { mimeType: type, videoBitsPerSecond: 8_000_000 } : {});
  let done = false;
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  rec.onstop = () => {
    stream.getTracks().forEach((t) => t.stop());
    let ext = null;
    if (chunks.length) {
      const mime = rec.mimeType || type || "video/webm";
      ext = mime.includes("mp4") ? "mp4" : "webm";
      const a = Object.assign(document.createElement("a"), {
        href: URL.createObjectURL(new Blob(chunks, { type: mime })),
        download: `${filename}.${ext}`,
      });
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
    }
    onStop?.(ext);
  };
  const stop = () => {
    if (done) return;
    done = true;
    document.removeEventListener("keydown", onKey, true);
    if (rec.state !== "inactive") rec.stop();
    else rec.onstop();
  };
  const onKey = (e) => { if (e.key === "Escape") { e.preventDefault(); stop(); } };
  document.addEventListener("keydown", onKey, true);
  stream.getVideoTracks()[0]?.addEventListener("ended", stop); // 按了瀏覽器的「停止分享」
  rec.start(1000);
  return { stop };
}
