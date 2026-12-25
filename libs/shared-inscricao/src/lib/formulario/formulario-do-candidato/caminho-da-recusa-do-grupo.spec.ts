import { describe, expect, it } from 'vitest';
import {
  classificarRecusaDoGrupo,
  localizarRecusaDaOcorrencia,
} from './caminho-da-recusa-do-grupo';

const formularios = [
  {
    codigo: 'F',
    formulario: {
      coleta: {
        grupos: [
          {
            codigo: 'G',
            rotulo: 'Grupo',
            ocorrencias: { incluiCandidato: false },
            subitens: [
              { dadoCodigo: 'D', ordem: 0, apresentacao: { rotulo: 'Dado' } },
              { dadoCodigo: 'NOME_MEMBRO_FAMILIA', ordem: 1, apresentacao: { rotulo: 'Nome' } },
            ],
          },
        ],
      },
    },
  },
];
const contexto = { simulacao: { grupos: { G: [{ id: 'um' }] } } };

describe('classificação da recusa de grupo', () => {
  it.each(['G.um.', 'G..D', '.G.um.D', '', 'G[]', 'G[-1]', 'grupos.G.um.'])(
    'não localiza o caminho malformado %s',
    (caminho) => {
      expect(localizarRecusaDaOcorrencia(caminho, formularios, contexto)).toBeNull();
      expect(localizarRecusaDaOcorrencia(caminho, formularios, {})).toBeNull();
    },
  );
  it('identifica o campo de uma ocorrência', () => {
    expect(localizarRecusaDaOcorrencia('G.um.D', formularios, contexto)).toMatchObject({
      campo: 'G.um.D',
      rotulo: 'Dado (Integrante 1)',
      destino: { tipo: 'campo-da-ocorrencia', grupo: 'G', identificador: 'um', dado: 'D' },
    });
  });

  it('identifica uma escolha indexada no campo de uma ocorrência', () => {
    expect(localizarRecusaDaOcorrencia('G.um.D[1]', formularios, contexto)).toMatchObject({
      campo: 'G.um.D[1]',
      rotulo: 'Dado (Integrante 1)',
      destino: { tipo: 'campo-da-ocorrencia', grupo: 'G', identificador: 'um', dado: 'D' },
    });
  });

  it('preserva o subcampo do endereço na ocorrência', () => {
    expect(localizarRecusaDaOcorrencia('G.um.D.bairro', formularios, contexto)).toMatchObject({
      campo: 'G.um.D.bairro',
      destino: { tipo: 'campo-da-ocorrencia', grupo: 'G', identificador: 'um', dado: 'D' },
    });
  });

  it('não localiza uma ocorrência inexistente', () => {
    expect(localizarRecusaDaOcorrencia('G.outra.D', formularios, contexto)).toBeNull();
  });

  it('não localiza um dado que não pertence ao grupo', () => {
    expect(localizarRecusaDaOcorrencia('G.um.OUTRO', formularios, contexto)).toBeNull();
  });

  it('identifica a ocorrência por posição e usa o nome do grupo', () => {
    for (const caminho of ['G[0]', 'G[0].id', 'grupos.G[0]', 'grupos.G[0].id']) {
      expect(localizarRecusaDaOcorrencia(caminho, formularios, contexto)).toMatchObject({
        campo: 'G.um',
        rotulo: 'Grupo (Integrante 1)',
        destino: { tipo: 'ocorrencia', grupo: 'G', identificador: 'um' },
      });
    }
  });

  it('identifica a ocorrência sem subcampos visíveis', () => {
    const semCampos = { ...contexto, camposVisiveis: () => [] };
    expect(localizarRecusaDaOcorrencia('G[0]', formularios, semCampos)).toMatchObject({
      campo: 'G.um',
      rotulo: 'Grupo (Integrante 1)',
      destino: { tipo: 'ocorrencia', grupo: 'G', identificador: 'um' },
    });
  });

  it('não localiza uma posição fora da lista', () => {
    expect(localizarRecusaDaOcorrencia('G[1]', formularios, contexto)).toBeNull();
  });

  it('o título da recusa é o nome de agora de quem estava na posição enviada', () => {
    const marina = { id: 'um', respostas: { NOME_MEMBRO_FAMILIA: 'Marina' } };
    const caio = { id: 'dois', respostas: { NOME_MEMBRO_FAMILIA: 'Caio Exemplo' } };
    const corrigida = { id: 'um', respostas: { NOME_MEMBRO_FAMILIA: 'Marina Exemplo' } };

    const recusa = localizarRecusaDaOcorrencia('G[0]', formularios, {
      simulacao: { grupos: { G: [marina, caio] } },
      simulacaoAtual: { grupos: { G: [caio, corrigida] } },
    });

    expect(recusa).toMatchObject({ campo: 'G.um', rotulo: 'Grupo (Marina Exemplo)' });
  });

  it('não localiza a ocorrência que saiu do formulário depois do envio', () => {
    const recusa = localizarRecusaDaOcorrencia('G.um.D', formularios, {
      simulacao: contexto.simulacao,
      simulacaoAtual: { grupos: { G: [] } },
    });

    expect(recusa).toBeNull();
  });

  it('classifica o código do grupo', () => {
    expect(classificarRecusaDoGrupo('G', formularios)).toEqual({ tipo: 'grupo', grupo: 'G' });
  });

  it('classifica duas partes como grupo mesmo com id existente', () => {
    expect(classificarRecusaDoGrupo('G.um', formularios)).toEqual({ tipo: 'grupo', grupo: 'G' });
  });
});
