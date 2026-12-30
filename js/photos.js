(function () {
  async function toDataURL(file, options) {
    options = options || {};
    if (!file || String(file.type).indexOf("image/") !== 0) throw new Error("Elige una foto");
    if (file.size > 25 * 1024 * 1024) throw new Error("La foto es demasiado grande (máximo 25 MB)");
    var image, objectUrl = "";
    try {
      try {
        image = await createImageBitmap(file, { imageOrientation: "from-image" });
      } catch (error) {
        objectUrl = URL.createObjectURL(file);
        image = await new Promise(function (resolve, reject) {
          var element = new Image();
          element.onload = function () { resolve(element); };
          element.onerror = function () { reject(new Error("No se pudo leer la foto. Prueba con JPG o PNG")); };
          element.src = objectUrl;
        });
      }
      var max = Number(options.max) || 800;
      var limit = Number(options.maxChars) || 110000;
      var scale = 1;
      for (var attempt = 0; attempt < 6; attempt++) {
        var fit = Math.min(1, max / Math.max(image.width, image.height));
        var width = options.w ? Math.round(options.w * scale) : Math.max(1, Math.round(image.width * fit * scale));
        var height = options.h ? Math.round(options.h * scale) : Math.max(1, Math.round(image.height * fit * scale));
        var canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        var context = canvas.getContext("2d");
        if (!context) throw new Error("No se pudo procesar la imagen");
        context.fillStyle = "#fff";
        context.fillRect(0, 0, width, height);
        context.imageSmoothingQuality = "high";
        var factor = options.w ? Math.max(width / image.width, height / image.height) : width / image.width;
        var drawWidth = image.width * factor;
        var drawHeight = options.w ? image.height * factor : height;
        context.drawImage(image, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
        for (var quality = 0.8; quality >= 0.45; quality -= 0.07) {
          var dataUrl = canvas.toDataURL("image/jpeg", quality);
          if (dataUrl.length <= limit) return dataUrl;
        }
        scale *= 0.82;
      }
      throw new Error("La foto es muy pesada. Prueba con otra");
    } finally {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      if (image && image.close) image.close();
    }
  }

  async function compress(file) {
    if (!(file instanceof Blob) || !/^image\//.test(file.type)) throw new Error("El archivo debe ser una imagen");
    var bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    try {
      var scale = Math.min(1, 800 / Math.max(bitmap.width, bitmap.height));
      var canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      var context = canvas.getContext("2d");
      if (!context) throw new Error("No se pudo procesar la imagen");
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      var result = await new Promise(function (resolve, reject) {
        canvas.toBlob(function (blob) { blob ? resolve(blob) : reject(new Error("No se pudo comprimir la imagen")); }, "image/jpeg", 0.78);
      });
        if (result.size >= 5 * 1024 * 1024) throw new Error("La imagen comprimida debe pesar menos de 5 MB");
      return result;
    } finally {
      bitmap.close();
    }
  }
  async function upload(file, folder) {
    var uid = window.FB && window.FB.uid && window.FB.uid();
    var storage = window.FB && window.FB.raw && window.FB.raw.storage;
    if (!uid || !storage) throw new Error("Inicia sesión para subir la imagen");
    var blob = await compress(file);
    var suffix = Math.random().toString(36).slice(2, 10);
    var path = (folder || "fotos") + "/" + uid + "/" + Date.now() + "_" + suffix + ".jpg";
    var reference = storage.ref(path);
    await reference.put(blob, { contentType: "image/jpeg", cacheControl: "public,max-age=31536000" });
    return reference.getDownloadURL();
  }
  window.gxPhoto = {
    compress: compress,
    toDataURL: toDataURL,
    upload: upload,
    preview: function (file) {
      if (!(file instanceof Blob)) throw new Error("Archivo de imagen no válido");
      return URL.createObjectURL(file);
    },
    revokePreview: function (url) { URL.revokeObjectURL(url); }
  };
  window.golosaPhoto = toDataURL;
})();
