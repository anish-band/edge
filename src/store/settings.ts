import { create } from 'zustand';
import { load, save } from '../lib/storage';

interface Settings {
  colorblind: boolean;
  sound: boolean;
  seenIntro: boolean;
  set(patch: Partial<Omit<Settings, 'set'>>): void;
}

const initial = load('settings', { colorblind: false, sound: false, seenIntro: false });

function apply(colorblind: boolean) {
  if (typeof document !== 'undefined') document.documentElement.dataset.cb = colorblind ? '1' : '0';
}
apply(initial.colorblind);

export const useSettings = create<Settings>((setState, get) => ({
  ...initial,
  set(patch) {
    setState(patch);
    const { colorblind, sound, seenIntro } = { ...get(), ...patch };
    apply(colorblind);
    save('settings', { colorblind, sound, seenIntro });
  },
}));
