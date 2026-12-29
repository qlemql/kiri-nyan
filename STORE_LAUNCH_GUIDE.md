# 일섬! 벚꽃 냥 (Kiri Nyan) — 양대 스토어 수익화 & 런칭 플레이북

본 문서는 **일섬! 벚꽃 냥 (Kiri Nyan)**(`com.kirinyan.slash`)의 Google Play 및 Apple App Store 정식 출시를 위한 **무광고 선출시(IAP-First) 전략**, 하이브리드 수익화 전환 로드맵, Capacitor + RevenueCat + AdMob 연동 가이드를 정리한 실전 런칭 플레이북입니다.

---

## 0. AdMob 없이 먼저 출시하는 전략 (Ad-Free IAP-First Launch)

AdMob 계정 승인이나 광고 단위 세팅이 아직 완료되지 않았을 때는 **테스트 광고 ID나 가짜 "광고 시청" 버튼을 넣은 채 제출하면 App Store / Google Play 심사에서 즉시 거절**됩니다.

이를 해결하기 위해 본 프로젝트는 `src/services/monetization/adAdapter.ts`의 **`isAdMobEnabled()` 플래그(기본값 `false`)**를 중심으로 **무광고 · IAP 우선 선출시 아키텍처**를 구현했습니다.

- **심사 리스크 제로**: `VITE_ADMOB_ENABLED`가 `true`가 아닐 때는 AdMob 초기화·ATT 추적 팝업·전면 광고·가짜 보상형 광고 버튼이 **전혀 노출되지 않습니다**.
- **광고 지면을 IAP 전환 & 리텐션 지면으로 치환**:
  1. **부활(Revive)**: `오늘의 무료 부활(1일 1회 · VIP 2회)` → `부활권(Revive Ticket)` → `300냥 즉시 부활` → 냥 부족 시 `금화+부활권 팩(₩2,200)` 1탭 전환
  2. **기존 `광고 제거(₩5,500)` → `황금 2배 영구 축복(₩5,500)`**: 모든 출격·방치 냥을 영구 2배로 지급하며, 추후 AdMob 도입 시 조기 구매자에게 평생 광고 제거까지 자동 포함
  3. **명검 체험**: 광고 대신 `오늘의 무료 1판 체험(1일 1회)` 제공 → `황금 천룡도` 체감 후 스타터 팩(₩3,300) 전환 유도
  4. **천상 등반 패스 (VIP ₩6,600)**: 8단계(40m~1,500m) 총 **24,000냥** 보상 + 매일 무료 부활 +1회 + 영구 냥 +20%
  5. **상점 무료 지원금**: 1일 무료 도장 지원금으로 상점 재방문 습관 형성
- **추후 AdMob 승인 후 1분 만에 활성화**: `.env`에 `VITE_ADMOB_ENABLED=true`, `VITE_ADMOB_TEST_MODE=false` 및 실제 광고 단위 ID만 추가하고 재빌드하면 하이브리드 수익화로 즉시 전환됩니다.

---

## 1. 하이브리드 수익화 퍼널 (Hybrid Monetization Funnel)

**일섬! 벚꽃 냥**은 원터치 슬로우모션 공중 연쇄 참격의 짧은 런(45~90초) 호흡을 활용해, **비강제 보상형 광고(Rewarded Ads)**로 70% 이상의 비과금 유저를 수익화하고 **고효율 영구 상품 + 시즌형 등반 패스(IAP)**로 핵심 과금 유저의 LTV를 극대화합니다.

### 1.1 인게임 광고 퍼널 (AdMob)

