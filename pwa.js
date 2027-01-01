// Install button, offline notice and the service worker.
(() => {
  if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
  const box = document.getElementById("install"), installed = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  let offer;
  if (box && !installed) {
    const button = box.querySelector("button"), help = box.querySelector("small");
    // Android and computer browsers offer an install; iPhones only have the Share menu.
    addEventListener("beforeinstallprompt", e => { e.preventDefault(); offer = e; box.hidden = false; });
    button.onclick = async () => { if (!offer) return; offer.prompt(); await offer.userChoice; offer = null; box.hidden = true; };
    addEventListener("appinstalled", () => box.hidden = true);
    if (/iphone|ipad|ipod/i.test(navigator.userAgent)) { box.hidden = false; button.hidden = true; help.hidden = false; }
  }
  const bar = document.createElement("div");
  bar.textContent = "You are offline. Connect to the internet to see and save your records.";
  bar.setAttribute("role", "status");
  bar.style.cssText = "position:fixed;top:0;left:0;right:0;z-index:99;padding:8px 12px;text-align:center;background:#b45309;color:#fff;font:600 14px/1.4 system-ui,sans-serif";
  const show = () => bar.hidden = navigator.onLine;
  addEventListener("online", show); addEventListener("offline", show);
  document.body.append(bar); show();
  const msg = document.getElementById("msg");
  if (msg && document.getElementById("login") && !window.supabase) msg.textContent = "The app could not finish loading. Check your internet connection, then refresh.";
})();
