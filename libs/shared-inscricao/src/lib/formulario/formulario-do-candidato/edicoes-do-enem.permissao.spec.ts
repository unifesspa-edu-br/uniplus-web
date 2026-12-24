import { beforeEach, describe, expect, it } from 'vitest';

import { CenarioDoFormularioDoCandidato } from './formulario-do-candidato.testing';
import {
  FORMULARIO_COM_TERMO_DE_VERACIDADE,
  campoApresentado,
  itemDasRegras,
} from './formularios-de-exemplo.testing';
import { PermissaoDeEdicao } from './permissao-de-edicao';

const REVISAO = FORMULARIO_COM_TERMO_DE_VERACIDADE.paginas[0];
const CAMPO = campoApresentado('EDICOES_DO_ENEM', 'Edições do ENEM', 'ESCOLHA_MULTIPLA', {
  valoresSelecionaveis: [{ codigo: '2025', descricao: '2025', ordem: 0 }],
});

const FORMULARIO = {
  ...FORMULARIO_COM_TERMO_DE_VERACIDADE,
  paginas: [
    {
      ...REVISAO,
      codigo: 'DADOS',
      codigoNasRegras: 'DADOS',
      tipo: { codigo: 'SECAO' },
      bloco: undefined,
    },
    { ...REVISAO, ordem: 1 },
  ],
  coleta: { itens: [CAMPO], grupos: [] },
  regras: {
    paginas: [{ codigo: 'DADOS', itens: [itemDasRegras('EDICOES_DO_ENEM')] }],
    termos: FORMULARIO_COM_TERMO_DE_VERACIDADE.regras.termos,
  },
};

describe('edições do ENEM na revisão com permissão de edição', () => {
  let cenario: CenarioDoFormularioDoCandidato;

  beforeEach(() => {
    cenario = CenarioDoFormularioDoCandidato.preparar();
  });

  function abrirARevisao(permissao: PermissaoDeEdicao | null): string[] {
    const tela = cenario.montar(FORMULARIO, {
      permissao,
      inicial: { respostas: { EDICOES_DO_ENEM: ['2025'] } },
    });
    cenario.fixture.componentInstance.navegacao.irAoPasso('secao-REVISAO');
    cenario.fixture.detectChanges();
    return [...tela.querySelectorAll('.formulario-candidato__resumo button')].map((botao) =>
      (botao.textContent ?? '').replace(/\s+/g, ' ').trim(),
    );
  }

  it('sem a permissão, oferece alterar', () => {
    expect(abrirARevisao(null)).toEqual(['Alterar Edições do ENEM']);
  });

  it('só para leitura, não oferece alterar', () => {
    const permissao = new PermissaoDeEdicao(new Set(), 'Seu cadastro está em análise.');

    expect(abrirARevisao(permissao)).toEqual([]);
  });

  it('quando o dado foi pedido, oferece alterar', () => {
    const permissao = new PermissaoDeEdicao(new Set(['EDICOES_DO_ENEM']), 'Em análise.');

    expect(abrirARevisao(permissao)).toEqual(['Alterar Edições do ENEM']);
  });
});
