import { createApp } from "./app";
import { getPort } from "./config";

const app = createApp();
const port = getPort();
const host = process.env.HOST || "0.0.0.0";

app.listen(port, host, () => {
  console.log(`AgentTrust listening on http://${host}:${port}`);
});
