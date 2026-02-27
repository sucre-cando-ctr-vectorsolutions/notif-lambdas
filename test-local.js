import 'dotenv/config';
import { handler as queryParserHandler } from './query-parser.js';
import { handler as timelineHandler } from './timeline.js';
import { handler as classifierHandler } from './classifier.js';

/**
 * Full pipeline test - simulates how Amazon Q would orchestrate the Lambdas
 */
async function runFullPipeline(userQuery) {
  console.log("=".repeat(60));
  console.log("NOTIFICATION FAILURE ANALYSIS PIPELINE");
  console.log("=".repeat(60));
  console.log(`\nUser Query: "${userQuery}"\n`);

  // Step 1: Parse the query to extract IDs and intent
  console.log("--- Step 1: Parse User Query ---");
  const parseResult = await queryParserHandler({ query: userQuery });
  console.log("Parse Result:", JSON.stringify(parseResult, null, 2));

  if (!parseResult.success || !parseResult.has_actionable_id) {
    console.log("\n❌ Could not extract a notification/email ID from query.");
    console.log("Example queries:");
    parseResult.example_queries?.forEach(q => console.log(`  - ${q}`));
    return;
  }

  // Step 2: Get the timeline
  console.log("\n--- Step 2: Get Notification Timeline ---");
  const timelineInput = parseResult.suggested_action.payload;
  console.log("Input:", JSON.stringify(timelineInput));

  const timelineResult = await timelineHandler(timelineInput);
  console.log("Timeline Result:", JSON.stringify(timelineResult, null, 2));

  if (timelineResult.error || timelineResult.found === false) {
    console.log("\n⚠️  Could not retrieve timeline. Check if the ID exists.");
    return;
  }

  if (timelineResult.events_available === false) {
    console.log("\n⚠️  " + timelineResult.message);
    return;
  }

  // Step 3: Classify the failure (if investigating failure)
  if (parseResult.intent.primary === "INVESTIGATE_FAILURE" ||
      timelineResult.final_status === "FAILED") {
    console.log("\n--- Step 3: Classify Failure ---");
    const classifierResult = await classifierHandler(timelineResult);
    console.log("Classification Result:", JSON.stringify(classifierResult, null, 2));

    // Summary
    console.log("\n" + "=".repeat(60));
    console.log("ANALYSIS SUMMARY");
    console.log("=".repeat(60));
    console.log(`Notification/Email ID: ${classifierResult.notification_id}`);
    console.log(`Final Status: ${classifierResult.final_status}`);
    console.log(`Terminal Cause: ${classifierResult.terminal_cause}`);
    console.log(`Confidence: ${classifierResult.confidence}`);
    if (classifierResult.contributing_causes?.length > 0) {
      console.log(`Contributing Causes: ${classifierResult.contributing_causes.join(", ")}`);
    }
    if (classifierResult.remediation) {
      console.log(`\nRemediation:`);
      console.log(`  Action: ${classifierResult.remediation.action}`);
      console.log(`  Details: ${classifierResult.remediation.details}`);
    }
  }
}

/**
 * Direct ID test - bypasses query parsing
 */
async function runDirectTest(notificationId, emailMessageId) {
  console.log("=".repeat(60));
  console.log("DIRECT TIMELINE TEST");
  console.log("=".repeat(60));

  const input = emailMessageId
    ? { email_message_id: emailMessageId }
    : { notification_id: notificationId };

  console.log(`\nInput: ${JSON.stringify(input)}\n`);

  console.log("--- Getting Timeline ---");
  const timelineResult = await timelineHandler(input);
  console.log("Timeline Result:", JSON.stringify(timelineResult, null, 2));

  if (timelineResult.events_available === false) {
    console.log("\n⚠️  " + timelineResult.message);
    return;
  }

  if (timelineResult.found !== false && timelineResult.attempts?.length > 0) {
    console.log("\n--- Classifying Failure ---");
    const classifierResult = await classifierHandler(timelineResult);
    console.log("Classification Result:", JSON.stringify(classifierResult, null, 2));
  }
}

// Main execution
async function main() {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    console.log("Notification Failure Analysis - Local Test Runner\n");
    console.log("Usage:");
    console.log("  Full pipeline (natural language):");
    console.log("    node test-local.js \"Why did notification abc123 fail?\"");
    console.log("");
    console.log("  Direct ID test:");
    console.log("    node test-local.js --id <notification_id>");
    console.log("    node test-local.js --email-id <email_message_id>");
    console.log("");
    console.log("Examples:");
    console.log("  node test-local.js \"What happened to notification n-12345?\"");
    console.log("  node test-local.js --id 550e8400-e29b-41d4-a716-446655440000");
    console.log("  node test-local.js --email-id email-abc123");
    process.exit(1);
  }

  try {
    if (args[0] === "--id" && args[1]) {
      await runDirectTest(args[1], null);
    } else if (args[0] === "--email-id" && args[1]) {
      await runDirectTest(null, args[1]);
    } else {
      // Treat entire argument as a natural language query
      const query = args.join(" ");
      await runFullPipeline(query);
    }
  } catch (err) {
    console.error("\n❌ Error:", err.message);
    if (err.cause) {
      console.error("Cause:", err.cause.message || err.cause);
    }
  }
}

main();
