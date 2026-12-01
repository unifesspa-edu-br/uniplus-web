import { atualizarRecusaDoGrupo } from './recusas-do-servidor';
import type { ErroDoServidor } from './formulario-do-candidato.model';

describe('recusas indexadas em grupo repetível', () => {
  it('acompanha a escolha na posição recusada da ocorrência correta', () => {
    const erro: ErroDoServidor = {
      campo: 'FAMILIA.membro-1.DADO[1]',
      mensagem: 'Escolha recusada.',
      destino: {
        tipo: 'campo-da-ocorrencia',
        grupo: 'FAMILIA',
        identificador: 'membro-1',
        dado: 'DADO',
      },
    };
    const antes = [
      { id: 'membro-1', respostas: { DADO: ['A', 'B', 'C'] } },
      { id: 'membro-2', respostas: { DADO: ['A', 'B'] } },
    ];

    expect(
      atualizarRecusaDoGrupo(erro, 'FAMILIA', antes, [
        { id: 'membro-1', respostas: { DADO: ['X', 'B', 'C'] } },
        { id: 'membro-2', respostas: { DADO: ['A', 'C'] } },
      ]),
    ).toEqual([erro]);
    expect(
      atualizarRecusaDoGrupo(erro, 'FAMILIA', antes, [
        { id: 'membro-1', respostas: { DADO: ['B', 'C'] } },
      ]),
    ).toEqual([{ ...erro, campo: 'FAMILIA.membro-1.DADO[0]' }]);

    expect(
      atualizarRecusaDoGrupo(erro, 'FAMILIA', antes, [
        { id: 'membro-1', respostas: { DADO: ['A', 'C'] } },
        { id: 'membro-2', respostas: { DADO: ['A', 'B'] } },
      ]),
    ).toEqual([]);
  });
});
