/* Chargé dans <head>, avant l'affichage : applique le thème choisi sans éclair blanc. */
(function () {
  var racine = document.documentElement, choix = null;
  try { choix = localStorage.getItem('majcyb.theme'); } catch (e) { /* stockage bloqué */ }
  if (!choix) choix = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  racine.setAttribute('data-theme', choix);
})();
