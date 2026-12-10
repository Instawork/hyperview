const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

const hyperviewNodeModules = path.resolve(
  __dirname,
  '../hyperview/node_modules',
);
const escapedPath = hyperviewNodeModules.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const existingBlockList = Array.isArray(config.resolver.blockList)
  ? config.resolver.blockList
  : config.resolver.blockList
  ? [config.resolver.blockList]
  : [];

config.resolver.blockList = [
  ...existingBlockList,
  new RegExp(`^${escapedPath}[/\\\\].*`),
];

module.exports = config;
