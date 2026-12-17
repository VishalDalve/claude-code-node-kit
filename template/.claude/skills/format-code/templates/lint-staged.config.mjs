// Runs on `git commit` via husky. Only staged files are checked, so it stays fast.
export default {
  '*.{ts,tsx,mts,cts,js,mjs,cjs}': ['eslint --fix --max-warnings=0', 'prettier --write'],
  '*.{json,md,yml,yaml,css,scss,html,ejs}': ['prettier --write --ignore-unknown'],
};
