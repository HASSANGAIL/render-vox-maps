import {loadFont} from '@remotion/fonts';
import {useEffect, useState} from 'react';
import {staticFile, useDelayRender} from 'remotion';
import {FONT_MARKER, FONT_MONO, FONT_SANS, FONT_SERIF, FONT_TYPE} from './theme.ts';

let pending: Promise<unknown> | null = null;

const loadAll = (): Promise<unknown> => {
  if (!pending) {
    pending = Promise.all([
      loadFont({family: FONT_SANS, url: staticFile('fonts/Inter-Variable.ttf'), weight: '100 900'}),
      loadFont({family: FONT_MONO, url: staticFile('fonts/JetBrainsMono-Bold.ttf'), weight: '700'}),
      loadFont({family: FONT_SERIF, url: staticFile('fonts/LibreCaslonText-Regular.woff'), weight: '400'}),
      loadFont({family: FONT_SERIF, url: staticFile('fonts/LibreCaslonText-Italic.woff'), weight: '400', style: 'italic'}),
      loadFont({family: FONT_SERIF, url: staticFile('fonts/LibreCaslonText-Bold.woff'), weight: '700'}),
      loadFont({family: FONT_MARKER, url: staticFile('fonts/PermanentMarker.woff'), weight: '400'}),
      loadFont({family: FONT_TYPE, url: staticFile('fonts/SpecialElite.woff'), weight: '400'}),
    ]);
  }
  return pending;
};

/** true once both fonts are in; the render waits for it (text is measured, so it must). */
export const useVoxFonts = (): boolean => {
  const {delayRender, continueRender, cancelRender} = useDelayRender();
  const [handle] = useState(() => delayRender('Loading Vox template fonts'));
  const [ready, setReady] = useState(false);
  useEffect(() => {
    loadAll()
      .then(() => {
        setReady(true);
        continueRender(handle);
      })
      .catch((err) => cancelRender(err));
  }, [handle, continueRender, cancelRender]);
  return ready;
};
