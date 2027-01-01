# 일섬! 벚꽃 냥 (Kiri Nyan) v1.0.0 양대 스토어 출시 체크리스트

> **Bundle ID / Application ID**: `com.kirinyan.slash`  
> **버전**: `1.0.0`  
> **법적/지원 페이지 (GitHub Pages)**:
> - 개인정보처리방침: https://qlemql.github.io/kiri-nyan/privacy.html
> - 이용약관: https://qlemql.github.io/kiri-nyan/terms.html
> - 고객지원: https://qlemql.github.io/kiri-nyan/support.html
> - `app-ads.txt`: https://qlemql.github.io/kiri-nyan/app-ads.txt

---

## 1. 코드·아트·수익화 완료 현황 (v1.0.0 Ready)

- **초반 난이도 & 엔드게임 밸런스**
  - 첫판(Lv.0) 0~120m 구간 안개 속도·낙하 중력·조준 슬로우·초반 기믹 등장 완화 (`42b7d82`)
  - 500m~1,500m+ 고고도 하드코어 스케일링 및 시뮬레이션 검증 유지
- **나노바나나 네오-수묵 셀 아트 & 가시성 개선**
  - 표적·요괴·가시 10종 투명 PNG 스프라이트 + 실시간 조준선 `위험 ✕` / `방패 막힘` 경고 (`30d9830`)
  - 냥이 스킨 6종 투명 PNG 스프라이트 + 발도·참격 애니메이션 통합 (`fcca74c`)
  - Android/iOS 신규 앱 아이콘(`1024×1024`) 및 사각형 테두리 없는 투명 스플래시 적용 (`0a79e2a`)
- **AdMob 프로덕션 연동 & 스토어 컴플라이언스** (`d790f16`, `1903e49`)
  - Android App ID: `ca-app-pub-2849444125420269~8230074572`
    - 보상형: `ca-app-pub-2849444125420269/4460763685`
    - 전면: `ca-app-pub-2849444125420269/6960390784`
    - 배너: `ca-app-pub-2849444125420269/4972521690`
  - iOS App ID: `ca-app-pub-2849444125420269~8200009787`
    - 보상형: `ca-app-pub-2849444125420269/1281522849`
    - 전면: `ca-app-pub-2849444125420269/3734151169`
    - 배너: `ca-app-pub-2849444125420269/4260764779`
  - Google UMP 동의 폼, iOS ATT & `SKAdNetworkItems` 47종, `PrivacyInfo.xcprivacy`, Android ProGuard 규칙, 중복 탭 락 & 오프라인 처리 완료
- **인앱 결제(IAP) 안전성 & 환불 동기화** (`92de015`)
  - StoreKit / Play Billing 실시간 현지화 가격(`priceString`) 조회 + 미로딩 시 `₩` 하드코딩 노출 차단
  - 네이티브 키 누락/초기화 실패 시 Fail-Closed 차단(무료 지급 원천 방지)
  - 중복 결제 락(`iapBusy`), 취소/보류/기보유/오프라인 오류 세분화
  - 앱 실행·복귀 및 구매 복원 시 RevenueCat `entitlements.active` 기준 환불(Revocation) 자동 회수
- **GA4 / Firebase 운영 지표 트래킹** (`ca18386`, `0986cec`)
  - 핵심 KPI (`app_open`, `screen_view`, `level_start`, `level_end`)
  - 밸런스/이탈 퍼널 (`tutorial_complete`, `first_run_complete`, `death_reason`, `height_bucket`, `revive_used`, `upgrade_training`, `daily_checkin_claim`, `pass_tier_claim`)
  - 수익화 (`ad_requested`, `ad_impression`, `ad_failed`, `view_item`, `purchase`, `iap_failed`, `iap_restore`, `iap_refund_revoked`)
  - 안정성 (`exception` — React ErrorBoundary 크래시 + 전역 `error` / `unhandledrejection`, `platform`, `app_version`)
