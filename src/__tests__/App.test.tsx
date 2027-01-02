import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '@/App';
import { useKiriStore } from '@/stores/useKiriStore';

describe('일섬! 벚꽃 냥 App navigation & monetized screens', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useKiriStore.getState().resetForTests();
  });

  it('renders home, visits dojo, pass, and shop, toggles shield booster, and launches play canvas', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByText('일섬! 벚꽃 냥')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /도장/ }));
    expect(screen.getByText('도장 수련')).toBeInTheDocument();
    expect(screen.getByText('검술 수련')).toBeInTheDocument();
    await user.click(screen.getByLabelText('뒤로 가기'));

    await user.click(screen.getByRole('button', { name: /임무·패스/ }));
    expect(screen.getByText('7일 출석 도장판')).toBeInTheDocument();
    expect(screen.getByText('일일 현상금')).toBeInTheDocument();
    await user.click(screen.getByLabelText('뒤로 가기'));

    await user.click(screen.getByRole('button', { name: '상점' }));
    expect(screen.getByText('천상 등반 패스 (VIP)')).toBeInTheDocument();
    await user.click(screen.getByLabelText('뒤로 가기'));

    // 수호 부적 장착 후 출격
    await user.click(screen.getByRole('button', { name: /수호 부적/ }));
    expect(screen.getByText('수호 부적 ON')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /바로 출격/ }));
    expect(screen.getByLabelText('일섬 벚꽃 냥 게임 캔버스')).toBeInTheDocument();
    expect(screen.getByText('수호')).toBeInTheDocument();
  });

  it('opens Settings modal from Home with BGM/SFX/Haptics toggles, closes it, and opens Pause modal from Play', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Open Settings modal from Home
    await user.click(screen.getByRole('button', { name: '설정' }));
    expect(screen.getByRole('dialog', { name: '설정' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /효과음 \(SFX\)/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /배경음 \(BGM\)/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /진동 \(Haptics\)/ })).toBeInTheDocument();

    // Close Settings modal
    await user.click(screen.getByRole('button', { name: '닫기' }));
    expect(screen.queryByRole('dialog', { name: '설정' })).not.toBeInTheDocument();

    // Launch Play and open Pause modal
    await user.click(screen.getByRole('button', { name: /바로 출격/ }));
    expect(screen.getByLabelText('일섬 벚꽃 냥 게임 캔버스')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '일시정지' }));
    expect(screen.getByRole('dialog', { name: '일시정지' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '계속하기' })).toBeInTheDocument();
  });

  it('shows v1.2.0 CP badge, daily run chests, dojo mastery & 3 tabs, newcomer journey, and weekly league', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Home CP pill & Daily Run Chest bar
    expect(screen.getByLabelText(/전투력/)).toBeInTheDocument();
    expect(screen.getByRole('region', { name: '오늘의 출격 보물상자' })).toBeInTheDocument();

    // Dojo mastery banner & 3 tabs
    await user.click(screen.getByRole('button', { name: /도장/ }));
    expect(screen.getByRole('region', { name: '도감 수집 마스터리' })).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: '명검 도감' }));
    expect(screen.getByText(/고유 · 벚꽃 기운 충전/)).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: '신사 유물' }));
    expect(screen.getByText(/전설·신화 확정 천장/)).toBeInTheDocument();
    await user.click(screen.getByLabelText('뒤로 가기'));

    // Pass Newcomer 7-stage roadmap
    await user.click(screen.getByRole('button', { name: /임무·패스/ }));
    expect(screen.getByRole('region', { name: '신입 검객 7단계 출정 로드맵' })).toBeInTheDocument();
    await user.click(screen.getByLabelText('뒤로 가기'));

    // Weekly League Modal
    await user.click(screen.getByRole('button', { name: '랭킹' }));
    expect(screen.getByRole('dialog', { name: '주간 천상 리그' })).toBeInTheDocument();
    expect(screen.getByText(/시즌 \d{4}-W\d{2}/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '닫기' }));
  });

  it('opens and closes the dazzling Shrine Relic Gacha Reveal modal on summon', async () => {
    const user = userEvent.setup();
    useKiriStore.getState().addGold(2000);
    render(<App />);

    await user.click(screen.getByRole('button', { name: /도장/ }));
    await user.click(screen.getByRole('tab', { name: '신사 유물' }));
    await user.click(screen.getByRole('button', { name: /1회 · 800냥/ }));

    expect(screen.getByRole('dialog', { name: '신사 소환 결과' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '확인' }));
    expect(screen.queryByRole('dialog', { name: '신사 소환 결과' })).not.toBeInTheDocument();
  });

  it('switches all 3 PassScreen tabs cleanly and dismisses Settings/Ranking modals via Escape key', async () => {
    const user = userEvent.setup();
    render(<App />);

    // PassScreen 3-tab switching
    await user.click(screen.getByRole('button', { name: /임무·패스/ }));
    expect(screen.getByText('7일 출석 도장판')).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: '등반 패스' }));
    expect(screen.getByText(/천상 등반 패스/)).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: '업적·칭호' }));
    expect(screen.getByText(/업적 & 검객 칭호/)).toBeInTheDocument();
    await user.click(screen.getByLabelText('뒤로 가기'));

    // Escape closes Settings modal
    await user.click(screen.getByRole('button', { name: '설정' }));
    expect(screen.getByRole('dialog', { name: '설정' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: '설정' })).not.toBeInTheDocument();

    // Escape closes Ranking modal
    await user.click(screen.getByRole('button', { name: '랭킹' }));
    expect(screen.getByRole('dialog', { name: '주간 천상 리그' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: '주간 천상 리그' })).not.toBeInTheDocument();
  });

  it('switches directly across Dojo, Shop, Pass, and Home using the persistent SubScreenNav', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /도장/ }));
    expect(screen.getByRole('region', { name: '현재 출격 장비' })).toBeInTheDocument();

    const quickNav = screen.getByRole('navigation', { name: '빠른 이동 메뉴' });
    await user.click(quickNav.querySelector('button:nth-child(4)')!);
    expect(screen.getByRole('heading', { name: '상점' })).toBeInTheDocument();

    const quickNav2 = screen.getByRole('navigation', { name: '빠른 이동 메뉴' });
    await user.click(quickNav2.querySelector('button:nth-child(3)')!);
    expect(screen.getByRole('heading', { name: '임무 · 패스' })).toBeInTheDocument();

    const quickNav3 = screen.getByRole('navigation', { name: '빠른 이동 메뉴' });
    await user.click(quickNav3.querySelector('button:nth-child(1)')!);
    expect(screen.getByText('일섬! 벚꽃 냥')).toBeInTheDocument();
  });

  it('sorts claimable achievements to the top of PassScreen 업적·칭호 and reflects updated gold', async () => {
    const user = userEvent.setup();
    useKiriStore.setState((state) => ({
      save: {
        ...state.save,
        gold: 1234,
        totalRuns: 3, // unlocks "첫 출격 완료" (target: 1) or run achievement
        totalSliced: 500, // unlocks slicing achievement
      },
    }));

    render(<App />);
    expect(screen.getByText('1,234냥')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /임무·패스/ }));
    await user.click(screen.getByRole('tab', { name: '업적·칭호' }));

    const list = screen.getByRole('region', { name: '업적 및 검객 칭호 목록' });
    const firstCard = list.querySelector('.achievement-card');
    expect(firstCard?.classList.contains('ready')).toBe(true);
  });

  it('navigates from Home CP pill to Dojo showing next-level gain previews, and closes Pause modal via Escape', async () => {
    const user = userEvent.setup();
    useKiriStore.setState((state) => ({
      save: {
        ...state.save,
        tutorialSeen: true,
      },
    }));
    render(<App />);

    await user.click(screen.getByLabelText(/전투력/));
    expect(screen.getByText('검술 수련')).toBeInTheDocument();
    expect(screen.getByText('+4px')).toBeInTheDocument();
    expect(screen.getByText('+0.3s')).toBeInTheDocument();
    expect(screen.getByText('+15%')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '바로 출격' }));
    await user.click(screen.getByRole('button', { name: '일시정지' }));
    expect(screen.getByRole('dialog', { name: '일시정지' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: '일시정지' })).not.toBeInTheDocument();
  });

  it('sorts owned/equipped relics first in Dojo and renders Climb Pass summary progress card', async () => {
    const user = userEvent.setup();
    useKiriStore.setState((state) => ({
      save: {
        ...state.save,
        relics: {
          celestial_seal: { level: 1, shards: 1 },
        },
        equippedRelics: ['celestial_seal'],
      },
    }));
    render(<App />);

    await user.click(screen.getByRole('button', { name: /도장/ }));
    await user.click(screen.getByRole('tab', { name: '신사 유물' }));
    const firstRelic = document.querySelector('.relic-card');
    expect(firstRelic?.textContent).toContain('천상 옥새');

    const quickNav = screen.getByRole('navigation', { name: '빠른 이동 메뉴' });
    await user.click(quickNav.querySelector('button:nth-child(3)')!);
    await user.click(screen.getByRole('tab', { name: '등반 패스' }));
    expect(screen.getByRole('region', { name: '등반 패스 전체 진행도' })).toBeInTheDocument();
    expect(screen.getByText('무료 트랙')).toBeInTheDocument();
  });

  it('does not trigger an infinite loadStorePrices loop when ShopScreen opens with unavailable prices', async () => {
    const user = userEvent.setup();
    let fetchCount = 0;
    useKiriStore.setState({
      iapPrices: {},
      iapPricesLoaded: true,
      iapPricesLoading: false,
      loadStorePrices: async () => {
        fetchCount += 1;
        useKiriStore.setState({ iapPricesLoading: true });
        await Promise.resolve();
        useKiriStore.setState({ iapPricesLoaded: true, iapPricesLoading: false });
      },
    });

    render(<App />);
    fetchCount = 0;
    await user.click(screen.getByRole('button', { name: '상점' }));
    await new Promise((r) => setTimeout(r, 40));
    expect(fetchCount).toBe(1);
  });
});
