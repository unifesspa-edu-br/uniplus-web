import { ChangeDetectionStrategy, Component } from '@angular/core';

interface PassoComoFunciona {
  readonly numero: number;
  readonly titulo: string;
  readonly descricao: string;
  readonly linkExterno?: LinkNaDescricao;
}

/** Link no meio da frase: vem depois da `descricao` e é seguido da `continuacao`. */
interface LinkNaDescricao {
  readonly texto: string;
  readonly url: string;
  readonly continuacao: string;
}

const PASSOS: readonly PassoComoFunciona[] = [
  {
    numero: 1,
    titulo: 'Entre com o gov.br',
    descricao: 'Acesse o Portal do Candidato com sua conta gov.br. Se ainda não tiver uma, veja',
    linkExterno: {
      texto: 'como criar sua conta gov.br',
      url: 'https://www.gov.br/pt-br/servicos/criar-sua-conta-gov.br',
      continuacao: 'antes de entrar.',
    },
  },
  {
    numero: 2,
    titulo: 'Escolha um edital',
    descricao: 'Compare modalidade, vagas, datas e leia tudo antes de começar.',
  },
  {
    numero: 3,
    titulo: 'Preencha sua inscrição',
    descricao: 'Salve a qualquer momento e volte depois — você não perde nada.',
  },
  {
    numero: 4,
    titulo: 'Acompanhe o resultado',
    descricao: 'Receba notificações por e-mail e veja tudo em "Minhas inscrições".',
  },
];

/** Os passos da inscrição, do acesso ao resultado, no fim da vitrine. */
@Component({
  selector: 'ptl-como-funciona',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './como-funciona.component.html',
  styleUrl: './como-funciona.component.css',
})
export class ComoFuncionaComponent {
  protected readonly passos = PASSOS;
}
