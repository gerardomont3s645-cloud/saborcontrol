(function () {
  function component(kind) {
    return {
      kind: kind || "store", links: [], info: {}, typed: {}, err: "", off: null, done: {},
      init: function () {
        var id = this.kind === "rider" ? this.riderId : window.FB.getScope().merchantId;
        if (!id) return;
        var self = this;
        this.off = window.FB.payWatch(this.kind === "rider" ? "riderId" : "merchantId", id, function (items) {
          self.links = items || [];
          self.links.forEach(function (item) { self.load(item); });
        }, function (error) { self.err = "No se pudieron cargar los enlaces de pago"; window.gxLog("warn", "Pago watch falló", error); });
      },
      destroy: function () { if (this.off) this.off(); this.off = null; },
      sync: function () {},
      load: async function (link) {
        try {
          var code = await window.FB.payCode(link.id, this.kind === "rider" ? "rider_" + link.riderId : "store");
          this.info[link.id] = { code: code, accounts: await window.FB.payOther(link, this.kind) };
        } catch (error) { this.err = "No se pudieron cargar las cuentas"; }
      },
      mine: function (link) { return this.kind === "rider" ? link.riderOk : link.storeOk; },
      theirs: function (link) { return this.kind === "rider" ? link.storeOk : link.riderOk; },
      settle: async function (link, who, code) {
        this.err = "";
        try { await window.FB.paySettle(link.id, who, code); }
        catch (error) { this.err = "Código incorrecto o sin conexión"; throw error; }
      },
      create: function (order) { return window.FB.payOpen(order, this.riderId, this.riderName, this.accounts || []); }
    };
  }
  window.gxPay = Object.assign(component, {
    init: function (kind) { return component(kind); },
    create: function () { return window.FB.payOpen.apply(window.FB, arguments); },
    settle: function () { return window.FB.paySettle.apply(window.FB, arguments); }
  });
})();
