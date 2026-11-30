// 실시간 합방(PvP)용 메시지 통로.
// 게임은 GitHub Pages(정적 호스팅)라 자체 서버가 없다 → 공개 MQTT 브로커(웹소켓)로 같은 '주제(topic)'를 구독한 기기끼리 메시지를 주고받는다.
// - 메시지는 작은 JSON(이름 · 캐릭터 · 점수 정도). 개인 정보는 보내지 않는다.
// - 브로커는 여러 개를 차례로 시도한다. 하나가 막혀 있으면 다음으로.
// - 시험용: 주소에 ?pvp=local 이면 같은 브라우저 탭끼리(BroadcastChannel), ?pvpBroker=ws://... 이면 그 브로커만 쓴다.
// 나중에 전용 서버(Supabase · Firebase 등)로 바꾸려면 Transport 를 하나 더 구현해 connectTransport 에서 고르면 된다.

export type Json = Record<string, unknown>;
export type Status = 'connecting' | 'online' | 'offline';
export interface Transport {
  publish(topic: string, msg: Json): void;
  /** 받기 시작. 돌려준 함수로 그만 받는다 */
  subscribe(topic: string, fn: (msg: Json) => void): () => void;
  close(): void;
  readonly name: string;
}

/** 공개 MQTT 브로커 (웹소켓 · TLS). 위에서부터 차례로 시도 */
export const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
export const TOPIC_ROOT = 'zero-to-oshi/pvp/v1';

type Listener = { topic: string; fn: (msg: Json) => void };
const matches = (filter: string, topic: string) => filter === topic || (filter.endsWith('/#') && topic.startsWith(filter.slice(0, -1)));

/** 같은 브라우저의 다른 탭끼리 (시험용) */
function localTransport(): Transport {
  const ch = new BroadcastChannel('zto-pvp');
  const ls: Listener[] = [];
  ch.onmessage = (e: MessageEvent<{ topic: string; msg: Json }>) => { for (const l of ls) if (matches(l.topic, e.data.topic)) l.fn(e.data.msg); };
  return {
    name: 'local',
    publish: (topic, msg) => ch.postMessage({ topic, msg }),
    subscribe: (topic, fn) => { const l = { topic, fn }; ls.push(l); return () => { const i = ls.indexOf(l); if (i >= 0) ls.splice(i, 1); }; },
    close: () => ch.close(),
  };
}

async function mqttTransport(urls: string[], onStatus: (s: Status) => void): Promise<Transport | null> {
  const { default: mqtt } = await import('mqtt'); // 합방 화면에 들어갈 때만 받는다
  for (const url of urls) {
    const client = mqtt.connect(url, { clientId: `zto_${Math.random().toString(36).slice(2, 12)}`, connectTimeout: 6000, reconnectPeriod: 2000, keepalive: 30, clean: true, protocolVersion: 4 });
    const ok = await new Promise<boolean>((res) => {
      const t = window.setTimeout(() => res(false), 7000);
      client.once('connect', () => { clearTimeout(t); res(true); });
      client.once('error', () => { clearTimeout(t); res(false); });
    });
    if (!ok) { client.end(true); continue; }
    const ls: Listener[] = [];
    client.on('message', (topic, payload) => {
      let msg: Json;
      try { msg = JSON.parse(new TextDecoder().decode(payload)); } catch { return; }
      if (!msg || typeof msg !== 'object') return;
      for (const l of ls) if (matches(l.topic, topic)) l.fn(msg);
    });
    client.on('offline', () => onStatus('connecting'));
    client.on('reconnect', () => onStatus('connecting'));
    client.on('connect', () => { onStatus('online'); for (const t of new Set(ls.map((l) => l.topic))) client.subscribe(t, { qos: 0 }); });
    return {
      name: new URL(url).host,
      publish: (topic, msg) => { client.publish(topic, JSON.stringify(msg), { qos: 0 }); },
      subscribe: (topic, fn) => {
        const l = { topic, fn };
        if (!ls.some((x) => x.topic === topic)) client.subscribe(topic, { qos: 0 });
        ls.push(l);
        return () => {
          const i = ls.indexOf(l); if (i >= 0) ls.splice(i, 1);
          if (!ls.some((x) => x.topic === topic)) client.unsubscribe(topic);
        };
      },
      close: () => { client.end(true); },
    };
  }
  return null;
}

/** 통로 연결. 실패하면 null */
export async function connectTransport(onStatus: (s: Status) => void): Promise<Transport | null> {
  const q = new URLSearchParams(location.search);
  onStatus('connecting');
  let t: Transport | null = null;
  try {
    if (q.get('pvp') === 'local') t = localTransport();
    else t = await mqttTransport(q.get('pvpBroker') ? [q.get('pvpBroker')!] : BROKERS, onStatus);
  } catch { t = null; }
  onStatus(t ? 'online' : 'offline');
  return t;
}