| 지면 (Placement) | 광고 포맷 | 노출 시점 & 조건 | 기대 효과 |
| :--- | :--- | :--- | :--- |
| **출격 전 부스터 — 수호 부적** (`shield`) | Rewarded (또는 100냥) | 출격 준비 화면에서 선택 시 (가시 충돌 1회 방어 + 무적 반격) | 초중반 고기록 도전 시 광고 시청률 상승 |
| **출격 전 부스터 — 천상 출발** (`headStart`) | Rewarded (또는 150냥) | 출격 준비 화면에서 선택 시 (출격 즉시 벚꽃 무적 질주 상승) | 빠른 초반 스킵 니즈 충족, DAU당 시청 수 견인 |
| **공중 부활 (Revive)** | Rewarded | 추락/가시 피격으로 런 종료 직전, 런당 1회 제공 | 최고 고도(Best Height) 갱신 직전 전환율 최고 (60%+) |
| **획득 금화 2배 (2x Gold)** | Rewarded | 결과 화면에서 이번 런 획득 금화가 기준치 이상일 때 강조 노출 | 도장 수련(`slashWidth`, `focusTime`, `goldBonus`) 성장 가속 |
| **런 종료 전면 광고** | Interstitial | **첫 2판 온보딩 완전 보호** → 이후 **3판마다 1회** (`adsRemoved` 시 영구 미노출) | 초기 이탈 방지 + `광고 완전 제거(₩5,500)` 전환 트리거 |

> 전면 광고 보호 로직은 `src/services/monetization/adAdapter.ts`의 `shouldTriggerInterstitial(adsRemoved, totalRuns, runsSinceInterstitial)`에 구현되어 있습니다.

### 1.2 인앱 결제 라인업 (IAP)

| 상품 ID (`StoreOfferId`) | 상품명 | 가격 | 유형 | 구성 및 설계 의도 |
| :--- | :--- | :---: | :---: | :--- |
| `starter_ronin` | **초보 검객 스타터 팩** | **₩3,300** | 비소비성 (1회) | **황금 천룡도** 즉시 해금(사거리 +25%, 금화 +40%) + 금화 1,500냥 (80% 할인). D1~D2 첫 결제 장벽 돌파용 핵심 미끼 상품 |
| `remove_ads` | **광고 완전 제거** | **₩5,500** | 비소비성 (영구) | 전면 광고 영구 제거 + 금화 400냥. 3~6판 플레이 후 전면 광고를 1~2회 경험한 유저의 핵심 전환 상품 |
| `climb_pass_vip` | **천상 등반 패스 (VIP)** | **₩6,600** | 비소비성 (패스) | 40m / 100m / 180m / 300m / 500m 5단계 프리미엄 보상(총 **5,250냥**) 해금 + 금화 획득량 +20% + 즉시 500냥. 최고 가성비 주력 매출원 |
| `gold_small` | **금화 복주머니** | **₩2,200** | 소비성 | 금화 1,000냥 즉시 지급. 도장 수련/명도 해금 시 소액 부족분 보충 |
| `gold_big` | **황금 보물 상자** | **₩9,900** | 소비성 | 금화 6,200냥 (5,000 + 1,200 보너스). 고래(Whale) 유저의 빠른 풀강화 수요 대응 |

### 1.3 단계별 유저 전환 여정

1. **D0 (1~2판 — 온보딩 보호 구간)**: 전면 광고 0회. 벚꽃 일섬도의 타격감과 공중 슬로우모션 쾌감 학습, 첫 40m 돌파로 `천상 등반 패스` 1티어 무료 보상(120냥) 수령.
2. **D0~D1 (3~8판 — 첫 과금 훅)**: 3판째 첫 전면 광고 노출 후 `광고 완전 제거(₩5,500)` 인지 + 첫 보스/100m 벽 도달 시 `초보 검객 스타터 팩(₩3,300)`으로 황금 천룡도 해금 유도.
3. **D2~D7 (중기 성장 & 리텐션)**: 일일 출석(7일차 1,200냥) + 일일 현상금 + 출격 전 부스터(수호 부적/천상 출발)로 보상형 광고 반복 소비, 180m~500m 구간에서 누적된 VIP 보상을 한 번에 수령하는 심리로 `천상 등반 패스 VIP(₩6,600)` 전환 극대화.

---

## 2. 목표 KPI (Target KPIs)

하이브리드 캐주얼 액션 장르 상위 25% 벤치마크 기준 런칭 목표 지표입니다.

