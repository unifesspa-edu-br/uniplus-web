function deixarSaidaSemPerda(fluxos) {
  // O nx encerra logo após escrever; se a leitura for lenta, parte da saída pode se perder.
  // O bloqueio faz a escrita esperar o leitor quando o espaço de transferência acaba.
  for (const fluxo of fluxos) {
    try {
      if (typeof fluxo?._handle?.setBlocking === 'function') {
        fluxo._handle.setBlocking(true);
      }
    } catch {
      continue;
    }
  }
}

deixarSaidaSemPerda([process.stdout, process.stderr]);
module.exports = deixarSaidaSemPerda;
