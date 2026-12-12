import { useCallback, useEffect, useRef, useState } from 'react';

import { hidePanelItems, resizeShell, revealPanelItems, scramble } from './HeaderAnimations';

export const TOGGLE_LABELS = { closed: 'About', open: 'Close' };

const track = (list, tween) => tween && list.push(tween);
const killAll = list => {
  list.forEach(tween => tween.kill());
  list.length = 0;
};

/**
 * Open/close state of the About panel in the bottom menu.
 *
 * The panel's `hidden` attribute is switched here rather than through React,
 * because closing has to wait for the items to fade out before the shell
 * shrinks. The toggle label is scrambled in place for the same reason.
 * Closes on Escape (focus returns to the toggle) and on a press outside the menu.
 */
export function useAboutMenu({ navRef, shellRef, panelRef, toggleRef, toggleLabelRef, chars }) {
  const [open, setOpen] = useState(false);
  const openRef = useRef(false);
  const tweensRef = useRef([]);

  const setMenuOpen = useCallback(
    next => {
      const shell = shellRef.current;
      const panel = panelRef.current;
      if (next === openRef.current || !shell || !panel) return;

      openRef.current = next;
      setOpen(next);
      const tweens = tweensRef.current;
      killAll(tweens);
      scramble(toggleLabelRef.current, next ? TOGGLE_LABELS.open : TOGGLE_LABELS.closed, { chars });

      const items = panel.querySelectorAll('[data-menu-item]');
      if (next) {
        track(tweens, resizeShell(shell, () => (panel.hidden = false)));
        track(tweens, revealPanelItems(items));
      } else {
        const shrink = () => track(tweens, resizeShell(shell, () => (panel.hidden = true)));
        track(tweens, hidePanelItems(items, shrink));
      }
    },
    [chars, panelRef, shellRef, toggleLabelRef],
  );

  const toggle = useCallback(() => setMenuOpen(!openRef.current), [setMenuOpen]);
  const close = useCallback(() => setMenuOpen(false), [setMenuOpen]);

  /** The label the toggle shows right now, for the hover scramble. */
  const toggleLabel = useCallback(
    () => (openRef.current ? TOGGLE_LABELS.open : TOGGLE_LABELS.closed),
    [],
  );

  useEffect(() => {
    const tweens = tweensRef.current;
    const onKeyDown = event => {
      if (event.key !== 'Escape' || !openRef.current) return;
      setMenuOpen(false);
      toggleRef.current?.focus();
    };
    const onPointerDown = event => {
      if (openRef.current && !navRef.current?.contains(event.target)) setMenuOpen(false);
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
      killAll(tweens);
    };
  }, [navRef, setMenuOpen, toggleRef]);

  return { open, toggle, close, toggleLabel };
}
