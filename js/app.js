/* ===========================================================
   Kit de Regulación del Sistema Nervioso — España
   app.js · sin tracking, sin pixel, sin checkout embebido.
   Hace 3 cosas:
   1) Preserva las UTMs en los botones de compra (/checkout/).
   2) Back-redirect en la página de ventas: al pulsar "volver" del
      navegador lleva a /back/ (oferta 9,00 €). Se DESARMA al pulsar "comprar".
   3) En up/dw1/dw2: el enlace "NO, gracias" navega al siguiente paso
      del funnel (sin pago). Los botones "SÍ" quedan en href="#" —
      el pago/enrutamiento lo conecta otro chat después.
   =========================================================== */
(function () {
  "use strict";

  // --- Parámetros que queremos conservar en todo el funnel ---
  function keptParams(extra) {
    var src = new URLSearchParams(location.search);
    var keep = new URLSearchParams();
    src.forEach(function (v, k) {
      if (/^utm_/i.test(k) || k === "gclid" || k === "fbclid" || k === "back" ||
          k === "payment_intent" || k === "payment_intent_client_secret") {
        keep.set(k, v);
      }
    });
    if (extra) {
      new URLSearchParams(extra).forEach(function (v, k) { keep.set(k, v); });
    }
    var s = keep.toString();
    return s ? "?" + s : "";
  }

  // --- 1) Decorar botones de compra con las UTMs ---
  document.querySelectorAll('a[data-cfam="comprar"], a[data-cfam="comprar-back"]').forEach(function (a) {
    var base = (a.getAttribute("href") || "/checkout/").split("?")[0];
    var isBack = a.getAttribute("data-cfam") === "comprar-back";
    a.setAttribute("href", base + keptParams(isBack ? "back=1" : ""));
  });

  // --- 1b) Botones "SÍ" de up/dw1/dw2: su href (/checkout/?oferta=…) recibe las UTMs y los datos
  //     del pago del front (los usa el pago en un clic, js/one-click.js) ---
  document.querySelectorAll('a[data-cfam="sim"]').forEach(function (a) {
    var h = a.getAttribute("href") || "";
    if (h.indexOf("/checkout/") !== 0) return;
    var partes = h.split("?");
    a.setAttribute("href", partes[0] + keptParams(partes[1] || ""));
  });

  // --- Estado de desarme (compartido entre back-redirect y clics) ---
  var disarmed = false;
  document.addEventListener("click", function (e) {
    var a = e.target.closest ? e.target.closest("a[data-cfam]") : null;
    if (a) disarmed = true; // cualquier CTA real desarma el back-redirect
  }, true);

  // --- 2) Back-redirect (solo si el <body> lo pide) ---
  if (document.body.getAttribute("data-back-redirect") === "1") {
    var target = "/back/" + keptParams();

    // Trampa del botón "volver": empujamos un estado extra.
    try { history.pushState({ cfam: 1 }, "", location.href); } catch (err) {}
    window.addEventListener("popstate", function () {
      if (disarmed) return;
      disarmed = true;
      location.replace(target);
    });
    // (Intención de salida por "mouseout" eliminada a pedido: el back-redirect
    //  solo se dispara al pulsar "volver" del navegador.)
  }

  // --- 3) "NO, gracias" en up/dw1/dw2 → siguiente paso del funnel ---
  var next = document.body.getAttribute("data-next-nao");
  if (next) {
    document.querySelectorAll('a[data-cfam="nao"]').forEach(function (a) {
      a.addEventListener("click", function (e) {
        e.preventDefault();
        location.href = next + keptParams();
      });
    });
  }
})();
