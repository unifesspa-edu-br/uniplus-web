/** O contexto determina quais pontos de resolução já são conhecidos. */
export interface LugarDaCitacao {
  readonly pontosConhecidos?: ReadonlySet<string> | null;
  readonly dadosCalculadosPeloProcesso?: ReadonlySet<string>;
}

export function ehDadoDeCampo(binding: string): boolean {
  return binding.startsWith('CAMPO_FORMULARIO:');
}

export function ehDadoCalculado(binding: string): boolean {
  return (
    !ehDadoDeCampo(binding) &&
    !['INTEGRACAO:', 'INTEGRACAO_EXTERNA:'].some((prefixo) => binding.startsWith(prefixo))
  );
}

export function dadoCalculadoCitavel(
  dado: { readonly codigo: string; readonly binding: string; readonly pontoResolucao?: string },
  lugar: LugarDaCitacao,
): boolean {
  return (
    ehDadoCalculado(dado.binding) &&
    (lugar.dadosCalculadosPeloProcesso?.has(dado.codigo) ?? true) &&
    (lugar.pontosConhecidos == null || lugar.pontosConhecidos.has(dado.pontoResolucao ?? ''))
  );
}
