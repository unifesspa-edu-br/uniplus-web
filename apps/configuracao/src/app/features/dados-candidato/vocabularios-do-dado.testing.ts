import { HttpTestingController } from '@angular/common/http/testing';
import {
  ComponenteDeExibicaoCodigo,
  EscopoDadoCodigo,
  FonteValoresDadoCodigo,
  FormatoTextoCodigo,
  HipoteseLegalTratamentoCodigo,
  OrigemDadoCodigo,
  QuantidadeDeValoresCodigo,
} from '@uniplus/shared-data/configuracao';
import { codigoComRotulo } from './dados-candidato.fixtures';

const opcoes = <T extends string>(codigos: readonly T[]) =>
  codigos.map((codigo) => codigoComRotulo(codigo, `Rótulo ${codigo}`));

export const VOCABULARIOS_DO_DADO = {
  'quantidades-de-valores': opcoes(Object.values(QuantidadeDeValoresCodigo)),
  'origens-dado': [
    codigoComRotulo(OrigemDadoCodigo.CALCULADO, 'Calculado'),
    codigoComRotulo(OrigemDadoCodigo.DECLARADO, 'Declarado'),
    codigoComRotulo(OrigemDadoCodigo.INTEGRACAO, 'Integração'),
  ],
  'fontes-valores-dado': opcoes(Object.values(FonteValoresDadoCodigo)),
  'formatos-texto': opcoes(Object.values(FormatoTextoCodigo)),
  'escopos-dado': opcoes(Object.values(EscopoDadoCodigo)),
  'componentes-de-exibicao': opcoes(Object.values(ComponenteDeExibicaoCodigo)).map((item) =>
    item.codigo === ComponenteDeExibicaoCodigo.MOEDA
      ? codigoComRotulo(item.codigo, 'Valor em reais')
      : item,
  ),
  'hipoteses-legais-tratamento': opcoes(Object.values(HipoteseLegalTratamentoCodigo)),
};

export function atenderVocabulariosDoDado(http: HttpTestingController): void {
  for (const [nome, itens] of Object.entries(VOCABULARIOS_DO_DADO)) {
    const sufixo = `/api/configuracao/vocabularios/${nome}`;
    for (const pedido of http.match((requisicao) => requisicao.url.endsWith(sufixo))) {
      if (!pedido.cancelled) pedido.flush(itens);
    }
  }
}
