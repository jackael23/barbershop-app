import { animate, createTimeline, stagger } from 'animejs';

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Sunod-sunod na lumalapag ang mga oras kapag nagpalit ng araw. */
export function dealSlots(root: HTMLElement) {
  if (calm()) return;
  animate(root.querySelectorAll('.slot'), { scale: [0.82, 1], translateY: [10, 0], duration: 380, delay: stagger(14), ease: 'outBack(1.6)' });
}
export function press(el: Element) {
  if (!calm()) animate(el, { scale: [0.9, 1], duration: 420, ease: 'outElastic(1, .55)' });
}
/** Parang resibong lumalabas sa printer ang ticket. */
export function printTicket(root: HTMLElement) {
  if (calm()) return;
  createTimeline({ defaults: { ease: 'outExpo' } })
    .add(root.querySelector('.tick')!, { scale: [0, 1], rotate: [-50, 0], duration: 750, ease: 'outElastic(1, .6)' })
    .add(root.querySelector('.tick path')!, { strokeDashoffset: [30, 0], duration: 420 }, 180)
    .add(root.querySelector('.ticket')!, { clipPath: ['inset(0 0 100% 0 round 22px)', 'inset(0 0 0% 0 round 22px)'], translateY: [-26, 0], duration: 1000 }, 240)
    .add(root.querySelectorAll('.code b span'), { translateY: [18, 0], opacity: [0, 1], delay: stagger(38), duration: 420 }, 820);
}
