// Extends app.json. Universal links (https://<domain>/join/<code> opening the app
// straight away) switch on once UNIVERSAL_LINK_DOMAIN is set. The domain must serve
// /.well-known/apple-app-site-association and /.well-known/assetlinks.json (the
// server already does). Until then, share links open a web page that hands off to
// the muhasaba:// scheme, which always works.
module.exports = ({ config }) => {
  const domain = process.env.UNIVERSAL_LINK_DOMAIN;
  if (!domain) return config;

  return {
    ...config,
    ios: {
      ...config.ios,
      associatedDomains: [...(config.ios?.associatedDomains ?? []), `applinks:${domain}`],
    },
    android: {
      ...config.android,
      intentFilters: [
        ...(config.android?.intentFilters ?? []),
        {
          action: 'VIEW',
          autoVerify: true,
          data: [{ scheme: 'https', host: domain, pathPrefix: '/join/' }],
          category: ['BROWSABLE', 'DEFAULT'],
        },
      ],
    },
  };
};
