# 한글 촉지문자 로봇 손 — 시연 사이트

2026 캡스톤 디자인 · 이가윤 김대호 조동근 서준형

스마트폰에 말하면 → 자음·모음으로 나눠서 → 3D 화면의 로봇손과 실제 로봇손(STM32)이 지문자 자세를 차례로 만듭니다.

- **시연** (첫 화면): 말로 입력 / 글자 입력 → 3D 손이 자모를 하나씩 보여 줌. "로봇손 연결"을 누르면 실제 로봇손도 같이 움직임. "발표 모드"는 전체 화면.
- **개발 도구** (`#tools`): 자모별 자세 편집, **서보 하나씩 시험**, 서보 보정(최소·최대 각도), 블루투스 설정, STM32용 C 코드(`jamo_pose.h`) 내보내기.

> 자세 값은 지문자표를 보고 만든 **초안**입니다. 한국수어사전 영상과 비교해 개발 도구에서 고치고 "확인함"을 체크하세요. 고친 값은 그 브라우저에만 저장되니, "JSON 복사"로 팀원과 공유하세요.

---

## 1. 우리 팀 주소로 올리기 (GitHub Pages, 무료)

1. github.com 가입 → 오른쪽 위 **+ → New repository**
2. 이름 예: `jimunja-hand` · **Public** 선택 → Create
3. **uploading an existing file** 클릭 → 이 폴더 안의 내용(`index.html`, `css`, `js`, `vendor`, `README.md`)을 **폴더째** 끌어다 놓기 → Commit changes
   - zip 파일 자체가 아니라 **압축을 푼 내용물**을 올려야 합니다. `index.html`이 저장소 맨 위에 있어야 해요.
4. 저장소의 **Settings → Pages** → Source: *Deploy from a branch* → Branch: `main` / `/ (root)` → Save
5. 1~2분 뒤 주소가 생깁니다: `https://아이디.github.io/jimunja-hand/`

이 주소를 QR 코드로 만들어 발표 때 띄우면 교수님·청중 폰에서도 열립니다.

## 2. 어떤 기기/브라우저에서 되나

| 기능 | 안드로이드 Chrome | PC Chrome·Edge | 아이폰 Safari |
|---|---|---|---|
| 3D 시연·글자 입력 | ✅ | ✅ | ✅ |
| 말로 입력 | ✅ | ✅ (마이크 필요) | ✅ 대부분 |
| 로봇손 연결 (블루투스) | ✅ | ✅ | ❌ (애플이 막아 둠) |

- 블루투스와 마이크는 **https 주소**에서만 됩니다 → GitHub Pages 주소는 https라 OK. 파일을 더블클릭해서 열면(`file://`) 3D만 됩니다.
- 발표 때 로봇손 조종은 **안드로이드 폰이나 노트북 Chrome**으로 하세요.

## 3. 로봇손(STM32)으로 보내는 신호

블루투스로 **글자 한 줄**을 보내고 끝에 줄바꿈(`\n`)을 붙입니다. 20바이트씩 나눠 보낼 수 있으니 STM32에서는 `\n`이 올 때까지 모았다가 처리합니다.

| 보내는 줄 | 뜻 |
|---|---|
| `A:90,45,45,45,45,90,90,30,90,90,90` | 서보 11개 각도(0~180°)를 채널 0→10 순서로. **기본 방식**(사이트에서 보정까지 끝낸 값) |
| `J:5` | 자모 번호만 보냄(0=ㄱ … 23=ㅣ). STM32 안에 `JAMO_POSE` 표가 있어야 함 (설정에서 바꿈) |
| `R` | 쉬는 자세 |
| `S:3,120` | **서보 시험**: 3번 채널만 120°로 |

채널 순서 (PCA9685 0~10번):
`0 엄지 굽힘 · 1 검지 · 2 중지 · 3 약지 · 4 소지 · 5 검지 벌림 · 6 약지 벌림 · 7 엄지 자세 · 8 손목 롤 · 9 손목 피치 · 10 손목 요`

### 블루투스 주소(UUID)

기본값은 ST의 예제 **P2P Server**(BLE_p2pServer)와 같습니다.

- 서비스 `0000fe40-cc7a-482a-984a-7f2ed5b3e58f`
- 쓰기 `0000fe41-8e22-4541-9d4c-21edae82ed19`
- 알림 `0000fe42-8e22-4541-9d4c-21edae82ed19`

