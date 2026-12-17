// Meta Pixel for Belladit: measures ad results (page views, checkout starts, purchases).
// Set PIXEL_ID to the ID from Meta Events Manager; while it is empty nothing loads.
(function () {
  // Forward old homepage links before counting the visit. Keep existing Polar returns intact.
  if (location.hostname === "akhilxonym.github.io" &&
      (location.pathname === "/belladit-site/" || location.pathname === "/belladit-site/index.html")) {
    location.replace("https://belladit.com/" + location.search + location.hash);
    return;
  }

  // India is decided on the device from its time zone (?region=in or ?region=intl overrides it for testing).
  var tz = "";
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
  var forced = (location.search.match(/[?&]region=(in|intl)\b/) || [])[1];
  window.BELLADIT_IN = forced ? forced === "in" : /^Asia\/(Kolkata|Calcutta)$/.test(tz);

  var PIXEL_ID = "4282845905182531";
  var PRICE = window.BELLADIT_IN ? { value: 2499, currency: "INR" } : { value: 29, currency: "USD" };
  window.belladitTrack = function () {};
  if (!PIXEL_ID) return;

  !function (f, b, e, v, n, t, s) {
    if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments) };
    if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = [];
    t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
  }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
  fbq("init", PIXEL_ID);
  fbq("track", "PageView");

  window.belladitTrack = function (event, extra, opts) {
    fbq("track", event, Object.assign({ content_name: "Belladit", content_type: "product" }, PRICE, extra || {}), opts || {});
  };

  document.addEventListener("DOMContentLoaded", function () {
    var page = document.body.dataset.page;
    if (page === "home") belladitTrack("ViewContent");
    document.querySelectorAll('a[href^="https://buy.polar.sh/"]').forEach(function (a) {
      a.addEventListener("click", function () { belladitTrack("InitiateCheckout"); });
    });
    if (page === "thanks") {
      var id = new URLSearchParams(location.search).get("checkout_id") || "";
      var key = "belladit_purchase_" + id;
      // count each checkout once, even if the page is reloaded
      if (id && !localStorage.getItem(key)) {
        belladitTrack("Purchase", {}, { eventID: id });
        localStorage.setItem(key, "1");
      }
    }
  });
})();
