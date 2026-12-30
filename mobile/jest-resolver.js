/**
 * Jest resolver for GymFlow Mobile.
 * Intercepts Expo winter fetch shim and delegates to @react-native/jest-preset resolver.
 */
const rnResolver = require('@react-native/jest-preset/jest/resolver');
const path = require('path');

module.exports = (request, options) => {
  if (
    request.includes('winter/fetch') ||
    (request === './fetch' && options.basedir && options.basedir.includes(path.join('winter')))
  ) {
    return path.resolve(__dirname, 'tests/mocks/mockWinterFetch.js');
  }

  const jestDefault = options.defaultResolver;
  return rnResolver(request, { ...options, defaultResolver: jestDefault });
};
