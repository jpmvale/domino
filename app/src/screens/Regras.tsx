import type { ReactNode } from 'react';
import { Gaveta } from '../components/Gaveta';
import { IconeChevronDireita, IconeChevronEsquerda, IconeEstrela, IconeRegras, IconeTrofeu } from '../components/Icones';
import { Pedra } from '../components/Pedra';

/** Uma seção: o emblema e o título em cima, o texto embaixo. */
function Secao({ icone, titulo, children }: { icone: ReactNode; titulo: string; children: ReactNode }) {
  return (
    <section className="regras-secao">
      <div className="regras-cabeca">
        <span className="emblema emblema--pequeno emblema--acento" aria-hidden>{icone}</span>
        <h3>{titulo}</h3>
      </div>
      {children}
    </section>
  );
}

/**
 * Uma linha da tabela da batida. O desenho é só ilustração: o nome e os
 * pontos estão escritos ao lado, e é isso que o leitor de tela lê.
 */
function Batida({ pedra, duasPontas = false, nome, detalhe, pontos }: {
  pedra: string; duasPontas?: boolean; nome: string; detalhe?: string; pontos: number;
}) {
  return (
    <li>
      <span className="regras-tabela-pedra" aria-hidden>
        {duasPontas && <IconeChevronEsquerda tamanho={12} traco={2.5} />}
        <Pedra tileId={pedra} largura={17} deitada />
        {duasPontas && <IconeChevronDireita tamanho={12} traco={2.5} />}
      </span>
      <span className="regras-tabela-nome">
        <strong>{nome}</strong>
        {detalhe && <small>{detalhe}</small>}
      </span>
      <span className="chip chip--acento">{pontos} {pontos === 1 ? 'ponto' : 'pontos'}</span>
    </li>
  );
}

/** As regras, acessíveis a qualquer momento sem sair da mesa. */
export function Regras({ aoFechar }: { aoFechar: () => void }) {
  return (
    <Gaveta titulo="Como se joga" aoFechar={aoFechar}>
      <div className="regras">
        <Secao icone={<IconeRegras tamanho={16} />} titulo="O básico">
          <p>São 28 pedras, do 0:0 ao 6:6. Cada pessoa recebe 7. Com 2 ou 3 jogadores, o que sobra vira monte de compra.</p>
          <p>Na primeira mão começa quem tem a maior carroça (a 6:6), jogando ela. Nas seguintes, começa quem venceu a anterior.</p>
          <p>Na sua vez, encaixe uma pedra numa ponta com o mesmo número. Sem pedra que sirva, você compra do monte até conseguir; sem monte, passa a vez. Isso acontece sozinho.</p>
          <p>A mão acaba quando alguém <strong>bate</strong> (fica sem pedras) ou quando o jogo <strong>tranca</strong> (ninguém consegue jogar).</p>
          <p>Com 4 pessoas, o padrão é jogar em duplas: quem senta de frente é parceiro.</p>
        </Secao>

        <Secao icone={<IconeTrofeu tamanho={16} />} titulo="Modo batida">
          <p>Só o fim da mão pontua:</p>
          <ul className="regras-tabela">
            <Batida pedra="3-2" nome="Batida simples" pontos={1} />
            <Batida pedra="4-4" nome="Batida de carroça" pontos={2} />
            <Batida pedra="5-2" duasPontas nome="Lá-e-lô" detalhe="a última pedra servia nas duas pontas" pontos={3} />
            <Batida pedra="6-6" duasPontas nome="Cruzada" detalhe="lá-e-lô de carroça" pontos={4} />
          </ul>
          <p>No jogo trancado, soma-se o que sobrou na mão de cada um (ou de cada dupla). A menor soma leva 1 ponto. Empate: perde quem trancou.</p>
        </Secao>

        <Secao icone={<IconeEstrela tamanho={16} />} titulo="Modo múltiplo de 5">
          <p>Depois de cada jogada somam-se as pontas abertas. Se der múltiplo de 5, quem jogou marca a soma (pontas 6 e 4 dão 10 pontos).</p>
          <div className="regras-exemplo" role="img" aria-label="Exemplo: pontas 6 e 4 somam 10 pontos">
            <span className="regras-exemplo-pedras" aria-hidden>
              <Pedra tileId="6-1" largura={22} deitada />
              <Pedra tileId="1-4" largura={22} deitada />
            </span>
            <span className="regras-exemplo-conta" aria-hidden>6 + 4 = <strong>10</strong></span>
          </div>
          <p>Carroça na ponta conta as duas metades: um 5:5 na ponta vale 10.</p>
          <div className="regras-exemplo" role="img" aria-label="Exemplo: carroça 5:5 numa ponta e 0 na outra somam 10 pontos">
            <span className="regras-exemplo-pedras" aria-hidden>
              <Pedra tileId="5-5" largura={22} />
              <Pedra tileId="5-0" largura={22} deitada />
            </span>
            <span className="regras-exemplo-conta" aria-hidden>5 + 5 + 0 = <strong>10</strong></span>
          </div>
          <p>Bater ou trancar não vale nada: a mão recomeça e ninguém ganha ponto por isso.</p>
          <p>Com "carroças abrem" ligado, a primeira carroça da mão é comum, mas as seguintes abrem as laterais e viram três pontas. Enquanto nada encosta nela, a carroça conta o dobro; depois, cada lado livre vale o número dela.</p>
        </Secao>
      </div>
    </Gaveta>
  );
}
