import { atualizarRecusaDoGrupo } from './recusas-do-servidor';
import type { ErroDoServidor } from './formulario-do-candidato.model';

describe('recusas indexadas em grupo repetível', () => {
  it('acompanha a escolha na posição recusada da ocorrência correta', () => {
    const erro: ErroDoServidor = {
      campo: 'FAMILIA.membro-1.FATO[1]',
      mensagem: 'Escolha recusada.',
      destino: {
        tipo: 'campo-da-ocorrencia',
        grupo: 'FAMILIA',
        identificador: 'membro-1',
        dado: 'FATO',
      },
    };
    const antes = [
      { id: 'membro-1', respostas: { FATO: ['A', 'B', 'C'] } },
      { id: 'membro-2', respostas: { FATO: ['A', 'B'] } },
    ];

    expect(
      atualizarRecusaDoGrupo(erro, 'FAMILIA', antes, [
        { id: 'membro-1', respostas: { FATO: ['X', 'B', 'C'] } },
        { id: 'membro-2', respostas: { FATO: ['A', 'C'] } },
      ]),
    ).toEqual([erro]);
    expect(
      atualizarRecusaDoGrupo(erro, 'FAMILIA', antes, [
        { id: 'membro-1', respostas: { FATO: ['B', 'C'] } },
      ]),
    ).toEqual([{ ...erro, campo: 'FAMILIA.membro-1.FATO[0]' }]);

    expect(
      atualizarRecusaDoGrupo(erro, 'FAMILIA', antes, [
        { id: 'membro-1', respostas: { FATO: ['A', 'C'] } },
        { id: 'membro-2', respostas: { FATO: ['A', 'B'] } },
      ]),
    ).toEqual([]);
  });
});
