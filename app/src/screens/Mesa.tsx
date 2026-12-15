import { useEffect, useState, type CSSProperties } from 'react';
import { LIMITS, type ChatMessage, type RoomView } from '@domino/protocol';
import { Avatar } from '../components/Avatar';
import { Chat } from '../components/Chat';
import { Gaveta } from '../components/Gaveta';
import { IconeChat, IconeEstrela, IconeFechar, IconeMenu, IconeOlho, IconeRegras, IconeRelogio, IconeSair } from '../components/Icones';
import { MesaDesenhada } from '../components/MesaDesenhada';
import { Pedra } from '../components/Pedra';
import { Assento, type Lugar } from '../components/mesa/Assento';
import { COR_EQUIPE, narrar, nomeDaEquipe, useMedida, type Enviar } from '../components/mesa/comum';
import { FimDaMao, FimDaPartida, Pausa } from '../components/mesa/Paineis';
import { Placar } from '../components/mesa/Placar';

/** A partir desta largura de feltro, os vizinhos sentam no meio das bordas laterais. */
const FELTRO_LARGO = 600;
/** Vão entre as pedras da mão: o mesmo de `.mao` (o toque estendido da pedra conta com ele). */
const VAO_DA_MAO = 8;

function useAgora(intervalo = 250): number {
  const [agora, setAgora] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), intervalo);
    return () => clearInterval(t);
  }, [intervalo]);
  return agora;
}

/**
 * Quanto mede cada pedra da mão e se ela ocupa uma ou duas linhas.
 *
 * Uma linha enquanto a pedra não ficar menor que um dedo aguenta; quem comprou
 * muito passa a duas linhas equilibradas, com pedras um pouco menores, para a
 * bandeja não empurrar o feltro para fora da tela.
 */
function medirMao(pedras: number, larguraDaBandeja: number) {
  const util = Math.max(200, larguraDaBandeja - 16);
  const teto = larguraDaBandeja >= 700 ? 48 : 44;
  const cabe = (n: number) => (util - (n - 1) * VAO_DA_MAO) / Math.max(1, n);
  if (pedras <= 1 || cabe(pedras) >= 33) return { largura: Math.floor(Math.min(teto, cabe(pedras))), porLinha: pedras, duasLinhas: false };
  const porLinha = Math.ceil(pedras / 2);
  return { largura: Math.floor(Math.max(28, Math.min(36, cabe(porLinha)))), porLinha, duasLinhas: true };
}

