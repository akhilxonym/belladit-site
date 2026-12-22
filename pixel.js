// Meta Pixel for Belladit: measures ad results (page views, checkout starts, purchases, free trials).
// Set PIXEL_ID to the ID from Meta Events Manager; while it is empty nothing loads.
(function () {
  // Forward old homepage links before counting the visit. Keep existing Polar returns intact.
  if (location.hostname === "akhilxonym.github.io" &&
      (location.pathname === "/belladit-site/" || location.pathname === "/belladit-site/index.html")) {
    location.replace("https://belladit.com/" + location.search + location.hash);
    return;
  }

  var PIXEL_ID = "4282845905182531";
  window.belladitTrack = function () {};
  // Count visits to the real website only, not previews on a computer.
  if (!PIXEL_ID || !/(^|\.)belladit\.com$/.test(location.hostname)) return;

  !function (f, b, e, v, n, t, s) {
    if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments) };
    if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = [];
    t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
  }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
  fbq("init", PIXEL_ID);
  fbq("track", "PageView");

  window.belladitTrack = function (event, extra, opts) {
    const price = window.belladitPrice?.();
    const amount = price && { value: price.value, currency: price.currency };
    fbq("track", event, Object.assign({ content_name: "Belladit", content_type: "product" }, amount, extra || {}), opts || {});
  };

  document.addEventListener("DOMContentLoaded", function () {
    var page = document.body.dataset.page;
    if (page === "home") belladitTrack("ViewContent");
    document.querySelectorAll('a[href^="https://buy.polar.sh/"]:not([data-trial-link])').forEach(function (a) {
      a.addEventListener("click", function () { belladitTrack("InitiateCheckout"); });
    });
    // A free trial must never be reported to Meta as a sale.
    var done = page === "thanks" ? ["Purchase", {}] : page === "trial" ? ["StartTrial", { value: 0 }] : null;
    if (done) {
      var id = new URLSearchParams(location.search).get("checkout_id") || "";
      var key = "belladit_purchase_" + id;
      // count each checkout once, even if the page is reloaded
      if (id && !localStorage.getItem(key)) {
        belladitTrack(done[0], done[1], { eventID: id });
        localStorage.setItem(key, "1");
      }
    }
  });
})();
