/**
 * Registers setDisplayMediaRequestHandler so getDisplayMedia() in renderer
 * uses our custom picker (desktopCapturer sources) instead of the system picker.
 */

import type { Session } from 'electron';
import {
  getCaptureSources,
  openCapturePicker,
} from '../../windows/capturePickerWindow';

export function registerDisplayMediaHandler(sess: Session): void {
  sess.setDisplayMediaRequestHandler(async (request, callback) => {
    try {
      const sources = await getCaptureSources();
      if (sources.length === 0) {
        callback({});
        return;
      }
      const sourceId = await openCapturePicker(sources);
      const source = sources.find((s) => s.id === sourceId);
      if (!source) {
        callback({});
        return;
      }
      const { desktopCapturer } = require('electron');
      const rawSources = await desktopCapturer.getSources({
        types: ['screen', 'window'],
        thumbnailSize: { width: 0, height: 0 },
      });
      const raw = rawSources.find((s: { id: string }) => s.id === sourceId);
      if (raw) {
        callback({ video: raw, audio: 'loopback' });
      } else {
        callback({});
      }
    } catch (err) {
      console.error('Display media handler error:', err);
      callback({});
    }
  });
}
