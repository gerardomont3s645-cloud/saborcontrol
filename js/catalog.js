(function () {
  function isOpenNow(hours, now) {
    if (!hours) return false;
    var text = String(hours).toLowerCase();
    if (/\b24\s*(h|horas)?\b/.test(text)) return true;
    var match = text.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:-|a|hasta)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/);
    if (!match) return false;
    function minute(hour, mins, meridiem) {
      hour = Number(hour); mins = Number(mins || 0);
      if (meridiem === "pm" && hour < 12) hour += 12;
      if (meridiem === "am" && hour === 12) hour = 0;
      return hour * 60 + mins;
    }
    var start = minute(match[1], match[2], match[3]), end = minute(match[4], match[5], match[6]);
    var current = now ? now.getHours() * 60 + now.getMinutes() : new Date().getHours() * 60 + new Date().getMinutes();
    return start <= end ? current >= start && current <= end : current >= start || current <= end;
  }
  window.gxCatalog = {
    query: async function (options) {
      options = options || {};
      var result = await window.FB.listMerchants(options.limit || 200);
      return this.filters(result, options);
    },
    filters: function (items, options) {
      options = options || {};
      var origin = options.origin;
      return (items || []).map(function (merchant) {
        var open = isOpenNow(merchant.hours || merchant.schedule || merchant.horario);
        var km = origin ? window.gxGeo.distance(origin, merchant) : null;
        return Object.assign({}, merchant, { _km: km, _open: open });
      }).filter(function (merchant) {
        return !(options.openNow && !merchant._open) &&
          !(options.delivery && !merchant.delivery && !merchant.hasDelivery) &&
          !(options.maxDistance != null && merchant._km != null && merchant._km > options.maxDistance) &&
          !(options.minRating != null && Number(merchant.rating || 0) < options.minRating);
      });
    },
    search: function (items, query) {
      var needle = window.gxSlug(query || "");
      if (!needle) return (items || []).slice();
      return (items || []).filter(function (merchant) {
        var stockNames = (merchant.stock || []).map(function (item) { return typeof item === "string" ? item : item.name || ""; });
        return window.gxSlug([merchant.name, merchant.description, merchant.category].concat(stockNames, merchant.services || []).join(" ")).includes(needle);
      });
    },
    isOpenNow: isOpenNow
  };
})();