| 지표 (Metric) | 소프트 런칭 최소 기준 | 정식 런칭 목표 (Target) | 관리 포인트 |
| :--- | :---: | :---: | :--- |
| **D1 리텐션** | 35%+ | **40%+** | 첫 2판 온보딩 완주율, 60fps 터치 반응성, 첫 수련 경험 |
| **D7 리텐션** | 10%+ | **14%+** | 7일 출석 보상, 4종 명도 수집, 500m 등반 패스 목표 |
| **보상형 광고 시청 / DAU** | 2.5+ | **3.5+** | 부활(1.2) + 2배 금화(1.3) + 출격 전 부스터(1.0+) |
| **IAP 결제 전환율 (Conversion)** | 2.5%+ | **4.0%+** | 스타터 팩(₩3,300) + 등반 패스 VIP(₩6,600) + 광고 제거(₩5,500) |
| **일평균 세션 수 / 길이** | 2.5회 / 6분 | **3.5회 / 9분+** | 45~90초 빠른 재도전 루프 + 일일 현상금 미션 |
| **ARPDAU (KR / Tier-1)** | ₩110+ | **₩180~₩260+** | 광고 eCPM 최적화(미디에이션) + IAP 매출 비중 45% 달성 |

---

## 3. Capacitor iOS/Android 빌드 + AdMob + RevenueCat 연동 절차

### 3.1 네이티브 플랫폼 추가 및 플러그인 설치

```bash
# 1. iOS / Android 플랫폼 패키지 설치
npm install @capacitor/ios @capacitor/android

# 2. AdMob 및 RevenueCat 공식 Capacitor 플러그인 설치
npm install @capacitor-community/admob @revenuecat/purchases-capacitor

# 3. 웹 번들 빌드 및 네이티브 프로젝트 초기화
npm run build
npx cap add ios
npx cap add android
npx cap sync
```

### 3.2 AdMob 설정 (`adAdapter.ts` 연동)

1. **AdMob 콘솔 앱 등록**: iOS / Android 앱을 각각 등록하고 Rewarded, Interstitial, Banner 광고 단위 3종씩 발급합니다.
2. **테스트 ID → 프로덕션 ID 교체**:
   - `src/services/monetization/adAdapter.ts`의 `ADMOB_IDS.ios` 및 `ADMOB_IDS.android` 값을 실제 발급받은 ID로 교체합니다.
3. **네이티브 설정 파일 반영**:
   - **Android** (`android/app/src/main/AndroidManifest.xml`):
     ```xml
     <meta-data
       android:name="com.google.android.gms.ads.APPLICATION_ID"
       android:value="ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY" />
     ```
   - **iOS** (`ios/App/App/Info.plist`):
     - `GADApplicationIdentifier` 키에 iOS AdMob 앱 ID 입력
     - `NSUserTrackingUsageDescription` 추가 (ATT 팝업 문구: `"맞춤형 보상형 광고 제공을 위해 기기 식별자 사용 권한을 요청합니다."`)
     - Google 권장 `SKAdNetworkItems` 배열 추가
4. **앱 시작 시 초기화**:
   - `AdMob.initialize({ initializeForTesting: false })` 호출 전 EU/UK 지역 유저 대상 **UMP(User Messaging Platform) 동의 폼** 및 iOS **ATT 권한**을 먼저 처리합니다.

### 3.3 RevenueCat + 스토어 상품 설정 (`iapAdapter.ts` 연동)

1. **App Store Connect & Google Play Console 상품 생성**:
   `src/services/monetization/iapAdapter.ts`의 `STORE_PRODUCT_IDS`와 동일하게 등록합니다.

   | Offer ID | App Store Product ID | Google Play Product ID | 상품 유형 |
   | :--- | :--- | :--- | :--- |
   | `starter_ronin` | `com.kirinyan.slash.starter_ronin` | `starter_ronin` | Non-Consumable |
   | `climb_pass_vip` | `com.kirinyan.slash.climb_pass_vip` | `climb_pass_vip` | Non-Consumable |
   | `remove_ads` | `com.kirinyan.slash.remove_ads` | `remove_ads` | Non-Consumable |
   | `gold_small` | `com.kirinyan.slash.gold_small` | `gold_small` | Consumable |
   | `gold_big` | `com.kirinyan.slash.gold_big` | `gold_big` | Consumable |

2. **RevenueCat Entitlement 매핑**:
   - `remove_ads` → Entitlement `no_ads`
   - `climb_pass_vip` → Entitlement `climb_pass_vip`
   - `starter_ronin` → Entitlement `starter_ronin`
