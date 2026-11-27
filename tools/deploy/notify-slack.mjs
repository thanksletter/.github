const {
  SLACK_WEBHOOK: webhook,
  GITHUB_TOKEN: token,
  GITHUB_REPOSITORY: repository,
  GITHUB_SERVER_URL: serverUrl = "https://github.com",
  GITHUB_SHA: sha,
  SUCCESS_MESSAGE: successMessage,
  SITE_URL: siteUrl,
  SITE_LABEL: siteLabel,
  JIRA_URL: jiraUrl,
} = process.env;

async function github(path) {
  const response = await fetch(`https://api.github.com/repos/${repository}${path}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" },
  });
  if (!response.ok) throw new Error(`GitHub API ${response.status}: ${path}`);
  return response.json();
}

async function findChange() {
  const [pull] = await github(`/commits/${sha}/pulls`);
  if (pull) return { title: pull.title, url: pull.html_url };
  const commit = await github(`/commits/${sha}`);
  return {
    title: commit.commit.message.split("\n")[0],
    url: `${serverUrl}/${repository}/commit/${sha}`,
  };
}

async function sendSlack(lines) {
  if (!webhook) throw new Error("SLACK_WEBHOOK이 존재하지 않습니다.");
  const response = await fetch(webhook, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: lines.join("\n"), unfurl_links: false, unfurl_media: false }),
  });
  if (!response.ok) throw new Error(`Slack ${response.status}: ${await response.text()}`);
}

try {
  const change = await findChange();
  const [, ticket, rest] = change.title.match(/^\[([A-Z]+-\d+)\]\s*(.*)$/) ?? [];
  const summary = ticket
    ? `<${jiraUrl}/${ticket}|${ticket}> <${change.url}|${rest}>`
    : `<${change.url}|${change.title}>`;
  await sendSlack([`*${successMessage}*`, summary, `> <${siteUrl}|${siteLabel}>`]);
  console.log("Slack 전송 완료");
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
