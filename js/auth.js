(function () {
  var allowedRoles = ["cliente", "vendedor", "mayorista", "camionero", "repartidor"];
  var state = { step: "phone", phone: "", confirmation: null, user: null, recaptcha: null };
  function currentAuth() {
    var auth = window.FB && window.FB.raw && window.FB.raw.modularAuth;
    if (!auth) throw new Error("La autenticación aún no está lista");
    return auth;
  }
  window.gxAuth = {
    state: state,
    async sendOTP(phone, containerId) {
      var normalized = String(phone || "").replace(/[\s()-]/g, "");
      if (!window.gxValidPhone(normalized)) throw new Error("Escribe un teléfono hondureño válido");
      var digits = normalized.replace(/\D/g, "");
      state.phone = digits.length === 8 ? "+504" + digits : "+" + digits;
      if (!window.gxRateLimit.check("otp:" + state.phone, 3, 60000)) throw new Error("Espera un minuto antes de solicitar otro código");
      var auth = currentAuth();
      var sdk = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js");
      if (!state.recaptcha) state.recaptcha = new sdk.RecaptchaVerifier(auth, containerId || "recaptcha-container", { size: "invisible" });
      state.confirmation = await sdk.signInWithPhoneNumber(auth, state.phone, state.recaptcha);
      state.phone = "+" + normalized.replace(/\D/g, "");
      state.step = "otp";
      return true;
    },
    async verifyOTP(code) {
      if (!/^\d{6}$/.test(String(code || ""))) throw new Error("El código debe tener 6 dígitos");
      if (!state.confirmation) throw new Error("Solicita primero un código de verificación");
      var result = await state.confirmation.confirm(String(code));
      state.user = result.user;
      state.step = "profile";
      return result.user;
    },
    async completeProfile(profile) {
      profile = profile || {};
      var name = String(profile.name || "").trim(), role = String(profile.role || profile.rol_base || "cliente");
      if (!window.gxValidate("name", name)) throw new Error("El nombre debe tener entre 3 y 80 caracteres");
      if (allowedRoles.indexOf(role) < 0) throw new Error("El tipo de cuenta no es válido");
      if (!state.user || !state.user.uid || !state.user.phoneNumber) throw new Error("Verifica tu teléfono antes de crear la cuenta");
      if (!window.gxRateLimit.check("register:" + state.user.uid, 3, 60000)) throw new Error("Demasiados intentos de registro");
      var duplicate = await window.gxDupCheck(state.user.phoneNumber, name, profile.municipality || "");
      if (duplicate && (duplicate.phone || duplicate.name || duplicate.duplicate)) throw new Error("Ya existe una cuenta con esos datos");
      var user = Object.assign({}, profile, {
        uid: state.user.uid,
        name: window.gxSafeText(name, 80),
        phone: "+" + String(state.user.phoneNumber).replace(/\D/g, ""),
        phoneVerified: true,
        role: "customer",
        rol_base: role,
        kycStatus: role === "cliente" ? "not_required" : "pending"
      });
      await window.FB.saveUser(user.uid, user);
      state.step = role === "cliente" ? "done" : "business";
      return user;
    },
    async uploadKYC(files) {
      var uid = state.user && state.user.uid;
      var storage = window.FB && window.FB.raw && window.FB.raw.storage;
      if (!uid || !storage) throw new Error("Inicia sesión para subir tus documentos");
      var urls = {};
      for (var key of ["idFront", "selfie"]) {
        if (!files || !files[key]) throw new Error("Falta cargar la identificación y la selfie");
        var blob = await window.gxPhoto.compress(files[key]);
        var ref = storage.ref("kyc/" + uid + "/" + (key === "idFront" ? "id-front" : "selfie") + ".jpg");
        await ref.put(blob, { contentType: "image/jpeg" });
        urls[key] = await ref.getDownloadURL();
      }
      var update = { kyc: urls, kycStatus: "pending" };
      await window.FB.saveUser(uid, update);
      state.step = "done";
      return urls;
    }
  };
})();
