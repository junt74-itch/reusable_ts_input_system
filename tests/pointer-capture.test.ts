import { expect, test } from 'bun:test';
import { PointerDevice } from '../src/devices/PointerDevice';
import type { ResolvedOptions } from '../src/core/types';

class Surface extends EventTarget {
  id: number | null = null;
  getBoundingClientRect() { return { left: 10, top: 20 }; }
  setPointerCapture(id: number) { this.id = id; }
  hasPointerCapture(id: number) { return this.id === id; }
  releasePointerCapture() { this.id = null; }
}

test('stationary tap, outside release and capture loss', () => {
  const surface = new Surface();
  const win = new EventTarget();
  const globals = { window: win, document: new EventTarget(), Element: Surface };
  const previous = Object.getOwnPropertyDescriptors(globalThis);
  const device = new PointerDevice({ pointerTarget: surface } as unknown as ResolvedOptions);
  const send = (target: EventTarget, type: string, x = 50) =>
    target.dispatchEvent(Object.assign(new Event(type), {
      pointerId: 7, button: 0, clientX: x, clientY: 80, isPrimary: true,
    }));
  try {
    Object.assign(globalThis, globals);
    device.attach();
    send(surface, 'pointerdown');
    expect(device.getPosition()).toEqual({ x: 40, y: 60 });
    expect(surface.id).toBe(7);
    device.endFrame();
    send(win, 'pointerup', 900);
    expect(device.getPosition().x).toBe(890);
    expect(device.getDigitalState('primary').held).toBe(false);
    expect(surface.id).toBeNull();
    send(surface, 'pointerdown', 25);
    expect(device.getPosition().x).toBe(15);
    send(surface, 'lostpointercapture');
    expect(device.getDigitalState('primary').held).toBe(false);
    send(surface, 'pointerdown');
    device.detach();
    expect(surface.id).toBeNull();
  } finally {
    device.detach();
    for (const key of Object.keys(globals)) {
      const descriptor = Object.getOwnPropertyDescriptor(previous, key)?.value;
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});
