import express from "express";
import { bootstrapApp } from "../src/bootstrap";

const app = await bootstrapApp();

void express;

export default app;
