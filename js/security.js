(function () {
  var buckets = new Map();
  window.gxSanitize = function (value) {
    return String(value == null ? "" : value).replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  };
  window.gxSafeText = function (value, maxLength) {
    return window.gxSanitize(String(value == null ? "" : value).slice(0, maxLength || 500));
  };
  window.gxSafeImageData = function (value, maxLength) {
    var data = String(value == null ? "" : value);
    if (data.length > (maxLength || 150000) || !/^data:image\/jpeg;base64,(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=|[A-Za-z0-9+/]{4})$/.test(data)) {
      throw new Error("La imagen no es válida o supera el límite permitido");
    }
    return data;
  };
  window.gxValidate = function (type, value) {
    var text = String(value == null ? "" : value).trim();
    var checks = {
      phone: function () { return window.gxValidPhone(text); },
      email: function () { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text); },
      name: function () { return text.length >= 3 && text.length <= 80; },
      price: function () { return Number.isFinite(Number(value)) && Number(value) >= 0; },
      stock: function () { return Number.isInteger(Number(value)) && Number(value) >= 0; },
      password: function () { return text.length >= 8; },
      notEmpty: function () { return text.length > 0; }
    };
    return Object.prototype.hasOwnProperty.call(checks, type) && checks[type]();
  };
  window.gxRateLimit = {
    check: function (key, max, windowMs) {
      var now = Date.now(), entry = buckets.get(key) || [];
      entry = entry.filter(function (time) { return now - time < windowMs; });
      if (entry.length >= max) return false;
      entry.push(now);
      buckets.set(key, entry);
      return true;
    },
    clear: function (key) { buckets.delete(key); }
  };
  window.gxDupCheck = async function (phone, name, municipality) {
    if (!window.FB || typeof window.FB.checkDuplicate !== "function") throw new Error("La verificación de duplicados no está disponible");
    return window.FB.checkDuplicate(phone, name, municipality);
  };
})();
