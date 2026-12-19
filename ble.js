/* Web Bluetooth로 STM32WB55에 한 줄씩 보내기
   기본 UUID는 ST의 P2P Server 예제 값. 펌웨어에 맞게 개발 도구에서 바꿀 수 있음 */
window.JM = window.JM || {};
(function (JM) {
  const DEFAULT = {
    service: '0000fe40-cc7a-482a-984a-7f2ed5b3e58f',
    write: '0000fe41-8e22-4541-9d4c-21edae82ed19',
    notify: '0000fe42-8e22-4541-9d4c-21edae82ed19',
    chunk: 20
  };
  const enc = new TextEncoder(), dec = new TextDecoder();
  let device = null, rx = null, queue = Promise.resolve();
  const listeners = { status: [], log: [] };
  const emit = (k, v) => listeners[k].forEach(f => f(v));

  const cfg = () => Object.assign({}, DEFAULT, JM.store.ble || {});
  const supported = !!(navigator.bluetooth && window.isSecureContext);

  async function connect() {
    if (!supported) throw new Error('unsupported');
    const c = cfg();
    emit('status', 'connecting');
    device = await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: [c.service] });
    device.addEventListener('gattserverdisconnected', () => { rx = null; emit('status', 'off'); emit('log', '연결이 끊겼어요'); });
    const server = await device.gatt.connect();
    const svc = await server.getPrimaryService(c.service);
    rx = await svc.getCharacteristic(c.write);
    try {
      const tx = await svc.getCharacteristic(c.notify);
      await tx.startNotifications();
      tx.addEventListener('characteristicvaluechanged', e => emit('log', '로봇손: ' + dec.decode(e.target.value)));
    } catch (e) { /* 알림 특성은 없어도 됨 */ }
    emit('status', 'on');
    emit('log', (device.name || '장치') + '에 연결했어요');
  }

  function disconnect() { if (device && device.gatt.connected) device.gatt.disconnect(); }

  // 한 줄 보내기 (끝에 \n). 20바이트씩 나눠서 차례로 씀
  function send(line) {
    if (!rx) return Promise.resolve(false);
    const bytes = enc.encode(line + '\n'), n = cfg().chunk;
    queue = queue.then(async () => {
      for (let i = 0; i < bytes.length; i += n) {
        const part = bytes.slice(i, i + n);
        if (rx.writeValueWithoutResponse) await rx.writeValueWithoutResponse(part); else await rx.writeValue(part);
      }
      emit('log', '보냄  ' + line);
      return true;
    }).catch(e => { emit('log', '보내기 실패: ' + e.message); return false; });
    return queue;
  }

  JM.BLE = {
    DEFAULT, supported, connect, disconnect, send,
    connected: () => !!rx,
    on: (k, f) => listeners[k].push(f)
  };
})(window.JM);
