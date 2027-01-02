const { test } = require("node:test");
const {
  initializeTestEnvironment,
  assertFails,
} = require("@firebase/rules-unit-testing");
const { doc, getDoc, setDoc, updateDoc } = require("firebase/firestore");
const fs = require("node:fs");
test("Spark keeps first encounter private and stable during ownership changes", async () => {
  const env = await initializeTestEnvironment({
    projectId: "demo-pikapika-trips",
    firestore: { rules: fs.readFileSync("firestore.spark.rules", "utf8") },
  });
  try {
    const path = "users/alice/collections/original";
    const own = doc(env.authenticatedContext("alice").firestore(), path);
    const other = doc(env.authenticatedContext("bob").firestore(), path);
    await setDoc(own, {
      productId: "original",
      status: 1,
      quantity: 1,
      like: false,
      updatedAt: 123,
    });
    await updateDoc(own, { firstOwnedAt: 0, status: 0, quantity: 0 });
    await updateDoc(own, { status: 1, quantity: 1, like: true });
    await assertFails(updateDoc(own, { firstOwnedAt: 456 }));
    await assertFails(getDoc(other));
    await assertFails(updateDoc(other, { status: 0 }));
  } finally {
    await env.cleanup();
  }
});
