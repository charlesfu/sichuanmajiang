import { GameEffectPayload } from '@scmj/shared';
import { isSoundMuted } from './identity';

class SichuanSoundEngine {
  private ctx: AudioContext | null = null;

  private ensureContext(): AudioContext | null {
    if (isSoundMuted()) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /** 选牌清脆象牙骨牌声 */
  public playSelect(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1150, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.045);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  /** 打牌落桌沉稳脆响 */
  public playDiscard(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 低频桌面共振
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(85, now + 0.09);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);

    // 高频牌体脆击
    const click = ctx.createOscillator();
    const clickGain = ctx.createGain();
    click.type = 'square';
    click.frequency.setValueAtTime(1600, now);
    click.frequency.exponentialRampToValueAtTime(480, now + 0.03);
    clickGain.gain.setValueAtTime(0.08, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    click.connect(clickGain);
    clickGain.connect(ctx.destination);
    click.start(now);
    click.stop(now + 0.04);
  }

  /** 碰/杠双连撞击音 */
  public playMeldClack(): void {
    this.playDiscard();
    setTimeout(() => this.playSelect(), 65);
  }

  /** 胡牌/自摸国风五声音阶喜庆音效 */
  public playWinFanfare(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = [523.25, 587.33, 659.25, 783.99, 1046.5]; // C5 D5 E5 G5 C6
    notes.forEach((freq, i) => {
      const now = ctx.currentTime + i * 0.07;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);
    });
  }

  /** 川味语音播报 */
  public speakSichuan(text: string): void {
    if (isSoundMuted()) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'zh-CN';
      utter.rate = 1.15;
      utter.pitch = 1.08;
      utter.volume = 0.9;
      window.speechSynthesis.speak(utter);
    } catch {
      // 忽略部分移动浏览器自动播放限制
    }
  }

  public playGameEffect(effect: GameEffectPayload): void {
    switch (effect.type) {
      case 'peng':
        this.playMeldClack();
        this.speakSichuan('碰起！');
        break;
      case 'guafeng':
        this.playMeldClack();
        this.speakSichuan('刮风咯！');
        break;
      case 'xiayu':
        this.playMeldClack();
        this.speakSichuan('下雨收钱！');
        break;
      case 'zimo':
        this.playWinFanfare();
        this.speakSichuan(effect.label === '杠上开花' ? '杠上开花，巴适！' : '自摸，承让咯！');
        break;
      case 'hu':
        this.playWinFanfare();
        this.speakSichuan(effect.label === '抢杠胡' ? '抢杠胡！' : '胡了！');
        break;
      case 'yipaoduoxiang':
        this.playWinFanfare();
        this.speakSichuan(effect.label || '一炮多响！');
        break;
      case 'swap_done':
        this.playMeldClack();
        break;
      case 'liuju':
        this.speakSichuan('流局查叫！');
        break;
    }
  }
}

export const soundEngine = new SichuanSoundEngine();
