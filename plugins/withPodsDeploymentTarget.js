const { withDangerousMod } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

const MARKER = '# withPodsDeploymentTarget';

// Xcode 27 fails the build (instead of warning) when a pod's IPHONEOS_DEPLOYMENT_TARGET
// is below 15.0, and some pods (AsyncStorage, ReachabilitySwift, RNSVG) still ship 12–13.4.
// Raise any pod below the app's own deployment target up to it.
module.exports = function withPodsDeploymentTarget(config) {
  return withDangerousMod(config, [
    'ios',
    (mod) => {
      const podfilePath = path.join(mod.modRequest.platformProjectRoot, 'Podfile');
      let podfile = fs.readFileSync(podfilePath, 'utf8');
      if (podfile.includes(MARKER)) return mod;

      const fix = `
    ${MARKER}
    app_target = podfile_properties['ios.deploymentTarget'] || '16.4'
    installer.pods_project.targets.each do |target|
      target.build_configurations.each do |build_config|
        current = build_config.build_settings['IPHONEOS_DEPLOYMENT_TARGET']
        if current.nil? || Gem::Version.new(current) < Gem::Version.new(app_target)
          build_config.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = app_target
        end
      end
    end`;

      // Run after react_native_post_install so nothing resets it afterwards.
      podfile = podfile.replace(
        /(react_native_post_install\([\s\S]*?\n\s*\))/,
        `$1\n${fix}`,
      );

      fs.writeFileSync(podfilePath, podfile);
      return mod;
    },
  ]);
};
