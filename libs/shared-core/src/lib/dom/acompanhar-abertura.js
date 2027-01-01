// Fica no <head>, antes do corpo: esconde o aviso escrito no index.html e só o mostra quando o
// aplicativo não consegue abrir.
(function () {
  const PROPRIEDADE_DO_AVISO = '--exibicao-do-aviso-de-abertura';
  const raiz = document.documentElement;
  let codigoInicialExecutado = false;

  raiz.style.setProperty(PROPRIEDADE_DO_AVISO, 'none');

  function mostrarAviso() {
    raiz.style.removeProperty(PROPRIEDADE_DO_AVISO);
    const botao = document.querySelector('#recarregar-a-pagina button');
    if (botao) botao.focus();
  }

  document.addEventListener('uniplus:codigo-inicial-executado', function () {
    codigoInicialExecutado = true;
  });

  document.addEventListener('uniplus:falha-na-abertura', mostrarAviso);

  window.addEventListener('load', function () {
    if (!codigoInicialExecutado) mostrarAviso();
  });

  document.addEventListener('submit', function (evento) {
    const formulario = evento.target;
    if (!formulario || formulario.id !== 'recarregar-a-pagina') return;
    evento.preventDefault();
    window.location.reload();
  });
})();
