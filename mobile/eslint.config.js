const expoConfig = require('eslint-config-expo/flat.js');

module.exports = [
  ...expoConfig,
  {
    ignores: [
      'node_modules/**',
      '.expo/**',
      'dist/**',
      'coverage/**',
      'android/**',
      'ios/**',
      'babel.config.js',
      'metro.config.js',
      'jest.config.js',
      'eslint.config.js',
      '.detoxrc.js',
      'scripts/**',
    ],
  },
  {
    files: ['tests/**/*.{js,ts,tsx}', '**/*.test.{ts,tsx}', 'jest-resolver.js', 'jest.setup.ts'],
    languageOptions: {
      globals: {
        jest: 'readonly',
        describe: 'readonly',
        it: 'readonly',
        test: 'readonly',
        expect: 'readonly',
        beforeEach: 'readonly',
        afterEach: 'readonly',
        beforeAll: 'readonly',
        afterAll: 'readonly',
        __dirname: 'readonly',
        __filename: 'readonly',
        module: 'readonly',
        require: 'readonly',
      },
    },
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
  {
    rules: {
      'import/no-named-as-default-member': 'off',
      // expo-camera is a native Expo module resolved at runtime; ESLint cannot
      // statically resolve it from node_modules in this project configuration.
      'import/no-unresolved': ['error', { ignore: ['expo-camera'] }],
      // React Native's Animated.Value via useRef(...).current triggers React 19 Compiler
      // ref/purity/effect false positives across native animation components.
      'react-hooks/refs': 'off',
      'react-hooks/set-state-in-effect': 'off',
      'react-hooks/purity': 'off',
      'react-hooks/preserve-manual-memoization': 'off',
    },
  },
];
