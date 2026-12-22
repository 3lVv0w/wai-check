import './page.js';
import { loadAffiliates, renderAffiliateCards } from '@thai-check/core/affiliates';

const guideId = document.querySelector('main[data-guide]')?.dataset.guide || 'index';

const track = (name, params) => {
  if (typeof window.gtag === 'function') window.gtag('event', name, { guide: guideId, ...params });
};

async function loadGuideDeals() {
  const panels = document.querySelectorAll('[data-guide-deals]');
  if (!panels.length) return;
  const { guideProducts = {} } = await loadAffiliates();
  panels.forEach((panel) => {
    const key = panel.dataset.guideDeals;
    const shown = renderAffiliateCards(panel.querySelector('.aff-grid'), guideProducts[key], {
      defaultEmoji: '🪨',
      onClick: (card, subId) => track('ad_click', { slot: 'guide_card', id: card.id, subId }),
    });
    panel.hidden = shown === 0;
  });
}

track('guide_view', {});
loadGuideDeals();
