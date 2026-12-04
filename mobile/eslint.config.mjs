// ⚠️ المسار بامتداد `.js` صراحةً: الحِزمة ESM، واستيراد المجلّد
// (`eslint-config-expo/flat`) يفشل بـ`ERR_UNSUPPORTED_DIR_IMPORT` لأن Node لا
// يحلّ المجلّدات في ESM.
import expoConfig from 'eslint-config-expo/flat.js'

export default [
  ...expoConfig,
  {
    ignores: [
      'dist/**',
      'web-build/**',
      'android/**',
      'ios/**',
      '.expo/**',
      'node_modules/**',
    ],
  },
]
