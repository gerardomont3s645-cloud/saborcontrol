(function () {
  function component(id) {
    return {
      id: id || "", doc: null, online: false, assigned: [], mine: [], stats: {}, off: null, orderOff: null, error: "",
      load: async function () {
        this.doc = await window.FB.getRider(this.id);
        this.online = !!(this.doc && this.doc.online);
        return this.doc;
      },
      watch: function () {
        var self = this;
        if (this.off) this.off();
        this.off = window.FB.watchRider(this.id, function (doc) {
          self.doc = doc; self.online = !!(doc && doc.online);
        });
        if (this.orderOff) this.orderOff();
        this.orderOff = window.FB.watchRiderOrders(this.id, function (orders) {
          self.assigned = (orders || []).filter(function (order) {
            return order.riderId === self.id && ["assigned", "picked_up", "in_transit"].includes(order.status);
          });
          self.mine = (orders || []).filter(function (order) { return order.status === "ready" && !order.riderId; });
          self.stats = { assigned: self.assigned.length, available: self.mine.length };
        });
        return this.off;
      },
      setOnline: async function (online) {
        await window.FB.updateRider(this.id, { online: !!online });
        this.online = !!online;
      },
      accept: function (orderId) { return window.FB.acceptOrder(orderId, this.id); },
      updateStatus: function (orderId, status) { return window.FB.setOrderStatus(orderId, status); },
      updateLocation: function (position) {
        var coords = position && position.coords ? position.coords : position;
        if (!coords || !Number.isFinite(Number(coords.latitude || coords.lat)) || !Number.isFinite(Number(coords.longitude || coords.lng))) {
          return Promise.reject(new Error("La ubicación no es válida"));
        }
        return window.FB.updateRider(this.id, { riderLat: Number(coords.latitude || coords.lat), riderLng: Number(coords.longitude || coords.lng), riderUpdatedAt: Date.now() });
      },
      navigateTo: function (lat, lng) {
        if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) throw new Error("Destino no válido");
        window.open("https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(lat + "," + lng), "_blank", "noopener");
      },
      sos: async function (position, details) {
        var coords = position && position.coords ? position.coords : position || {};
        var db = window.FB.raw && window.FB.raw.db;
        if (!db) throw new Error("La base de datos no está lista");
        await db.collection("sos").add({ riderId: this.id, lat: Number(coords.latitude || coords.lat) || null, lng: Number(coords.longitude || coords.lng) || null, message: window.gxSafeText(details || "", 500), createdAt: Date.now() });
      },
      destroy: function () {
        if (this.off) this.off();
        if (this.orderOff) this.orderOff();
        this.off = this.orderOff = null;
      }
    };
  }
  window.gxRider = Object.assign(component, { load: function (id) { return window.FB.getRider(id); } });
})();