P2P Server 예제는 쓰기 칸 길이가 **2바이트**로 되어 있어서, CubeMX/STM32CubeWB의 `p2p_stm.c`(또는 `custom_stm.c`)에서 쓰기 특성 최대 길이를 **20 이상**(가능하면 64)으로 늘려야 긴 줄이 들어옵니다. 다른 UUID를 쓰면 개발 도구 → 블루투스 설정에 적으면 됩니다.

## 4. STM32 받는 쪽 예시 (뼈대)

블루투스로 받은 바이트를 `on_ble_bytes()`에 넘겨 주면 됩니다 (P2P 예제의 쓰기 이벤트 `P2PS_STM_WRITE_EVT` 자리).

```c
#include <string.h>
#include <stdlib.h>
#include "jamo_pose.h"            /* 개발 도구 → 내보내기에서 받은 파일 */

extern I2C_HandleTypeDef hi2c1;
#define PCA_ADDR (0x40 << 1)

static void pca_write(uint8_t reg, uint8_t val) {
  uint8_t b[2] = { reg, val };
  HAL_I2C_Master_Transmit(&hi2c1, PCA_ADDR, b, 2, 10);
}

void pca_init(void) {                 /* 50 Hz */
  pca_write(0x00, 0x10);              /* sleep */
  pca_write(0xFE, 121);               /* prescale = 25MHz/(4096*50) - 1 */
  pca_write(0x00, 0x20);              /* wake + auto-increment */
  HAL_Delay(1);
}

void servo_set(uint8_t ch, int angle) {   /* 0~180° → 0.5~2.5 ms */
  if (angle < 0) angle = 0; if (angle > 180) angle = 180;
  uint16_t off = (uint16_t)((500 + angle * 2000 / 180) * 4096L / 20000);
  uint8_t b[5] = { (uint8_t)(0x06 + 4 * ch), 0, 0, off & 0xFF, off >> 8 };
  HAL_I2C_Master_Transmit(&hi2c1, PCA_ADDR, b, 5, 10);
}

static void handle_line(char *s) {
  if (s[0] == 'A' && s[1] == ':') {
    char *p = s + 2;
    for (int ch = 0; ch < SERVO_COUNT && *p; ch++) {
      servo_set(ch, strtol(p, &p, 10));
      if (*p == ',') p++;
    }
  } else if (s[0] == 'S' && s[1] == ':') {
    char *p = s + 2;
    int ch = strtol(p, &p, 10);
    if (*p == ',' && ch >= 0 && ch < 16) servo_set(ch, strtol(p + 1, NULL, 10));
  } else if (s[0] == 'J' && s[1] == ':') {
    int j = atoi(s + 2);
    if (j >= 0 && j < 24) for (int ch = 0; ch < SERVO_COUNT; ch++) servo_set(ch, JAMO_POSE[j][ch]);
  } else if (s[0] == 'R') {
    for (int ch = 0; ch < SERVO_COUNT; ch++) servo_set(ch, REST_POSE[ch]);
  }
}

static char line[96];
static uint8_t len;

void on_ble_bytes(const uint8_t *d, uint8_t n) {
  for (uint8_t i = 0; i < n; i++) {
    if (d[i] == '\n') { line[len] = 0; handle_line(line); len = 0; }
    else if (len < sizeof line - 1) line[len++] = d[i];
  }
}
```

> 주의: 블루투스 이벤트 안에서 I2C를 오래 쓰면 BLE가 끊길 수 있습니다. 처음엔 위처럼 해 보고, 문제가 생기면 `handle_line`은 메인 루프에서 처리하도록(플래그만 세우고) 옮기세요.

## 5. 부품 먼저 시험하는 순서 (로봇손 오기 전)

1. STM32 + PCA9685 + 서보 **한 개**만 연결 (PCA9685 V+에는 5V 어댑터, STM32와 **GND 공통**)
2. 사이트 → 개발 도구 → 로봇손 연결 → **서보 하나씩 시험**에서 채널·각도 보내 보기
3. 잘 되면 서보를 늘려 가며 같은 방법으로 확인
4. 손목 서보(SER0063/SER0064)는 5V에서도 돌지만 힘이 약합니다. 실제 손을 달기 전에 **7.5V 어댑터**를 준비하세요.

## 파일 구성

```
index.html        화면
css/style.css     디자인
js/core.js        한글 자모 분해, 자모별 자세 표, 보정, C 코드 내보내기
js/hand3d.js      3D 로봇손 (three.js)
js/ble.js         Web Bluetooth 연결
js/app.js         화면 동작
vendor/           three.js r147 (MIT 라이선스)
```
