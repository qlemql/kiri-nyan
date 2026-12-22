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
});
