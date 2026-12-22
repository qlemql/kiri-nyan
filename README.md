# 일섬! 벚꽃 냥 (Kiri Nyan)

원터치 슬로우모션 공중 연쇄 검격 액션 모바일 게임 (React + TypeScript + HTML5 Canvas + Web Audio API + Capacitor).

## 주요 특징
- **원터치 불릿타임 일섬**: 화면을 꾹 눌러 슬로우모션 조준 → 손을 떼면 직선 돌진 일섬.
- **공중 연쇄 콤보**: 표적 처치 시 공중 대시(3회) 즉시 리셋 + 2~4연 일섬 콤보.
- **다양한 적 & 기믹**: 등불 요괴, 화약 달마(광역 연쇄 폭발), 황금 복고양이, 벚꽃 무적 질주, 청옥 궁수 요괴(화살 패링), 방패 병사(방향 약점 공략), 150m 주기 오니 보스.
- **리텐션 & 양대 스토어 수익화**: 도장 수련(영구 강화), 명도 4종, 출격 전 축복(`수호 부적`, `천상 출발`), 7일 출석 도장판, 일일 현상금, 천상 등반 패스(무료/VIP), 보상형/전면 광고 어댑터 및 IAP/구매 복원 구조.

## 실행 및 테스트
```bash
npm install
npm run dev        # 로컬 개발 서버
npm run type-check # TypeScript 검사
npm run test:run   # Vitest 테스트 (14 tests)
npm run build      # 프로덕션 빌드
```

양대 스토어(App Store / Google Play) 패키징 및 AdMob·RevenueCat 연동 방법은 [STORE_LAUNCH_GUIDE.md](./STORE_LAUNCH_GUIDE.md)를 참고하세요.
