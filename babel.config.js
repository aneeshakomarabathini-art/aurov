module.exports = {
  presets: [
    [
      // babel-preset-expo is bundled inside expo's own node_modules
      require.resolve(
        './node_modules/expo/node_modules/babel-preset-expo'
      ),
      {
        // Tell the preset this is Hermes — keep async/await as-is (native support)
        unstable_transformProfile: 'hermes-stable',
        jsxRuntime: 'automatic',
      },
    ],
  ],
};
