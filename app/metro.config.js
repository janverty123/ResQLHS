// Metro (the bundler) normally only reads files inside app/.
// We also want to import ../shared/*.json (actions, school info), so we
// tell Metro that the shared/ folder is allowed.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.watchFolders = [...(config.watchFolders || []), path.resolve(__dirname, '../shared')];

module.exports = config;
