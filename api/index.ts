import express from "express";
import app from "../src/index";

// Vercel serves this file as the API function. The express import keeps the
// host from treating the deployment as a static site.
void express;

export default app;