3. **`iapAdapter.ts` 네이티브 브리지 교체**:
   - 앱 부팅 시 `Purchases.configure({ apiKey: isIOS ? RC_IOS_KEY : RC_ANDROID_KEY })` 실행
   - `executePurchase(id)` 내부에서 `Purchases.purchasePackage` 호출 후 반환된 영수증을 `PurchaseReceipt`로 매핑
   - `restorePurchases(saveFlags)` 내부에서 `Purchases.restorePurchases()` 호출 후 `customerInfo.entitlements.active`와 로컬 상태를 동기화
4. **App Store 심사 필수 체크리스트 (Guideline 3.1.1)**:
   - 상점 화면에 **「구매 복원」** 버튼을 반드시 배치하고 `restorePurchases`와 연결
   - 비소비성 상품(`starter_ronin`, `climb_pass_vip`, `remove_ads`)은 이미 보유 시 중복 구매 불가 UI 표시
   - 샌드박스 테스트 계정으로 구매 → 앱 삭제 → 재설치 → 구매 복원 시나리오 사전 검증

### 3.4 스토어 배포 빌드 명령어

```bash
# 웹 최신 빌드 + 네이티브 동기화
npm run cap:sync

# iOS Xcode 열기 (Archive → App Store Connect 업로드)
npx cap open ios

# Android Studio 열기 (Build Signed App Bundle .aab → Google Play 업로드)
npx cap open android
```

---

## 4. 한국 / 글로벌 ASO 전략 (App Store Optimization)

### 4.1 한국 스토어 (KR)

- **앱 이름 (Title, 30자 이내)**:
  - App Store: `일섬! 벚꽃 냥 - 원터치 검격 액션`
  - Google Play: `일섬! 벚꽃 냥: 수묵화 고양이 원터치 검격 액션`
- **부제 (Subtitle, iOS 30자 이내)**:
  - `슬로우모션 공중 연쇄 참격 & 천상 등반`
- **짧은 설명 (Google Play, 80자 이내)**:
  - `한 손으로 베고 날아오르는 벚꽃 고양이 검객! 짜릿한 슬로우모션 일섬 연쇄 액션`
- **핵심 키워드 (iOS 100바이트 키워드 필드)**:
  - `고양이,검객,일섬,액션,아케이드,원터치,슬로우모션,수묵화,벚꽃,오프라인,캐주얼,등반,닌자,참격,인디게임`

### 4.2 글로벌 스토어 (EN / Global)

- **App Name (Title, max 30 chars)**:
  - `Kiri Nyan: Sakura Slash`
- **Subtitle (iOS, max 30 chars)**:
  - `One-Touch Slow-Mo Katana Dash`
- **Short Description (Google Play, max 80 chars)**:
  - `Slice lanterns & bosses in mid-air slow-mo! Stylish sumi-e cat samurai arcade.`
- **Keywords (iOS 100-char field)**:
  - `cat,samurai,slash,katana,arcade,one touch,slow motion,ink,sakura,dash,ninja,offline,casual,climb`

### 4.3 스크린샷 & 프리뷰 영상 구성 (5장 기준)

1. **컷 1 (핵심 훅)**: 공중 슬로우모션 조준선 + 벚꽃 검기 폭발 순간 — *"한 번의 스와이프, 짜릿한 일섬 연쇄!"*
2. **컷 2 (보스 & 콤보)**: 보스 표적 연속 참격 + 벚꽃 러시 피버 — *"피버 타임! 벚꽃 무적 질주로 천상 돌파"*
3. **컷 3 (수집 & 성장)**: 4종 명도(벚꽃 일섬도 ~ 황금 천룡도) + 도장 수련 — *"전설의 명도 해금 & 끝없는 도장 수련"*
4. **컷 4 (보상 & 패스)**: 천상 등반 패스 & 일일 현상금 — *"오를수록 쏟아지는 금화와 등반 보상"*
5. **컷 5 (감성 & 접근성)**: 수묵화 화선지 아트 + 원핸드 플레이 — *"언제 어디서나 한 손으로 즐기는 수묵 검객 액션"*
