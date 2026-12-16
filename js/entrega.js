/* Enlace de descarga del Kit (el mismo que va en el correo de entrega).
   Cámbialo aquí y en la variable KSN_ES_LINK_DESCARGA del app. */
var KSN_LINK_DESCARGA = '';
(function () {
  var b = document.getElementById('btnAcceso');
  if (b && KSN_LINK_DESCARGA) { b.href = KSN_LINK_DESCARGA; b.target = '_blank'; b.rel = 'noopener'; }
})();
