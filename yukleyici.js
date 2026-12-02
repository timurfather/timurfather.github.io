/* Spinra vitrin yükleyicisi — CMS bloğunun Custom JavaScript alanına yapıştırılır.
   Burada `document` bloğun shadow root'udur; sayfanın kendisi `window.document`. */
(function (root) {
  var W = window, D = W.document;
  try {
    (W.__spAnaRoots = W.__spAnaRoots || []).push(root);
    if (W.__spAnaLoaded || D.getElementById('sp-ana-script')) return;
    var s = D.createElement('script');
    s.id = 'sp-ana-script';
    s.src = 'https://timurfather.github.io/script.js?v=21';
    s.async = true;
    D.head.appendChild(s);
  } catch (e) {}
})(document);
