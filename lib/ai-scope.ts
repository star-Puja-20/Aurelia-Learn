export const AI_SCOPE = {
  assistedCapabilities: 5,
  totalCapabilities: 17,
  percentage: (5 / 17) * 100,
  label: '29% AI-assisted',
} as const

if (AI_SCOPE.assistedCapabilities / AI_SCOPE.totalCapabilities * 100 !== AI_SCOPE.percentage || Math.round(AI_SCOPE.percentage) !== 29) {
  throw new Error('AI scope percentage must match the capability counts.')
}