- **자동화 검증**: `npm run type-check` 통과 · `npm run test:run` **7개 스위트 / 52개 테스트 전원 통과** · `npm run build` 통과

---

## 2. 배포 전 필수 외부 설정

### A. `.env.production` 작성 (`.env.example` 복사 — 절대 Git 커밋 금지)
```env
VITE_GA4_MEASUREMENT_ID=G-XXXXXXXXXX
VITE_REVENUECAT_ANDROID_KEY=goog_...
VITE_REVENUECAT_IOS_KEY=appl_...
VITE_ADMOB_TEST_MODE=false
```

### B. Google Play Console & App Store Connect 인앱 상품 6종 등록
| 상품 | 유형 | Android Product ID | iOS Product ID | RevenueCat Entitlement |
|---|---|---|---|---|
| 초보 검객 스타터 팩 | 비소비성 | `starter_ronin` | `com.kirinyan.slash.starter_ronin` | `starter_ronin` |
| 천상 등반 패스 (VIP) | 비소비성 | `climb_pass_vip` | `com.kirinyan.slash.climb_pass_vip` | `climb_pass_vip` |
| 황금 2배 + 광고 제거 | 비소비성 | `remove_ads` | `com.kirinyan.slash.remove_ads` | `remove_ads` |
| 천상 대검객 마스터 팩 | 비소비성 | `master_bundle` | `com.kirinyan.slash.master_bundle` | `master_bundle` |
| 냥 주머니 (소) | 소비성 | `gold_small` | `com.kirinyan.slash.gold_small` | *(없음)* |
| 냥 보물함 (대) | 소비성 | `gold_big` | `com.kirinyan.slash.gold_big` | *(없음)* |

- 등록 후 **RevenueCat Dashboard**에 Android/iOS 앱과 위 Entitlement 4종을 매핑합니다.
- **AdMob 콘솔**에서 스토어 등록 완료 후 양대 앱 스토어 링크 및 `app-ads.txt` 크롤링 상태를 확인합니다.

---

## 3. Android 릴리스 빌드 & 제출 (Windows)

1. 릴리스 키스토어(`.jks`) 생성 후 `android/keystore.properties.example`을 복사해 `android/keystore.properties` 작성 (Git 무시됨)
2. 프로덕션 웹 빌드 + Android 동기화 + 서명된 `.aab` 생성:
   ```powershell
   npm run build
   npx cap sync android
   cd android
   .\gradlew.bat bundleRelease
   ```
3. 생성된 `android/app/build/outputs/bundle/release/app-release.aab`를 Google Play Console에 업로드
4. Play Console 필수 항목 입력:
   - 개인정보처리방침: `https://qlemql.github.io/kiri-nyan/privacy.html`
   - 데이터 보안(Data Safety): 광고 ID · 기기 ID · 구매 내역(AdMob / RevenueCat)
   - 광고 포함 여부: **예**

---

## 4. iOS 릴리스 빌드 & 심사 제출 (macOS + Xcode)

1. macOS에서 최신 코드 동기화:
   ```bash
   git pull origin main
   npm install
   npm run build
   npx cap sync ios
   ```
2. `ios/App/App.xcworkspace` 열기 → Signing & Capabilities에서 Team / Bundle ID (`com.kirinyan.slash`) 확인
3. TestFlight 실기기 검증 (심사 리젝 방지 체크):
   - [ ] 앱 실행 시 사각형 테두리 없는 한지 스플래시 확인
   - [ ] ATT 권한 팝업 및 UMP 동의 폼 정상 표시
   - [ ] 보상형/전면 광고 로드·시청·보상 지급 확인
   - [ ] Sandbox 계정으로 IAP 현지화 가격 표시 · 구매 · 취소 · 구매 복원 확인
4. Archive → App Store Connect 업로드 → 심사 제출 (개인정보처리방침 / 지원 URL / App Privacy 항목 일치 확인)
