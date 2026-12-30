(function () {
  function distance(a, b) {
    var radians = Math.PI / 180, lat1 = Number(a.lat), lon1 = Number(a.lng);
    var lat2 = Number(b.lat), lon2 = Number(b.lng);
    if (![lat1, lon1, lat2, lon2].every(Number.isFinite)) return Infinity;
    var dLat = (lat2 - lat1) * radians, dLon = (lon2 - lon1) * radians;
    var h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * radians) * Math.cos(lat2 * radians) * Math.sin(dLon / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  }
  window.gxGeo = {
    locate: function () {
      return new Promise(function (resolve, reject) {
        if (!navigator.geolocation) return reject(new Error("La ubicación no está disponible"));
        navigator.geolocation.getCurrentPosition(
          function (position) { resolve({ lat: position.coords.latitude, lng: position.coords.longitude }); },
          reject, { enableHighAccuracy: true, timeout: 10000 }
        );
      });
    },
    distance: distance,
    sortByDistance: function (merchants, origin) {
      return (merchants || []).map(function (merchant) {
        return Object.assign({}, merchant, { _km: distance(origin, merchant) });
      }).sort(function (a, b) { return a._km - b._km; });
    }
  };
})();
