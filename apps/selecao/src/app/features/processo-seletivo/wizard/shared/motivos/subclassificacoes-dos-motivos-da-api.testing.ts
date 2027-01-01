import { signal, type Provider } from '@angular/core';
import {
  SUBCLASSIFICACOES_DOS_MOTIVOS,
  type SubclassificacoesDosMotivos,
} from '@uniplus/shared-data/selecao';

/** Os nomes que a API publica para as subclassificações usadas nos testes. */
const NOMES: Readonly<Record<string, string>> = {
  SEM_ENVIO: 'Falta de envio dos documentos',
  CARENCIA_SOCIOECONOMICA: 'Baixa renda',
};

/** As subclassificações já lidas, para quem monta a escolha dos motivos sem a página do processo. */
export function provideSubclassificacoesDosMotivos(): Provider {
  const nomes = signal(NOMES);
  const subclassificacoes: SubclassificacoesDosMotivos = {
    doTipo: () => null,
    vocabularios: [],
    rotulo: (_, codigo) => nomes()[codigo] ?? codigo,
    carregar: () => undefined,
    recarregar: () => undefined,
  };
  return { provide: SUBCLASSIFICACOES_DOS_MOTIVOS, useValue: subclassificacoes };
}
