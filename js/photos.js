(function () {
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
    upload: upload,
    preview: function (file) {
      if (!(file instanceof Blob)) throw new Error("Archivo de imagen no válido");
      return URL.createObjectURL(file);
    },
    revokePreview: function (url) { URL.revokeObjectURL(url); }
  };
})();
