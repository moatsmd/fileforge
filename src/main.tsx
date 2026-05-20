import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./styles/base.css";
import "./converters"; // side-effect: register all adapters

const el = document.getElementById("root");
if (!el) throw new Error("Missing #root element");
createRoot(el).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
