'use strict';
// Shared by the storefront and checkout events, independent of tracking consent.
(() => {
  // India is decided on the device from its time zone (?region=in or ?region=intl overrides it for testing).
  var tz = "";
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
  var forced = (location.search.match(/[?&]region=(in|intl)\b/) || [])[1];
  window.BELLADIT_IN = forced ? forced === "in" : /^Asia\/(Kolkata|Calcutta)$/.test(tz);

  const end = Date.parse('2026-12-26T00:00:00+05:30');
  window.belladitPrice = (now = Date.now()) => {
    if (!window.BELLADIT_IN) return { currency: 'USD', value: 29, remaining: 0 };
    const remaining = Math.max(0, end - now);
    return { currency: 'INR', value: remaining ? 2499 : 3999, remaining };
  };
})();
