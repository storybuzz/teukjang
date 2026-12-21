/* 특장차성지 방문 통계 수집 스크립트
 * - 공개 페이지가 열릴 때 1회 Supabase RPC(record_visit)로 방문 사실만 기록합니다.
 * - 서버(DB 함수)가 클라이언트 IP(헤더)를 읽어 마스킹 IP + 단방향 해시만 저장합니다.
 * - 관리자 페이지(admin.html)는 어떤 경우에도 집계하지 않습니다.
 * - 자체 점검·테스트 방문은 URL에 ?notrack=1 을 붙여 제외합니다. (?notrack=0 으로 해제)
 * - 자동화 브라우저(navigator.webdriver === true)는 집계하지 않습니다. */
(function () {
  "use strict";
  if (window.__tjVisitTracked) return;
  var c = window.TEUKJANG_CONFIG || {};
  if (!c.SUPABASE_URL || !c.SUPABASE_ANON_KEY) return;
  if (location.protocol !== "http:" && location.protocol !== "https:") return;

  var path = location.pathname || "/";
  if (/(^|\/)admin(\.html)?$/i.test(path)) return;

  // 자체 점검/테스트 방문 제외: ?notrack=1 설정, ?notrack=0 해제
  try {
    var qs = new URLSearchParams(location.search || "");
    var nt = qs.get("notrack");
    if (nt === "1") {
      try { localStorage.setItem("teukjang_notrack", "1"); } catch (e) {}
      return;
    }
    if (nt === "0") {
      try { localStorage.removeItem("teukjang_notrack"); } catch (e) {}
    }
    if (localStorage.getItem("teukjang_notrack") === "1") return;
  } catch (e) {}

  // 자동화 브라우저(웹드라이버) 제외
  if (navigator.webdriver === true) return;

  window.__tjVisitTracked = true;

  // 경로 정규화: /index.html → /, /guide/index.html → /guide/
  path = path.replace(/\/index\.html$/i, "/");
  if (path.charAt(0) !== "/") path = "/" + path;

  // 유입경로: 다른 웹사이트에서 들어온 경우 '도메인'만 전달 (같은 사이트 내부 이동·직접 방문은 빈 값)
  var ref = "";
  try {
    if (document.referrer) {
      var u = new URL(document.referrer);
      if (u.protocol === "http:" || u.protocol === "https:") {
        var here = location.hostname.replace(/^www\./i, "").toLowerCase();
        var from = u.hostname.replace(/^www\./i, "").toLowerCase();
        if (from && from !== here) ref = from;
      }
    }
  } catch (e) { ref = ""; }

  var body = JSON.stringify({
    p_path: path.slice(0, 160),
    p_title: (document.title || "").slice(0, 120),
    p_referrer: ref.slice(0, 80)
  });

  try {
    fetch(c.SUPABASE_URL + "/rest/v1/rpc/record_visit", {
      method: "POST",
      mode: "cors",
      credentials: "omit",
      keepalive: true,
      headers: {
        "Content-Type": "application/json",
        "apikey": c.SUPABASE_ANON_KEY,
        "Authorization": "Bearer " + c.SUPABASE_ANON_KEY
      },
      body: body
    }).catch(function () {});
  } catch (e) {}
})();
