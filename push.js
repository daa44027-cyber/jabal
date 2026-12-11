/* إشعارات جبل (فني + زبون) — يُضاف بعد كل السكربتات في index.html */
(function () {
  const PUBLIC_KEY = "BI94e_P7bGaf94yEU4n_tavdmrDf-f9l2EGNx7YCWmvGnCVlaXdei_Phwd_KRE0Y4EwGFhk8r7M0y1PFoDiisOY";
  const ua = navigator.userAgent;
  const isIOS = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isAndroid = /android/i.test(ua);
  const inApp = /FBAN|FBAV|FB_IAB|Instagram|Snapchat|TikTok|musical_ly|Line\/|; wv\)/i.test(ua);
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const OWNER = "jabalPushOwner";
  const LATER = "jabalPushLater", LATER_MS = 3 * 24 * 60 * 60 * 1000;
  let fails = 0, nextTry = 0, savedFor = "", asked = "", busy = false, wantOrders = location.search.includes("orders=1");

  const get = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
  const set = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (_) {} };

  function box(title, text, yes, onYes) {
    document.getElementById("jabalPushBox")?.remove();
    const d = document.createElement("div");
    d.id = "jabalPushBox";
    d.dir = "rtl";
    d.style.cssText = "position:fixed;inset-inline:12px;bottom:80px;z-index:200000;background:#052334;color:#fff;border:1.5px solid #f2c448;border-radius:16px;padding:16px;box-shadow:0 10px 30px rgba(0,0,0,.4);text-align:center;max-width:430px;margin:auto";
    d.innerHTML = '<b style="color:#f2c448;font-size:16px"></b><p style="font-size:13px;line-height:1.8;margin:8px 0 12px"></p><div style="display:flex;gap:8px"></div>';
    d.querySelector("b").textContent = title;
    d.querySelector("p").textContent = text;
    const row = d.querySelector("div");
    const btn = (label, cls, fn) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "btn " + cls; b.style.flex = "1"; b.textContent = label;
      b.onclick = () => { d.remove(); if (fn) fn(); else set(LATER, String(Date.now())); };
      row.appendChild(b);
    };
    if (yes) btn(yes, "gold-3d", onYes);
    btn(yes ? "لاحقاً" : "حسناً", "light");
    document.body.appendChild(d);
  }

  function toBytes(s) {
    const raw = atob((s + "=".repeat((4 - s.length % 4) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
    return Uint8Array.from(raw, c => c.charCodeAt(0));
  }

  async function subscribe(uid) {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription() ||
      await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(PUBLIC_KEY) });
    const { error } = await sb.rpc("save_push_subscription", { p_sub: sub.toJSON() });
    if (error) throw error;
    savedFor = uid; set(OWNER, uid);
  }

  async function enable(uid) {
    try {
      if (await Notification.requestPermission() !== "granted") return;
      await subscribe(uid);
      showToast("تم تفعيل الإشعارات ✅");
    } catch (e) {
      console.error("push", e);
      showCustomAlert("تعذر تفعيل الإشعارات، حاول مرة ثانية.");
    }
  }

  async function drop() {
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = reg && await reg.pushManager.getSubscription();
      if (sub) await sub.unsubscribe();
      set(OWNER, ""); savedFor = "";
    } catch (_) {}
  }

  /* عداد الأيقونة في أندرويد = عدد الإشعارات الباقية في شريط الإشعارات.
     فتح التطبيق لا يزيلها، لذلك نغلقها بأنفسنا عند فتح التطبيق/الرجوع إليه. */
  async function clearShown() {
    if (!supported) return;
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const list = reg ? await reg.getNotifications() : [];
      list.forEach(n => n.close());
      if (navigator.clearAppBadge) await navigator.clearAppBadge();
    } catch (_) {}
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) clearShown(); });
  addEventListener("focus", clearShown);
  clearShown();

  async function tick() {
    if (busy || typeof sb === "undefined" || !sb || !authReady) return;
    busy = true;
    try {
      const uid = currentUser?.uid || "";
      const isTech = uid && (currentRole === "technician" || currentRole === "suspended");
      const isCustomer = uid && currentRole === "customer_auth";
      // خروج أو تبديل الحساب: لا تبقى إشعارات الحساب السابق على الجهاز
      if (supported && get(OWNER) && get(OWNER) !== uid) await drop();
      if (!isTech && !isCustomer) { asked = ""; fails = 0; nextTry = 0; return; }
      if (wantOrders) { wantOrders = false; openChatHub(); }
      if (supported && Notification.permission === "granted") {
        if (savedFor !== uid && Date.now() >= nextTry) {
          try { await subscribe(uid); fails = 0; nextTry = 0; }
          catch (e) { nextTry = Date.now() + Math.min(2000 * 2 ** ++fails, 5 * 60 * 1000); throw e; }
        }
        return;
      }
      // الزبون لا نسأله تلقائياً؛ نسأله بعد إرسال طلبه (jabalOfferPush)
      if (!isTech) return;
      if (asked === uid || document.querySelector(".modal:not(.hidden)")) return;
      if (Date.now() - Number(get(LATER) || 0) < LATER_MS) return;
      asked = uid;
      if (isIOS && !standalone) box("حتى توصلك الطلبات", "افتح الرابط بسفاري، اضغط زر المشاركة، اختر «إضافة إلى الشاشة الرئيسية»، وافتح التطبيق من الأيقونة.");
      else if (supported && Notification.permission === "default") box("تريد توصلك الطلبات على تلفونك؟", "يوصلك إشعار من يطلبك زبون، حتى لو التطبيق مسدود.", "نعم", () => enable(uid));
    } catch (e) { console.error("push", e); }
    finally { busy = false; }
  }

  // زر «تفعيل الإشعارات» (حساب الفني وحساب الزبون)
  window.jabalEnablePush = () => {
    const uid = currentUser?.uid;
    if (!uid) return;
    if (isIOS && !standalone) return showCustomAlert("على الآيفون: افتح الرابط بسفاري، اضغط زر المشاركة، اختر «إضافة إلى الشاشة الرئيسية»، ثم افتح التطبيق من الأيقونة وفعّل الإشعارات.");
    if (!supported) return showCustomAlert("هذا المتصفح لا يدعم الإشعارات. افتح التطبيق بمتصفح كروم أو سفاري.");
    if (Notification.permission === "denied") return showCustomAlert("الإشعارات محظورة لهذا التطبيق. فعّلها من إعدادات الموقع في المتصفح (رمز القفل بجانب الرابط ← الإشعارات ← سماح)، ثم اضغط الزر مرة ثانية.");
    set(LATER, ""); enable(uid);
  };

  // يُستدعى بعد إرسال الزبون لطلبه: وقت مناسب لطلب إذن الإشعارات
  window.jabalOfferPush = () => {
    const uid = currentUser?.uid;
    if (!uid || currentRole !== "customer_auth" || !supported) return;
    if (Notification.permission !== "default") return;
    if (isIOS && !standalone) return;
    if (Date.now() - Number(get(LATER) || 0) < LATER_MS) return;
    box("تريد نخبرك بالرد؟", "يوصلك إشعار على تلفونك لما الفني يوافق على طلبك أو يرفضه، حتى لو التطبيق مسدود.", "نعم", () => enable(uid));
  };

  if (inApp) {
    if (isAndroid) box("افتح بكروم", "حتى تشتغل الإشعارات، افتح جبل بمتصفح كروم قبل التسجيل.", "افتح بكروم", () => {
      location.href = "intent://" + location.host + location.pathname + "#Intent;scheme=https;package=com.android.chrome;end";
    });
    else if (isIOS) box("افتح بسفاري", "حتى تشتغل الإشعارات، من قائمة ⋯ اختر «فتح في المتصفح» قبل التسجيل.");
  }
  navigator.serviceWorker?.addEventListener("message", e => { if (e.data === "jabal-open-orders") openChatHub(); });
  navigator.serviceWorker?.startMessages?.();
  setInterval(tick, 2000);
})();
