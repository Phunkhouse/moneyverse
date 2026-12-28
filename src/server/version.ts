/**
 * The version of a build, such as "0.1.150": the major and minor from package.json, then the merged
 * pull request, which GitHub writes at the end of the commit's first line. Without one, "0.1".
 */
export function versionNumber(packageVersion: string, commitMessage = '') {
  const [major, minor] = packageVersion.split('.')
  const [subject] = commitMessage.split('\n')
  const pullRequest = /\(#(\d+)\)$/.exec(subject!.trim())?.[1]
  return [major, minor, ...(pullRequest ? [pullRequest] : [])].join('.')
}
