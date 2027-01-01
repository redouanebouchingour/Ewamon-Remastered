/**
 * Entry (SPEC §20.1.1): one createBrowserRouter, mounted with <RouterProvider> under createRoot(#root).
 * Order: design-system CSS → settings mirrored onto :root (reduced motion, colourblind, UI scale) before the first
 * paint → router → session keeper (access-token refresh + cross-tab logout).
 * The sound unlock listens from the start: the first gesture anywhere (the sign-up click) opens the AudioContext the
 * 3D engine's AudioDirector takes over later.
 * TooltipHost sits beside the router: one document-level layer that restyles every `title` attribute.
 */
import './ui/fonts.css';
import './ui/tokens.css';
import './ui/global.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { DisclaimerGate } from './app/Disclaimer';
import { createAppRouter } from './app/router';
import { ViewportGate } from './app/UnsupportedViewport';
import { installAudioUnlock } from './audio/unlock';
import { startArrival } from './net/arrival';
import { reportFault, startCrashReports } from './net/crashReports';
import { startSessionKeeper } from './net/sessionKeeper';
import { startPads } from './pad/driver';
import { PadLegend } from './pad/PadLegend';
import { startApplySettings } from './state/applySettings';
import { startTouchDevice } from './touch/device';
import { TooltipHost } from './ui/TooltipHost';

startCrashReports();
startArrival();
startTouchDevice();
startApplySettings();
installAudioUnlock();
startPads();
const router = createAppRouter();
startSessionKeeper({
  onLoggedOut: () => {
    if (window.location.pathname.startsWith('/play') || window.location.pathname.startsWith('/admin')) void router.navigate('/login', { replace: true });
  },
});

createRoot(document.getElementById('root')!, {
  onUncaughtError: (e) => {
    console.error(e);
    reportFault('render', e);
  },
}).render(
  <StrictMode>
    <DisclaimerGate router={router}>
      <ViewportGate router={router}>
        <RouterProvider router={router} />
      </ViewportGate>
    </DisclaimerGate>
    <TooltipHost />
    <PadLegend />
  </StrictMode>,
);