export function Mesa({
  sala, eu, chat, naoLidas, selecionada, enviar, aoSelecionar, aoAbrirRegras, aoSair, aoLerChat,
}: {
  sala: RoomView;
  eu: string;
  chat: ChatMessage[];
  naoLidas: number;
  selecionada: string | null;
  enviar: Enviar;
  aoSelecionar: (tileId: string | null) => void;
  aoAbrirRegras: () => void;
  aoSair: () => void;
  aoLerChat: () => void;
}) {
  const m = sala.match!;
  const agora = useAgora();
  const [chatAberto, setChatAberto] = useState(false);
  const [menuAberto, setMenuAberto] = useState(false);
  const [refFeltro, medidaFeltro] = useMedida<HTMLDivElement>();
  const [refBandeja, medidaBandeja] = useMedida<HTMLElement>();
  const porId = new Map(sala.players.map((p) => [p.id, p]));
  const souHost = sala.hostId === eu;
  const euSentado = m.playerOrder.includes(eu);
  const minhaVez = m.vez === eu && sala.status === 'EM_PARTIDA';
  const equipeDe = (id: string) => m.equipes.findIndex((e) => e.includes(id));
  const comEquipes = m.equipes.some((e) => e.length > 1);
  const corDe = (id: string) => (comEquipes ? COR_EQUIPE[equipeDe(id)] ?? null : null);

  // Quem senta onde, a partir de mim (ou do primeiro, para quem assiste).
  const base = euSentado ? m.playerOrder.indexOf(eu) : 0;
  const n = m.playerOrder.length;
  const rodados = m.playerOrder.map((_, i) => m.playerOrder[(base + i) % n]!);
  const outros = euSentado ? rodados.slice(1) : rodados;
  // Sentido anti-horário: o próximo a jogar senta à direita. Quem assiste vê
  // todos: o primeiro fica embaixo, no lugar onde estaria a própria mão.
  const posicoes: Record<number, Lugar[]> = euSentado
    ? { 1: ['topo'], 2: ['direita', 'esquerda'], 3: ['direita', 'topo', 'esquerda'] }
    : { 2: ['baixo', 'topo'], 3: ['baixo', 'direita', 'esquerda'], 4: ['baixo', 'direita', 'topo', 'esquerda'] };
  const lugares = posicoes[outros.length] ?? [];
  const sentados = outros.map((id, i) => ({ id, lugar: lugares[i] ?? 'topo' }));

  const legais = m.jogadasLegais;
  const jogaveis = new Set(legais.map((j) => j.tileId));
  const alvos = selecionada ? legais.filter((j) => j.tileId === selecionada && j.endId !== null).map((j) => j.endId!) : [];

  const jogar = (tileId: string, endId: string | null) => {
    aoSelecionar(null);
    enviar('move:play', { matchId: m.matchId, mao: m.maoNumero, tileId, endId });
  };

  const tocarPedra = (tileId: string) => {
    if (!minhaVez || !jogaveis.has(tileId)) return;
    const opcoes = legais.filter((j) => j.tileId === tileId);
    // Uma ponta só (ou a mesa vazia): joga direto. Mais de uma: escolhe na mesa.
    const pontasDistintas = new Set(opcoes.map((o) => o.endId));
    if (pontasDistintas.size === 1) {
      jogar(tileId, opcoes[0]!.endId);
      return;
    }
    aoSelecionar(selecionada === tileId ? null : tileId);
  };

  const ultimaJogada = [...m.log].reverse().find((l) => l.tipo === 'JOGOU');
  const ultimaIdx = ultimaJogada ? m.mesa.find((p) => p.tileId === ultimaJogada.tileId)?.idx ?? null : null;

  const prazo = sala.phaseDeadline;
  const total = m.fase === 'FIM_DA_MAO' ? LIMITS.fimDaMaoMs : LIMITS.playTimeoutMs;
  const restante = prazo ? Math.max(0, prazo - agora) : 0;
  const correndo = prazo !== null && prazo !== undefined && sala.status === 'EM_PARTIDA';
  const fracao = correndo ? Math.min(1, restante / total) : null;
  const urgente = minhaVez && correndo && restante < 8000;

  const fim = m.fase === 'FIM_DA_MAO' ? m.resultado : null;
  const partidaAcabou = sala.status === 'FIM_DE_PARTIDA';
  const historico = narrar(m, porId, eu);

  // Os assentos ficam por cima do feltro: a margem reserva o lugar deles, para
  // nenhuma pedra parar embaixo. Num feltro estreito (celular em pé) todos vão
  // para a faixa de cima — nas laterais comeriam a largura que faz a pedra
  // ser grande. Num feltro largo, cada um na sua borda.
  const largo = (medidaFeltro?.w ?? 0) >= FELTRO_LARGO;
  const tem = (lugar: Lugar) => sentados.some((s) => s.lugar === lugar);
  const noFeltro = sentados.filter((s) => s.lugar !== 'baixo');
  const margem = largo
    ? { topo: tem('topo') ? 62 : 12, direita: tem('direita') ? 112 : 12, esquerda: tem('esquerda') ? 112 : 12, baixo: 46 }
    : { topo: noFeltro.length > 0 ? 60 : 12, direita: 10, esquerda: 10, baixo: 46 };

  const assento = ({ id, lugar }: { id: string; lugar: Lugar }) => (
    <Assento
      key={id}
      jogador={porId.get(id)}
      lugar={lugar}
      pedras={m.contagem[id] ?? 0}
      naVez={m.vez === id}
      fracao={fracao}
      corDaEquipe={corDe(id)}
      parceiro={comEquipes && euSentado && equipeDe(id) === equipeDe(eu)}
      emColuna={largo && (lugar === 'esquerda' || lugar === 'direita')}
    />
  );

  const mao = medirMao(m.minhaMao.length, medidaBandeja?.w ?? Math.min(window.innerWidth, 900) - 16);
  const estado = minhaVez
    ? selecionada ? 'Escolha a ponta na mesa' : m.pedraObrigatoria ? 'Comece pela maior carroça' : 'Sua vez'
    : m.vez ? `Vez de ${porId.get(m.vez)?.nickname ?? '…'}` : fim ? 'Fim da mão' : '';
  const silenciado = porId.get(eu)?.silenciado ?? false;
  const enviarChat = (text: string) => enviar('chat:send', { text });

  return (
    <div className="mesa-layout">
      <div className="mesa-principal">
        <header className="mesa-topo">
          <Placar view={m} porId={porId} eu={eu} />
          <div className="mesa-acoes">
            <button className="fantasma botao-icone mesa-chat-botao" onClick={() => { setChatAberto(true); aoLerChat(); }} aria-label="Abrir chat">
              <IconeChat />
              {naoLidas > 0 && <span className="selo selo--canto">{naoLidas}</span>}
            </button>
            <button className="fantasma botao-icone" onClick={() => setMenuAberto(true)} aria-label="Menu">
              <IconeMenu />
            </button>
          </div>
        </header>

        <div
          ref={refFeltro}
          className="feltro"
          data-assentos={largo ? 'lados' : 'topo'}
          data-no-topo={noFeltro.length}
        >
          <MesaDesenhada
            mesa={m.mesa}
            alvos={alvos}
            aoEscolherAlvo={(endId) => selecionada && jogar(selecionada, endId)}
            ultima={ultimaIdx}
            selecionada={selecionada}
            carrocasAbrem={m.options.carrocasAbrem}
            margem={margem}
          />

          {noFeltro.map(assento)}

          <div className="feltro-pe">
            <div className="feltro-info">
              {m.monte > 0 && <span className="chip"><span className="feltro-info-rotulo">monte</span> {m.monte}</span>}
              {m.options.modo === 'MULTIPLO_DE_5' && m.mesa.length > 0 && (
                <span className={`chip${m.soma % 5 === 0 ? ' chip--alerta feltro-info-pontua' : ''}`}>
                  {m.soma % 5 === 0 && <IconeEstrela tamanho={13} />}
                  <span className="feltro-info-rotulo">pontas</span> {m.soma}
                </span>
              )}
            </div>
            {historico[0] && <span key={m.log.length} className="narracao truncar">{historico[0]}</span>}
          </div>

          {sala.status === 'PAUSADA' && <Pausa sala={sala} eu={eu} agora={agora} enviar={enviar} porId={porId} />}
          {fim && !partidaAcabou && (
            <FimDaMao view={m} porId={porId} eu={eu} fracao={prazo ? Math.min(1, restante / total) : null} />
          )}
          {partidaAcabou && <FimDaPartida sala={sala} m={m} eu={eu} porId={porId} souHost={souHost} enviar={enviar} aoSair={aoSair} />}
        </div>

        {euSentado && !partidaAcabou && (
          <section
            ref={refBandeja}
            className={`bandeja${minhaVez ? ' bandeja--vez' : ''}${urgente ? ' bandeja--urgente' : ''}`}
            data-vez={minhaVez ? 'true' : undefined}
            style={comEquipes ? ({ '--equipe': COR_EQUIPE[equipeDe(eu)] } as CSSProperties) : undefined}
          >
            <div className="bandeja-cabeca">
              <span className="bandeja-estado">
                {porId.get(eu) && <Avatar avatar={porId.get(eu)!.avatar} tamanho={24} />}
                <span className="truncar">{estado}</span>
              </span>
              {minhaVez && correndo && (
                <span className="bandeja-relogio num">
                  <IconeRelogio tamanho={15} />
                  {Math.ceil(restante / 1000)}s
                </span>
              )}
            </div>
            <div className="barra-tempo bandeja-tempo" aria-hidden>
              {fracao !== null && <span style={{ width: `${fracao * 100}%` }} />}
            </div>
            <div
              className={`mao${mao.duasLinhas ? ' mao--duas' : ''}`}
              style={{
                '--mao-pedra': `${mao.largura}px`,
                maxWidth: mao.duasLinhas ? mao.porLinha * (mao.largura + VAO_DA_MAO) - VAO_DA_MAO : undefined,
              } as CSSProperties}
            >
              {m.minhaMao.map((t) => {
                const pode = minhaVez && jogaveis.has(t);
                return (
                  <button
                    key={t}
                    className={`pedra-botao ${pode ? 'jogavel' : ''} ${selecionada === t ? 'selecionada' : ''}`}
                    disabled={!pode}
                    onClick={() => tocarPedra(t)}
                    aria-pressed={selecionada === t}
                  >
                    <Pedra tileId={t} largura={mao.largura} destaque={selecionada === t} />
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {!euSentado && !partidaAcabou && (
          <section className="bandeja bandeja--assistindo">
            {sentados.filter((s) => s.lugar === 'baixo').map(assento)}
            <p className="bandeja-assistindo-texto">
              <IconeOlho tamanho={16} />
              <span>Você está assistindo. Entra na próxima partida.</span>
            </p>
          </section>
        )}
      </div>

      <aside className="mesa-lateral">
        <div className="cartao mesa-chat-lateral">
          <span className="rotulo">conversa</span>
          <Chat mensagens={chat} jogadores={sala.players} eu={eu} silenciado={silenciado} aoEnviar={enviarChat} preencher />
        </div>
      </aside>

      {chatAberto && (
        <Gaveta titulo="Conversa" alta aoFechar={() => { setChatAberto(false); aoLerChat(); }}>
          <Chat mensagens={chat} jogadores={sala.players} eu={eu} silenciado={silenciado} aoEnviar={enviarChat} preencher />
        </Gaveta>
      )}

      {menuAberto && (
        <Gaveta titulo={`Sala ${sala.code}`} aoFechar={() => setMenuAberto(false)}>
          <div className="menu-mesa">
            <p className="fraco">
              {m.options.modo === 'BATIDA' ? 'Batida' : 'Múltiplo de 5'} até {m.options.meta}
              {m.options.carrocasAbrem ? ' · carroças abrem' : ''}
              {comEquipes ? ' · duplas' : ''}
            </p>

            <section className="menu-secao">
              <span className="rotulo">placar · mão {m.maoNumero}</span>
              <ul className="menu-placar">
                {m.equipes.map((e, i) => (
                  <li key={i} style={comEquipes ? ({ '--equipe': COR_EQUIPE[i] } as CSSProperties) : undefined}>
                    <span className="menu-placar-avatares" aria-hidden>
                      {e.map((id) => porId.get(id) && <Avatar key={id} avatar={porId.get(id)!.avatar} tamanho={22} />)}
                    </span>
                    <span className="cresce truncar">{nomeDaEquipe(e, porId, eu)}</span>
                    <strong className="num">{m.placar[i]}</strong>
                  </li>
                ))}
              </ul>
            </section>

            {historico.length > 0 && (
              <section className="menu-secao">
                <span className="rotulo">últimas jogadas</span>
                <ol className="menu-historico">
                  {historico.map((t, i) => <li key={i}>{t}</li>)}
                </ol>
              </section>
            )}

            <div className="menu-acoes">
              <button className="fantasma menu-acao" onClick={() => { setMenuAberto(false); aoAbrirRegras(); }}>
                <IconeRegras tamanho={18} />
                Regras
              </button>
              {souHost && !partidaAcabou && (
                <button className="perigo menu-acao" onClick={() => { setMenuAberto(false); enviar('host:endMatch'); }}>
                  <IconeFechar tamanho={18} />
                  Encerrar partida
                </button>
              )}
              <button className="perigo menu-acao" onClick={aoSair}>
                <IconeSair tamanho={18} />
                Sair da mesa
              </button>
              {euSentado && !partidaAcabou && <p className="menu-nota">Se você sair, um bot assume suas pedras e a partida segue.</p>}
            </div>
          </div>
        </Gaveta>
      )}
    </div>
  );
}
