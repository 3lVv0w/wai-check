const isLocalHost = typeof location !== 'undefined'
  && (location.hostname === 'localhost' || location.hostname === '127.0.0.1');

export const SITE = {
  siteUrl: 'https://waicheck.com',
  ga4Id: 'G-XXXXXXXXXX',
  adsenseClient: 'ca-pub-XXXXXXXXXXXXXXXX',
  warroomApiUrl: import.meta.env?.VITE_WARROOM_API_URL || (isLocalHost ? 'http://localhost:8770' : ''),
};

export const MEDIA_KIT = {
  monthlyUsers: null,
  monthlyPageViews: null,
  storyCards: null,
  mobileShare: null,
  asOf: null,
};
