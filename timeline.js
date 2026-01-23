// timeline.js (Node.js 18.x Lambda)
import 'dotenv/config'

const GRAPHQL_ENDPOINT = process.env.GRAPHQL_ENDPOINT;
const GRAPHQL_API_KEY = process.env.GRAPHQL_API_KEY;

const QUERY = `
query GetNotificationTimeline($id: ID!) {
  notification(id: $id) {
    id
    status
    createdAt
    attempts {
      id
      provider
      status
      createdAt
      response {
        statusCode
        errorCode
        errorMessage
      }
    }
  }
}
`;

export const handler = async (event) => {
  const notificationId = event.notification_id;
  if (!notificationId) throw new Error("notification_id is required");

  const resp = await fetch(GRAPHQL_ENDPOINT, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-vtp-principal": GRAPHQL_API_KEY
    },
    body: JSON.stringify({ query: QUERY, variables: { id: notificationId } })
  });

  const json = await resp.json();
  const n = json.data?.notification;

  if (!n) return { notification_id: notificationId, found: false };

  const attempts = (n.attempts || [])
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
    .map((a, idx) => ({
      attempt: idx + 1,
      attempt_id: a.id,
      provider: a.provider,
      status: a.status,
      status_code: a.response?.statusCode ?? null,
      error_code: a.response?.errorCode ?? null,
      error_message: a.response?.errorMessage ?? null,
      timestamp: a.createdAt
    }));

  return {
    notification_id: n.id,
    final_status: n.status,
    attempts
  };
};
