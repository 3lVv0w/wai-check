import '@thai-check/core/styles/base.css';
import './theme.css';
import { initConsent } from '@thai-check/core/consent';
import { initWebVitals } from '@thai-check/core/web-vitals';
import { renderElementSwitcher } from '@thai-check/core/elements';
import { SITE } from './site-config.js';

initConsent({ site: SITE, storageKey: 'wai_consent_v1' });
initWebVitals();

const switcher = document.querySelector('[data-element-switcher]');
if (switcher) {
  const provinceId = document.getElementById('provinceMain')?.dataset.provinceId || '';
  renderElementSwitcher(switcher, { currentElement: 'wai', provinceId });
}
