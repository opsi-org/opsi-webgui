#!/usr/bin/env bash
set -euo pipefail

if [[ ! -s dependency-update.patch ]]; then
	echo "No dependency changes to publish."
	exit 0
fi

: "${DEPENDENCY_UPDATE_TOKEN:?Set the project access token for dependency-update-publish}"
: "${CI_API_V4_URL:?}"
: "${CI_PROJECT_ID:?}"
: "${CI_PROJECT_URL:?}"
: "${CI_COMMIT_BRANCH:?}"
: "${CI_PIPELINE_ID:?}"

branch="automation/pnpm-dependency-update"
api="${CI_API_V4_URL}/projects/${CI_PROJECT_ID}"

merge_requests=$(curl --fail-with-body --silent --show-error --get \
	--header "PRIVATE-TOKEN: ${DEPENDENCY_UPDATE_TOKEN}" \
	--data-urlencode "state=opened" \
	--data-urlencode "scope=all" \
	--data-urlencode "source_branch=${branch}" \
	"${api}/merge_requests")
iid=$(node -e '
const requests = JSON.parse(process.argv[1]);
if (!Array.isArray(requests)) throw new Error("Unexpected merge request response");
if (requests.length > 1) throw new Error("Multiple open merge requests for the automation branch");
if (requests.length === 1) {
  const request = requests[0];
  if (request.target_branch !== process.argv[2]) {
    throw new Error("Existing update merge request targets a different branch; resolve it manually");
  }
  if (!Number.isInteger(request.iid)) throw new Error("Missing merge request IID");
  console.log(request.iid);
}
' "$merge_requests" "$CI_COMMIT_BRANCH")

remote=$(node -e '
const url = new URL(`${process.env.CI_PROJECT_URL}.git`);
url.username = "oauth2";
url.password = "";
console.log(url.href);
')
credential_helper='!f() { echo username=oauth2; echo "password=$DEPENDENCY_UPDATE_TOKEN"; }; f'
remote_ref=$(GIT_TERMINAL_PROMPT=0 git -c http.extraHeader= -c credential.helper= -c "credential.helper=${credential_helper}" ls-remote \
	--heads "$remote" "refs/heads/${branch}")
remote_sha="${remote_ref%%$'\t'*}"

git apply --check dependency-update.patch
git apply dependency-update.patch
git config user.name "Dependency Update Bot"
git config user.email "dependency-update-bot@users.noreply.gitlab.com"
git switch -c "$branch"
git add -- frontend/package.json frontend/pnpm-lock.yaml frontend/pnpm-workspace.yaml
git commit -m "[dep] deps: update frontend packages" \
	-m "Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
GIT_TERMINAL_PROMPT=0 git -c http.extraHeader= -c credential.helper= -c "credential.helper=${credential_helper}" push \
	"--force-with-lease=refs/heads/${branch}:${remote_sha}" "$remote" "HEAD:refs/heads/${branch}"

if [[ -z "$iid" ]]; then
	merge_request=$(curl --fail-with-body --silent --show-error \
		--header "PRIVATE-TOKEN: ${DEPENDENCY_UPDATE_TOKEN}" \
		--data-urlencode "source_branch=${branch}" \
		--data-urlencode "target_branch=${CI_COMMIT_BRANCH}" \
		--data-urlencode "title=[dep] deps: update frontend packages" \
		--data-urlencode "description=Automated pnpm dependency update from pipeline ${CI_PIPELINE_ID}. Review dependency and override changes before merging." \
		--data-urlencode "remove_source_branch=true" \
		"${api}/merge_requests")
	iid=$(node -e '
const request = JSON.parse(process.argv[1]);
if (!Number.isInteger(request.iid)) throw new Error("Missing merge request IID");
console.log(request.iid);
' "$merge_request")
	echo "Created merge request !${iid}."
else
	echo "Updated branch for existing merge request !${iid}."
fi
