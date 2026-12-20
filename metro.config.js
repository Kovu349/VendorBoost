const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// Metro does not bundle Android-native sources, which can be misread as
// symlinks by the file crawler when the project is inside OneDrive.
config.resolver.blockList = [
  ...config.resolver.blockList,
  /node_modules[\\/]react-native-screens[\\/]android[\\/].*/,
];

module.exports = config;
