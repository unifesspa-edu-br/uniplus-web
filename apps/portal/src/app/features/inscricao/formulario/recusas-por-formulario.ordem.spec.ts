import { describe, expect, it } from 'vitest';

import { documentoPedido, documentosDaFase } from '../convocacao/documentos-da-convocacao.testing';
import { apresentarDocumentos } from './documentos-da-avaliacao';
import { CAIO, comNomesDaFamilia, MARINA } from './familia-com-documentos.page.testing';
import { formularioComGrupo } from './recusa-de-grupo.page.testing';
import { recusasPorFormulario } from './recusas-por-formulario';

const FORMULARIO = comNomesDaFamilia(formularioComGrupo(false, true));

const daPessoa = (nome: string, ocorrenciaId: string) =>
  documentoPedido(nome, {
    formularioCodigo: FORMULARIO.codigo,
    grupoCodigo: 'FAMILIA',
    ocorrenciaId,
    grupoDoFormularioParaRepeticao: 'FAMILIA',
  });

describe('a ordem das recusas de documento', () => {
  it('traz primeiro o que não é de uma pessoa e depois os de cada pessoa, como a tela', () => {
    const daApi = [
      daPessoa('CPF', CAIO.id),
      daPessoa('CPF', MARINA.id),
      documentoPedido('Histórico escolar', { formularioCodigo: FORMULARIO.codigo }),
      daPessoa('RG', MARINA.id),
    ];
    const recusas = daApi.map(({ exigenciaId, ocorrenciaId }) => ({
      campo: ['documentos', exigenciaId, ocorrenciaId].filter(Boolean).join('.'),
      mensagem: 'Envie o documento.',
    }));

    const { itens } = recusasPorFormulario(recusas, {
      formularios: [FORMULARIO],
      documentos: apresentarDocumentos(documentosDaFase(...daApi)).fases[0].documentos,
      simulacao: { grupos: { FAMILIA: [MARINA, CAIO] } },
    });

    expect(itens.map((item) => item.rotulo)).toEqual([
      'Histórico escolar',
      'CPF — Marina Exemplo',
      'RG — Marina Exemplo',
      'CPF — Caio Exemplo',
    ]);
  });
});
