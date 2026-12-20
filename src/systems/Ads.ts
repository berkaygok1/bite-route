import Phaser from 'phaser';
import { t } from './Localization';

/**
 * Rewarded ads. ADS_ENABLED is false until an ad network (e.g. AdMob via a Capacitor plugin) is integrated:
 * until then a short simulated "ad" plays and the reward is always granted, so the flow can be tested end to end.
 * To go live: set ADS_ENABLED and call the network's rewarded-ad API in `networkAd` (resolve true when rewarded).
 */
export const ADS_ENABLED = false;

async function networkAd(): Promise<boolean> {
  return false; // shortcut: no ad network yet; wire the real rewarded ad here when ads are switched on
}

/** shows a rewarded ad over `scene`; resolves true when the player earned the reward */
export function showRewardedAd(scene: Phaser.Scene): Promise<boolean> {
  if (ADS_ENABLED) return networkAd();
  return new Promise((resolve) => {
    const W = scene.scale.width, H = scene.scale.height;
    const layer = scene.add.container(0, 0).setDepth(2000);
    const dim = scene.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.85).setInteractive(); // swallows taps while the "ad" plays
    const txt = scene.add.text(W / 2, H / 2 - 40, t('ad_playing'), { fontFamily: 'Baloo 2, sans-serif', fontSize: '72px', color: '#FFFFFF' }).setOrigin(0.5);
    const count = scene.add.text(W / 2, H / 2 + 60, '3', { fontFamily: 'Baloo 2, sans-serif', fontSize: '160px', color: '#FFE680' }).setOrigin(0.5);
    layer.add([dim, txt, count]);
    let n = 3;
    scene.time.addEvent({ delay: 1000, repeat: 2, callback: () => {
      n--;
      count.setText(String(n));
      if (n > 0) return;
      txt.setText(t('ad_reward'));
      scene.time.delayedCall(500, () => { layer.destroy(); resolve(true); });
    } });
  });
}
