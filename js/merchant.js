(function () {
  function component(id) {
    return {
      id: id || "", data: null, loading: false, error: "", saving: false, off: null,
      load: async function () {
        this.loading = true; this.error = "";
        try { this.data = await window.FB.getMerchant(this.id); return this.data; }
        catch (error) { this.error = "No se pudo cargar el comercio"; throw error; }
        finally { this.loading = false; }
      },
      watch: function () {
        if (this.off) this.off();
        var self = this;
        this.off = window.FB.watchMerchants(function (items) {
          self.data = (items || []).find(function (merchant) {
            return merchant.id === self.id && merchant.ownerUid === window.FB.uid();
          }) || null;
        });
        return this.off;
      },
      save: async function (values) {
        var payload = Object.assign({}, values || {});
        if (!this.data) payload.ownerUid = window.FB.uid();
        ["name", "description", "municipality", "category"].forEach(function (field) {
          if (typeof payload[field] === "string") payload[field] = window.gxSafeText(payload[field], field === "description" ? 2000 : 120);
        });
        this.saving = true;
        try { await window.FB.saveMerchant(this.id, payload); this.data = Object.assign({}, this.data, payload); return this.data; }
        catch (error) { this.error = "No se pudo guardar el comercio"; throw error; }
        finally { this.saving = false; }
      },
      saveStock: function (stock) { return this.save({ stock: stock }); },
      saveDescription: function (description) { return this.save({ description: description }); },
      destroy: function () { if (this.off) this.off(); this.off = null; }
    };
  }
  window.gxMerchant = Object.assign(component, {
    load: function (id) { return window.FB.getMerchant(id); },
    save: function (id, values) { return window.FB.saveMerchant(id, values); }
  });
})();
