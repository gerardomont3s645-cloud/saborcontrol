(function () {
  function component(merchantId, asMerchant, customerName) {
    return {
      msgs: [], text: "", err: "", busy: false, open: !!asMerchant, cuid: "", off: null,
      start: function () {
        this.open = true;
        if (this.off) return;
        var uid = window.FB && window.FB.uid && window.FB.uid();
        if (!uid) { this.err = "Inicia sesión con tu cuenta para chatear"; return; }
        if (!asMerchant) this.cuid = uid;
        var self = this;
        this.off = window.FB.svcWatch(asMerchant ? "merchantUid" : "customerUid", uid, function (messages) {
          self.msgs = (messages || []).filter(function (message) { return message.merchantId === merchantId; });
          self.err = "";
        }, function (error) { self.err = "No se pudieron cargar los mensajes"; window.gxLog("warn", "Chat watch falló", error); });
      },
      destroy: function () { if (this.off) this.off(); this.off = null; },
      get people() { return Array.from(new Map(this.msgs.map(function (message) { return [message.customerUid, message.customerName]; })).entries()); },
      get thread() { return this.msgs.filter(function (message) { return message.customerUid === this.cuid; }, this); },
      photo: async function (event) {
        var file = event.target.files && event.target.files[0]; event.target.value = "";
        if (!file) return;
        try {
          var uid = window.FB.uid();
          if (!window.gxRateLimit.check("chat:" + uid, 20, 60000)) throw new Error("Espera antes de enviar más mensajes");
          var url = await window.gxPhoto.upload(file, "chat");
          await this.send("📷 Foto", url, null, true);
        } catch (error) { this.err = error.message || "No se pudo subir la foto"; }
      },
      send: async function (text, photoUrl, customerUid, rateChecked) {
        var uid = window.FB && window.FB.uid && window.FB.uid();
        var message = window.gxSafeText(text || this.text, 500);
        if (!uid || !this.cuid || (!message && !photoUrl) || this.busy) return false;
        if (!rateChecked && !window.gxRateLimit.check("chat:" + uid, 20, 60000)) { this.err = "Espera antes de enviar más mensajes"; return false; }
        this.busy = true; this.err = "";
        try {
          await window.FB.svcSend(merchantId, customerUid || this.cuid, window.gxSafeText(asMerchant ? ((this.people.find(function (person) { return person[0] === this.cuid; }, this) || [])[1] || "") : customerName || "", 80), message, photoUrl || null);
          if (!photoUrl) this.text = "";
          return true;
        } catch (error) {
          this.err = "No se envió. Revisa tu conexión e intenta otra vez.";
          throw error;
        } finally { this.busy = false; }
      }
    };
  }
  window.gxChat = Object.assign(component, {
    thread: function (messages, customerUid) { return (messages || []).filter(function (message) { return message.customerUid === customerUid; }); },
    people: function (messages) { return Array.from(new Map((messages || []).map(function (message) { return [message.customerUid, message.customerName]; })).entries()); },
    destroy: function (unsubscribe) { if (typeof unsubscribe === "function") unsubscribe(); }
  });
})();
