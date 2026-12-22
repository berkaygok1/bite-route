import Phaser from 'phaser';
import RIDES from '../data/rides.json';

/** The courier riding a garage scooter, `w` wide; the container's origin is the ground under the scooter's middle.
 *  Near paw: the rider's own fist on the near grip. Far paw: the same fist cropped out, on the far grip behind the headlight.
 *  rides.json holds the fist's place in each courier's art (fractions) and the rider's height relative to the scooter's width. */
export function ridingCourier(scene: Phaser.Scene, id: string, vehicle: string, w: number): Phaser.GameObjects.Container {
  const c = scene.add.container(0, 0), q = (RIDES as Record<string, { fx: number; fy: number; h: number }>)[id];
  const sc = scene.add.image(0, 0, vehicle).setOrigin(0.5, 1);
  sc.setScale(w / sc.width);
  const at = (fx: number, fy: number) => ({ x: (fx - 0.5) * w, y: (fy - 1) * sc.displayHeight });
  const near = at(0.645, 0.275), far = at(0.9, 0.255);
  const fist = (p: { x: number; y: number }) => { const i = scene.add.image(p.x, p.y, `${id}_ride`).setOrigin(q.fx, q.fy); return i.setScale((q.h * w) / i.height); };
  const paw = fist(far), rider = fist(near);
  paw.setCrop((q.fx * paw.width) - paw.height * 0.1, (q.fy - 0.075) * paw.height, paw.height * 0.25, paw.height * 0.15);
  const grip = scene.add.rectangle(far.x + w * 0.035, far.y, w * 0.11, w * 0.032, 0x4a2c20).setStrokeStyle(3, 0x23130c);
  return c.add([scene.add.ellipse(0, 0, w * 0.9, 26, 0x000000, 0.3), grip, paw, sc, rider]);
}
