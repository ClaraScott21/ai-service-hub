import { createApp } from "./app";
import { getPort } from "./config";

const app = createApp();
const port = getPort();

app.listen(port, () => {
  console.log(`AgentTrust backend listening on http://localhost:${port}`);
});
