import { describe, expect, it } from 'vitest';
import { dadoComOperadores } from './dado-do-catalogo';
import type { DadoCandidatoView, DadoDoCatalogoDto } from './dados-candidato.api';
import {
  ClassificacaoDeProtecaoCodigo,
  EscopoDadoCodigo,
  HipoteseLegalTratamentoCodigo,
  OperadorCodigo,
  TipoDoDadoCodigo,
  OrigemDadoCodigo,
  QuantidadeDeValoresCodigo,
} from './schema';
import { valorDeTeste } from './vocabularios.testing';

const COR_RACA: DadoCandidatoView = {
  id: '01960000-0000-7000-0000-0000000000f1',
  codigo: 'COR_RACA',
  nome: 'Cor ou raça',
  descricao: 'Autodeclaração de cor ou raça.',
  dominio: valorDeTeste(TipoDoDadoCodigo.OPCAO),
  origem: valorDeTeste(OrigemDadoCodigo.DECLARADO),
  cardinalidade: valorDeTeste(QuantidadeDeValoresCodigo.VALOR_UNICO),
  valoresDominio: ['PRETA', 'PARDA'],
  pontoResolucao: 'INSCRICAO',
  binding: 'CAMPO_FORMULARIO:COR_RACA',
  valoresDominioDeclarados: null,
  fonteValores: null,
  ativo: true,
  classificacaoProtecao: valorDeTeste(ClassificacaoDeProtecaoCodigo.SENSIVEL),
  hipoteseLegal: valorDeTeste(HipoteseLegalTratamentoCodigo.EXECUCAO_POLITICAS_PUBLICAS),
  finalidadeTratamento: 'Aplicar a reserva de vagas.',
  protecaoAprovada: true,
  dependencias: [],
  escopo: valorDeTeste(EscopoDadoCodigo.CANDIDATO),
};

describe('dadoComOperadores', () => {
  it('desfaz o envelope: o dado traz os operadores na ordem de oferta', () => {
    const envelope: DadoDoCatalogoDto = {
      dado: COR_RACA,
      operadoresAdmitidos: [
        valorDeTeste(OperadorCodigo.IGUAL),
        valorDeTeste(OperadorCodigo.DIFERENTE),
      ],
    };

    const dado = dadoComOperadores(envelope);

    expect(dado.codigo).toBe('COR_RACA');
    expect(dado.operadoresAdmitidos.map((o) => o.codigo)).toEqual([
      OperadorCodigo.IGUAL,
      OperadorCodigo.DIFERENTE,
    ]);
    expect(dado.operadoresAdmitidos[0].rotulo).toBe(envelope.operadoresAdmitidos[0].rotulo);
  });
});
