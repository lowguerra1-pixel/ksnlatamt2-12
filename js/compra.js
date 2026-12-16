/* Comprueba en Stripe el pago que trajo a la persona hasta aquí (?payment_intent_client_secret=…).
   Pagado → Purchase en el pixel con el id del pago como eventID (el app envía el mismo por el servidor,
   así Meta no lo cuenta dos veces; y sessionStorage evita repetirlo al recargar).
   En /up/: si el pago del front no se completó, lleva a /gracias/, que explica qué pasó. */
(async function () {
  var q = new URLSearchParams(location.search);
  var secret = q.get('payment_intent_client_secret');
  if (!secret) return;
  var enGracias = location.pathname.indexOf('/gracias') === 0;
  function cargarStripe() {
    if (window.Stripe) return Promise.resolve();
    return new Promise(function (ok, err) { var s = document.createElement('script'); s.src = 'https://js.stripe.com/v3/'; s.onload = ok; s.onerror = err; document.head.appendChild(s); });
  }
  function poner(id, html) { var el = document.getElementById(id); if (el) el.innerHTML = html; }
  try {
    await cargarStripe();
    var cfg = await (await fetch('/api/pagamento')).json();
    var r = await Stripe(cfg.publishableKey).retrievePaymentIntent(secret);
    var pi = r && r.paymentIntent;
    if (!pi) return;
    if (pi.status === 'succeeded') {
      var clave = 'cfam_purchase_' + pi.id, yaEnviado = false;
      try { yaEnviado = !!sessionStorage.getItem(clave); sessionStorage.setItem(clave, '1'); } catch (e) {}
      if (!yaEnviado && window.fbq) fbq('track', 'Purchase', { value: pi.amount / 100, currency: pi.currency.toUpperCase(), content_name: pi.description || 'Kit de Regulación del Sistema Nervioso' }, { eventID: pi.id });
      return;
    }
    if (!enGracias) { location.replace('/gracias/' + location.search); return; }
    if (pi.status === 'processing' || pi.status === 'requires_action') {
      poner('titulo', '¡Pedido recibido!');
      poner('msg', 'En cuanto se confirme el pago, tu acceso se libera automáticamente y te llega un correo con el botón para entrar.');
    } else if (pi.status === 'requires_payment_method') {
      poner('titulo', 'El pago no se ha completado');
      poner('msg', 'Tranquila, no se ha cobrado nada. Puedes intentarlo de nuevo con otra tarjeta o método de pago.');
      var b = document.getElementById('btnAcceso');
      if (b) { b.textContent = 'INTENTAR DE NUEVO'; b.href = '/checkout/'; }
    }
  } catch (e) { console.warn('comprobación del pago', e); }
})();
