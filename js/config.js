(function () {
  var phoneRegex = /^\+?504[0-9]{8}$/;
  var config = {
    firebase: {
      apiKey: "AIzaSyD8-tWvD-AhoWDrCUcqsyphpaCVtE6QMkI",
      authDomain: "saborcontrol-30cbd.firebaseapp.com",
      projectId: "saborcontrol-30cbd",
      storageBucket: "saborcontrol-30cbd.firebasestorage.app",
      messagingSenderId: "1046431066702",
      appId: "1:1046431066702:web:f6bcc1586465a3949ef11f"
    },
    phoneRegex: phoneRegex,
    currency: "HNL",
    locale: "es-HN",
    vapidPublicKey: "YOUR_VAPID_PUBLIC_KEY"
  };
  window.GOLOSA_CONFIG = config;
  window.gxMoney = function (amount) {
    return new Intl.NumberFormat("es-HN", { style: "currency", currency: "HNL" }).format(Number(amount) || 0);
  };
  window.gxPhone = function (value) {
    var digits = String(value || "").replace(/\D/g, "");
    if (digits.indexOf("504") === 0 && digits.length === 11) digits = digits.slice(3);
    if (digits.length !== 8) return String(value || "").trim();
    return "+504 " + digits.slice(0, 4) + "-" + digits.slice(4);
  };
  window.gxValidPhone = function (value) {
    var input = String(value || "").replace(/[\s()-]/g, "");
    return /^\d{8}$/.test(input) || phoneRegex.test(input) || /^504[0-9]{8}$/.test(input);
  };
})();
