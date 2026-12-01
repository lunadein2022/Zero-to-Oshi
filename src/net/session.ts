// 실시간 합방 연결 하나를 앱 전체에서 같이 쓴다 (대기실 창이 닫히고 대결 화면이 열려도 연결은 그대로)
import { Lobby, Room, type Match, type PvpProfile } from '../game/pvp';
import { basePower } from '../game/loadout';
import type { GameState } from '../game/types';
import { myLevel } from '../game/level';
import { titleName } from '../game/collection';
import { connectTransport, type Status, type Transport } from './transport';

const ID_KEY = 'zto.pvp.id';
/** 이 기기의 합방 이름표 (무작위, 개인 정보 아님) */
export function deviceId(): string {
  try {
    let id = localStorage.getItem(ID_KEY);
    if (!id) { id = Math.random().toString(36).slice(2, 12); localStorage.setItem(ID_KEY, id); }
    return id;
  } catch { return Math.random().toString(36).slice(2, 12); }
}
export function profileOf(g: GameState): PvpProfile {
  const t = titleName(g, g.title);
  return { id: deviceId(), name: (g.name || '버튜버').slice(0, 16), char: g.outfit, lv: myLevel(g), followers: g.followers, pow: basePower(g, 'collab'), ...(t ? { title: t } : {}) };
}

let net: Transport | null = null;
let connecting: Promise<Transport | null> | null = null;
export let status: Status = 'offline';
const statusFns = new Set<(s: Status) => void>();
export function onStatus(fn: (s: Status) => void) { statusFns.add(fn); fn(status); return () => { statusFns.delete(fn); }; }
const setStatus = (s: Status) => { status = s; statusFns.forEach((f) => f(s)); };

export async function getNet(): Promise<Transport | null> {
  if (net) return net;
  connecting ??= connectTransport(setStatus).then((t) => { net = t; connecting = null; return t; });
  return connecting;
}

export let lobby: Lobby | null = null;
export let room: Room | null = null;

export async function openLobby(me: PvpProfile): Promise<Lobby | null> {
  const t = await getNet();
  if (!t) return null;
  if (!lobby) { lobby = new Lobby(t, me); lobby.start(); } else lobby.me = me;
  return lobby;
}
export function closeLobby() { lobby?.stop(); lobby = null; }

/** 상대가 정해지면: 대기실을 닫고 방에 들어간다 */
export function enterRoom(m: Match): Room | null {
  if (!net) return null;
  closeLobby();
  room?.stop();
  room = new Room(net, deviceId(), m);
  room.start();
  return room;
}
export function leaveRoom(say = true) { room?.stop(say); room = null; }
/** 합방을 완전히 끝낼 때 (연결도 닫는다) */
export function closeAll() { leaveRoom(); closeLobby(); net?.close(); net = null; setStatus('offline'); }
