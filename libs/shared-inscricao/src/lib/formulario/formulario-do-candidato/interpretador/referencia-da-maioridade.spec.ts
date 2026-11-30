import type { EntradaDaAvaliacao } from './avaliacao-interna';
import { avaliar } from './avaliador';
import { lerRegras } from './leitura';

const regras = {
  paginas: [
    {
      codigo: 'DADOS',
      grupos: [
        {
          codigo: 'FAMILIA',
          ocorrencias: { minimo: 0, incluiCandidato: false },
          regras: { obrigatoriedade: { tipo: 'SEMPRE' } },
          subitens: [
            {
              dadoCodigo: 'DATA_NASCIMENTO_MEMBRO_FAMILIA',
              regras: { obrigatoriedade: { tipo: 'SEMPRE' } },
            },
          ],
        },
      ],
    },
  ],
};

const respostas = new Map([['DATA_NASCIMENTO_MEMBRO_FAMILIA', '2009-03-10']]);
const entrada: EntradaDaAvaliacao = {
  respostas: new Map(),
  grupos: new Map([['FAMILIA', [{ id: 'f1', respostas }]]]),
  paginasConcluidas: new Set(),
  dadosConhecidos: new Map(),
  diaDoEnvio: null,
  dataDaIdadeDaFamilia: '2027-03-09',
  dataDaMaioridadeDaFamilia: '2027-03-10',
};

it('usa a referência da idade para a maioridade quando ambas constam na lista', () => {
  const leitura = lerRegras(regras);
  if (!leitura.valida) throw new Error(leitura.erro.mensagem);
  const resultado = avaliar(leitura.definicao, entrada);
  const dados = resultado.grupos[0].ocorrencias[0].dados;
  expect(dados.get('IDADE_MEMBRO_FAMILIA')?.valor).toBe(17);
  expect(dados.get('MAIOR_IDADE_MEMBRO_FAMILIA')?.valor).toBe(false);
});
