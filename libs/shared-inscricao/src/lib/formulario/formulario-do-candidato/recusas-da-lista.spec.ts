import { describe, expect, it } from 'vitest';
import { atualizarRecusasDaLista } from './recusas-da-lista';
import {
  localizarCampo,
  mensagemDosErros,
  type ErroDoServidor,
} from './formulario-do-candidato.model';

const erros: ErroDoServidor[] = [
  { campo: 'EDICOES_DO_ENEM[0]', mensagem: 'Primeira recusada.', destino: { tipo: 'campo' } },
  { campo: 'EDICOES_DO_ENEM[1]', mensagem: 'Segunda recusada.', destino: { tipo: 'campo' } },
  { campo: 'EDICOES_DO_ENEM', mensagem: 'Quantidade recusada.', destino: { tipo: 'campo' } },
];

describe('recusas de escolhas', () => {
  it('reúne as mensagens e localiza cada posição no campo', () => {
    const formulario = {
      coleta: {
        itens: [{ fatoCodigo: 'EDICOES_DO_ENEM', apresentacao: { rotulo: 'Edições' } }],
        grupos: [],
      },
      termos: [],
    };
    expect(localizarCampo(formulario, erros[1].campo)).toBe('Edições');
    expect(mensagemDosErros(erros, 'EDICOES_DO_ENEM')).toBe(
      'Primeira recusada. Segunda recusada. Quantidade recusada.',
    );
  });

  it('mantém a recusa ligada à escolha que mudou de posição', () => {
    expect(atualizarRecusasDaLista(erros, 'EDICOES_DO_ENEM', ['2024', '2025'], ['2025'])).toEqual([
      { campo: 'EDICOES_DO_ENEM[0]', mensagem: 'Segunda recusada.', destino: { tipo: 'campo' } },
    ]);
  });

  it('descarta a recusa quando a escolha recusada é removida', () => {
    expect(
      atualizarRecusasDaLista([erros[1]], 'EDICOES_DO_ENEM', ['2024', '2025'], ['2024']),
    ).toEqual([]);
  });

  it('descarta a recusa da segunda ocorrência repetida quando ela é removida', () => {
    expect(atualizarRecusasDaLista(erros, 'EDICOES_DO_ENEM', ['2024', '2024'], ['2024'])).toEqual([
      erros[0],
    ]);
  });
});
