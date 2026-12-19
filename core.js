/* 한글 자모 분리, 자세 데이터, 저장, 코드 내보내기 */
window.JM = window.JM || {};
(function (JM) {
  const CHO = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'];
  const JUNG = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'];
  const JONG = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];
  // 로봇손이 직접 표현하는 기본 자모 24개 (번호 0~23 = BLE로 보내는 번호)
  const SUP = [...'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣ'];
  // 이번 범위에서 뺀 자모는 기본 자모로 풀어서 표현 (팀 확인 필요)
  const SPLIT = {
    'ㄲ': 'ㄱㄱ', 'ㄸ': 'ㄷㄷ', 'ㅃ': 'ㅂㅂ', 'ㅆ': 'ㅅㅅ', 'ㅉ': 'ㅈㅈ',
    'ㅐ': 'ㅏㅣ', 'ㅒ': 'ㅑㅣ', 'ㅔ': 'ㅓㅣ', 'ㅖ': 'ㅕㅣ', 'ㅘ': 'ㅗㅏ', 'ㅙ': 'ㅗㅏㅣ', 'ㅚ': 'ㅗㅣ',
    'ㅝ': 'ㅜㅓ', 'ㅞ': 'ㅜㅓㅣ', 'ㅟ': 'ㅜㅣ', 'ㅢ': 'ㅡㅣ',
    'ㄳ': 'ㄱㅅ', 'ㄵ': 'ㄴㅈ', 'ㄶ': 'ㄴㅎ', 'ㄺ': 'ㄹㄱ', 'ㄻ': 'ㄹㅁ', 'ㄼ': 'ㄹㅂ', 'ㄽ': 'ㄹㅅ',
    'ㄾ': 'ㄹㅌ', 'ㄿ': 'ㄹㅍ', 'ㅀ': 'ㄹㅎ', 'ㅄ': 'ㅂㅅ'
  };

  function toBasic(j, from) {
    const i = SUP.indexOf(j);
    if (i >= 0) return [{ j: i, from }];
    if (SPLIT[j]) return [...SPLIT[j]].flatMap(x => toBasic(x, j));
    return [];
  }

  // "밥 먹어" → [{j:5},{j:14},{j:5},{j:-1},...]  (j:-1 = 띄어쓰기)
  function decompose(text) {
    const out = [];
    for (const ch of text) {
      const c = ch.codePointAt(0);
      if (c >= 0xAC00 && c <= 0xD7A3) {
        const s = c - 0xAC00;
        out.push(...toBasic(CHO[Math.floor(s / 588)]), ...toBasic(JUNG[Math.floor((s % 588) / 28)]));
        if (s % 28) out.push(...toBasic(JONG[s % 28]));
      } else if (SUP.includes(ch) || SPLIT[ch]) {
        out.push(...toBasic(ch));
      } else if (/\s/.test(ch) && out.length && out[out.length - 1].j !== -1) {
        out.push({ j: -1 });
      }
    }
    while (out.length && out[out.length - 1].j === -1) out.pop();
    return out;
  }

  // 서보 채널 (PCA9685 채널 번호 = 배열 순서)
  // 굽힘·벌림·엄지자세 0~100, 롤 -90~90, 피치 0~180, 요 -90~90
  const CH = [
    { n: '엄지 굽힘', g: '손가락 굽힘 · 기본 서보 5개', lo: 0, hi: 100, u: '%', cal: [45, 135], hint: '0 폄 · 100 굽힘' },
    { n: '검지 굽힘', lo: 0, hi: 100, u: '%', cal: [45, 135] },
    { n: '중지 굽힘', lo: 0, hi: 100, u: '%', cal: [45, 135] },
    { n: '약지 굽힘', lo: 0, hi: 100, u: '%', cal: [45, 135] },
    { n: '소지 굽힘', lo: 0, hi: 100, u: '%', cal: [45, 135] },
    { n: '검지 벌림', g: '추가 관절 · MG90S', lo: 0, hi: 100, u: '%', cal: [90, 130], hint: '0 붙임 · 100 벌림' },
    { n: '약지 벌림', lo: 0, hi: 100, u: '%', cal: [90, 50] },
    { n: '엄지 자세', lo: 0, hi: 100, u: '%', cal: [30, 150], hint: '0 옆으로 · 100 손바닥 쪽' },
    { n: '손목 롤', g: '손목 3축 · SER0063, SER0064', lo: -90, hi: 90, u: '°', cal: [0, 180], hint: '0 기본 · ±90 돌림' },
    { n: '손목 피치', lo: 0, hi: 180, u: '°', cal: [0, 180], hint: '0 위 · 90 앞 · 180 아래' },
    { n: '손목 요', lo: -90, hi: 90, u: '°', cal: [0, 180], hint: '0 정면 · ±90 옆' }
  ];

  // 손목 방향 묶음 [롤, 피치, 요]
  const UP = [0, 0, 0], UPB = [90, 0, 90], DN = [-90, 180, 90], RT = [-90, 90, 90],
    LT = [90, 90, -90], LTD = [0, 90, -90], DL = [90, 135, -90];
  const F = (t, i, m, r, p, is, rs, tp, w) => [t, i, m, r, p, is, rs, tp, ...w];
  // 지문자표를 보고 잡은 초안. 한국수어사전과 대조해 개발 도구에서 고칠 것
  const DRAFT = {
    'ㄱ': F(0, 0, 100, 100, 100, 0, 0, 0, DN), 'ㄴ': F(0, 0, 100, 100, 100, 0, 0, 0, RT),
    'ㄷ': F(100, 0, 0, 100, 100, 0, 0, 100, LT), 'ㄹ': F(100, 0, 0, 0, 100, 0, 0, 100, LT),
    'ㅁ': F(100, 60, 60, 60, 60, 0, 0, 100, UP), 'ㅂ': F(100, 0, 0, 0, 0, 0, 0, 100, UP),
    'ㅅ': F(100, 0, 0, 100, 100, 100, 0, 100, DN), 'ㅇ': F(55, 55, 0, 0, 0, 0, 0, 70, UP),
    'ㅈ': F(0, 0, 0, 100, 100, 100, 0, 0, DN), 'ㅊ': F(0, 0, 0, 0, 100, 100, 100, 0, DN),
    'ㅋ': F(0, 0, 0, 100, 100, 0, 0, 0, DL), 'ㅌ': F(100, 0, 0, 0, 100, 100, 0, 100, LT),
    'ㅍ': F(60, 60, 60, 60, 60, 0, 0, 60, UP), 'ㅎ': F(0, 100, 100, 100, 100, 0, 0, 0, UP),
    'ㅏ': F(100, 0, 100, 100, 100, 0, 0, 100, UP), 'ㅑ': F(100, 0, 0, 100, 100, 0, 0, 100, UP),
    'ㅓ': F(100, 0, 100, 100, 100, 0, 0, 100, LT), 'ㅕ': F(100, 0, 0, 100, 100, 0, 0, 100, LT),
    'ㅗ': F(100, 0, 100, 100, 100, 0, 0, 100, UPB), 'ㅛ': F(100, 0, 0, 100, 100, 0, 0, 100, UPB),
    'ㅜ': F(100, 0, 100, 100, 100, 0, 0, 100, DN), 'ㅠ': F(100, 0, 0, 100, 100, 0, 0, 100, DN),
    'ㅡ': F(100, 0, 100, 100, 100, 0, 0, 100, LTD), 'ㅣ': F(100, 100, 100, 100, 0, 0, 0, 100, UP)
  };
  const REST = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

  // 저장 (이 브라우저에만)
  const KEY = 'jimunja.site.v1';
  const store = { poses: {}, ok: {}, cal: null, ble: null };
  try { Object.assign(store, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { } };

  const pose = j => (store.poses[SUP[j]] || DRAFT[SUP[j]]).slice();
  const cal = () => store.cal || CH.map(c => c.cal.slice());
  const toAngle = (v, i) => {
    const c = CH[i], k = cal()[i], t = (v - c.lo) / (c.hi - c.lo);
    return Math.max(0, Math.min(180, Math.round(k[0] + (k[1] - k[0]) * t)));
  };
  const angles = p => p.map(toAngle);

  function cCode() {
    const rows = SUP.map((c, j) =>
      `  /* ${String(j).padStart(2)} ${c} */ {${angles(pose(j)).map(a => String(a).padStart(3)).join(',')}},${store.ok[c] ? '' : '  // 초안'}`
    ).join('\n');
    return `// 한글 지문자 자세 표 (서보 각도 0~180도) - 시연 사이트 개발 도구에서 만듦
// PCA9685 채널: ${CH.map((c, i) => i + ' ' + c.n).join(', ')}
#include <stdint.h>

#define JAMO_COUNT  24
#define SERVO_COUNT 11

static const uint8_t REST_POSE[SERVO_COUNT] = {${angles(REST).join(',')}};

static const uint8_t JAMO_POSE[JAMO_COUNT][SERVO_COUNT] = {
${rows}
};
`;
  }

  Object.assign(JM, { SUP, SPLIT, decompose, CH, DRAFT, REST, store, save, pose, cal, toAngle, angles, cCode });
})(window.JM);
