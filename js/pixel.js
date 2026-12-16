/* Pixel de Meta del funnel de España.
   Pon aquí el ID del pixel (solo números). Vacío = el pixel no se carga y nada se envía desde el navegador. */
var CFAM_PIXEL_ID = '1492934092753768';
if (CFAM_PIXEL_ID) {
  !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/es_ES/fbevents.js');
  fbq('init', CFAM_PIXEL_ID);
  fbq('track', 'PageView');
}
