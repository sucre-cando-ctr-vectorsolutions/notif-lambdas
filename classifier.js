// classifier.js (Node.js 18.x Lambda)
import fs from "node:fs";

const TAXONOMY = JSON.parse(
  fs.readFileSync(new URL("./failure-taxonomy.json", import.meta.url))
);

export const handler = async (event) => {
  const attempts = event.attempts || [];

  const failures = attempts.filter(a => a.status === "FAILED");

  let terminal = "RETRY_EXHAUSTED";
  for (let i = failures.length - 1; i >= 0; i--) {
    const code = failures[i].error_code;
    if (["INVALID_PHONE", "BAD_EMAIL"].includes(code)) {
      terminal = "USER_INPUT";
      break;
    }
  }

  return {
    notification_id: event.notification_id,
    terminal_cause: terminal,
    attempts: failures
  };
};
