const { withAndroidManifest } = require('@expo/config-plugins');

// Android 11+ only answers "is WhatsApp installed?" for schemes the manifest declares.
module.exports = (config) =>
  withAndroidManifest(config, (mod) => {
    const manifest = mod.modResults.manifest;
    const queries = manifest.queries ?? (manifest.queries = [{}]);
    const intents = queries[0].intent ?? (queries[0].intent = []);
    const declared = intents.some((intent) =>
      (intent.data ?? []).some((data) => data.$?.['android:scheme'] === 'whatsapp'),
    );
    if (!declared) {
      intents.push({
        action: [{ $: { 'android:name': 'android.intent.action.VIEW' } }],
        data: [{ $: { 'android:scheme': 'whatsapp' } }],
      });
    }
    return mod;
  });
