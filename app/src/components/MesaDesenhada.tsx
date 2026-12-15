import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { Placement } from '@domino/rules';
import { formatoParaProporcao, layoutDaMesa, type Formato, type Layout, type Lugar, type Retangulo } from '../layout';
import { FaceDaPedra } from './Pedra';

/** Unidades de desenho por meia-unidade: a pedra em pé é desenhada em 40×80. */
const U = 20;
/** Meias-unidades de folga em volta das pedras, para sombra e halo não cortarem. */
const RESPIRO = 1;
/** Cada degrau de enquadramento reduz as pedras a 88% do anterior. */
const DEGRAU = 0.88;
/** Lado mínimo da área de toque de um alvo, em px de tela. */
const TOQUE = 44;

export interface MargemDaMesa { topo?: number; direita?: number; baixo?: number; esquerda?: number }

interface Tamanho { w: number; h: number }

/** O tamanho do contêiner em px, acompanhando redimensionamento e rotação. */
function useTamanho(): [React.RefObject<HTMLDivElement | null>, Tamanho | null] {
  const ref = useRef<HTMLDivElement | null>(null);
  const [tamanho, setTamanho] = useState<Tamanho | null>(null);
  // Layout effect: a primeira medida sai antes da primeira pintura, então a
  // mesa nunca aparece num tamanho e pula para outro.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => {
      const w = Math.round(el.clientWidth);
      const h = Math.round(el.clientHeight);
      // Sem medida (ambiente de teste, contêiner escondido): um tamanho de
      // referência, para a mesa continuar desenhada e os alvos alcançáveis.
      const novo = w > 0 && h > 0 ? { w, h } : { w: 640, h: 420 };
      setTamanho((t) => (t && t.w === novo.w && t.h === novo.h ? t : novo));
    };
    medir();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, tamanho];
}

/**
 * Quantos px de tela vale cada meia-unidade, e onde fica o centro da vista.
 *
 * As pedras ficam do maior tamanho que cabe, até o `teto` (com duas ou três
 * pedras elas não viram gigantes). O tamanho só muda em degraus contados a
 * partir do tamanho de mesa cheia, para a mesa não dar um zoom a cada pedra e
 * para a mesa cheia usar o feltro inteiro. O centro fica na primeira pedra
 * enquanto couber; depois desliza só o necessário.
 */
function enquadrar(l: Layout, w: number, h: number, teto: number, manter: number | null) {
  const larg = l.maxX - l.minX + 2 * RESPIRO;
  const alt = l.maxY - l.minY + 2 * RESPIRO;
  const cabe = Math.min(w / larg, h / alt);
  let u = teto;
  if (cabe < teto) {
    const cheio = Math.min(
      w / (2 * l.formato.meiaLargura + 2 * RESPIRO),
      h / (2 * l.formato.meiaAltura + 2 * RESPIRO),
    );
    const n = Math.ceil(Math.log(cheio / cabe) / Math.log(1 / DEGRAU) - 1e-9);
    u = Math.min(teto, cheio * DEGRAU ** n);
  }
  // No meio da mão a vista não aproxima de volta (o lugar previsto de uma
  // ponta às vezes encolhe a caixa por uma jogada): só afasta.
  if (manter !== null && manter < u) u = manter;
  const hx = w / (2 * u) - RESPIRO;
  const hy = h / (2 * u) - RESPIRO;
  const cx = Math.min(Math.max(0, l.maxX - hx), l.minX + hx);
  const cy = Math.min(Math.max(0, l.maxY - hy), l.minY + hy);
  return { u, cx, cy };
}

/** Uma face de pedra no retângulo dado (em meias-unidades). */
function PedraNoLugar({ r, vertical, primeiro, segundo, destaque, sombra }: {
  r: Retangulo; vertical: boolean; primeiro: number; segundo: number;
  destaque?: boolean | undefined; sombra?: boolean | undefined;
}) {
  return (
    <g transform={`translate(${r.x * U} ${r.y * U})`}>
      <FaceDaPedra primeiro={primeiro} segundo={segundo} deitada={!vertical} destaque={destaque} sombra={sombra} />
    </g>
  );
}

/**
 * A mesa desenhada: as pedras jogadas e, quando há uma pedra escolhida na
 * mão, os alvos onde ela encaixa. Tocar no alvo joga.
 *
 * Ocupa o contêiner inteiro (que precisa ter `position: relative` e altura
 * própria, como o `.feltro`) e escolhe o formato da fila pela proporção dele:
 * num feltro em pé a fila dobra cedo e usa a altura; num feltro largo, estende.
 */
