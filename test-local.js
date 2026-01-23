import 'dotenv/config';
import { handler as timelineHandler } from './timeline.js';
import { handler as classifierHandler } from './classifier.js';

async function run() {
  const notificationId = process.argv[2];

  if (!notificationId) {
    console.error("Please provide a notification ID as an argument.");
    console.log("Usage: node test-local.js <notification_id>");
    process.exit(1);
  }

  console.log(`--- Running timelineHandler for ID: ${notificationId} ---`);
  try {
    const timelineResult = await timelineHandler({ notification_id: notificationId });
    console.log("Timeline Result:", JSON.stringify(timelineResult, null, 2));

    if (timelineResult.found === false) {
        console.log("Notification not found, skipping classifier.");
        return;
    }

    console.log("\n--- Passing result to classifierHandler ---");
    const classifierResult = await classifierHandler(timelineResult);
    console.log("Classifier Result:", JSON.stringify(classifierResult, null, 2));

  } catch (err) {
    console.error("Error executing handlers:", err);
  }
}

run();
