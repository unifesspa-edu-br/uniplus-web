import type { DocumentoDaConfiguracaoBanca } from '@uniplus/shared-data/selecao';
import { campoDoInstante } from '../../shared/fuso-institucional';
import { instanteEmUtc } from '../instante-em-utc';
import { comCampo } from './secao-do-documento';

type Banca = DocumentoDaConfiguracaoBanca;
type Sessao = NonNullable<Banca['formaDaSessao']>;

export function definirFormaDaSessao(banca: Banca, sessao: Sessao | undefined): Banca {
  if (!sessao) return comCampo(banca, 'formaDaSessao', undefined);
  const campo = sessao.forma === 'PRESENCIAL' ? 'enderecoInstitucional' : 'local';
  return comCampo(banca, 'formaDaSessao', comCampo(sessao, campo, undefined));
}

export function definirDataDeLiberacao(banca: Banca, valor: string): Banca {
  if (valor === '') return comCampo(banca, 'declaracaoDeParticipacao', undefined);
  const data = instanteEmUtc(valor);
  if (!data) return banca;
  const declaracao = banca.declaracaoDeParticipacao;
  const anterior = declaracao?.liberacao?.data;
  const preservada = anterior && Date.parse(anterior) === Date.parse(data) ? anterior : data;
  const liberacao = { ...declaracao?.liberacao, data: preservada };
  return comCampo(banca, 'declaracaoDeParticipacao', { ...declaracao, liberacao });
}

export function dataDeLiberacaoParaEdicao(banca: Banca): string {
  const data = banca.declaracaoDeParticipacao?.liberacao?.data;
  return data ? campoDoInstante(data) : '';
}