export function MesaDesenhada({
  mesa, alvos, aoEscolherAlvo, ultima, selecionada = null, carrocasAbrem, margem,
}: {
  mesa: Placement[];
  /** Pontas onde a pedra escolhida encaixa. */
  alvos: string[];
  aoEscolherAlvo: (endId: string) => void;
  /** Índice da última pedra jogada, para destacar. */
  ultima: number | null;
  /**
   * A pedra escolhida na mão (ex.: `'6-4'`). Com ela o alvo mostra a própria
   * pedra do jeito que vai cair; sem ela, só o contorno do lugar.
   */
  selecionada?: string | null;
  /** Se as carroças abrem as laterais nesta partida (reserva o lugar delas). */
  carrocasAbrem?: boolean;
  /** Px do contêiner que a mesa deve deixar livres (ex.: selos nos cantos). */
  margem?: MargemDaMesa;
}) {
  const [ref, tamanho] = useTamanho();
  const mTopo = margem?.topo ?? 6;
  const mDireita = margem?.direita ?? 6;
  const mBaixo = margem?.baixo ?? 6;
  const mEsquerda = margem?.esquerda ?? 6;
  const w = Math.max(40, (tamanho?.w ?? 0) - mEsquerda - mDireita);
  const h = Math.max(40, (tamanho?.h ?? 0) - mTopo - mBaixo);

  // O formato fica o mesmo perto da fronteira entre dois (histerese): a barra
  // do navegador no celular muda a altura um pouco o tempo todo.
  const formatoAnterior = useRef<Formato | undefined>(undefined);
  const formato = useMemo(() => formatoParaProporcao(w / h, formatoAnterior.current), [w, h]);
  useEffect(() => { formatoAnterior.current = formato; }, [formato]);

  const layout = useMemo(
    () => layoutDaMesa(mesa, carrocasAbrem === undefined ? formato : { ...formato, carrocasAbrem }),
    [mesa, formato, carrocasAbrem],
  );

  // Pedra na mesa nunca maior que uma pedra confortável na mão.
  const teto = Math.max(11, Math.min(24, Math.min(w, h) / 16));
  const chave = `${w}x${h}`;
  const anterior = useRef<{ u: number; pedras: number; chave: string } | null>(null);
  const a = anterior.current;
  const manter = a && a.chave === chave && mesa.length >= a.pedras && mesa.length > 0 ? a.u : null;
  const { u, cx, cy } = enquadrar(layout, w, h, teto, manter);
  useEffect(() => { anterior.current = { u, pedras: mesa.length, chave }; });

  const k = u / U;
  const tx = mEsquerda + w / 2 - cx * u;
  const ty = mTopo + h / 2 - cy * u;

  const [sa, sb] = selecionada ? (selecionada.split('-').map(Number) as [number, number]) : [null, null];
  const carroca = sa !== null && sa === sb;
  const vazia = mesa.length === 0;

  const tecla = (endId: string) => (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    aoEscolherAlvo(endId);
  };

  return (
    <div ref={ref} className="mesa-desenhada">
      {tamanho && (
        <svg
          width={tamanho.w}
          height={tamanho.h}
          viewBox={`0 0 ${tamanho.w} ${tamanho.h}`}
          role="group"
          aria-label={vazia ? 'Mesa vazia' : `Mesa com ${mesa.length} pedras`}
        >
          <g className="mesa-camera" style={{ transform: `translate(${tx}px, ${ty}px) scale(${k})` }}>
            {vazia && alvos.length === 0 && (
              <rect
                className="mesa-vazia-contorno"
                x={-2 * U + 2} y={-U + 2} width={4 * U - 4} height={2 * U - 4} rx={7}
              />
            )}

            {layout.pedras.map((p) => (
              <g key={p.idx} className={p.idx === ultima ? 'pedra-nova' : undefined}>
                <PedraNoLugar r={p} vertical={p.vertical} primeiro={p.primeiro} segundo={p.segundo} destaque={p.idx === ultima} />
              </g>
            ))}

            {layout.saidas.filter((s) => alvos.includes(s.endId)).map((s) => {
              const lugar: Lugar = carroca ? s.carroca : s.comum;
              // O número que encosta na ponta vai para o lado de onde a pedra vem.
              const outro = sa === null || sb === null ? null : sa === s.valor ? sb : sa;
              // Área de toque: o próprio lugar, alargado até 44 px de tela.
              const tw = Math.max(lugar.w * U, TOQUE / k);
              const th = Math.max(lugar.h * U, TOQUE / k);
              const mx = (lugar.x + lugar.w / 2) * U;
              const my = (lugar.y + lugar.h / 2) * U;
              return (
                <g
                  key={s.endId}
                  className={outro === null ? 'alvo' : 'alvo alvo--com-pedra'}
                  role="button"
                  tabIndex={0}
                  aria-label="Jogar aqui"
                  onClick={() => aoEscolherAlvo(s.endId)}
                  onKeyDown={tecla(s.endId)}
                >
                  <rect className="alvo-toque" x={mx - tw / 2} y={my - th / 2} width={tw} height={th} />
                  {outro !== null && (
                    <g className="alvo-pedra">
                      <PedraNoLugar
                        r={lugar}
                        vertical={lugar.vertical}
                        primeiro={lugar.entradaPrimeiro ? s.valor : outro}
                        segundo={lugar.entradaPrimeiro ? outro : s.valor}
                        sombra={false}
                      />
                    </g>
                  )}
                  <rect
                    className="alvo-contorno"
                    x={lugar.x * U + 1.5} y={lugar.y * U + 1.5}
                    width={lugar.w * U - 3} height={lugar.h * U - 3} rx={6.5}
                  />
                </g>
              );
            })}
          </g>

          {vazia && alvos.length === 0 && (
            <text
              className="mesa-vazia-legenda"
              x={mEsquerda + w / 2}
              y={mTopo + h / 2 + u * 1 + 26}
              textAnchor="middle"
            >
              Esperando a primeira pedra
            </text>
          )}
        </svg>
      )}
    </div>
  );
}
