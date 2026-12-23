import { describe, expect, it } from 'vitest';
import { formularioCarregado } from './formularios-da-inscricao';
import { inscricao } from './inscricao-do-candidato.page.testing';
import { formularioComGrupo } from './recusa-de-grupo.page.testing';
import type { AvisoDeEdicao } from './tipos-das-edicoes-nao-salvas';
import {
  formularioDoAviso,
  valorGravadoDoAviso,
  valoresDoGrupoDoAviso,
} from './valores-do-aviso-de-edicao';

const formulario = formularioCarregado(formularioComGrupo(), inscricao({}).formulario, null);
const aviso: AvisoDeEdicao = {
  formularioCodigo: 'INSCRICAO',
  codigo: 'FAMILIA',
  rotulo: 'Família',
  motivo: 'mudou',
};

describe('valores dos avisos de edição', () => {
  it('localiza o formulário e apresenta as respostas de um grupo', () => {
    const grupo = {
      ...aviso,
      tipo: 'grupo' as const,
      valorGravado: { respostas: { RENDA: 42, OUTRO_CAMPO: 'Ana' } },
    };
    expect(formularioDoAviso(grupo, [formulario])).toBe(formulario);
    expect(valoresDoGrupoDoAviso(grupo, [formulario])).toEqual([
      { rotulo: 'Renda', exibido: { valor: '42' } },
      { rotulo: 'Nome', exibido: { valor: 'Ana' } },
    ]);
    expect(valoresDoGrupoDoAviso(grupo, [])).toEqual([]);
  });

  it('apresenta o valor de um item do formulário', () => {
    const item = { ...aviso, codigo: 'NOME', valorGravado: 'Maria' };
    expect(valorGravadoDoAviso(item, [formulario], [])).toEqual({ valor: 'Maria' });
  });

  it('usa o tipo do campo de uma ocorrência do grupo', () => {
    const campo = { ...aviso, campoDoGrupo: 'RENDA', valorGravado: 42 };
    expect(valorGravadoDoAviso(campo, [formulario], [])).toEqual({ valor: '42' });
  });

  it('apresenta o nome da oferta de curso gravada', () => {
    const curso = { ...aviso, formularioCodigo: null, codigo: 'ofertaCursoId', valorGravado: 'id' };
    expect(valorGravadoDoAviso(curso, [formulario], [{ id: 'id', nome: 'Medicina' }])).toEqual({
      valor: 'Medicina',
    });
  });

  it('mantém o valor gravado quando a oferta está ausente', () => {
    const curso = {
      ...aviso,
      formularioCodigo: null,
      codigo: 'ofertaCursoId',
      valorGravado: 'id-antigo',
    };
    expect(valorGravadoDoAviso(curso, [formulario], [])).toEqual({ valor: 'id-antigo' });
  });
});
